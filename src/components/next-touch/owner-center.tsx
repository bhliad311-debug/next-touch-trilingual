import { useRef, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Plus, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getAdministration, getOwnerAccess, reviewAccount, createTeam, revokeScope } from '@/lib/next-touch/admin.functions';
import { checkAction, coachesByTeam, filterAccounts, historyLines, ownerSummary, pendingAccounts, scopesOf, shortRef, type AccountState, type Admin, type OwnerAction, type Scope } from '@/lib/next-touch/owner-model';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';

/** Owner check first; administration data is requested only for a verified owner, and is keyed by the signed-in account. */
export function useOwnerAdmin() {
  const { user } = useAuth(); const check = useServerFn(getOwnerAccess); const load = useServerFn(getAdministration);
  const owner = useQuery({ queryKey: ['owner-access', user?.id], enabled: Boolean(user), queryFn: () => check(), refetchInterval: 15000 });
  const admin = useQuery({ queryKey: ['owner-administration', user?.id], enabled: Boolean(user) && owner.data === true, queryFn: () => load() as Promise<Admin>, refetchInterval: 15000 });
  return { user, owner, admin };
}

/** Entry under More: rendered only for a verified owner, with the number of pending requests. */
export function OwnerEntry() {
  const { t } = useLocale(); const { owner, admin } = useOwnerAdmin();
  if (owner.data !== true) return null;
  const pending = admin.data ? pendingAccounts(admin.data).length : null;
  return <section className="setting-row"><div><h2>{t('ocTitle')}</h2><p>{t('ocEntryHint')}{pending !== null && <> · <strong data-testid="owner-pending-count"><bdi dir="ltr">{pending}</bdi> {t('ocPendingCount')}</strong></>}</p></div><Button asChild variant="outline"><Link to="/owner"><ShieldCheck />{t('ocOpen')}</Link></Button></section>;
}

type Tab = 'pending' | 'accounts' | 'coaches' | 'history';
type Draft = { action: OwnerAction; seenState: AccountState };
const scopeText = (s: Scope, t: (k: TranslationKey) => string) => (s.teamId ? `${t(s.role)} · ${s.teamName ?? '—'}` : `${t('adult_player')}`);

export function OwnerCenter() {
  const { t, locale } = useLocale(); const client = useQueryClient(); const { user, owner, admin } = useOwnerAdmin();
  const review = useServerFn(reviewAccount); const revoke = useServerFn(revokeScope); const addTeam = useServerFn(createTeam);
  const [tab, setTab] = useState<Tab>('pending'); const [query, setQuery] = useState(''); const [state, setState] = useState<AccountState | ''>('');
  const [draft, setDraft] = useState<Draft | null>(null); const [identity, setIdentity] = useState(false); const [access, setAccess] = useState(''); const [team, setTeam] = useState('');
  const [busy, setBusy] = useState(false); const guard = useRef(false); const [result, setResult] = useState<'saved' | 'failed' | null>(null); const [name, setName] = useState('');
  if (!user) return <p className="notice">{t('ocSignedOut')} <Button variant="link" asChild><Link to="/auth">{t('signIn')}</Link></Button></p>;
  if (owner.isPending) return <p role="status">{t('loading')}</p>;
  if (owner.isError) return <div role="alert" className="grid gap-2"><p>{t('ocLoadFailed')}</p><Button variant="outline" className="justify-self-start" onClick={() => void owner.refetch()}><RefreshCw />{t('retry')}</Button></div>;
  if (owner.data !== true) return <p className="notice" role="status">{t('ocDenied')}</p>;
  if (admin.isPending) return <p role="status">{t('loading')}</p>;
  if (admin.isError || !admin.data) return <div role="alert" className="grid gap-2"><p>{t('ocLoadFailed')}</p><Button variant="outline" className="justify-self-start" onClick={() => void admin.refetch()}><RefreshCw />{t('retry')}</Button></div>;
  const data = admin.data; const owners = ownerSummary(data); const pending = pendingAccounts(data);
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));
  const open = (action: OwnerAction) => { const acc = data.accounts.find(a => a.user_id === action.userId); if (!acc) return; setDraft({ action, seenState: acc.state }); setIdentity(false); setAccess(''); setTeam(''); setResult(null); };
  /** Authorization changed: every cached answer of this browser session is refetched, not just the administration list. */
  const refreshAll = () => client.invalidateQueries();
  const current = (): OwnerAction | null => {
    if (!draft) return null; const a = draft.action;
    if (a.kind === 'approve') return { ...a, access: access === '' ? null : access === 'adult_player' ? { role: 'adult_player' } : { role: access as 'trainee' | 'parent', teamId: team } };
    if (a.kind === 'assignCoach') return { ...a, teamId: team };
    return a;
  };
  const action = current(); const checked = draft && action ? checkAction(data, action, { identityConfirmed: identity, seenState: draft.seenState }) : null;
  async function confirm() {
    if (!checked?.ok || guard.current) return; guard.current = true; setBusy(true); setResult(null);
    try { if (checked.call === 'review') await review({ data: checked.request }); else await revoke({ data: checked.request }); await refreshAll(); setDraft(null); setResult('saved'); }
    catch { setResult('failed'); } finally { guard.current = false; setBusy(false); }
  }
  async function create(e: FormEvent) { e.preventDefault(); if (guard.current || !name.trim()) return; guard.current = true; setBusy(true); setResult(null); try { await addTeam({ data: { name } }); setName(''); await refreshAll(); setResult('saved'); } catch { setResult('failed'); } finally { guard.current = false; setBusy(false); } }
  const Ref = ({ id }: { id: string }) => <span className="min-w-0"><span className="text-xs text-muted-foreground">{t('ocRef')} </span><bdi dir="ltr" className="font-mono font-semibold">{shortRef(id)}</bdi></span>;
  const label = (a: OwnerAction): TranslationKey => (a.kind === 'approve' ? 'ocApprove' : a.kind === 'assignCoach' ? 'ocAssignCoach' : a.kind === 'revoke' ? 'ocRemove' : a.state === 'rejected' ? 'ocReject' : a.state === 'suspended' ? 'ocSuspend' : 'ocBackPending');
  const effect = (): string => {
    if (!draft || !action) return ''; const a = action;
    if (a.kind === 'approve') return t('ocEffApprove');
    if (a.kind === 'assignCoach') return `${t('ocEffCoach')}${draft.seenState !== 'approved' ? ` ${t('ocEffCoachPending')}` : ''}`;
    if (a.kind === 'revoke') return `${t('ocEffRevoke')}${checked?.ok && checked.backToPending ? ` ${t('ocEffRevokeLast')}` : ''}`;
    return t(a.state === 'rejected' ? 'ocEffReject' : a.state === 'suspended' ? 'ocEffSuspend' : 'ocEffPending');
  };
  const teamName = (id: string | null | undefined) => data.teams.find(x => x.id === id)?.name ?? '—';
  const Confirm = () => { if (!draft || !action) return null; const a = action; const existing = scopesOf(data, a.userId);
    return <section className="notice grid gap-3" aria-label={t('ocConfirmTitle')} role="group">
      <h3 className="font-semibold">{t('ocConfirmTitle')}</h3>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{t('ocAccount')}</dt><dd className="min-w-0"><Ref id={a.userId} /> · {t(draft.seenState)}<span className="block break-all font-mono text-xs text-muted-foreground" dir="ltr">{a.userId}</span></dd>
        <dt className="text-muted-foreground">{t('ocAction')}</dt><dd>{t(label(a))}</dd>
        {(a.kind === 'assignCoach' || a.kind === 'revoke' || (a.kind === 'approve' && a.access)) && <><dt className="text-muted-foreground">{t('role')}</dt><dd className="break-words">{a.kind === 'assignCoach' ? t('coach') : a.kind === 'revoke' ? t(a.role) : a.access ? t(a.access.role) : ''}</dd>
          <dt className="text-muted-foreground">{t('ocTeam')}</dt><dd className="break-words">{a.kind === 'assignCoach' ? teamName(a.teamId) : a.kind === 'revoke' ? (a.teamId ? teamName(a.teamId) : t('ocPrivate')) : a.access && 'teamId' in a.access ? teamName(a.access.teamId) : t('ocPrivate')}</dd></>}
        <dt className="text-muted-foreground">{t('ocEffect')}</dt><dd>{effect()}</dd>
      </dl>
      {a.kind === 'approve' && <label className="grid gap-1 text-sm">{t('ocAccessChoice')}<select className="admin-select" value={access} onChange={e => { setAccess(e.target.value); setTeam(''); }}><option value="">{existing.length ? t('ocKeepAccess') : t('ocChooseAccess')}</option>{(['adult_player', 'trainee', 'parent'] as const).map(r => <option key={r} value={r}>{t(r)}</option>)}</select></label>}
      {(a.kind === 'assignCoach' || (a.kind === 'approve' && (access === 'trainee' || access === 'parent'))) && <label className="grid gap-1 text-sm">{t('ocTeam')}<select className="admin-select" value={team} onChange={e => setTeam(e.target.value)}><option value="">{t('chooseTeam')}</option>{data.teams.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      {a.kind === 'approve' && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0" checked={identity} onChange={e => setIdentity(e.target.checked)} /><span>{t('ocIdentity')}</span></label>}
      {checked && !checked.ok && <p className="text-sm text-muted-foreground" data-testid="owner-why">{t(`ocWhy_${checked.reason}` as TranslationKey)}</p>}
      {result === 'failed' && <p role="alert" className="auth-error">{t('ocFailed')}</p>}
      <div className="flex flex-wrap gap-2"><Button className="min-h-11" disabled={busy || !checked?.ok} onClick={() => void confirm()}>{t('ocConfirm')}</Button><Button className="min-h-11" variant="ghost" disabled={busy} onClick={() => { setDraft(null); setResult(null); }}>{t('ocCancel')}</Button></div>
    </section>; };
  const isOpen = (id: string) => draft?.action.userId === id;
  const Account = ({ a }: { a: Admin['accounts'][number] }) => { const scopes = scopesOf(data, a.user_id);
    return <article className="grid gap-2 border-b border-border py-3" aria-label={`${t('ocRef')} ${shortRef(a.user_id)}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><Ref id={a.user_id} /><p className="text-xs text-muted-foreground">{t('ocJoined')}: {date(a.created_at)}</p></div><span className="shrink-0 rounded-md border border-border px-2 py-1 text-xs">{t(a.state)}</span></div>
      <details className="text-xs"><summary className="cursor-pointer text-muted-foreground">{t('ocFullId')}</summary><bdi dir="ltr" className="break-all font-mono">{a.user_id}</bdi></details>
      <ul className="grid gap-1 text-sm" aria-label={t('ocAccess')}>{!scopes.length ? <li className="text-muted-foreground">{t('ocNoAccess')}</li> : scopes.map(s => <li key={`${s.role}${s.teamId}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><span className="min-w-0 break-words">{scopeText(s, t)}</span><Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'revoke', userId: a.user_id, role: s.role, teamId: s.teamId })}>{t('ocRemove')}</Button></li>)}</ul>
      <div className="flex flex-wrap gap-2">
        {a.state !== 'approved' && <Button size="sm" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'approve', userId: a.user_id, access: null })}>{t('ocApprove')}</Button>}
        <Button size="sm" variant="outline" className="min-h-11" disabled={busy || !data.teams.length} title={!data.teams.length ? t('ocNoTeams') : undefined} onClick={() => open({ kind: 'assignCoach', userId: a.user_id, teamId: '' })}>{t('ocAssignCoach')}</Button>
        {a.state === 'pending' && <Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'setState', userId: a.user_id, state: 'rejected' })}>{t('ocReject')}</Button>}
        {a.state === 'approved' && <Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'setState', userId: a.user_id, state: 'suspended' })}>{t('ocSuspend')}</Button>}
        {(a.state === 'rejected' || a.state === 'suspended') && <Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'setState', userId: a.user_id, state: 'pending' })}>{t('ocBackPending')}</Button>}
      </div>
      {isOpen(a.user_id) && Confirm()}
    </article>; };
  const list = tab === 'pending' ? pending : filterAccounts(data, { query, state });
  return <section className="grid max-w-2xl gap-4" aria-labelledby="oc-title">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><h2 id="oc-title" className="truncate text-xl font-semibold">{t('ocTitle')}</h2><Button variant="ghost" size="icon" aria-label={t('refresh')} onClick={() => void refreshAll()}><RefreshCw /></Button></div>
    {owners.warn && <p role="alert" className="notice grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-sm"><TriangleAlert className="size-5 shrink-0" aria-hidden /><span>{t('ocOwnersWarn').replace('{n}', String(owners.count))}</span></p>}
    <p className="text-xs text-muted-foreground">{t('ocRefNote')} {t('separateGates')}</p>
    <div role="tablist" aria-label={t('ocTitle')} className="mode-tabs">{(['pending', 'accounts', 'coaches', 'history'] as const).map(k => <Button key={k} role="tab" aria-selected={tab === k} className="min-h-11" variant={tab === k ? 'default' : 'outline'} onClick={() => { setTab(k); setDraft(null); setResult(null); }}>{t(({ pending: 'ocTabPending', accounts: 'ocTabAccounts', coaches: 'ocTabCoaches', history: 'ocTabHistory' } as const)[k])}{k === 'pending' && <bdi dir="ltr" className="ms-1 tabular-nums">({pending.length})</bdi>}</Button>)}</div>
    {result === 'saved' && <p role="status" className="auth-feedback">{t('ocSaved')}</p>}
    {result === 'failed' && !draft && <p role="alert" className="auth-error">{t('ocFailed')}</p>}
    {tab === 'accounts' && <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="grid min-w-0 gap-1 text-sm">{t('ocSearch')}<Input value={query} onChange={e => setQuery(e.target.value)} /></label><label className="grid gap-1 text-sm">{t('ocFilterState')}<select className="admin-select" value={state} onChange={e => setState(e.target.value as AccountState | '')}><option value="">{t('ocAll')}</option>{(['pending', 'approved', 'rejected', 'suspended'] as const).map(s => <option key={s} value={s}>{t(s)}</option>)}</select></label></div>}
    {(tab === 'pending' || tab === 'accounts') && (!list.length ? <p className="text-sm text-muted-foreground">{t(tab === 'pending' ? 'ocNoPending' : 'ocNoAccounts')}</p> : <div>{list.map(a => <Account key={a.user_id} a={a} />)}</div>)}
    {tab === 'coaches' && <div className="grid gap-4">
      <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={e => void create(e)}><label className="grid min-w-0 gap-1 text-sm">{t('teamName')}<Input value={name} maxLength={100} onChange={e => setName(e.target.value)} /></label><Button type="submit" className="min-h-11" disabled={busy || !name.trim()}><Plus />{t('createTeam')}</Button></form>
      {!data.teams.length ? <p className="text-sm text-muted-foreground">{t('ocNoTeams')}</p> : coachesByTeam(data).map(({ team: tm, coaches }) => <section key={tm.id} className="grid gap-1 border-b border-border pb-3" aria-label={tm.name}><h3 className="break-words font-semibold">{tm.name}</h3>
        {!coaches.length ? <p className="text-sm text-muted-foreground">{t('ocNoCoaches')}</p> : <ul className="grid gap-1">{coaches.map(id => <li key={id} className="grid gap-2"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm"><span><Ref id={id} /> · {t(data.accounts.find(x => x.user_id === id)?.state ?? 'pending')}</span><Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'revoke', userId: id, role: 'coach', teamId: tm.id })}>{t('ocRemove')}</Button></div>{isOpen(id) && draft?.action.kind === 'revoke' && draft.action.teamId === tm.id && Confirm()}</li>)}</ul>}</section>)}
    </div>}
    {tab === 'history' && (!data.events.length ? <p className="text-sm text-muted-foreground">{t('ocNoHistory')}</p> : <ul className="grid gap-2">{historyLines(data).map(h => <li key={h.id} className="border-b border-border pb-2 text-sm"><span className="text-muted-foreground">{new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(h.at))}</span> · <bdi dir="ltr" className="font-mono">{h.ref}</bdi> · {h.kind === 'team' ? t('ocHistTeam') : h.kind === 'revoke' ? t('ocHistRevoke') : h.kind === 'state' && h.state ? t(h.state) : t('ocHistOther')}{h.role ? ` · ${t(h.role)}` : ''}{h.teamName ? ` · ${h.teamName}` : ''}</li>)}</ul>)}
  </section>;
}

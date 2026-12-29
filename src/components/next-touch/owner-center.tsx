import {ClubStats} from './club';
import { UsersRound, MailPlus, MessagesSquare, ContactRound, ClipboardList, History, UserRoundCog } from 'lucide-react';
import {FeedbackBoard} from './feedback-center';
import {feedbackCopy} from '@/lib/next-touch/feedback-locales';
import {OwnerRoster} from './owner-roster';
import {directory,displayName} from '@/lib/next-touch/owner-directory';
import {teamLabels} from '@/lib/next-touch/team-label';
import {saveTeamAction} from '@/lib/next-touch/team.functions';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Plus, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getAdministration, getOwnerAccess, getOwnerPending, decideAccount, createTeam, revokeScope } from '@/lib/next-touch/admin.functions';
import { COACH_GRANT_ENFORCED, coachesByTeam, filterAccounts, historyLines, ownerSummary, pendingAccounts, planDecision, scopesOf, stateCounts, type AccountState, type Admin, type OwnerAction, type Scope } from '@/lib/next-touch/owner-model';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { ActivationStatus } from './legal-view';
import { OwnerInvites } from './owner-invites';

/** Owner check first; administration data is requested only for a verified owner, and is keyed by the signed-in account. */
export function useOwnerAdmin() {
  const { user } = useAuth(); const check = useServerFn(getOwnerAccess); const load = useServerFn(getAdministration);
  const owner = useQuery({ queryKey: ['owner-access', user?.id], enabled: Boolean(user), queryFn: () => check(), refetchInterval: 15000 });
  const admin = useQuery({ queryKey: ['owner-administration', user?.id], gcTime:0, enabled: Boolean(user) && owner.data === true, queryFn: () => load() as Promise<Admin>, refetchInterval: 15000 });
  return { user, owner, admin };
}

/** Entry under More: one small owner-authorized count request, keyed by account, not polled. Nothing renders for anyone else. */
export function OwnerEntry() {
  const { t } = useLocale(); const { user } = useAuth(); const load = useServerFn(getOwnerPending);
  const q = useQuery({ queryKey: ['owner-pending', user?.id], enabled: Boolean(user), queryFn: () => load(), staleTime: 60_000, refetchOnWindowFocus: true });
  if (!user || !q.data || !q.data.owner) return null;
  const pending = q.data.pending;
  return <section className="setting-row"><div><h2>{t('ocTitle')}</h2><p>{t('ocEntryHint')}{pending !== null && <> · <strong data-testid="owner-pending-count"><bdi dir="ltr">{pending}</bdi> {t('ocPendingCount')}</strong></>}</p></div><Button asChild variant="outline"><Link to="/owner"><ShieldCheck />{t('ocOpen')}</Link></Button></section>;
}

type Tab = 'feedback' | 'roster' | 'pending' | 'invites' | 'accounts' | 'coaches' | 'history';
type Draft = { action: OwnerAction; seenState: AccountState };
const scopeText = (s: Scope, t: (k: TranslationKey) => string) => (s.teamId ? `${t(s.role)} · ${s.teamName ?? '—'}` : `${t('adult_player')}`);

export function OwnerCenter() {
  const { t, locale } = useLocale(); const client = useQueryClient(); const { user, owner, admin } = useOwnerAdmin();
  const savePlayer=useServerFn(saveTeamAction);
  const decide = useServerFn(decideAccount); const revoke = useServerFn(revokeScope); const addTeam = useServerFn(createTeam);
  const [pick,setPick]=useState<{account:string;team:string;athlete:string}|null>(null);
  const icons={roster:UsersRound,invites:MailPlus,feedback:MessagesSquare,accounts:ContactRound,coaches:UserRoundCog,pending:ClipboardList,history:History};
  const [tab, setTab] = useState<Tab>('roster'); const [query, setQuery] = useState(''); const [state, setState] = useState<AccountState | ''>('');
  const [draft, setDraft] = useState<Draft | null>(null); const [identity, setIdentity] = useState(false); const [access, setAccess] = useState(''); const [team, setTeam] = useState('');
  const [ack, setAck] = useState<string[]>([]); const [busy, setBusy] = useState(false); const guard = useRef(false); const [result, setResult] = useState<'saved' | 'failed' | 'stale' | null>(null); const [name, setName] = useState('');
  if (!user) return <p className="notice">{t('ocSignedOut')} <Button variant="link" asChild><Link to="/auth">{t('signIn')}</Link></Button></p>;
  if (owner.isPending) return <p role="status">{t('loading')}</p>;
  if (owner.isError) return <div role="alert" className="grid gap-2"><p>{t('ocLoadFailed')}</p><Button variant="outline" className="justify-self-start" onClick={() => void owner.refetch()}><RefreshCw />{t('retry')}</Button></div>;
  if (owner.data !== true) return <p className="notice" role="status">{t('ocDenied')}</p>;
  if (admin.isPending) return <p role="status">{t('loading')}</p>;
  if (admin.isError || !admin.data) return <div role="alert" className="grid gap-2"><p>{t('ocLoadFailed')}</p><Button variant="outline" className="justify-self-start" onClick={() => void admin.refetch()}><RefreshCw />{t('retry')}</Button></div>;
  const words=directory[locale];
  const readable=teamLabels(admin.data.teams,locale);
  const data={...admin.data,teams:admin.data.teams.map(tm=>({...tm,name:readable.get(tm.id)??tm.name}))};
  const personLabel=(id:string)=>displayName(data.roster,id)??(words[1]+' · '+(data.accounts.findIndex(a=>a.user_id===id)+1 || '—'));
  const owners = ownerSummary(data); const pending = pendingAccounts(data);
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));
  const open = (action: OwnerAction) => { const acc = data.accounts.find(a => a.user_id === action.userId); if (!acc) return; setDraft({ action, seenState: acc.state }); setIdentity(false); setAccess(''); setTeam(''); setAck([]); setResult(null); };
  /** Authorization changed: every cached answer of this browser session is refetched, not just the administration list. */
  const refreshAll = () => client.invalidateQueries();
  const current = (): OwnerAction | null => {
    if (!draft) return null; const a = draft.action;
    if (a.kind === 'approve') return { ...a, grant: access === '' ? null : access === 'adult_player' ? { role: 'adult_player' } : { role: access as 'trainee' | 'parent', teamId: team } };
    if (a.kind === 'approveCoach') return { ...a, teamId: team };
    return a;
  };
  const action = current(); const plan = draft && action ? planDecision(data, action, { seenState: draft.seenState, identityConfirmed: identity, confirmedCoachTeamIds: ack }) : null;
  async function confirm() {
    if (!plan?.ok || guard.current) return; guard.current = true; setBusy(true); setResult(null);
    try {
      if (plan.call === 'revoke') await revoke({ data: plan.request });
      else { const r = await decide({ data: plan.request }); if (!r.ok) { await refreshAll(); setDraft(null); setResult(r.reason === 'stale' ? 'stale' : 'failed'); return; } }
      await refreshAll(); setDraft(null); setResult('saved');
    } catch { setResult('failed'); } finally { guard.current = false; setBusy(false); }
  }
  async function create(e: FormEvent) { e.preventDefault(); if (guard.current || !name.trim()) return; guard.current = true; setBusy(true); setResult(null); try { await addTeam({ data: { name } }); setName(''); await refreshAll(); setResult('saved'); } catch { setResult('failed'); } finally { guard.current = false; setBusy(false); } }
  const Ref=({id}:{id:string})=><bdi className="break-words font-semibold">{personLabel(id)}</bdi>;
  const label = (a: OwnerAction): TranslationKey => (a.kind === 'approve' ? 'ocApprove' : a.kind === 'approveCoach' ? 'ocApproveCoach' : a.kind === 'grantCoach' ? 'ocAddCoachTeam' : a.kind === 'revoke' ? 'ocRemove' : a.state === 'rejected' ? 'ocReject' : a.state === 'suspended' ? 'ocSuspend' : 'ocBackPending');
  const teamName = (id: string | null | undefined) => data.teams.find(x => x.id === id)?.name ?? '—';
  const Confirm = () => { if (!draft || !action || !plan) return null; const a = action; const existing = scopesOf(data, a.userId); const approving = a.kind === 'approve' || a.kind === 'approveCoach';
    return <section className="notice grid gap-3" aria-label={t('ocConfirmTitle')} role="group">
      <h3 className="font-semibold">{t('ocConfirmTitle')}</h3>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{t('ocAccount')}</dt><dd className="min-w-0"><Ref id={a.userId} /> · {t(draft.seenState)}<span className="block break-all font-mono text-xs text-muted-foreground" dir="ltr">{a.userId}</span></dd>
        <dt className="text-muted-foreground">{t('ocAction')}</dt><dd>{t(label(a))}</dd>
        {a.kind === 'revoke' && <><dt className="text-muted-foreground">{t('role')}</dt><dd className="break-words">{t(a.role)} · {a.teamId ? teamName(a.teamId) : t('ocPrivate')}</dd></>}
        {!approving && <><dt className="text-muted-foreground">{t('ocEffect')}</dt><dd>{a.kind === 'revoke' ? `${t('ocEffRevoke')}${plan.backToPending ? ` ${t('ocEffRevokeLast')}` : ''}` : a.kind === 'setState' ? t(a.state === 'rejected' ? 'ocEffReject' : a.state === 'suspended' ? 'ocEffSuspend' : 'ocEffPending') : ''}</dd></>}
      </dl>
      {a.kind === 'approve' && draft.seenState !== 'suspended' && <label className="grid gap-1 text-sm">{t('ocAccessChoice')}<select className="admin-select" value={access} onChange={e => { setAccess(e.target.value); setTeam(''); }}><option value="">{existing.length ? t('ocKeepAccess') : t('ocChooseAccess')}</option>{(['adult_player', 'trainee', 'parent'] as const).map(r => <option key={r} value={r}>{t(r)}</option>)}</select></label>}
      {(a.kind === 'approveCoach' || (a.kind === 'approve' && (access === 'trainee' || access === 'parent'))) && <label className="grid gap-1 text-sm">{t('ocTeam')}<select className="admin-select" value={team} onChange={e => { setTeam(e.target.value); setAck(x => x.filter(id => existing.some(s => s.role === 'coach' && s.teamId === id))); }}><option value="">{t('chooseTeam')}</option>{data.teams.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      {approving && <div className="grid gap-1 text-sm" data-testid="owner-effect"><p className="font-semibold">{t('ocWillActivate')}</p>
        {!plan.activeAfter.length ? <p>{t('ocNothingActive')}</p> : <ul className="grid gap-1">{plan.activeAfter.map(s => <li key={`${s.role}${s.teamId}`} className="break-words">{scopeText(s, t)}{s.role === 'coach' ? ` — ${t(plan.coachTeams.find(c => c.teamId === s.teamId)?.existing ? 'ocCoachExisting' : 'ocCoachNew')}` : ''}</li>)}</ul>}
        {!plan.coachTeams.length && <p>{t('ocNoCoaching')}</p>}
        <p className="font-semibold">{a.kind === 'approveCoach' ? t('ocSumApproveCoach').replace('{team}', teamName(a.teamId)) : t(draft.seenState === 'pending' ? 'ocSumApprove' : 'ocSumReactivate')}</p></div>}
      {approving && plan.coachTeams.map(c => <label key={c.teamId} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0" checked={ack.includes(c.teamId)} onChange={e => setAck(x => (e.target.checked ? [...x, c.teamId] : x.filter(id => id !== c.teamId)))} /><span className="min-w-0 break-words">{t('ocAckCoach').replace('{team}', c.teamName ?? '—')}</span></label>)}
      {approving && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0" checked={identity} onChange={e => setIdentity(e.target.checked)} /><span>{t('ocIdentity')}</span></label>}
      {!plan.ok && <p className="text-sm text-muted-foreground" data-testid="owner-why">{t(`ocWhy_${plan.reason}` as TranslationKey)}</p>}
      {result === 'failed' && <p role="alert" className="auth-error">{t('ocFailed')}</p>}
      <div className="flex flex-wrap gap-2"><Button className="min-h-11" disabled={busy || !plan.ok} onClick={() => void confirm()}>{t('ocConfirm')}</Button><Button className="min-h-11" variant="ghost" disabled={busy} onClick={() => { setDraft(null); setResult(null); }}>{t('ocCancel')}</Button></div>
    </section>; };
  const isOpen = (id: string) => draft?.action.userId === id;
  const Account = ({ a }: { a: Admin['accounts'][number] }) => { const scopes = scopesOf(data, a.user_id);
    return <article className="nt-owner-account grid gap-2" aria-label={personLabel(a.user_id)}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><Ref id={a.user_id} /><p className="text-xs text-muted-foreground">{t('ocJoined')}: {date(a.created_at)}</p></div><span className="nt-owner-state shrink-0 rounded-full border border-border px-2 py-1 text-xs" data-state={a.state}>{t(a.state)}</span></div>
      <details className="text-xs"><summary className="cursor-pointer text-muted-foreground">{t('ocFullId')}</summary><bdi dir="ltr" className="break-all font-mono">{a.user_id}</bdi></details>
      <ul className="grid gap-1 text-sm" aria-label={t('ocAccess')}>{!scopes.length ? <li className="text-muted-foreground">{t('ocNoAccess')}</li> : scopes.map(s => <li key={`${s.role}${s.teamId}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><span className="min-w-0 break-words">{scopeText(s, t)}</span><Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'revoke', userId: a.user_id, role: s.role, teamId: s.teamId })}>{t('ocRemove')}</Button></li>)}</ul>
      <div className="flex flex-wrap gap-2">
        {a.state === 'suspended' && <Button size="sm" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'approve', userId: a.user_id, grant: null })}>{t('ocApprove')}</Button>}
        {a.state === 'approved' && <Button size="sm" variant="outline" className="min-h-11" disabled={busy || !COACH_GRANT_ENFORCED} title={t('ocWhy_grantDisabled')} onClick={() => open({ kind: 'grantCoach', userId: a.user_id, teamId: '' })}>{t('ocAddCoachTeam')}</Button>}
        {a.state === 'pending' && <Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'setState', userId: a.user_id, state: 'rejected' })}>{t('ocReject')}</Button>}
        {a.state === 'approved' && <Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'setState', userId: a.user_id, state: 'suspended' })}>{t('ocSuspend')}</Button>}
        {(a.state === 'rejected' || a.state === 'suspended') && <Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'setState', userId: a.user_id, state: 'pending' })}>{t('ocBackPending')}</Button>}
      </div>
      {isOpen(a.user_id) && Confirm()}
    </article>; };
  const list = tab === 'pending' ? pending : filterAccounts(data, { query, state });
  return <section className="nt-owner-center grid grid-cols-[minmax(0,1fr)] gap-4" aria-labelledby="oc-title">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><h2 id="oc-title" className="text-xl font-semibold">{t('ocTitle')}</h2><Button variant="ghost" size="icon" aria-label={t('refresh')} onClick={() => void refreshAll()}><RefreshCw /></Button>
      {data.roster && <ClubStats locale={locale} teams={data.teams.length} rows={data.roster}/>}</div>
    {owners.warn && <p role="alert" className="notice grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-sm"><TriangleAlert className="size-5 shrink-0" aria-hidden /><span>{t('ocOwnersWarn').replace('{n}', String(owners.count))}</span></p>}
    <p className="text-xs text-muted-foreground">{words[15]}</p>
    <div role="tablist" aria-label={t('ocTitle')} className="nt-owner-tabs min-w-0">{(['roster','invites','feedback','accounts','coaches','pending','history'] as const).map(k => {const Icon=icons[k];return <Button key={k} role="tab" data-page={k} aria-selected={tab === k} className="min-h-11" variant={tab === k ? 'default' : 'outline'} onClick={() => { setPick(null);setTab(k); setDraft(null); setResult(null); }}><Icon aria-hidden/><span>{k==='feedback'?feedbackCopy[locale].manage:k==='roster'?words[0]:k==='pending'?words[14]:t(({ pending: 'ocTabPending', invites: 'ocTabInvites', accounts: 'ocTabAccounts', coaches: 'ocTabCoaches', history: 'ocTabHistory' } as const)[k])}{k === 'pending' && <bdi dir="ltr" className="tabular-nums"> ({pending.length})</bdi>}</span></Button>})}</div>
    {result === 'saved' && <p role="status" className="auth-feedback">{t('ocSaved')}</p>}
    {result === 'failed' && !draft && <p role="alert" className="auth-error">{t('ocFailed')}</p>}
    {result === 'stale' && <p role="alert" className="auth-error">{t('ocStaleServer')}</p>}
    {tab==='feedback' && <FeedbackBoard key={user.id} owner/>}
    {tab==='roster' && <OwnerRoster key={user.id} locale={locale} teams={data.teams} rows={data.roster??[]} invite={(team,athlete)=>{
      setPick({account:user.id,team,athlete});setTab('invites');setDraft(null);setResult(null);
      requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.nt-owner-tabs [data-page=invites]')?.focus());
    }} save={async (teamId,name)=>{
      await savePlayer({data:{kind:'athlete',teamId,name,ageGroup:'minor',grade:null}});
      await refreshAll();
    }}/>}
    {tab === 'accounts' && <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="grid min-w-0 gap-1 text-sm">{words[7]}<Input value={query} onChange={e => setQuery(e.target.value)} /></label><label className="grid gap-1 text-sm">{t('ocFilterState')}<select className="admin-select" value={state} onChange={e => setState(e.target.value as AccountState | '')}><option value="">{t('ocAll')}</option>{(['pending', 'approved', 'rejected', 'suspended'] as const).map(s => <option key={s} value={s}>{t(s)}</option>)}</select></label></div>}
    {tab === 'accounts' && <p className="text-xs text-muted-foreground" data-testid="owner-counts">{(['pending', 'approved', 'rejected', 'suspended'] as const).map(k => `${t(k)}: ${stateCounts(data)[k]}`).join(' · ')}</p>}
    {(tab === 'pending' || tab === 'accounts') && (!list.length ? <p className="text-sm text-muted-foreground">{t(tab === 'pending' ? 'ocNoPending' : 'ocNoAccounts')}</p> : <div>{list.map(a => <Account key={a.user_id} a={a} />)}</div>)}
    {tab === 'coaches' && <div className="grid gap-4">
      {!COACH_GRANT_ENFORCED && <p className="notice text-sm">{t('ocGrantDisabled')}</p>}
      <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={e => void create(e)}><label className="grid min-w-0 gap-1 text-sm">{t('teamName')}<Input value={name} maxLength={100} onChange={e => setName(e.target.value)} /></label><Button type="submit" className="min-h-11" disabled={busy || !name.trim()}><Plus />{t('createTeam')}</Button></form>
      {!data.teams.length ? <p className="text-sm text-muted-foreground">{t('ocNoTeams')}</p> : coachesByTeam(data).map(({ team: tm, coaches }) => <section key={tm.id} className="grid gap-1 border-b border-border pb-3" aria-label={tm.name}><h3 className="break-words font-semibold">{tm.name}</h3>
        {!coaches.length ? <p className="text-sm text-muted-foreground">{t('ocNoCoaches')}</p> : <ul className="grid gap-1">{coaches.map(id => <li key={id} className="grid gap-2"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm"><span><Ref id={id} /> · {t(data.accounts.find(x => x.user_id === id)?.state ?? 'pending')}</span><Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => open({ kind: 'revoke', userId: id, role: 'coach', teamId: tm.id })}>{t('ocRemove')}</Button></div>{isOpen(id) && draft?.action.kind === 'revoke' && draft.action.teamId === tm.id && Confirm()}</li>)}</ul>}</section>)}
    </div>}
    {tab === 'invites' && <><OwnerInvites key={user.id} data={data} initial={pick?.account===user.id?pick:null}/><ActivationStatus /></>}
    {tab === 'history' && (!data.events.length ? <p className="text-sm text-muted-foreground">{t('ocNoHistory')}</p> : <ul className="grid gap-2">{historyLines(data).map(h => <li key={h.id} className="border-b border-border pb-2 text-sm"><span className="text-muted-foreground">{new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(h.at))}</span> · <bdi>{personLabel(data.events.find(e=>e.id===h.id)?.user_id??'')}</bdi> · {h.kind === 'team' ? t('ocHistTeam') : h.kind === 'revoke' ? t('ocHistRevoke') : h.kind === 'state' && h.state ? t(h.state) : t('ocHistOther')}{h.role ? ` · ${t(h.role)}` : ''}{h.teamName ? ` · ${h.teamName}` : ''}</li>)}</ul>)}
  </section>;
}

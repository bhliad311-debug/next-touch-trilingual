import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Copy, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { decideInvitation, getInvitations, issueInvitation, revokeInvitation } from '@/lib/next-touch/invite.functions';
import { DEFAULT_EXPIRY_HOURS, EXPIRY_HOURS, INVITE_ROLES, approvalLocked, canRevoke, inviteStatus, openRequests, planInviteDecision, type Invitation, type InviteRole } from '@/lib/next-touch/invite-model';
import { LEGAL_STATUS } from '@/lib/next-touch/legal-model';
import { shortRef, type Admin } from '@/lib/next-touch/owner-model';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';

const copy = {
  he: { notReady: 'ההזמנות עדיין לא פעילות: האחסון שלהן לא הותקן בשרת ולא אומת. הטופס מוצג לקריאה בלבד, ושום קוד לא נוצר.', intro: 'קוד אחד לאדם אחד. הקוד רק פותח בקשה: החשבון נשאר בהמתנה עד להחלטה שלך כאן. הזמנה לא מעניקה הרשאת אימון, ולא מקשרת הורה לילד.', team: 'קבוצה', role: 'תפקיד מיועד', expiry: 'תוקף', hours: '{n} שעות', week: '7 ימים', create: 'יצירת קוד', created: 'קוד חדש', once: 'הקוד מוצג כאן פעם אחת בלבד ולא נשלח לאף אחד. מסרו אותו בעצמכם לאדם אחד, ואחרי הסגירה אי אפשר לראות אותו שוב.', copyCode: 'העתקת הקוד', copied: 'הועתק', copyFailed: 'ההעתקה נכשלה. אפשר לסמן את הקוד ולהעתיק ידנית.', close: 'סגירה', requests: 'בקשות עם קוד', noRequests: 'אין בקשות שממתינות להחלטה.', invitation: 'הזמנה', account: 'חשבון', identity: 'אימתתי מחוץ לאפליקציה שהחשבון הזה שייך לאדם שקיבל ממני את ההזמנה', approve: 'אישור הבקשה', decline: 'דחיית הבקשה', locked: 'אישור דרך הזמנה נעול עד שיאושרו נוסחי התנאים והפרטיות ותהיה אפשרות לאכוף הסכמת הורה. אפשר לדחות את הבקשה.', parentNote: 'אישור תפקיד הורה לא מקשר אותו לילד ולא חושף מידע על ילדים. קישור משפחתי נעשה בנפרד.', lapsed: 'תוקף הקוד פג לפני ההחלטה. אפשר רק לדחות, ולהנפיק הזמנה חדשה.', all: 'כל ההזמנות', none: 'עדיין לא נוצרו הזמנות.', expires: 'בתוקף עד', revoke: 'ביטול ההזמנה', confirmRevoke: 'לבטל את ההזמנה? בקשה שממתינה עליה תתבטל.', yes: 'כן, לבטל', no: 'לא', saved: 'נשמר.', failed: 'הפעולה לא נשמרה. דבר לא השתנה.', stale: 'המצב השתנה מאז שהמסך נטען. הרשימה רועננה; בדקו שוב.', loadFailed: 'טעינת ההזמנות נכשלה.', retry: 'ניסיון נוסף', status: { issued: 'ממתינה לשימוש', expired: 'פג תוקף', revoked: 'בוטלה', claimed: 'ממתינה להחלטה', resolved: 'טופלה' }, resolution: { approved: 'אושרה', declined: 'נדחתה', superseded: 'נסגרה' } },
  en: { notReady: 'Invitations are not active yet: their storage is not installed on the server and has not been verified. The form is shown read-only and no code is created.', intro: 'One code for one person. A code only opens a request: the account stays pending until you decide here. An invitation never grants coaching and never links a parent to a child.', team: 'Team', role: 'Intended role', expiry: 'Valid for', hours: '{n} hours', week: '7 days', create: 'Create code', created: 'New code', once: 'This code is shown once and is not sent to anyone. Give it to one person yourself; after closing it cannot be seen again.', copyCode: 'Copy code', copied: 'Copied', copyFailed: 'Copy failed. Select the code and copy it manually.', close: 'Close', requests: 'Requests with a code', noRequests: 'No requests are waiting for a decision.', invitation: 'Invitation', account: 'Account', identity: 'I confirmed outside the app that this account belongs to the person I gave the invitation to', approve: 'Approve request', decline: 'Decline request', locked: 'Approval through an invitation is locked until the terms and privacy wording are approved and guardian consent can be enforced. The request can be declined.', parentNote: 'Approving a parent role does not link them to a child and reveals nothing about children. Family linking is done separately.', lapsed: 'The code expired before a decision. It can only be declined; issue a new invitation.', all: 'All invitations', none: 'No invitations yet.', expires: 'Valid until', revoke: 'Revoke invitation', confirmRevoke: 'Revoke this invitation? A request waiting on it is cancelled.', yes: 'Yes, revoke', no: 'No', saved: 'Saved.', failed: 'Not saved. Nothing changed.', stale: 'Something changed since this screen loaded. The list was refreshed; check again.', loadFailed: 'Invitations could not be loaded.', retry: 'Try again', status: { issued: 'Not used yet', expired: 'Expired', revoked: 'Revoked', claimed: 'Waiting for a decision', resolved: 'Resolved' }, resolution: { approved: 'Approved', declined: 'Declined', superseded: 'Closed' } },
  ru: { notReady: 'Приглашения пока не работают: их хранилище не установлено на сервере и не проверено. Форма показана только для чтения, коды не создаются.', intro: 'Один код для одного человека. Код только создаёт заявку: аккаунт ждёт вашего решения здесь. Приглашение не даёт тренерских прав и не связывает родителя с ребёнком.', team: 'Команда', role: 'Роль', expiry: 'Срок действия', hours: '{n} ч', week: '7 дней', create: 'Создать код', created: 'Новый код', once: 'Код показывается один раз и никому не отправляется. Передайте его одному человеку сами; после закрытия увидеть его нельзя.', copyCode: 'Скопировать код', copied: 'Скопировано', copyFailed: 'Не удалось скопировать. Выделите код и скопируйте вручную.', close: 'Закрыть', requests: 'Заявки с кодом', noRequests: 'Заявок, ожидающих решения, нет.', invitation: 'Приглашение', account: 'Аккаунт', identity: 'Я проверил(а) вне приложения, что этот аккаунт принадлежит человеку, которому я дал(а) приглашение', approve: 'Одобрить заявку', decline: 'Отклонить заявку', locked: 'Одобрение по приглашению закрыто, пока не утверждены тексты условий и конфиденциальности и нельзя проверить согласие родителей. Заявку можно отклонить.', parentNote: 'Одобрение роли родителя не связывает его с ребёнком и не открывает данные детей. Семейная связь оформляется отдельно.', lapsed: 'Код истёк до решения. Заявку можно только отклонить и выдать новое приглашение.', all: 'Все приглашения', none: 'Приглашений пока нет.', expires: 'Действует до', revoke: 'Отозвать', confirmRevoke: 'Отозвать приглашение? Ожидающая заявка будет отменена.', yes: 'Да, отозвать', no: 'Нет', saved: 'Сохранено.', failed: 'Не сохранено. Ничего не изменилось.', stale: 'Данные изменились после загрузки экрана. Список обновлён; проверьте ещё раз.', loadFailed: 'Не удалось загрузить приглашения.', retry: 'Повторить', status: { issued: 'Ещё не использовано', expired: 'Истекло', revoked: 'Отозвано', claimed: 'Ждёт решения', resolved: 'Обработано' }, resolution: { approved: 'Одобрена', declined: 'Отклонена', superseded: 'Закрыта' } },
} as const;

/** The Invitations tab of the Owner center. Rendered only inside the owner-verified Owner center, and every action is checked again on the server. */
export function OwnerInvites({ data }: { data: Admin }) {
  const { locale, t } = useLocale(); const c = copy[locale]; const { user } = useAuth(); const client = useQueryClient();
  const load = useServerFn(getInvitations); const issue = useServerFn(issueInvitation); const revoke = useServerFn(revokeInvitation); const decide = useServerFn(decideInvitation);
  const q = useQuery({ queryKey: ['owner-invitations', user?.id], enabled: Boolean(user), queryFn: () => load(), refetchInterval: 15000 });
  const [team, setTeam] = useState(''); const [role, setRole] = useState<InviteRole>('trainee'); const [hours, setHours] = useState<number>(DEFAULT_EXPIRY_HOURS);
  // The plaintext code exists only here, until this panel is closed or the tab is left.
  const [issued, setIssued] = useState<{ code: string; ref: string } | null>(null); const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false); const guard = useRef(false); const [note, setNote] = useState<'saved' | 'failed' | 'stale' | null>(null);
  const [confirmed, setConfirmed] = useState<string[]>([]); const [revoking, setRevoking] = useState<string | null>(null);
  if (q.isPending) return <p role="status">{t('loading')}</p>;
  if (q.isError || !q.data) return <div role="alert" className="grid gap-2"><p>{c.loadFailed}</p><Button variant="outline" className="min-h-11 justify-self-start" onClick={() => void q.refetch()}><RefreshCw />{c.retry}</Button></div>;
  const ready = q.data.ready; const list: Invitation[] = q.data.ready ? q.data.invitations : []; const now = q.data.ready ? Date.parse(q.data.serverNow) : 0;
  const teamName = (id: string) => data.teams.find(x => x.id === id)?.name ?? '—';
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  const refresh = () => client.invalidateQueries();
  async function act(run: () => Promise<{ ok: true } | { ok: false; reason: string }>) {
    if (guard.current) return; guard.current = true; setBusy(true); setNote(null);
    try { const r = await run(); await refresh(); setNote(r.ok ? 'saved' : r.reason === 'stale' ? 'stale' : 'failed'); } catch { setNote('failed'); } finally { guard.current = false; setBusy(false); }
  }
  async function create(e: FormEvent) {
    e.preventDefault(); if (guard.current || !ready || !team) return; guard.current = true; setBusy(true); setNote(null); setIssued(null); setCopied(null);
    try { const r = await issue({ data: { teamId: team, role, hours: hours as 24 | 48 | 72 | 168 } }); if (r.ok) setIssued({ code: r.code, ref: r.ref }); else setNote('failed'); await client.invalidateQueries({ queryKey: ['owner-invitations'] }); } catch { setNote('failed'); } finally { guard.current = false; setBusy(false); }
  }
  async function copyCode() { if (!issued) return; try { await navigator.clipboard.writeText(issued.code); setCopied('yes'); } catch { setCopied('failed'); } }
  const Ref = ({ value }: { value: string }) => <bdi dir="ltr" className="font-mono font-semibold">{value}</bdi>;
  const requests = openRequests(list); const locked = approvalLocked(LEGAL_STATUS);
  return <div className="grid gap-5" data-testid="owner-invites">
    {!ready && <p className="notice text-sm" role="status" data-testid="invites-not-ready">{c.notReady}</p>}
    <p className="text-sm text-muted-foreground">{c.intro}</p>
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => void create(e)} aria-label={c.create}>
      <label className="grid min-w-0 gap-1 text-sm sm:col-span-2">{c.team}<select className="admin-select min-h-11" disabled={!ready || busy} value={team} onChange={e => setTeam(e.target.value)}><option value="">{t('chooseTeam')}</option>{data.teams.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.role}<select className="admin-select min-h-11" disabled={!ready || busy} value={role} onChange={e => setRole(e.target.value as InviteRole)}>{INVITE_ROLES.map(r => <option key={r} value={r}>{t(r)}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.expiry}<select className="admin-select min-h-11" disabled={!ready || busy} value={hours} onChange={e => setHours(Number(e.target.value))}>{EXPIRY_HOURS.map(h => <option key={h} value={h}>{h === 168 ? c.week : c.hours.replace('{n}', String(h))}</option>)}</select></label>
      <Button type="submit" className="min-h-11 justify-self-start" disabled={!ready || busy || !team}>{c.create}</Button>
    </form>
    {issued && <section className="notice grid gap-3" aria-label={c.created} data-testid="issued-code">
      <h3 className="font-semibold">{c.created} · <Ref value={issued.ref} /></h3>
      <p className="text-center"><bdi dir="ltr" className="select-all break-all font-mono text-2xl font-bold tracking-[0.1em]" data-testid="code">{issued.code}</bdi></p>
      <p className="text-sm">{c.once}</p>
      <div className="flex flex-wrap items-center gap-2"><Button className="min-h-11" onClick={() => void copyCode()}><Copy />{c.copyCode}</Button><Button className="min-h-11" variant="ghost" onClick={() => { setIssued(null); setCopied(null); }}>{c.close}</Button>
        {copied && <span role="status" className="text-sm">{copied === 'yes' ? c.copied : c.copyFailed}</span>}</div>
    </section>}
    {note && <p role={note === 'saved' ? 'status' : 'alert'} className={note === 'saved' ? 'auth-feedback' : 'auth-error'}>{c[note]}</p>}
    <section className="grid gap-2" aria-label={c.requests}><h3 className="font-semibold">{c.requests}</h3>
      {!requests.length ? <p className="text-sm text-muted-foreground">{c.noRequests}</p> : requests.map(inv => {
        const user = inv.claimed_by as string; const ticked = confirmed.includes(inv.id); const lapsed = inviteStatus(inv, now) !== 'claimed';
        const plan = (decision: 'approve' | 'decline') => planInviteDecision({ admin: data, invitation: inv, decision, now, identityConfirmed: ticked, legal: LEGAL_STATUS });
        const approve = plan('approve'); const decline = plan('decline');
        return <article key={inv.id} className="grid gap-2 border-b border-border py-3" aria-label={`${c.invitation} ${inv.ref}`}>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{c.invitation}</dt><dd><Ref value={inv.ref} /></dd>
            <dt className="text-muted-foreground">{c.account}</dt><dd><Ref value={shortRef(user)} /> · {t(data.accounts.find(a => a.user_id === user)?.state ?? 'pending')}</dd>
            <dt className="text-muted-foreground">{c.team}</dt><dd className="break-words">{teamName(inv.team_id)}</dd>
            <dt className="text-muted-foreground">{c.role}</dt><dd>{t(inv.role)}</dd>
            <dt className="text-muted-foreground">{c.expires}</dt><dd>{date(inv.expires_at)}</dd>
          </dl>
          {inv.role === 'parent' && <p className="text-sm text-muted-foreground">{c.parentNote}</p>}
          {lapsed ? <p className="text-sm" role="status">{c.lapsed}</p> : locked && <p className="text-sm" data-testid="approval-locked">{c.locked}</p>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0" checked={ticked} onChange={e => setConfirmed(x => (e.target.checked ? [...x, inv.id] : x.filter(id => id !== inv.id)))} /><span>{c.identity}</span></label>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" disabled={busy || !approve.ok} onClick={() => { if (approve.ok) void act(() => decide({ data: approve.request })); }}>{c.approve}</Button>
            <Button className="min-h-11" variant="outline" disabled={busy || !decline.ok} onClick={() => { if (decline.ok) void act(() => decide({ data: decline.request })); }}>{c.decline}</Button>
          </div>
        </article>; })}
    </section>
    <section className="grid gap-2" aria-label={c.all}><h3 className="font-semibold">{c.all}</h3>
      {!list.length ? <p className="text-sm text-muted-foreground">{c.none}</p> : <ul className="grid gap-2">{list.map(inv => { const status = inviteStatus(inv, now);
        return <li key={inv.id} className="grid gap-2 border-b border-border pb-2 text-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><span className="min-w-0 break-words"><Ref value={inv.ref} /> · {teamName(inv.team_id)} · {t(inv.role)}</span><span className="shrink-0 rounded-md border border-border px-2 py-1 text-xs" data-status={status}>{status === 'resolved' && inv.resolution ? c.resolution[inv.resolution] : c.status[status]}</span></div>
          <span className="text-xs text-muted-foreground">{c.expires}: {date(inv.expires_at)}</span>
          {canRevoke(inv) && (revoking === inv.id ? <div className="flex flex-wrap items-center gap-2" role="group" aria-label={c.confirmRevoke}><span>{c.confirmRevoke}</span><Button size="sm" className="min-h-11" disabled={busy} onClick={() => { setRevoking(null); void act(() => revoke({ data: { invitationId: inv.id } })); }}>{c.yes}</Button><Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => setRevoking(null)}>{c.no}</Button></div>
            : <Button size="sm" variant="ghost" className="min-h-11 justify-self-start" disabled={busy || !ready} onClick={() => setRevoking(inv.id)}>{c.revoke}</Button>)}
        </li>; })}</ul>}
    </section>
  </div>;
}

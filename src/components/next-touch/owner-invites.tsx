import {club,RequestIndex,SectionTitle} from './club';
import {privateInviteText} from '@/lib/next-touch/invite-handoff';
import {entryText,recipientEmail} from '@/lib/next-touch/private-entry';
import {directory,displayName} from '@/lib/next-touch/owner-directory';
import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Copy, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { decideInvitation, getInvitations, issueInvitation, revokeInvitation, verifyEligibility } from '@/lib/next-touch/invite.functions';
import { DEFAULT_EXPIRY_HOURS, EXPIRY_HOURS, INVITE_ROLES, approvalLocked, canRevoke, inviteStatus, openRequests, planInviteDecision, type Invitation, type InviteRole } from '@/lib/next-touch/invite-model';
import { BANDS, EVIDENCE_MAX, nextActor, rosterFor } from '@/lib/next-touch/family-access-model';
import { LEGAL_STATUS } from '@/lib/next-touch/legal-model';
import { type Admin } from '@/lib/next-touch/owner-model';
import { useAuth } from './auth-provider';
import { familyCopy } from './family-next';
import { useLocale } from './locale-provider';

const coachCopy = {
  he: {player:'שחקן · נוער או בוגר', title:'הזמנה לעוזר מאמן', effect:'האישור יפתח את החשבון ויעניק הרשאת מאמן בקבוצה שנבחרה בלבד. הוא לא מעניק הרשאת בעלים או הזמנת משתמשים.', evidence:'איך אימתת את הזהות, הבגירות והשיוך לצוות', confirm:'בדקתי את כתובת המייל ואת הקבוצה. האדם בגיר ומצטרף לצוות כמאמן.'},
  en: {player:'Player · youth or adult', title:'Assistant coach invitation', effect:'Approval opens the account and grants coaching for the named team only. It grants no ownership or permission to invite users.', evidence:'How you verified identity, adulthood and staff assignment', confirm:'I checked the email and team. This adult is joining the coaching staff.'},
  ru: {player:'Игрок · юный или взрослый', title:'Приглашение помощника тренера', effect:'Одобрение откроет аккаунт и даст права тренера только в выбранной команде. Прав владельца и приглашения пользователей не будет.', evidence:'Как проверены личность, совершеннолетие и назначение', confirm:'Почта и команда проверены. Совершеннолетний человек входит в тренерский штаб.'},
} as const;

/** The owner's own statement about one roster athlete's age band. Verified outside the app; no birth date is entered or kept. */
const bandCopy = {
  he: { title: 'טווח גיל שאימתת בעצמך, מחוץ לאפליקציה', hint: 'לא נשמר תאריך לידה. בלי טווח מאומת שתואם את הסגל, אי אפשר לאשר.', minor_10_17: 'אימתתי: גיל 10–17', adult: 'אימתתי: 18 ומעלה', not_eligible: 'התנאים אינם מתקיימים', current: 'נרשם כעת' },
  en: { title: 'Age band you verified yourself, outside the app', hint: 'No date of birth is kept. Without a verified band that matches the roster, approval is not possible.', minor_10_17: 'Verified: aged 10–17', adult: 'Verified: 18 or over', not_eligible: 'Not eligible', current: 'Recorded now' },
  ru: { title: 'Возрастная группа, которую вы проверили сами, вне приложения', hint: 'Дата рождения не хранится. Без проверенной группы, совпадающей с составом, одобрить нельзя.', minor_10_17: 'Проверено: 10–17 лет', adult: 'Проверено: 18 и старше', not_eligible: 'Не подходит', current: 'Сейчас записано' },
} as const;
const copy = {
  he: { notReady: 'מסד ההזמנות הותקן. ההזמנות ממתינות להשלמת המסמכים ולבדיקת הפעלה. עדיין לא נשלח מייל ולא נוצר קוד.', intro: 'קוד אחד לאדם אחד. הקוד רק פותח בקשה: החשבון נשאר בהמתנה עד להחלטה שלך כאן. כל הזמנה נוגעת לשחקן אחד מהסגל. הזמנה לא מעניקה הרשאת אימון, וקוד אינו הוכחה לקשר משפחתי.', child: 'שחקן מהסגל', chooseChild: 'בחירה מהסגל', childHint: { parent: 'הילד שלגביו נוצרת הזמנה להורה. רק קטינים מהסגל של הקבוצה.', trainee: 'השחקן שהקוד מיועד לו. רק שחקנים שעדיין אין להם חשבון מקושר.' }, noRoster: 'אין בסגל של הקבוצה שחקן מתאים. מוסיפים קודם לסגל.', missing: 'מה חסר', evidence: 'איך אימתת שהמוזמן הוא הורה של הילד (מחוץ לאפליקציה)', evidenceHint: 'חובה, 5 עד 500 תווים. נשמר ביומן הצוות ולא מוצג להורה. קוד הזמנה אינו הוכחה לקשר משפחתי.', blocked: 'אי אפשר לאשר עדיין: יש תנאי שלא התקיים. אפשר לדחות.', team: 'קבוצה', role: 'תפקיד מיועד', expiry: 'תוקף', hours: '{n} שעות', week: '7 ימים', create: 'יצירת קוד', created: 'קוד חדש', once: 'הקוד מוצג כאן פעם אחת בלבד ולא נשלח לאף אחד. מסרו אותו בעצמכם לאדם אחד, ואחרי הסגירה אי אפשר לראות אותו שוב.', copyCode: 'העתקת הקוד', copied: 'הועתק', copyFailed: 'ההעתקה נכשלה. אפשר לסמן את הקוד ולהעתיק ידנית.', close: 'סגירה', requests: 'בקשות עם קוד', noRequests: 'אין בקשות שממתינות להחלטה.', invitation: 'הזמנה', account: 'חשבון', identity: 'אימתתי מחוץ לאפליקציה שהחשבון הזה שייך לאדם שקיבל ממני את ההזמנה', approve: 'אישור הבקשה', decline: 'דחיית הבקשה', locked: 'אישור דרך הזמנה נעול עד שיאושרו נוסחי התנאים והפרטיות ותהיה אפשרות לאכוף הסכמת הורה. אפשר לדחות את הבקשה.', parentNote: 'אישור יקשר את ההורה לילד הזה בלבד, על סמך האימות שלך. ההורה יראה רק את הילד המקושר ויתבקש להחליט על כל הרשאה בנפרד. החשבון של הילד נפתח רק אחרי זה, בהחלטה נפרדת שלך.', lapsed: 'תוקף הקוד פג לפני ההחלטה. אפשר רק לדחות, ולהנפיק הזמנה חדשה.', all: 'כל ההזמנות', none: 'עדיין לא נוצרו הזמנות.', expires: 'בתוקף עד', revoke: 'ביטול ההזמנה', confirmRevoke: 'לבטל את ההזמנה? בקשה שממתינה עליה תתבטל.', yes: 'כן, לבטל', no: 'לא', saved: 'נשמר.', failed: 'הפעולה לא נשמרה. דבר לא השתנה.', stale: 'המצב השתנה מאז שהמסך נטען. הרשימה רועננה; בדקו שוב.', loadFailed: 'טעינת ההזמנות נכשלה.', retry: 'ניסיון נוסף', status: { issued: 'ממתינה לשימוש', expired: 'פג תוקף', revoked: 'בוטלה', claimed: 'ממתינה להחלטה', resolved: 'טופלה' }, resolution: { approved: 'אושרה', declined: 'נדחתה', superseded: 'נסגרה' } },
  en: { notReady: 'The invitation database is installed. Invitations are waiting for completed notices and activation checks. No email or code has been issued.', intro: 'One code for one person. A code only opens a request: the account stays pending until you decide here. Every invitation is about one athlete on the roster. An invitation never grants coaching, and a code is not proof of a family relationship.', child: 'Roster athlete', chooseChild: 'Choose from the roster', childHint: { parent: 'The child this parent is invited for. Minors on this team’s roster only.', trainee: 'The player this code is for. Only athletes with no linked account yet.' }, noRoster: 'No suitable athlete on this team’s roster. Add them to the roster first.', missing: 'What is missing', evidence: 'How you verified this is the child’s parent (outside the app)', evidenceHint: 'Required, 5 to 500 characters. Kept in the staff record and not shown to the parent. An invitation code is not proof of a family relationship.', blocked: 'Cannot be approved yet: a condition is not met. The request can be declined.', team: 'Team', role: 'Intended role', expiry: 'Valid for', hours: '{n} hours', week: '7 days', create: 'Create code', created: 'New code', once: 'This code is shown once and is not sent to anyone. Give it to one person yourself; after closing it cannot be seen again.', copyCode: 'Copy code', copied: 'Copied', copyFailed: 'Copy failed. Select the code and copy it manually.', close: 'Close', requests: 'Requests with a code', noRequests: 'No requests are waiting for a decision.', invitation: 'Invitation', account: 'Account', identity: 'I confirmed outside the app that this account belongs to the person I gave the invitation to', approve: 'Approve request', decline: 'Decline request', locked: 'Approval through an invitation is locked until the terms and privacy wording are approved and guardian consent can be enforced. The request can be declined.', parentNote: 'Approving links this parent to this child only, on the strength of your verification. The parent sees only their own child and is asked to decide each permission separately. The child’s account opens only after that, by a separate decision of yours.', lapsed: 'The code expired before a decision. It can only be declined; issue a new invitation.', all: 'All invitations', none: 'No invitations yet.', expires: 'Valid until', revoke: 'Revoke invitation', confirmRevoke: 'Revoke this invitation? A request waiting on it is cancelled.', yes: 'Yes, revoke', no: 'No', saved: 'Saved.', failed: 'Not saved. Nothing changed.', stale: 'Something changed since this screen loaded. The list was refreshed; check again.', loadFailed: 'Invitations could not be loaded.', retry: 'Try again', status: { issued: 'Not used yet', expired: 'Expired', revoked: 'Revoked', claimed: 'Waiting for a decision', resolved: 'Resolved' }, resolution: { approved: 'Approved', declined: 'Declined', superseded: 'Closed' } },
  ru: { notReady: 'База приглашений установлена. Для запуска нужны готовые документы и проверка активации. Письмо ещё не отправлено, код не создан.', intro: 'Один код для одного человека. Код только создаёт заявку: аккаунт ждёт вашего решения здесь. Каждое приглашение относится к одному игроку из состава. Приглашение не даёт тренерских прав, а код не доказывает родство.', child: 'Игрок из состава', chooseChild: 'Выбрать из состава', childHint: { parent: 'Ребёнок, для которого приглашён родитель. Только несовершеннолетние из состава этой команды.', trainee: 'Игрок, которому предназначен код. Только те, у кого ещё нет привязанного аккаунта.' }, noRoster: 'В составе команды нет подходящего игрока. Сначала добавьте его в состав.', missing: 'Чего не хватает', evidence: 'Как вы проверили, что это родитель ребёнка (вне приложения)', evidenceHint: 'Обязательно, от 5 до 500 символов. Хранится в записях тренеров и не показывается родителю. Код приглашения не доказывает родство.', blocked: 'Пока нельзя одобрить: не выполнено условие. Заявку можно отклонить.', team: 'Команда', role: 'Роль', expiry: 'Срок действия', hours: '{n} ч', week: '7 дней', create: 'Создать код', created: 'Новый код', once: 'Код показывается один раз и никому не отправляется. Передайте его одному человеку сами; после закрытия увидеть его нельзя.', copyCode: 'Скопировать код', copied: 'Скопировано', copyFailed: 'Не удалось скопировать. Выделите код и скопируйте вручную.', close: 'Закрыть', requests: 'Заявки с кодом', noRequests: 'Заявок, ожидающих решения, нет.', invitation: 'Приглашение', account: 'Аккаунт', identity: 'Я проверил(а) вне приложения, что этот аккаунт принадлежит человеку, которому я дал(а) приглашение', approve: 'Одобрить заявку', decline: 'Отклонить заявку', locked: 'Одобрение по приглашению закрыто, пока не утверждены тексты условий и конфиденциальности и нельзя проверить согласие родителей. Заявку можно отклонить.', parentNote: 'Одобрение свяжет этого родителя только с этим ребёнком на основании вашей проверки. Родитель увидит только своего ребёнка и решит по каждому разрешению отдельно. Аккаунт ребёнка откроется только после этого, отдельным вашим решением.', lapsed: 'Код истёк до решения. Заявку можно только отклонить и выдать новое приглашение.', all: 'Все приглашения', none: 'Приглашений пока нет.', expires: 'Действует до', revoke: 'Отозвать', confirmRevoke: 'Отозвать приглашение? Ожидающая заявка будет отменена.', yes: 'Да, отозвать', no: 'Нет', saved: 'Сохранено.', failed: 'Не сохранено. Ничего не изменилось.', stale: 'Данные изменились после загрузки экрана. Список обновлён; проверьте ещё раз.', loadFailed: 'Не удалось загрузить приглашения.', retry: 'Повторить', status: { issued: 'Ещё не использовано', expired: 'Истекло', revoked: 'Отозвано', claimed: 'Ждёт решения', resolved: 'Обработано' }, resolution: { approved: 'Одобрена', declined: 'Отклонена', superseded: 'Закрыта' } },
} as const;

/** The Invitations tab of the Owner center. Rendered only inside the owner-verified Owner center, and every action is checked again on the server. */
export function OwnerInvites({ data, initial=null }: { data: Admin; initial?:{team:string;athlete:string}|null }) {
  const { locale, t } = useLocale(); const c = copy[locale]; const cc = coachCopy[locale]; const f = familyCopy[locale]; const { user } = useAuth(); const client = useQueryClient();
  const load = useServerFn(getInvitations); const issue = useServerFn(issueInvitation); const revoke = useServerFn(revokeInvitation); const decide = useServerFn(decideInvitation); const verify = useServerFn(verifyEligibility); const bc = bandCopy[locale];
  const q = useQuery({ queryKey: ['owner-invitations', user?.id], enabled: Boolean(user), queryFn: () => load(), refetchInterval: 15000 });
  const [team, setTeam] = useState(initial?.team??''); const [role, setRole] = useState<InviteRole>('trainee'); const [athlete, setAthlete] = useState(initial?.athlete??''); const [evidence, setEvidence] = useState<Record<string, string>>({}); const [hours, setHours] = useState<number>(DEFAULT_EXPIRY_HOURS);
  // The plaintext code exists only here, until this panel is closed or the tab is left.
  const text=entryText[locale];
  const [email,setEmail]=useState('');
  const [delivery,method]=useState<'new'|'pending'>('new');
  const [accepted,accept]=useState(false);
  const [warning,warn]=useState('');
  const [issued, setIssued] = useState<{ code: string; ref: string; role: InviteRole; delivery: "new" | "pending" } | null>(null); const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false); const guard = useRef(false); const [note, setNote] = useState<'saved' | 'failed' | 'stale' | null>(null);
  const [confirmed, setConfirmed] = useState<string[]>([]); const [revoking, setRevoking] = useState<string | null>(null);
  if (q.isPending) return <p role="status">{t('loading')}</p>;
  if (q.isError || !q.data) return <div role="alert" className="grid gap-2"><p>{c.loadFailed}</p><Button variant="outline" className="min-h-11 justify-self-start" onClick={() => void q.refetch()}><RefreshCw />{c.retry}</Button></div>;
  const ready = q.data.ready; const canIssue=q.data.ready && q.data.canIssue!==false; const list: Invitation[] = q.data.ready ? q.data.invitations : []; const now = q.data.ready ? Date.parse(q.data.serverNow) : 0;
  const roster = q.data.ready ? q.data.roster : []; const why = q.data.ready ? q.data.blockers : {}; const options = rosterFor(roster, team, role); const athleteName = (id: string | null) => roster.find(a => a.id === id)?.name ?? '—';
  const teamName = (id: string) => data.teams.find(x => x.id === id)?.name ?? '—';
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  const refresh = () => client.invalidateQueries();
  async function act(run: () => Promise<{ ok: true } | { ok: false; reason: string }>) {
    if (guard.current) return; guard.current = true; setBusy(true); setNote(null);
    try { const r = await run(); await refresh(); setNote(r.ok ? 'saved' : r.reason === 'stale' ? 'stale' : 'failed'); } catch { setNote('failed'); } finally { guard.current = false; setBusy(false); }
  }
  async function create(e: FormEvent) {
    e.preventDefault(); if (guard.current || !canIssue || !accepted || !recipientEmail.safeParse(email).success || !validBinding) return; guard.current = true; setBusy(true); setNote(null); setIssued(null); setCopied(null);
    warn(''); accept(false); try { const r = await issue({ data: { email,delivery,confirmed:true,teamId: team, athleteId: role === 'coach' ? null : athlete, role, hours: hours as 24 | 48 | 72 | 168 } }); if (r.ok) { setIssued({ code: r.code, ref: r.ref, role, delivery }); setEmail(''); setAthlete(''); } else if(r.reason==='checkDelivery'||r.reason==='checkRevoke')warn(text[r.reason==='checkDelivery'?7:8]); else setNote('failed'); await client.invalidateQueries({ queryKey: ['owner-invitations'] }); } catch { warn(text[8]); } finally { guard.current = false; setBusy(false); }
  }
  async function copyCode(message = false) { if (!issued) return; try { await navigator.clipboard.writeText(message ? privateInviteText(locale, issued) : issued.code); setCopied('yes'); } catch { setCopied('failed'); } }
  const Ref = ({ value }: { value: string }) => <bdi dir="ltr" className="font-mono font-semibold">{value}</bdi>;
  const requests = openRequests(list); const locked = approvalLocked(LEGAL_STATUS);
  const info = {
    he:['תצוגה מקדימה של ההזמנה','השירות מחובר. שליחת הזמנות ממתינה לאימות תנאי ההפעלה.','אחרי ההפעלה בוחרים קבוצה ותפקיד. להורה או לשחקן בוחרים גם שם מהסגל.'],
    en:['Preview invitation form','Service connected. Sending is paused pending release checks.','Once enabled, choose a team and role. For a parent or player, select a roster name too.'],
    ru:['Предпросмотр приглашения','Сервис подключён. Отправка приостановлена до проверки условий запуска.','После запуска выберите команду и роль. Для родителя или игрока также укажите имя из состава.']
  }[locale];
  const w=club[locale];
  const hasTeam=data.teams.some(x=>x.id===team);
  const hasPerson=role==='coach'||options.some(a=>a.id===athlete);
  const validEmail=recipientEmail.safeParse(email).success;
  const validBinding=hasTeam && hasPerson;
  const groups=requests.map(inv=>inviteStatus(inv,now)!=='claimed'?'expired' as const:nextActor(why[inv.id]??null));
  const form = <section className="club-form" id="club-create" tabIndex={-1}>

    <p className="text-sm text-muted-foreground">{text[6]}</p>
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => void create(e)} aria-label={c.create}>
      <SectionTitle index={1} title={w.who}/>
      <label className="grid min-w-0 gap-1 text-sm sm:col-span-2">{c.team}<select className="admin-select min-h-11" disabled={!canIssue || busy} value={hasTeam?team:''} onChange={e => { setTeam(e.target.value); setAthlete(''); accept(false);setIssued(null); }}><option value="">{t('chooseTeam')}</option>{data.teams.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.role}<select className="admin-select min-h-11" disabled={!canIssue || busy} value={role} onChange={e => { setRole(e.target.value as InviteRole); setAthlete(''); accept(false);setIssued(null); }}>{INVITE_ROLES.map(r => <option key={r} value={r}>{r === 'trainee' ? cc.player : t(r)}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.expiry}<select className="admin-select min-h-11" disabled={!canIssue || busy} value={hours} onChange={e => {setHours(Number(e.target.value));accept(false);setIssued(null);}}>{EXPIRY_HOURS.map(h => <option key={h} value={h}>{h === 168 ? c.week : c.hours.replace('{n}', String(h))}</option>)}</select></label>
      {role === 'coach' && <p className="notice text-sm sm:col-span-2">{cc.effect}</p>}
      {role !== 'coach' && <>      <label className="grid min-w-0 gap-1 text-sm sm:col-span-2">{c.child}<select className="admin-select min-h-11" disabled={!canIssue || busy || !team} value={hasPerson?athlete:''} onChange={e => {setAthlete(e.target.value);accept(false);setIssued(null);}} data-testid="invite-athlete"><option value="">{c.chooseChild}</option>{options.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <span className="text-xs text-muted-foreground">{team && ready && !options.length ? c.noRoster : c.childHint[role === 'parent' ? 'parent' : 'trainee']}</span></label></>}
      {(team&&!hasTeam || athlete&&!hasPerson) && <p role="alert" className="sm:col-span-2">{w.stale}</p>}
      <SectionTitle index={2} title={w.how}/>
      <label className="grid min-w-0 gap-1 text-sm">{text[0]}
        <input required type="email" inputMode="email" autoComplete="off" className="admin-select min-h-11" dir="ltr" disabled={!canIssue||busy} value={email} onChange={e=>{setEmail(e.target.value);accept(false);setIssued(null);}}/></label>
      <label className="grid min-w-0 gap-1 text-sm">{c.invitation}
        <select className="admin-select min-h-11" disabled={!canIssue||busy} value={delivery} onChange={e=>{method(e.target.value==='pending'?'pending':'new');accept(false);setIssued(null);}}>
          <option value="new">{text[1]}</option><option value="pending">{text[2]}</option>
        </select></label>
      <SectionTitle index={3} title={w.check}/>
      <label className="club-check text-sm sm:col-span-2"><input className="size-6" type="checkbox" checked={accepted} disabled={!canIssue||busy||!validBinding||!validEmail}
        onChange={e=>accept(e.target.checked)}/> {role === 'coach' ? cc.confirm : text[3]}</label>
      {canIssue && !busy && (!validBinding || !validEmail || !accepted) && <p role="status" className="text-sm sm:col-span-2" data-testid="invite-required">{c.missing}: {[!hasTeam ? c.team : '',!hasPerson ? c.child : '',!validEmail ? text[0] : '',!accepted ? (role==='coach'?cc.confirm:text[3]) : ''].filter(Boolean).join(' · ')}</p>}
      {warning&&<p role="alert" className="sm:col-span-2">{warning}</p>}
      <Button data-testid="issue-personal" type="submit" className="h-auto min-h-11 max-w-full whitespace-normal justify-self-start sm:col-span-2" disabled={!canIssue || busy || !validBinding||!validEmail||!accepted}>{text[delivery==='new'?4:5]}</Button>
    </form></section>;
  return <div className="club-invites grid gap-5" data-testid="owner-invites">
    {ready && <RequestIndex locale={locale} groups={groups} canIssue={canIssue} limit={list.length>=200}/>}
    {canIssue ? form : <div className="rounded-2xl border border-border bg-muted/40 p-4">
      <p className="font-semibold" role="status" data-testid="invites-not-ready">{ready ? info[1] : c.notReady}</p>
      <p className="mt-2 text-sm text-muted-foreground">{info[2]}</p>
      <details className="mt-3"><summary className="cursor-pointer py-3 font-semibold">{info[0]}</summary>{form}</details>
    </div>}
    {issued && <section className="notice grid gap-3" aria-label={c.created} data-testid="issued-code">
      <h3 className="font-semibold">{c.created} · <Ref value={issued.ref} /></h3>
      <p className="text-center"><bdi dir="ltr" className="select-all break-all font-mono text-2xl font-bold tracking-[0.1em]" data-testid="code">{issued.code}</bdi></p>
      <p className="text-sm">{c.once}</p>
      <Button type="button" className="min-h-11 h-auto whitespace-normal" onClick={() => void copyCode(true)}><Copy />{{he:'העתקת הודעה פרטית עם הקוד',en:'Copy private message with code',ru:'Скопировать личное сообщение с кодом'}[locale]}</Button>
      <div className="flex flex-wrap items-center gap-2"><Button className="min-h-11" onClick={() => void copyCode()}><Copy />{c.copyCode}</Button><Button className="min-h-11" variant="ghost" onClick={() => { setIssued(null); setCopied(null); }}>{c.close}</Button>
        {copied && <span role="status" className="text-sm">{copied === 'yes' ? c.copied : c.copyFailed}</span>}</div>
    </section>}
    {note && <p role={note === 'saved' ? 'status' : 'alert'} className={note === 'saved' ? 'auth-feedback' : 'auth-error'}>{c[note]}</p>}
    {ready && <><section className="grid gap-2" aria-label={c.requests}><h3 className="font-semibold">{c.requests}</h3>
      {!requests.length ? <p className="text-sm text-muted-foreground">{c.noRequests}</p> : requests.map((inv,index) => {
        const user = inv.claimed_by as string; const ticked = confirmed.includes(inv.id); const lapsed = inviteStatus(inv, now) !== 'claimed';
        const blockers = why[inv.id] ?? null; const note = evidence[inv.id] ?? '';
        const plan = (decision: 'approve' | 'decline') => planInviteDecision({ admin: data, invitation: inv, decision, now, identityConfirmed: ticked, legal: LEGAL_STATUS, blockers, evidence: note });
        const approve = plan('approve'); const decline = plan('decline');
        return <article key={inv.id} id={"club-request-"+index} tabIndex={-1} data-actor={groups[index]} className="club-request grid gap-3" aria-label={`${c.invitation} ${inv.ref}`}>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{c.invitation}</dt><dd><Ref value={inv.ref} /></dd>
            <dt className="text-muted-foreground">{c.account}</dt><dd><bdi>{displayName(data.roster,user)??directory[locale][1]}</bdi> · {t(data.accounts.find(a => a.user_id === user)?.state ?? 'pending')}</dd>
            <dt className="text-muted-foreground">{c.team}</dt><dd className="break-words">{teamName(inv.team_id)}</dd>
            <dt className="text-muted-foreground">{c.role}</dt><dd>{t(inv.role)}</dd>
            {inv.role !== 'coach' && <><dt className="text-muted-foreground">{c.child}</dt><dd className="break-words"><bdi>{athleteName(inv.athlete_id)}</bdi></dd></>}
            <dt className="text-muted-foreground">{c.expires}</dt><dd>{date(inv.expires_at)}</dd>
          </dl>
          {inv.role === 'coach' && <p className="notice text-sm">{cc.effect}</p>}
          {inv.role === 'parent' && <p className="text-sm text-muted-foreground">{c.parentNote}</p>}
          <div className="grid gap-1 text-sm" data-testid="request-blockers" data-next={nextActor(blockers)}><p className="font-semibold">{f.who[nextActor(blockers)]}</p>
            {!blockers ? <p role="alert">{f.unknown}</p> : !blockers.length ? <p>{f.clear}</p> : <><p className="text-muted-foreground">{c.missing}:</p><ul className="list-disc ps-5">{blockers.map(b => <li key={b}>{f.blockers[b]}</li>)}</ul></>}</div>
          {blockers?.includes('eligibility') && inv.athlete_id && <div className="grid gap-2 text-sm" role="group" aria-label={bc.title} data-testid="eligibility"><p className="font-semibold">{bc.title}</p><p className="text-xs text-muted-foreground">{bc.hint}</p>
            <div className="flex flex-wrap gap-2">{BANDS.map(b => <Button key={b} size="sm" variant="outline" className="min-h-11" disabled={busy} aria-pressed={roster.find(a => a.id === inv.athlete_id)?.band === b} onClick={() => { const athleteId = inv.athlete_id; if (athleteId) void act(() => verify({ data: { athleteId, band: b, verified: true } })); }}>{bc[b]}</Button>)}</div></div>}
          {lapsed ? <p className="text-sm" role="status">{c.lapsed}</p> : locked ? <p className="text-sm" data-testid="approval-locked">{c.locked}</p> : (!blockers || blockers.length > 0) && <p className="text-sm" data-testid="approval-blocked">{c.blocked}</p>}
          {(inv.role === 'parent' || inv.role === 'coach') && !lapsed && <label className="grid gap-1 text-sm">{inv.role === 'coach' ? cc.evidence : c.evidence}<textarea className="min-h-20 w-full rounded-md border border-input bg-background p-2" maxLength={EVIDENCE_MAX} value={note} onChange={e => setEvidence(x => ({ ...x, [inv.id]: e.target.value }))} /><span className="text-xs text-muted-foreground">{inv.role === 'coach' ? cc.effect : c.evidenceHint}</span></label>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0" checked={ticked} onChange={e => setConfirmed(x => (e.target.checked ? [...x, inv.id] : x.filter(id => id !== inv.id)))} /><span>{c.identity}</span></label>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" disabled={busy || !approve.ok} onClick={() => { if (approve.ok) void act(() => decide({ data: approve.request })); }}>{c.approve}</Button>
            <Button className="min-h-11" variant="outline" disabled={busy || !decline.ok} onClick={() => { if (decline.ok) void act(() => decide({ data: decline.request })); }}>{c.decline}</Button>
          </div>
        </article>; })}
    </section>
    <section id="club-log" tabIndex={-1} className="grid gap-2" aria-label={c.all}><h3 className="font-semibold">{c.all}</h3>
      {!list.length ? <p className="text-sm text-muted-foreground">{c.none}</p> : <ul className="grid gap-2">{list.map(inv => { const status = inviteStatus(inv, now);
        return <li key={inv.id} className="grid gap-2 border-b border-border pb-2 text-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><span className="min-w-0 break-words"><bdi>{inv.role === 'coach' ? (inv.claimed_by ? displayName(data.roster,inv.claimed_by) : null) ?? cc.title : athleteName(inv.athlete_id)}</bdi> · {teamName(inv.team_id)} · {t(inv.role)} · <Ref value={inv.ref} /></span><span className="shrink-0 rounded-md border border-border px-2 py-1 text-xs" data-status={status}>{status === 'resolved' && inv.resolution ? c.resolution[inv.resolution] : c.status[status]}</span></div>
          <span className="text-xs text-muted-foreground">{c.expires}: {date(inv.expires_at)}</span>
          {canRevoke(inv) && (revoking === inv.id ? <div className="flex flex-wrap items-center gap-2" role="group" aria-label={c.confirmRevoke}><span>{c.confirmRevoke}</span><Button size="sm" className="min-h-11" disabled={busy} onClick={() => { setRevoking(null); void act(() => revoke({ data: { invitationId: inv.id } })); }}>{c.yes}</Button><Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => setRevoking(null)}>{c.no}</Button></div>
            : <Button size="sm" variant="ghost" className="min-h-11 justify-self-start" disabled={busy || !ready} onClick={() => setRevoking(inv.id)}>{c.revoke}</Button>)}
        </li>; })}</ul>}
    </section>
  </>}</div>;
}

import { ReceiveCourt } from "./receive-court";
import { OpenCourt } from "./open-court";
import {InvitationSteps} from './club';
import { FamilyJoin, ParentMessage } from "./family-join";
import {contact,coachMail} from '@/lib/next-touch/owner-directory';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowDown } from 'lucide-react';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { PracticePreview } from './practice-preview';
import { MatchDemo } from './match-demo-view';
import { entryView } from './entry-view';
import { InviteEntry, inviteCopy } from './invite-entry';
import { AccessBlocked, ChildAckStep, NoticesStep, familyCopy } from './family-next';
import { keepsOnBlock } from '@/lib/next-touch/family-access-model';
import { entryInvite } from '@/lib/next-touch/invite-model';
import { INVITES_BACKEND_READY } from '@/lib/next-touch/invite-readiness';
import { getMyAccess, getMyInvitation } from '@/lib/next-touch/invite.functions';
import { currentVersion } from '@/lib/next-touch/releases';
import { activationBlockers, LEGAL_STATUS } from '@/lib/next-touch/legal-model';

/** Signed-out preview wording. Everything on that screen is sample content, and it says so. */
const pv = {
  he: { tag: 'תצוגה מקדימה', line: 'אימונים, לוח שבועי והתקדמות אישית במקום אחד, בין אימון לאימון.', demo: 'הדגמת משחק', taste: 'טעימה מהאפליקציה', note: 'כאן מתנסים עם נתוני דוגמה. להצטרפות לקבוצה נדרשים הזמנה אישית ואישור של ליעד.', tiles: [['אימונים', 'מה מתרגלים באימון הבא'], ['לוח', 'מתי ואיפה נפגשים'], ['התקדמות', 'הדגש והמשימה שלך']], access: 'כניסה והצטרפות', tomorrow: 'בשביל מה חוזרים מחר' },
  en: { tag: 'Preview', line: 'Workouts, the weekly schedule and your own progress in one place, between practices.', demo: 'Match demo', taste: 'Try the app', note: 'Explore with sample data. Joining a team requires a personal invitation and approval from Liad.', tiles: [['Workouts', 'What the next practice works on'], ['Schedule', 'When and where you meet'], ['Progress', 'Your focus and task']], access: 'Sign-in and joining', tomorrow: 'Why come back tomorrow' },
  ru: { tag: 'Предпросмотр', line: 'Тренировки, расписание на неделю и личный прогресс в одном месте, между тренировками.', demo: 'Демо матча', taste: 'Попробовать приложение', note: 'Здесь можно попробовать приложение на примерах. Для вступления в команду нужны личное приглашение и одобрение Лиада.', tiles: [['Тренировки', 'Над чем работаем на следующей'], ['Расписание', 'Когда и где встречаемся'], ['Прогресс', 'Ваш акцент и задание']], access: 'Вход и участие', tomorrow: 'Зачем возвращаться завтра' },
} as const;
/** Original linework: a court seen from behind the end line, the net, the attack line and one ball path. No photograph, no people. */
function CourtLines() {
  return <svg className="pv-art" viewBox="0 0 360 260" preserveAspectRatio="xMidYMin slice" aria-hidden focusable="false"><g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <g strokeWidth="2" opacity=".5"><path d="M92 66H268L340 250H20Z" /><path d="M70 122H290" /><path d="M180 66V250" opacity=".5" /></g>
    <g strokeWidth="1" opacity=".35"><path d="M60 30H300M60 42H300M60 54H300" /><path d="M90 18V66M120 18V66M150 18V66M180 18V66M210 18V66M240 18V66M270 18V66" /></g>
    <g strokeWidth="3" opacity=".9"><path d="M60 18H300" /><path d="M60 66H300" /><path d="M60 8V78M300 8V78" /></g>
    <path className="pv-arc" d="M96 214C150 20 250 10 286 150" strokeWidth="2.5" strokeDasharray="3 9" />
    <g className="pv-ball" strokeWidth="2.5"><circle cx="288" cy="158" r="15" /><path d="M275 151C284 156 294 157 302 153M281 171C283 162 289 154 297 146" /></g></g></svg>;
}
const copy = {
  he: ['בטא סגורה', 'האימון נגמר.', 'המשחק שלכם ממשיך.', 'מתי האימון הבא? מה מתרגלים השבוע? כאן עוקבים אחרי המשימות, לומדים את הסבבים במגרש ורואים את ההתקדמות האישית.', 'בקשת הצטרפות', 'כבר יש לי חשבון', 'הבטא מיועדת למתאמנים של ליעד בלבד. לפני ההצטרפות פונים לליעד יחד עם הורה בהודעה פרטית.', 'הבקשה התקבלה', 'אפשר לנסות את האתגר למטה בזמן שמחכים. כדי להשלים את ההצטרפות, פונים לליעד יחד עם הורה. אין צורך להירשם שוב.', 'הגישה לחשבון חסומה', 'לבירור אפשר לפנות למנהל האפליקציה.', 'תנאים ופרטיות', 'בדיקת מצב הבקשה'],
  en: ['Closed beta', 'Practice is over.', 'Your game continues.', 'Check your next practice and weekly goals, learn court rotations and follow your progress.', 'Request access', 'I have an account', 'For Liad’s players only. Contact Liad privately with a parent before joining.', 'Request received', 'Try the challenge below while you wait. Message Liad with a parent to complete the process. No need to register again.', 'Access unavailable', 'Contact the app owner for help.', 'Terms and privacy', 'Check status'],
  ru: ['Закрытая бета', 'Тренировка окончена.', 'Игра продолжается.', 'Смотрите расписание и задания на неделю, изучайте расстановки и следите за своим прогрессом.', 'Запросить доступ', 'У меня есть аккаунт', 'Только для тех, кто тренируется у Лиада. Сначала напишите Лиаду лично вместе с родителями.', 'Заявка получена', 'Пока заявка на рассмотрении, попробуйте задание ниже. Напишите Лиаду вместе с родителями. Повторная регистрация не нужна.', 'Доступ закрыт', 'Обратитесь к владельцу приложения.', 'Условия и конфиденциальность', 'Проверить статус'],
};

export function EntryGate({ path, language, outlet, children }: {
  path: string; language: ReactNode; outlet: ReactNode; children: ReactNode;
}) {
  const { ready, user, signOut } = useAuth();
  const { locale, t } = useLocale();
  const [failed, setFailed] = useState(false);
  const id = user?.id;
  const check = useQuery({
    queryKey: ['entry-approval', id],
    enabled: ready && !!id && entryView(path, ready, !!id) !== 'public',
    gcTime: 0, refetchOnMount: 'always', retry: false, refetchInterval: 15000, refetchOnWindowFocus: 'always',
    queryFn: async ({ signal }) => {
      if (!id) throw new Error('No session');
      const { data, error } = await supabase.from('account_access').select('state')
        .eq('user_id', id).abortSignal(signal).single();
      if (error || !data) throw new Error('Approval unavailable');
      return data.state;
    },
  });
  const known = check.isError || check.fetchStatus === 'paused' || check.isPlaceholderData ? undefined : check.data;
  const view = entryView(path, ready, !!id, known);
  // The invitation screen is local state: no route, no address and nothing kept between accounts.
  const [inviteOpen, setInviteOpen] = useState(false);
  useEffect(() => { setInviteOpen(false); }, [id]);
  const invite = entryInvite({ signedIn: !!id, state: known, signupOpen: activationBlockers(LEGAL_STATUS).length === 0, backendReady: INVITES_BACKEND_READY });
  const loadMine = useServerFn(getMyInvitation);
  const mine = useQuery({ queryKey: ['entry-invitation', id], enabled: INVITES_BACKEND_READY && !!id && view === 'waiting', gcTime: 0, retry: false, refetchInterval: 15000, queryFn: () => loadMine() });
  // An approved account is re-checked against the family rule. While the answer says "closed", nothing protected is
  // mounted and everything the account had loaded is dropped. Not installed (open: null) behaves exactly as before.
  const hasRequest = mine.data?.status === 'waiting';
  // Leave the code screen as soon as the server supplies the next step, including delayed responses.
  useEffect(() => { if (hasRequest) setInviteOpen(false); }, [hasRequest]);
  const loadAccess = useServerFn(getMyAccess); const client = useQueryClient();
  const access = useQuery({ queryKey: ['entry-access', id], enabled: INVITES_BACKEND_READY && !!id && view === 'app', gcTime: 0, retry: false, refetchInterval: 15000, refetchOnWindowFocus: 'always', queryFn: () => loadAccess() });
  // An unreadable answer counts as closed, never as open.
  const closed = view !== 'app' || !INVITES_BACKEND_READY ? null : access.isError ? { open: false as const, state: 'other' as const, next: 'owner' as const, reason: 'unknown' as const } : access.data && access.data.open === false ? access.data : null;
  useEffect(() => { if (closed) client.removeQueries({ predicate: q => !keepsOnBlock(q.queryKey) }); }, [closed, client]);
  if (view === 'app' && !closed && !(INVITES_BACKEND_READY && access.isPending)) return <div key={id} style={{display:'contents'}}>{children}</div>;
  const c = copy[locale]; const p = pv[locale];
  // A short glide to the section, or a plain jump when the device asks for less motion. Only this tap scrolls smoothly; the rest of the app does not.
  const jump = (target: string) => (event: MouseEvent) => { const el = document.getElementById(target); if (!el?.scrollIntoView) return; event.preventDefault(); el.scrollIntoView({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const action = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#e3ff46] px-6 py-3 font-bold text-[#071331]';
  const waiting = view === 'waiting';
  const problem = check.isError || check.fetchStatus === 'paused';
  return <div className="min-h-dvh bg-background text-foreground">
    <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <Link to="/" className="wordmark" dir="ltr">NEXT TOUCH<i className="wordmark-dot">.</i></Link>{language}
    </header>
    <main className="mx-auto max-w-5xl px-4">
      {view === 'public' ? outlet : view === 'preview' && !(inviteOpen && invite !== 'none') ? <section className="pv" aria-labelledby="pv-title">
        <CourtLines />
        <p className="pv-kicker"><img alt="" width="28" height="28" src="/icon-192.png" /><span>{c[0]}</span><b>{p.tag}</b></p>
        <h1 id="pv-title">{c[1]}<br /><span>{c[2]}</span></h1>
        <p className="pv-line">{p.line}</p>
        <a className="pv-primary" href="#match-demo" onClick={jump('match-demo')}>{p.demo}<ArrowDown aria-hidden /></a>
        <a className="pv-second" href="#practice-demo" onClick={jump('practice-demo')}>{p.taste}</a>
        <ul className="pv-tiles" aria-label={p.tag}>{p.tiles.map(([title, text]) => <li key={title}><b>{title}</b><span>{text}</span><i>{p.tag}</i></li>)}</ul>
        <p className="pv-note">{p.note}</p>
        <div className="pv-access" role="group" aria-label={p.access}>
          <Link className="pv-link" to="/auth" search={{ login: true, from: "today" }}>{c[5]}</Link>
          <a className="pv-link" href={coachMail(locale)}>{contact[locale][0]}</a>
          <button type="button" className="pv-link" onClick={() => setInviteOpen(true)}>{inviteCopy[locale].open}</button>
        </div>
        <p className="pv-status">{c[6]}</p>
        {invite !== "none" && <FamilyJoin locale={locale} start={() => setInviteOpen(true)} />}
      </section> : <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#071331] px-4 py-5 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{background:'radial-gradient(ellipse at 80% 0%, #1943d0, transparent 72%)'}} />
        <div className="flex items-center gap-3 text-sm font-bold text-[#e3ff46]"><img alt="" width="48" height="48" src="/icon-192.png" className="rounded-xl"/>{c[0]}</div>
        {closed ? <AccessBlocked status={closed} busy={access.isFetching} onRecheck={() => void access.refetch()} onSignOut={() => void signOut().catch(() => setFailed(true))} /> : view === 'app' ? <h1 role="status" className="my-5 text-3xl font-bold">{t('loading')}</h1> : inviteOpen && !hasRequest && invite !== 'none' && (view === 'preview' || view === 'waiting') ? <InviteEntry key={id ?? 'guest'} mode={invite} onBack={() => { setInviteOpen(false); if (waiting && INVITES_BACKEND_READY) void mine.refetch(); }} onReceived={() => void mine.refetch()} /> : <>
          <h1 role="status" className="my-5 text-3xl font-bold">{view === 'loading' ? t(problem ? 'statusFailed' : 'loading') : waiting ? (hasRequest ? c[7] : {he:'הצטרפות לקבוצה',en:'Join the team',ru:'Вступление в команду'}[locale]) : c[9]}</h1>
          {view !== 'loading' && !waiting && <p className="max-w-md">{c[10]}</p>}
          {waiting && !hasRequest && <p className="max-w-md">{mine.isError ? t('statusFailed') : INVITES_BACKEND_READY ? {he:'קיבלת קוד אישי מליעד? אפשר להדביק כאן את ההודעה שקיבלת בפרטי. לכל חשבון יש קוד משלו.',en:'Got your personal code from Liad? You can paste his private message. Each account has its own code.',ru:'Уже есть личный код от Лиада? Можно вставить его сообщение целиком. У каждого аккаунта свой код.'}[locale] : c[8]}</p>}
          {waiting && mine.data?.status === 'waiting' && <><InvitationSteps locale={locale} step={mine.data.next} received={inviteCopy[locale].waiting}/>
            <p role="status" className="mt-2 max-w-md leading-relaxed" data-testid="request-next" data-next={mine.data.next}>{mine.data.next === 'you' && mine.data.step === 'acknowledge' ? {he:'עכשיו קוראים את ההסבר הקצר למטה ומסמנים שהכול ברור.',en:'Read the short explanation below and confirm you understand it.',ru:'Прочитайте короткое объяснение ниже и подтвердите, что всё понятно.'}[locale] : familyCopy[locale].next[mine.data.next]}</p>
            {mine.data.next === "guardian" && mine.data.role === "trainee" && (
              <ParentMessage key={locale} locale={locale} />
            )}
            {mine.data.next === 'you' && (mine.data.step === 'acknowledge' ? <ChildAckStep onDone={() => void mine.refetch()} /> : <NoticesStep onAccepted={() => void mine.refetch()} />)}</>}
          {id && <div className="mt-6 flex flex-wrap items-center gap-5">
            <button className={waiting && !hasRequest ? 'min-h-12 underline underline-offset-4' : action} disabled={check.isFetching} onClick={() => { void check.refetch(); if (waiting && INVITES_BACKEND_READY) void mine.refetch(); }}>{problem ? t('retry') : c[12]}</button>
            {waiting && invite !== 'none' && mine.data?.status !== 'waiting' && <button type="button" className={action + " order-first"} onClick={() => setInviteOpen(true)}>{inviteCopy[locale].open}</button>}
            <button className="py-3" onClick={() => void signOut().catch(() => setFailed(true))}>{t('signOut')}</button>
          </div>}
          {failed && <p role="alert">{t('authFailed')}</p>}
        </>}
      </section>}
      {failed && closed && <p role="alert">{t('authFailed')}</p>}
      {view === 'preview' && <div id="match-demo" className="pv-anchor"><MatchDemo locale={locale}/></div>}
      {(view === 'preview' || waiting) && <div key={id ?? 'guest'} id="practice-demo" className="pv-anchor">{view === 'preview' && <h2 className="pv-heading">{p.tomorrow}<b>{p.tag}</b></h2>}{view === "preview" && <OpenCourt locale={locale} preview/>}{view === "preview" && <ReceiveCourt locale={locale} preview/>}<PracticePreview locale={locale} /></div>}
      <footer className="py-6 text-center"><Link className="inline-flex min-h-11 items-center underline" to="/legal">{c[11]}</Link><div dir="ltr" className="text-xs opacity-75">NEXT TOUCH · v{currentVersion}</div></footer>
    </main>
  </div>;
}

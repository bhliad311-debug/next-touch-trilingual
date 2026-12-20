import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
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
import { activationBlockers, LEGAL_STATUS } from '@/lib/next-touch/legal-model';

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
  const loadAccess = useServerFn(getMyAccess); const client = useQueryClient();
  const access = useQuery({ queryKey: ['entry-access', id], enabled: INVITES_BACKEND_READY && !!id && view === 'app', gcTime: 0, retry: false, refetchInterval: 15000, refetchOnWindowFocus: 'always', queryFn: () => loadAccess() });
  // An unreadable answer counts as closed, never as open.
  const closed = view !== 'app' || !INVITES_BACKEND_READY ? null : access.isError ? { open: false as const, state: 'other' as const, next: 'owner' as const, reason: 'unknown' as const } : access.data && access.data.open === false ? access.data : null;
  useEffect(() => { if (closed) client.removeQueries({ predicate: q => !keepsOnBlock(q.queryKey) }); }, [closed, client]);
  if (view === 'app' && !closed && !(INVITES_BACKEND_READY && access.isPending)) return <div key={id} style={{display:'contents'}}>{children}</div>;
  const c = copy[locale];
  const action = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#e3ff46] px-6 py-3 font-bold text-[#071331]';
  const waiting = view === 'waiting';
  const problem = check.isError || check.fetchStatus === 'paused';
  return <div className="min-h-dvh bg-background text-foreground">
    <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <Link to="/" className="wordmark" dir="ltr">NEXT TOUCH<i className="wordmark-dot">.</i></Link>{language}
    </header>
    <main className="mx-auto max-w-5xl px-4">
      {view === 'public' ? outlet : <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#071331] px-4 py-5 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{background:'radial-gradient(ellipse at 80% 0%, #1943d0, transparent 72%)'}} />
        <div className="flex items-center gap-3 text-sm font-bold text-[#e3ff46]"><img alt="" width="48" height="48" src="/icon-192.png" className="rounded-xl"/>{c[0]}</div>
        {closed ? <AccessBlocked status={closed} busy={access.isFetching} onRecheck={() => void access.refetch()} onSignOut={() => void signOut().catch(() => setFailed(true))} /> : view === 'app' ? <h1 role="status" className="my-5 text-3xl font-bold">{t('loading')}</h1> : inviteOpen && invite !== 'none' && (view === 'preview' || view === 'waiting') ? <InviteEntry key={id ?? 'guest'} mode={invite} onBack={() => setInviteOpen(false)} onReceived={() => void mine.refetch()} /> : view === 'preview' ? <>
          <div className="relative my-5 overflow-hidden rounded-2xl"><img src="/next-touch-team.webp" width="1536" height="1024" alt="" className="w-full object-cover object-center" style={{height:"clamp(220px,52vw,420px)"}}/><h1 className="absolute inset-x-0 bottom-0 px-4 pb-5 pt-20 font-black leading-[1.08] text-white" style={{background:"linear-gradient(transparent,#041028ed)",fontSize:"clamp(1.6rem,5vw,3.6rem)"}}>{c[1]}<br/><span className="text-[#e3ff46]">{c[2]}</span></h1></div>
          <p className="max-w-lg text-lg leading-relaxed">{c[3]}</p>
          <div className="my-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <a className={action} href="#practice-demo">{locale === 'he' ? 'לנסות בלי הרשמה' : locale === 'ru' ? 'Попробовать' : 'Try the demo'}</a>
            <a className="min-h-12 py-3 underline underline-offset-4" href="#match-demo">{({he:'הדגמת משחק',en:'Match demo',ru:'Демо матча'})[locale]}</a>
            <Link className="py-3 underline underline-offset-4" to="/auth" search={{ login: true, from: "today" }}>{c[5]}</Link>
            <button type="button" className="min-h-12 py-3 underline underline-offset-4" onClick={() => setInviteOpen(true)}>{inviteCopy[locale].open}</button>
          </div>
          <p className="max-w-lg text-sm text-blue-100">{c[6]}</p>
        </> : <>
          <h1 role="status" className="my-5 text-3xl font-bold">{view === 'loading' ? t(problem ? 'statusFailed' : 'loading') : waiting ? c[7] : c[9]}</h1>
          {view !== 'loading' && <p className="max-w-md">{waiting ? c[8] : c[10]}</p>}
          {waiting && mine.data?.status === 'waiting' && <><p role="status" className="mt-3 max-w-md font-semibold text-[#e3ff46]">{inviteCopy[locale].waiting}</p>
            <p role="status" className="mt-2 max-w-md leading-relaxed" data-testid="request-next" data-next={mine.data.next}>{familyCopy[locale].next[mine.data.next]}</p>
            {mine.data.next === 'you' && (mine.data.step === 'acknowledge' ? <ChildAckStep onDone={() => void mine.refetch()} /> : <NoticesStep onAccepted={() => void mine.refetch()} />)}</>}
          {id && <div className="mt-6 flex flex-wrap items-center gap-5">
            <button className={action} disabled={check.isFetching} onClick={() => void check.refetch()}>{problem ? t('retry') : c[12]}</button>
            {waiting && invite !== 'none' && mine.data?.status !== 'waiting' && <button type="button" className="min-h-12 py-3 underline underline-offset-4" onClick={() => setInviteOpen(true)}>{inviteCopy[locale].open}</button>}
            <button className="py-3" onClick={() => void signOut().catch(() => setFailed(true))}>{t('signOut')}</button>
          </div>}
          {failed && <p role="alert">{t('authFailed')}</p>}
        </>}
      </section>}
      {failed && closed && <p role="alert">{t('authFailed')}</p>}
      {(view === 'preview' || waiting) && <div key={id ?? 'guest'} id="practice-demo"><PracticePreview locale={locale} /></div>}
      {view === 'preview' && <div id="match-demo"><MatchDemo locale={locale}/></div>}
      <footer className="py-6 text-center"><Link className="inline-flex min-h-11 items-center underline" to="/legal">{c[11]}</Link></footer>
    </main>
  </div>;
}

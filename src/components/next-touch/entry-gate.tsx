import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { PracticePreview } from './practice-preview';
import { entryView } from './entry-view';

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
  const view = entryView(path, ready, !!id, check.isError || check.fetchStatus === 'paused' || check.isPlaceholderData ? undefined : check.data);
  if (view === 'app') return <div key={id} style={{display:'contents'}}>{children}</div>;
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
        {view === 'preview' ? <>
          <div className="relative my-5 overflow-hidden rounded-2xl"><img src="/next-touch-team.webp" width="1536" height="1024" alt="" className="w-full object-cover object-center" style={{height:"clamp(220px,52vw,420px)"}}/><h1 className="absolute inset-x-0 bottom-0 px-4 pb-5 pt-20 font-black leading-[1.08] text-white" style={{background:"linear-gradient(transparent,#041028ed)",fontSize:"clamp(1.6rem,5vw,3.6rem)"}}>{c[1]}<br/><span className="text-[#e3ff46]">{c[2]}</span></h1></div>
          <p className="max-w-lg text-lg leading-relaxed">{c[3]}</p>
          <div className="my-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <a className={action} href="#practice-demo">{locale === 'he' ? 'לנסות בלי הרשמה' : locale === 'ru' ? 'Попробовать' : 'Try the demo'}</a>
            <Link className="py-3 underline underline-offset-4" to="/auth" search={{ login: true, from: "today" }}>{c[5]}</Link>
          </div>
          <p className="max-w-lg text-sm text-blue-100">{c[6]}</p>
        </> : <>
          <h1 role="status" className="my-5 text-3xl font-bold">{view === 'loading' ? t(problem ? 'statusFailed' : 'loading') : waiting ? c[7] : c[9]}</h1>
          {view !== 'loading' && <p className="max-w-md">{waiting ? c[8] : c[10]}</p>}
          {id && <div className="mt-6 flex flex-wrap items-center gap-5">
            <button className={action} disabled={check.isFetching} onClick={() => void check.refetch()}>{problem ? t('retry') : c[12]}</button>
            <button className="py-3" onClick={() => void signOut().catch(() => setFailed(true))}>{t('signOut')}</button>
          </div>}
          {failed && <p role="alert">{t('authFailed')}</p>}
        </>}
      </section>}
      {(view === 'preview' || waiting) && <div key={id ?? 'guest'} id="practice-demo"><PracticePreview locale={locale} /></div>}
      <footer className="py-6 text-center"><Link className="underline" to="/legal">{c[11]}</Link></footer>
    </main>
  </div>;
}

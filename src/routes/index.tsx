import { createFileRoute } from "@tanstack/react-router";
import { Link } from '@tanstack/react-router';
import { ArrowUpLeft, ArrowUpRight, CalendarDays, Dumbbell, Volleyball, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
import courtImage from '@/assets/volleyball-court.jpg';
import { TodayCourtSessions } from '@/components/next-touch/court-workspace';
import { TodayFocus } from '@/components/next-touch/progress-workspace';
import { TodayStrength } from '@/components/next-touch/strength-workspace';
import { TodayHabits } from '@/components/next-touch/habits-workspace';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TodayNext, type TodayView } from '@/components/next-touch/today-next';
import { useAuth } from '@/components/next-touch/auth-provider';

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { ctx?: string; tour?: boolean } => { const ctx = search['ctx']; return { ...(typeof ctx === 'string' && /^(staff|trainee|guardian):[0-9a-f-]{36}$|^adult$/.test(ctx) ? { ctx } : {}), ...(search['tour'] === true ? { tour: true } : {}) }; },
  head: () => pageHead('היום', 'המרחב האישי שלך לכדורעף, כוח והצעד הבא באימון.'),
  component: Index,
});

function Index() {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const { ctx, tour } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [view, setView] = useState<TodayView>(null);
  const setContext = useCallback((key: string | undefined) => { setView(null); void navigate({ to: '.', search: key ? { ctx: key } : {}, replace: true }); }, [navigate]);
  // A selection made by one account never carries over to another.
  const account = useRef(user?.id);
  useEffect(() => { if (account.current !== undefined && account.current !== user?.id && ctx) setContext(undefined); account.current = user?.id; }, [user?.id, ctx, setContext]);
  const Arrow = locale === 'he' ? ArrowUpLeft : ArrowUpRight;
  const focus = view?.single === true && view.kind !== 'guardian';
  const habits = view?.kind === 'adult' || view?.kind === 'trainee';
  return <>
    <div className="today-heading"><PageHeading title="greeting" subtitle="dateLabel" /></div>
    <TodayNext context={ctx} onContext={setContext} onView={setView} tour={tour === true} onTourDone={() => { if (tour) void navigate({ to: '.', search: ctx ? { ctx } : {}, replace: true, resetScroll: false }); }} />
    {view && (view.kind !== 'guardian') && <><div className="section-heading"><h2>{t('todayWeek')}</h2><CalendarDays size={18} className="text-muted-foreground" /></div>
      <div className="bottom-grid"><section><div className="grid gap-6">{view.kind === 'staff' && <TodayCourtSessions teamId={view.teamId} />}{view.kind === 'adult' && <TodayStrength />}{habits && <TodayHabits />}</div></section>{focus && <section><div className="section-heading today-focus-heading"><h2>{t('focus')}</h2><Target size={18} className="text-muted-foreground" /></div><TodayFocus /></section>}</div></>}
    <section className="court-hero"><img src={courtImage} alt="" width={1536} height={1024} loading="lazy" /><div className="hero-copy"><p className="hero-kicker">{t('heroKicker')}</p><h2 dir="ltr">NEXT TOUCH.</h2><p>{t('heroText')}</p><Button asChild><Link to="/training">{t('explore')}<Arrow /></Link></Button></div></section>
    <div className="section-heading"><h2>{t('yourTraining')}</h2><Button asChild variant="ghost" size="sm"><Link to="/training">{t('allTraining')}<Arrow /></Link></Button></div>
    <div className="training-grid">
      <article className="training-tile"><div className="tile-top"><span className="tile-icon"><Volleyball size={24} /></span><span className="tile-tag">{t('volleyball')}</span></div><h3>{t('court')}</h3><p>{t('courtDesc')}</p><Link to="/training" search={{ mode: 'court' }} className="tile-link" aria-label={t('court')} /></article>
      <article className="training-tile"><div className="tile-top"><span className="tile-icon"><Dumbbell size={24} /></span><span className="tile-tag">{t('gym')}</span></div><h3>{t('strength')}</h3><p>{t('strengthDesc')}</p><Link to="/training" search={{ mode: 'strength' }} className="tile-link" aria-label={t('strength')} /></article>
    </div>
  </>;
}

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
import { EntryActions } from '@/components/next-touch/entry-actions';

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => pageHead('היום', 'המרחב האישי שלך לכדורעף, כוח והצעד הבא באימון.'),
  component: Index,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
function Index() {
  const { t, locale } = useLocale();
  const Arrow = locale === 'he' ? ArrowUpLeft : ArrowUpRight;
  return <>
    <PageHeading title="greeting" subtitle="dateLabel" />
    <EntryActions />
    <section className="court-hero"><img src={courtImage} alt="" width={1536} height={1024} /><div className="hero-copy"><p className="hero-kicker">{t('heroKicker')}</p><h2 dir="ltr">NEXT TOUCH.</h2><p>{t('heroText')}</p><Button asChild><Link to="/training">{t('explore')}<Arrow /></Link></Button></div></section>
    <div className="section-heading"><h2>{t('yourTraining')}</h2><Button asChild variant="ghost" size="sm"><Link to="/training">{t('allTraining')}<Arrow /></Link></Button></div>
    <div className="training-grid">
      <article className="training-tile"><div className="tile-top"><span className="tile-icon"><Volleyball size={24} /></span><span className="tile-tag">{t('volleyball')}</span></div><h3>{t('court')}</h3><p>{t('courtDesc')}</p><Link to="/training" search={{ mode: 'court' }} className="tile-link" aria-label={t('court')} /></article>
      <article className="training-tile"><div className="tile-top"><span className="tile-icon"><Dumbbell size={24} /></span><span className="tile-tag">{t('gym')}</span></div><h3>{t('strength')}</h3><p>{t('strengthDesc')}</p><Link to="/training" search={{ mode: 'strength' }} className="tile-link" aria-label={t('strength')} /></article>
    </div>
    <div className="bottom-grid"><section><div className="section-heading"><h2>{t('nextActivity')}</h2><CalendarDays size={18} className="text-muted-foreground" /></div><div className="grid gap-6"><TodayCourtSessions/><TodayStrength/></div></section><section><div className="section-heading"><h2>{t('focus')}</h2><Target size={18} className="text-muted-foreground" /></div><TodayFocus /><div className="mt-6"><TodayHabits /></div></section></div>
  </>;
}

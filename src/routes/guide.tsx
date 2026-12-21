import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, Search } from 'lucide-react';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useAuth } from '@/components/next-touch/auth-provider';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Input } from '@/components/ui/input';
import { guideAccess, guideFor, type GuideTarget } from '@/lib/next-touch/guide-model';
import { pageHead } from '@/lib/next-touch/metadata';
import { getToday } from '@/lib/next-touch/today.functions';

const CTX = /^(staff|trainee|guardian):[0-9a-f-]{36}$|^adult$/;
export const Route = createFileRoute('/guide')({
  validateSearch: (search: Record<string, unknown>): { q?: string; ctx?: string } => { const q = search['q']; const ctx = search['ctx']; return { ...(typeof q === 'string' && q ? { q: q.slice(0, 60) } : {}), ...(typeof ctx === 'string' && CTX.test(ctx) ? { ctx } : {}) }; },
  head: () => pageHead('מדריך', 'מה אפשר לעשות ב־NEXT TOUCH ואיך מגיעים לכל פעולה.'),
  component: Guide,
});
/** One working link per entry, to the exact route and tab. The chosen team or child is carried along; access is still checked where the link lands. */
function Go({ target, ctx, team, label }: { target: GuideTarget; ctx: string | undefined; team: string | undefined; label: string }) {
  const cls = 'guide-link';
  const teamTab = (tab: 'calendar' | 'roster' | 'announcements' | 'guardians') => <Link className={cls} to="/team" search={{ tab, ...(team ? { team } : {}) }}>{label}</Link>;
  const training = (mode: 'court' | 'library' | 'strength' | 'ai' | 'tactics' | 'learn' | 'match', create = false) => <Link className={cls} to="/training" search={{ mode, ...(create ? { create: true } : {}) }}>{label}</Link>;
  return target === 'auth' ? <Link className={cls} to="/auth">{label}</Link> : target === 'more' ? <Link className={cls} to="/more">{label}</Link> : target === 'today' ? <Link className={cls} to="/" search={ctx ? { ctx } : {}}>{label}</Link>
    : target === 'teamCalendar' ? teamTab('calendar') : target === 'teamRoster' ? teamTab('roster') : target === 'teamAnnouncements' ? teamTab('announcements') : target === 'teamGuardians' ? teamTab('guardians')
    : target === 'games' ? training('match') : target === 'court' ? training('court') : target === 'courtCreate' ? training('court', true) : target === 'library' ? training('library') : target === 'strength' ? training('strength') : target === 'ai' ? training('ai') : target === 'tactics' ? training('tactics') : target === 'learn' ? training('learn')
    : target === 'progress' ? <Link className={cls} to="/progress" search={{ goal: false }}>{label}</Link> : target === 'goal' ? <Link className={cls} to="/progress" search={{ goal: true }}>{label}</Link> : target === 'habits' ? <Link className={cls} to="/habits">{label}</Link> : target === 'clips' ? <Link className={cls} to="/clips">{label}</Link> : target === 'legal' ? <Link className={cls} to="/legal">{label}</Link> : target === 'assignments' ? <Link className={cls} to="/assignments" search={ctx ? { ctx } : {}}>{label}</Link> : target === 'tour' ? <Link className={cls} to="/" search={{ ...(ctx ? { ctx } : {}), tour: true }}>{label}</Link> : <Link className={cls} to="/owner">{label}</Link>;
}
function Guide() {
  const { t, locale } = useLocale(); const { user, ready } = useAuth(); const { q, ctx } = Route.useSearch(); const navigate = Route.useNavigate(); const load = useServerFn(getToday);
  // The same request Today makes, so the guide lists exactly what this account's own access allows.
  const today = useQuery({ queryKey: ['today', user?.id, ctx ?? '', locale], queryFn: () => load({ data: { locale, ...(ctx ? { context: ctx } : {}) } }), enabled: !!user });
  const access = guideAccess(!!user, today.data ?? null);
  const team = today.data?.contexts.find(c => c.key === today.data?.selectedKey)?.teamId ?? undefined;
  const sections = guideFor(access, locale, q ?? '');
  return <><PageHeading title="guide" /><div className="guide">
    <p className="sr-only">{t('guideIntro')}</p>
    {user && today.isError && <p role="alert" className="notice">{t('guideUnavailable')}</p>}
    <label className="guide-find"><Search aria-hidden /><Input type="search" className="guide-search" aria-label={t('guideSearch')} placeholder={t('guideSearch')} value={q ?? ''} onChange={event => { const v = event.target.value; void navigate({ to: '.', search: prev => { return { ...(prev.ctx ? { ctx: prev.ctx } : {}), ...(v ? { q: v } : {}) }; }, replace: true }); }} /></label>
    {!ready || (user && today.isPending) ? <p role="status">{t('loading')}</p> : !sections.length ? <p role="status">{t('guideEmpty')}</p> : sections.map(s => <section key={s.section} className="guide-section" aria-labelledby={`guide-${s.section}`}>
      <h2 id={`guide-${s.section}`}>{t(s.section)}</h2>
      {/* The whole row opens the real feature; the longer help opens only when asked for. */}
      <div className="guide-rows">{s.items.map(item => <article key={item.id} className="guide-row">
        <div className="guide-row-main"><div><h3><Go target={item.target} ctx={ctx} team={team} label={item.title} /></h3><p>{item.purpose}</p></div><ChevronLeft className="ltr:rotate-180" aria-hidden /></div>
        <details><summary aria-label={t('guideSteps') + ' · ' + item.title}>{({ he: 'איך?', ru: 'Как?', en: 'How?' })[locale]}</summary><ol aria-label={t('guideSteps')}>{item.steps.map((step, i) => <li key={i}>{step}</li>)}</ol></details>
      </article>)}</div>
    </section>)}
  </div></>;
}

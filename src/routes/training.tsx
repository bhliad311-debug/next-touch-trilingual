import { createFileRoute, Link } from '@tanstack/react-router';
import { BookOpen, Dumbbell, Volleyball } from 'lucide-react';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/next-touch/metadata';
import { CourtWorkspace } from '@/components/next-touch/court-workspace';
import { CatalogWorkspace } from '@/components/next-touch/catalog-workspace';
export const Route = createFileRoute('/training')({
  validateSearch: (search: Record<string, unknown>): { mode?: 'court' | 'strength' | 'library'; session?: string | undefined } => ({ mode: search['mode'] === 'strength' ? 'strength' : search['mode'] === 'library' ? 'library' : 'court', session: typeof search['session']==='string'?search['session']:undefined }),
  head: () => pageHead('אימונים', 'אימוני מגרש וכוח במרחב כדורעף אחד.'),
  component: Training,
});
function Training() {
  const { t } = useLocale(); const { mode, session } = Route.useSearch();
  const strength = mode === 'strength'; const Icon = strength ? Dumbbell : Volleyball;
  return <><PageHeading title="training" /><div className="mode-tabs">{(['court', 'library', 'strength'] as const).map(item => <Button key={item} variant={mode === item ? 'default' : 'outline'} asChild><Link to="/training" search={{ mode: item }} aria-current={mode === item ? 'page' : undefined}>{item === 'court' ? <Volleyball /> : item === 'library' ? <BookOpen /> : <Dumbbell />}{t(item)}</Link></Button>)}</div>{mode==='library'?<CatalogWorkspace/>:strength?<section className="quiet-panel"><span className="tile-icon"><Icon /></span><h2>{t('strengthEmpty')}</h2><p>{t('strengthHint')}</p><span className="tile-tag">{t('unavailable')}</span></section>:<CourtWorkspace sessionId={session}/>}</>;
}
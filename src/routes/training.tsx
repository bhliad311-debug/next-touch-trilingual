import { createFileRoute, Link } from '@tanstack/react-router';
import { Dumbbell, Volleyball } from 'lucide-react';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/training')({
  validateSearch: (search: Record<string, unknown>): { mode?: 'court' | 'strength' } => ({ mode: search['mode'] === 'strength' ? 'strength' : 'court' }),
  head: () => pageHead('אימונים', 'אימוני מגרש וכוח במרחב כדורעף אחד.'),
  component: Training,
});
function Training() {
  const { t } = useLocale(); const { mode } = Route.useSearch();
  const strength = mode === 'strength'; const Icon = strength ? Dumbbell : Volleyball;
  return <><PageHeading title="training" /><div className="mode-tabs">{(['court', 'strength'] as const).map(item => <Button key={item} variant={mode === item ? 'default' : 'outline'} asChild><Link to="/training" search={{ mode: item }} aria-current={mode === item ? 'page' : undefined}>{item === 'court' ? <Volleyball /> : <Dumbbell />}{t(item)}</Link></Button>)}</div><section className="quiet-panel"><span className="tile-icon"><Icon /></span><h2>{t(strength ? 'strengthEmpty' : 'courtEmpty')}</h2><p>{t(strength ? 'strengthHint' : 'courtHint')}</p><span className="tile-tag">{t('unavailable')}</span></section></>;
}
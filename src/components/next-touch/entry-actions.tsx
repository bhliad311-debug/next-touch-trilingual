import { Link } from '@tanstack/react-router';
import { BookOpen, GraduationCap, Plus, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from './locale-provider';
import { useCourtData } from './court-workspace';
import { useCatalog } from './catalog-workspace';
import { useLearn } from './learn-workspace';
import { useProgress } from './progress-workspace';

/** These shortcuts only describe capabilities already returned by authorized reads. */
export function EntryActions({ compact = false }: { compact?: boolean }) {
  const { t } = useLocale();
  const court = useCourtData().data;
  const catalog = useCatalog().data;
  const learn = useLearn().data;
  const progress = useProgress().data;
  const approved = progress?.accountState === 'approved';
  const create = court?.accountState === 'approved' && !!court.teams.length;
  const library = catalog?.access === true;
  const lessons = learn?.approved;
  if (!create && !library && !lessons && !approved) return null;
  return <section className="grid gap-3 border-y border-border py-4" aria-label={t('entryActions')}>
    <h2 className="font-semibold">{t('entryActions')}</h2>
    <div className={compact ? 'flex flex-wrap gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
      {create && <Button asChild className="justify-start"><Link to="/training" search={{ mode: 'court', create: true }}><Plus />{t('createCourt')}</Link></Button>}
      {library && <Button asChild variant="outline" className="justify-start"><Link to="/training" search={{ mode: 'library' }}><BookOpen />{t('browseExercise')}</Link></Button>}
      {lessons && <Button asChild variant="outline" className="justify-start"><Link to="/training" search={{ mode: 'learn' }}><GraduationCap />{t('browseLesson')}</Link></Button>}
      {approved && <Button asChild variant="outline" className="justify-start"><Link to="/progress" search={{ goal: true }}><Target />{t('setGoalAction')}</Link></Button>}
    </div>
    {(catalog?.access && catalog.canAuthor || learn?.author) && <p className="text-xs text-muted-foreground">{t('existingDrafts')}</p>}
  </section>;
}
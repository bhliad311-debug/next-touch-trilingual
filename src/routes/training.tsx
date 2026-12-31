import { RotationMark } from '@/components/next-touch/daily-art';
import { MatchWorkspace } from '@/components/next-touch/match-workspace';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowRight, ChevronLeft, Volleyball, Route as RouteIcon } from 'lucide-react';
import { LearnWorkspace } from '@/components/next-touch/learn-workspace';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useAuth } from '@/components/next-touch/auth-provider';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
import { CourtWorkspace } from '@/components/next-touch/court-workspace';
import { CatalogWorkspace } from '@/components/next-touch/catalog-workspace';
import { CoachAiWorkspace } from '@/components/next-touch/coach-ai-workspace';
import { StrengthWorkspace } from '@/components/next-touch/strength-workspace';
import { SignInGate } from '@/components/next-touch/sign-in-gate';
import { EntryActions } from '@/components/next-touch/entry-actions';
import { TacticsBoard } from '@/components/next-touch/tactics-board';
import { WorkoutStrip } from '@/components/next-touch/assignment-workspace';
import { getToday } from '@/lib/next-touch/today.functions';
import { trainingArea, TRAINING_AREAS, type TrainingMode } from '@/lib/next-touch/training-nav';

export const Route = createFileRoute('/training')({
  validateSearch: (search: Record<string, unknown>): { mode?: TrainingMode; drill?:string|undefined; session?: string | undefined; lesson?: string | undefined; create?: boolean; team?: string | undefined; game?: string | undefined } => ({ drill:typeof search['drill']==='string'?search['drill']:undefined, mode: search['mode'] === 'match' ? 'match' : search['mode'] === 'strength' ? 'strength' : search['mode'] === 'library' ? 'library' : search['mode'] === 'learn' ? 'learn' : search['mode'] === 'ai' ? 'ai' : search['mode'] === 'tactics' ? 'tactics' : 'court', session: typeof search['session']==='string'?search['session']:undefined, lesson: typeof search['lesson']==='string'?search['lesson']:undefined, create: search['create'] === true, team: typeof search['team'] === 'string' ? search['team'] : undefined, game: typeof search['game'] === 'string' ? search['game'] : undefined }),
  head: () => pageHead('אימונים', 'אימוני מגרש וכוח במרחב כדורעף אחד.'),
  component: Training,
});
const words = {
  he: { areas: { court: 'מגרש', fitness: 'כושר', learn: 'למידה' }, modes: { court: 'תכנון וביצוע', library: 'ספריית תרגילים', ai: 'עוזר למאמן', strength: 'כוח', learn: 'שיעורים', tactics: 'סבבים ⁦5–1⁩' }, games: 'משחקים', gamesHint: 'ניקוד, הרכבים וסיכום', tactics: 'לוח טקטי', tacticsHint: 'סבבים ⁦5–1⁩ לפי תפקיד', areasLabel: 'תחום אימון', back: 'חזרה לאימון', big: 'משחק וטקטיקה' },
  en: { areas: { court: 'Court', fitness: 'Fitness', learn: 'Learn' }, modes: { court: 'Plan and run', library: 'Exercise library', ai: 'Coach assistant', strength: 'Strength', learn: 'Lessons', tactics: '5–1 rotations' }, games: 'Games', gamesHint: 'Scoring, lineups and summary', tactics: 'Tactics board', tacticsHint: '5–1 rotations by role', areasLabel: 'Training area', back: 'Back to training', big: 'Games and tactics' },
  ru: { areas: { court: 'Площадка', fitness: 'Фитнес', learn: 'Обучение' }, modes: { court: 'План и проведение', library: 'Библиотека упражнений', ai: 'Помощник тренера', strength: 'Сила', learn: 'Уроки', tactics: 'Расстановки 5–1' }, games: 'Матчи', gamesHint: 'Счёт, составы и итог', tactics: 'Тактическая доска', tacticsHint: 'Расстановки 5–1 по ролям', areasLabel: 'Раздел тренировок', back: 'Назад к тренировкам', big: 'Матчи и тактика' },
} as const;
function Training() {
  const { locale } = useLocale(); const { user } = useAuth(); const { mode = 'court', session, lesson, create, team, game, drill } = Route.useSearch(); const navigate = Route.useNavigate(); const w = words[locale];
  // The same request Today makes: the games entry is offered only to an account with a coaching context. The destination still checks access itself.
  const load = useServerFn(getToday); const today = useQuery({ queryKey: ['today', user?.id, '', locale], queryFn: () => load({ data: { locale } }), enabled: !!user });
  const coach = today.data?.state === 'approved' && today.data.contexts.some(c => c.kind === 'staff');
  const ctx = today.data?.contexts.find(c => c.key === today.data?.selectedKey);
  const calendarTeam = !coach && !session && !create && today.data?.state === 'approved' && !today.data.denied && (ctx?.kind === 'trainee' || ctx?.kind === 'guardian') ? ctx.teamId : null;
  const landing = mode === 'court' && !session && !create;
  const area = trainingArea(mode);
  // The match experience is a screen of its own: one way back, nothing competing with the score.
  if (mode === 'match') return <><PageHeading title="training" /><Link className="tr-back" to="/training" search={{ mode: 'court' }}><ArrowRight className="ltr:rotate-180" aria-hidden />{w.back}</Link><div className="nt-pane" key="match"><MatchWorkspace teamId={team} matchId={game} onTeam={id => void navigate({to:'.', search:prev => ({...prev, team:id || undefined, game:undefined}), resetScroll:false})} onMatch={id => void navigate({to:'.', search:prev => ({...prev, game:id ?? undefined}), resetScroll:false})}/></div></>;
  const modes = area ? TRAINING_AREAS[area] : [];
  return <><PageHeading title="training" />
    <nav className={landing ? 'tr-big daily-training' : 'tr-big'} aria-label={w.big}>
      {coach && <Link className="tr-card" data-kind="games" to="/training" search={{ mode: 'match' }}><Volleyball aria-hidden /><span><b>{w.games}</b><small>{w.gamesHint}</small></span><ChevronLeft className="ltr:rotate-180" aria-hidden /></Link>}
      <Link className="tr-card" data-kind="tactics" to="/training" search={{ mode: 'tactics' }} aria-current={mode === 'tactics' ? 'page' : undefined}>{landing ? <><span><b>{w.tactics}</b><small>{w.tacticsHint}</small><ArrowRight className="rtl:rotate-180" aria-hidden /></span><RotationMark /></> : <><RouteIcon aria-hidden /><span><b>{w.tactics}</b><small>{w.tacticsHint}</small></span><ChevronLeft className="ltr:rotate-180" aria-hidden /></>}</Link>
    </nav>
    <nav className="seg tr-areas" aria-label={w.areasLabel}>{(Object.keys(TRAINING_AREAS) as (keyof typeof TRAINING_AREAS)[]).map(a => <Link key={a} to="/training" search={{ mode: TRAINING_AREAS[a][0] }} aria-current={area === a ? 'page' : undefined} data-area={a}>{w.areas[a]}</Link>)}</nav>
    {modes.length > 1 && <nav className="tr-modes" aria-label={area ? w.areas[area] : undefined}>{modes.filter(m => m !== 'ai' || coach || mode === 'ai').map(m => <Link key={m} to="/training" search={{ mode: m }} aria-current={mode === m ? 'page' : undefined}>{w.modes[m]}</Link>)}</nav>}
    <div className="nt-pane" key={mode}>{mode==='tactics'?<TacticsBoard/>:mode==='ai'?<SignInGate from="ai"><CoachAiWorkspace/></SignInGate>:mode==='learn'?<LearnWorkspace lessonSlug={lesson} setOpen={slug=>void navigate({to:'.', search:{mode:'learn',lesson:slug??undefined},resetScroll:!slug})}/>:mode==='library'?<CatalogWorkspace coach={coach}/>:mode==='strength'?<StrengthWorkspace/>:<CourtWorkspace drill={create?drill:undefined} calendarTeam={calendarTeam} key={create?'create':'browse'} sessionId={session} create={create}/>}</div>
    {(mode === 'court' || mode === 'strength') && <><WorkoutStrip ctx={undefined} /><EntryActions compact /></>}
  </>;
}

import { MatchWorkspace } from '@/components/next-touch/match-workspace';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Sparkles, BookOpen, Dumbbell, GraduationCap, Volleyball, Route as RouteIcon } from 'lucide-react';
import { LearnWorkspace } from '@/components/next-touch/learn-workspace';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/next-touch/metadata';
import { CourtWorkspace } from '@/components/next-touch/court-workspace';
import { CatalogWorkspace } from '@/components/next-touch/catalog-workspace';
import { CoachAiWorkspace } from '@/components/next-touch/coach-ai-workspace';
import { StrengthWorkspace } from '@/components/next-touch/strength-workspace';
import { SignInGate } from '@/components/next-touch/sign-in-gate';
import { EntryActions } from '@/components/next-touch/entry-actions';
import { TacticsBoard } from '@/components/next-touch/tactics-board';
import { WorkoutStrip } from '@/components/next-touch/assignment-workspace';
export const Route = createFileRoute('/training')({
  validateSearch: (search: Record<string, unknown>): { mode?: 'court' | 'strength' | 'library' | 'learn' | 'ai' | 'tactics' | 'match'; session?: string | undefined; lesson?: string | undefined; create?: boolean; team?: string | undefined; game?: string | undefined } => ({ mode: search['mode'] === 'match' ? 'match' : search['mode'] === 'strength' ? 'strength' : search['mode'] === 'library' ? 'library' : search['mode'] === 'learn' ? 'learn' : search['mode'] === 'ai' ? 'ai' : search['mode'] === 'tactics' ? 'tactics' : 'court', session: typeof search['session']==='string'?search['session']:undefined, lesson: typeof search['lesson']==='string'?search['lesson']:undefined, create: search['create'] === true, team: typeof search['team'] === 'string' ? search['team'] : undefined, game: typeof search['game'] === 'string' ? search['game'] : undefined }),
  head: () => pageHead('אימונים', 'אימוני מגרש וכוח במרחב כדורעף אחד.'),
  component: Training,
});
function Training() {
  const { t, locale } = useLocale(); const { mode, session, lesson, create, team, game } = Route.useSearch(); const navigate = Route.useNavigate();
  const strength = mode === 'strength'; const Icon = strength ? Dumbbell : Volleyball;
  return <><PageHeading title="training" /><EntryActions compact /><WorkoutStrip ctx={undefined} /><div className="mode-tabs">{(['court', 'match', 'tactics', 'library', 'learn', 'strength', 'ai'] as const).map(item => <Button key={item} variant={mode === item ? 'default' : 'outline'} asChild><Link to="/training" search={{ mode: item }} aria-current={mode === item ? 'page' : undefined}>{item === 'match' ? <Volleyball /> : item === 'court' ? <Volleyball /> : item === 'library' ? <BookOpen /> : item === 'learn' ? <GraduationCap /> : item === 'ai' ? <Sparkles /> : item === 'tactics' ? <RouteIcon /> : <Dumbbell />}{item === 'match' ? ({he:'משחקים',en:'Games',ru:'Матчи'})[locale] : t(item)}</Link></Button>)}</div><div className="nt-pane" key={mode}>{mode==='match'?<MatchWorkspace teamId={team} matchId={game} onTeam={id => void navigate({to:'.', search:prev => ({...prev, team:id || undefined, game:undefined}), resetScroll:false})} onMatch={id => void navigate({to:'.', search:prev => ({...prev, game:id ?? undefined}), resetScroll:false})}/>:mode==='tactics'?<TacticsBoard/>:mode==='ai'?<SignInGate from="ai"><CoachAiWorkspace/></SignInGate>:mode==='learn'?<LearnWorkspace key={lesson??'list'} lessonSlug={lesson}/>:mode==='library'?<CatalogWorkspace/>:strength?<StrengthWorkspace/>:<CourtWorkspace key={create?'create':'browse'} sessionId={session} create={create}/>}</div></>;
}
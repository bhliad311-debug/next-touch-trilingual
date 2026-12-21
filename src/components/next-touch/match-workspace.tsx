import {YOUTH_MATCH_READY} from '@/lib/next-touch/youth-match';
import { useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { getMatchWorkspace, getMatch, setAthleteMatchProfile, saveMatch, commandMatch, recordMatchEvent, undoMatchEvent, correctMatchEvent, getMatchStatistics,recordOtherSample,voidOtherSample } from '@/lib/next-touch/match.functions';
import { getToday } from '@/lib/next-touch/today.functions';
import { MATCH_COPY } from '@/lib/next-touch/match-center-locales';
import type { MatchPort } from '@/lib/next-touch/match-center-model';
import { Button } from '@/components/ui/button';
import { teamLabels } from '@/lib/next-touch/team-label';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { MatchCenter } from './match-center';
import { MatchDemo } from './match-demo-view';

/** Authenticated adapter. No admin key, local storage or demo switch: every call runs as the signed-in caller. */
function useMatchPort(): MatchPort {
  const workspace = useServerFn(getMatchWorkspace); const match = useServerFn(getMatch); const profile = useServerFn(setAthleteMatchProfile); const save = useServerFn(saveMatch); const command = useServerFn(commandMatch); const record = useServerFn(recordMatchEvent); const undo = useServerFn(undoMatchEvent); const correct = useServerFn(correctMatchEvent); const stats = useServerFn(getMatchStatistics);
  const sample=useServerFn(recordOtherSample),voidSample=useServerFn(voidOtherSample);
  return useMemo(() => ({ otherSample:input=>sample({data:input}),voidSample:id=>voidSample({data:{id}}),workspace: teamId => workspace({ data: { teamId } }), match: matchId => match({ data: { matchId } }), setProfile: input => profile({ data: input }), save: input => save({ data: input }), command: input => command({ data: input }), record: input => record({ data: input }), undo: input => undo({ data: input }), correct: input => correct({ data: input }), statistics: input => stats({ data: input }) }), [workspace, match, profile, save, command, record, undo, correct, stats,sample,voidSample]);
}
/** Team selection is not a saved lineup. A requested inaccessible team never falls back. Remounting clears the previous scope. */
type Selection = { teamId?: string | undefined; matchId?: string | undefined; onTeam?: ((id: string) => void) | undefined; onMatch?: ((id: string | null) => void) | undefined };
export function MatchWorkspace(props: Selection) {
  const { user, ready } = useAuth(); const { locale } = useLocale();
  if (!ready) return <p>{MATCH_COPY[locale].loading}</p>;
  return user ? <CoachGames key={user.id} {...props} /> : <MatchDemo locale={locale} />;
}
function CoachGames({ teamId, matchId, onTeam, onMatch }: Selection) {
  const { user } = useAuth(); const { locale } = useLocale(); const c = MATCH_COPY[locale]; const port = useMatchPort(); const load = useServerFn(getToday); const [local, setLocal] = useState(teamId ?? ''); const selected = onTeam ? teamId ?? '' : local; const select = (id: string) => { setLocal(id); onTeam?.(id); };
  const access = useQuery({ queryKey: ['today', user?.id, '', locale], queryFn: () => load({ data: { locale } }), gcTime: 0, retry: false, refetchOnWindowFocus: 'always' });
  const raw = access.data?.state === 'approved' ? access.data.contexts.filter(ctx => ctx.kind === 'staff' && ctx.teamId).map(ctx => ({ id: ctx.teamId!, name: ctx.teamName ?? ctx.label })) : [];
  // The team is chosen by id; a machine-made name is shown as a numbered team, never as a raw string.
  const labels = teamLabels(raw, locale); const teams = raw.map(team => ({ id: team.id, name: labels.get(team.id) ?? c.team }));
  return <><p className="mc-muted">{YOUTH_MATCH_READY?({he:'מאמן משויך בלבד · סגל מאומת עם הרשאה תקפה',en:'Assigned coaches only · verified, eligible roster',ru:'Только назначенные тренеры · проверенный состав с разрешением'}[locale]):c.realNote}</p>{access.isPending ? <p role="status">{c.loading}</p> : access.isError ? <div role="alert"><p>{c.unavailable}</p><Button onClick={() => void access.refetch()}>{c.retry}</Button></div> : <>
    <label className="mc-team-select">{c.team}<select value={selected} onChange={e => select(e.target.value)}><option value="">{c.chooseTeam}</option>{teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
    {selected ? <MatchCenter key={(user?.id ?? '') + selected} port={port} scope={user!.id} teamId={selected} teamName={teams.find(team => team.id === selected)?.name ?? c.team} c={c} locale={locale} matchId={matchId} onMatch={onMatch} /> : !teams.length ? <p>{c.noTeams}</p> : null}
  </>}<details className="mc-demo-secondary"><summary>{c.demo}</summary><MatchDemo locale={locale} /></details></>;
}

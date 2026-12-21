import { describe, expect, it } from 'vitest';
import { allowedActions, attribution, COURT_ORDER, detailInTeam, errorsOf, lastLineup, lineupIssue, matchStage, personalWinners, proposeLineup, proposeSides, reuseLineup, repeatPointTap, sideTotal, toLineup, type MatchDetail, type MatchPort, type Participant } from '@/lib/next-touch/match-center-model';
import { createMatchEngine, demoMatchData, demoAthlete, DEMO_TEAM, DEMO_SIDES, DEMO_ORDER, DEMO_LIBERO, type DemoData } from '@/lib/next-touch/match-demo';
import type { Action, MatchCorrection, Side } from '@/lib/next-touch/match-model';
import { MATCH_COPY } from '@/lib/next-touch/match-center-locales';

let next = 0; const op = () => `a0000000-0000-4000-8000-${(next += 1).toString().padStart(12, '0')}`;
const now = () => Date.parse('2027-01-03T12:00:00Z');
async function fresh(kind: 'internal' | 'external' = 'internal') {
  const data = await demoMatchData(now()); const access = { approved: true, assigned: true, team: DEMO_TEAM };
  const port = createMatchEngine(data, { can: team => access.approved && access.assigned && team === access.team, now });
  const w = await port.workspace(DEMO_TEAM); const id = op();
  let r = await port.save({ id, teamId: DEMO_TEAM, operationId: op(), revision: 0, match: { kind, homeLabel: '', awayLabel: kind === 'external' ? 'Synthetic rivals' : '', scheduledAt: null, participants: w.roster.map(a => ({ athleteId: a.id, side: kind === 'external' ? 0 : DEMO_SIDES[a.jersey_number!]! })) } });
  r = await port.command({ matchId: id, operationId: op(), revision: r.revision, command: { action: 'start' } });
  const d = await port.match(id); const pid = (n: number) => d.participants.find(p => p.jersey_number === n)!.id;
  const line = (s: Side) => ({ slots: DEMO_ORDER[s].map(pid), libero: pid(DEMO_LIBERO[s]) });
  r = await port.command({ matchId: id, operationId: op(), revision: r.revision, command: { action: 'open_set', firstServingSide: 1, lineups: kind === 'internal' ? { home: line(0), away: line(1) } : { home: line(0) } } });
  const setId = r.set_id!; let revision = (await port.match(id)).sets[0]!.revision;
  const rally = async (winnerSide: Side, action: Action, player: number | null = null, zone: number | null = null) => { const reply = await port.record({ setId, operationId: op(), revision, event: { kind: 'rally', winnerSide, ...attribution(action, player ? pid(player) : null, zone) } }); revision = reply.revision; return reply; };
  return { data, access, port, id, pid, setId, rally, get revision() { return revision; } };
}

it('one legal three-rally script: B #9 serve error, A #7 kill from 4, B unassigned = A 2–1; one winner, one error, no extra personal point', async () => {
  const f = await fresh(); const before = (await f.port.match(f.id)).sets[0]!.state;
  expect(before.server).toBe(f.pid(9));
  await f.rally(0, 'serve_error', 9); const after = (await f.port.match(f.id)).sets[0]!.state;
  expect(after.serving_side).toBe(0); expect(after.court[0].find(p => p.participant_id === f.pid(7))?.position).toBe(4);
  await f.rally(0, 'attack_kill', 7, 4); await f.rally(1, 'point');
  expect((await f.port.match(f.id)).sets[0]!.state.points).toEqual([2, 1]);
  const stats = await f.port.statistics({ teamId: DEMO_TEAM, matchId: f.id });
  expect(stats.players.find(p => p.jersey_number === 7)).toMatchObject({ points: 1, attack_kills: 1, zones: { '4': 1 } });
  expect(stats.players.find(p => p.jersey_number === 9)).toMatchObject({ points: 0, serve_errors: 1 });
  expect(personalWinners(stats)).toBe(1); expect(sideTotal(stats, 1).unattributed_points).toBe(1); expect(sideTotal(stats, 0).opponent_error_points).toBe(1);
});
it('undo B last point restores 2–0; correcting #7 origin to 2 changes neither score nor server', async () => {
  const f = await fresh(); await f.rally(0, 'serve_error', 9); const kill = await f.rally(0, 'attack_kill', 7, 4); await f.rally(1, 'point');
  const undone = await f.port.undo({ setId: f.setId, operationId: op(), revision: f.revision, reason: 'Wrong point' }); expect(undone.state.points).toEqual([2, 0]);
  await f.port.correct({ eventId: kill.event_id, operationId: op(), revision: 1, correction: attribution('attack_kill', f.pid(7), 2), reason: 'Wrong zone' });
  const d = await f.port.match(f.id); expect(d.sets[0]!.state).toEqual(undone.state); expect(d.events.find(e => e.id === kill.event_id)).toMatchObject({ contact_zone: 2, revision: 2 });
  expect((await f.port.statistics({ teamId: DEMO_TEAM, matchId: f.id })).players.find(p => p.jersey_number === 7)?.zones).toEqual({ '2': 1 }); expect(f.data.history.map(h => h.change)).toEqual(['undo', 'correction']);
});
it('replayed or concurrent double taps share a receipt; a used operation with another payload and stale revision fail', async () => {
  const f = await fresh(); const input = { setId: f.setId, operationId: op(), revision: f.revision, event: { kind: 'rally' as const, winnerSide: 1 as Side, ...attribution('point', null, null) } };
  const [a, b] = await Promise.all([f.port.record(input), f.port.record(input)]); expect(a).toEqual(b); expect((await f.port.match(f.id)).sets[0]!.state.points).toEqual([0, 1]);
  await expect(f.port.record({ ...input, operationId: op() })).rejects.toThrow('Conflict');
  await expect(f.port.record({ ...input, event: { ...input.event, winnerSide: 0 } })).rejects.toThrow('Operation mismatch');
});
it('uncertain response after a successful save can retry the identical operation without another point', async () => {
  const f = await fresh(); const input = { setId: f.setId, operationId: op(), revision: f.revision, event: { kind: 'rally' as const, winnerSide: 1 as Side, ...attribution('point', null, null) } };
  const sent = await f.port.record(input); const first = (await f.port.match(f.id)).sets[0]!.state.points;
  const retry = await f.port.record(input); expect(retry).toEqual(sent); expect((await f.port.match(f.id)).sets[0]!.state.points).toEqual(first);
});
it('wrong serving side or wrong known server cannot take a serve error; impossible contacts and duplicate participants are refused atomically', async () => {
  const f = await fresh(); await expect(f.rally(0, 'serve_error', 2)).rejects.toThrow('Invalid event'); await expect(f.rally(1, 'serve_error', 1)).rejects.toThrow('Invalid event');
  expect((await f.port.match(f.id)).sets[0]!.state.points).toEqual([0, 0]);
  await expect(f.port.record({ setId: f.setId, operationId: op(), revision: f.revision, event: { kind: 'rally', winnerSide: 1, action: 'ace', participantId: f.pid(9), contactArea: 'zone', contactZone: 1 } })).rejects.toThrow();
  const w = await f.port.workspace(DEMO_TEAM); const id = op(); await expect(f.port.save({ id, teamId: DEMO_TEAM, operationId: op(), revision: 0, match: { kind: 'internal', homeLabel: '', awayLabel: '', scheduledAt: null, participants: [{ athleteId: w.roster[0]!.id, side: 0 }, { athleteId: w.roster[0]!.id, side: 1 }] } })).rejects.toThrow(); expect((await f.port.match(id)).match).toBeNull();
});
it('libero in/out, timeout cap, substitution and undo use set revisions and preserve six on court', async () => {
  const f = await fresh(); let revision = f.revision;
  const call = async (event: Parameters<MatchPort['record']>[0]['event']) => { const r = await f.port.record({ setId: f.setId, operationId: op(), revision, event }); revision = r.revision; return r; };
  let r = await call({ kind: 'libero_in', side: 0, participantId: f.pid(14), participantOutId: f.pid(12) }); expect(r.state.court[0]).toHaveLength(6); expect(r.state.libero[0]?.replaced).toBe(f.pid(12));
  await expect(call({ kind: 'substitution', side: 0, participantId: f.pid(12), participantOutId: f.pid(14) })).rejects.toThrow();
  r = await call({ kind: 'libero_out', side: 0, participantId: f.pid(12), participantOutId: f.pid(14) }); expect(r.state.libero[0]?.replaced).toBeNull();
  await call({ kind: 'timeout', side: 0 }); await call({ kind: 'timeout', side: 0 }); await expect(call({ kind: 'timeout', side: 0 })).rejects.toThrow('Conflict');
  const a = f.data.athletes.find(x => x.jersey_number === 14)!; await f.port.save({ id: f.id, teamId: DEMO_TEAM, operationId: op(), revision: (await f.port.match(f.id)).match!.revision, match: { kind: 'internal', homeLabel: '', awayLabel: '', scheduledAt: null, participants: f.data.participants.filter(p => p.match_id === f.id).map(p => ({ athleteId: p.athlete_id, side: p.side as Side })) } });
  // An extra reserve is added on the live match through saveMatch; its own frozen identity is separate from the libero.
  const reserve = { ...a, id: op(), jersey_number: 15, primary_position: 'OH' }; f.data.athletes.push(reserve); const d = await f.port.match(f.id);
  await f.port.save({ id: f.id, teamId: DEMO_TEAM, operationId: op(), revision: d.match!.revision, match: { kind: 'internal', homeLabel: '', awayLabel: '', scheduledAt: null, participants: [...d.participants.map(p => ({ athleteId: p.athlete_id, side: p.side as Side })), { athleteId: reserve.id, side: 0 }] } });
  const rp = (await f.port.match(f.id)).participants.find(p => p.athlete_id === reserve.id)!; r = await call({ kind: 'substitution', side: 0, participantId: rp.id, participantOutId: f.pid(7) }); expect(r.state.court[0].some(p => p.participant_id === rp.id)).toBe(true); expect(r.state.substitutions[0]).toBe(1);
  const u = await f.port.undo({ setId: f.setId, operationId: op(), revision, reason: '' }); expect(u.state.court[0].some(p => p.participant_id === f.pid(7))).toBe(true); expect(u.state.substitutions[0]).toBe(0);
});
it('sets finish only through coach command; another set opens from stored starting lineups, completion/cancellation deny later rallies', async () => {
  const f = await fresh(); await f.rally(0, 'serve_error', 9); const d = await f.port.match(f.id);
  let receipt = await f.port.command({ matchId: f.id, operationId: op(), revision: d.match!.revision, command: { action: 'finish_set' } });
  expect(matchStage(await f.port.match(f.id))).toBe('lineup');
  const line = (s: Side) => reuseLineup(lastLineup(d, s), d.participants.filter(p => p.side === s)); const home = line(0); const away = line(1); if (!home.ok || !away.ok) throw new Error('lineup');
  receipt = await f.port.command({ matchId: f.id, operationId: op(), revision: receipt.revision, command: { action: 'open_set', firstServingSide: 0, lineups: { home: toLineup(home.lineup, d.participants), away: toLineup(away.lineup, d.participants) } } });
  const second = (await f.port.match(f.id)).sets[1]!; expect(second.number).toBe(2); expect(second.state.points).toEqual([0, 0]);
  receipt = await f.port.command({ matchId: f.id, operationId: op(), revision: receipt.revision, command: { action: 'cancel', reason: 'Practice over' } }); expect(receipt.status).toBe('cancelled');
  await expect(f.port.record({ setId: second.id, operationId: op(), revision: second.revision + 1, event: { kind: 'rally', winnerSide: 0, ...attribution('point', null, null) } })).rejects.toThrow('Conflict');
});
it('an external opponent has no identity, lineup or personal attribution; its point and our detailed error remain team points', async () => {
  const f = await fresh('external'); await f.rally(1, 'point'); const d = await f.port.match(f.id);
  expect(d.participants.every(p => p.side === 0)).toBe(true); expect(d.sets[0]!.state.server).toBeNull(); const s = await f.port.statistics({ teamId: DEMO_TEAM, matchId: f.id }); expect(s.players).toEqual([]); expect(sideTotal(s, 1).points).toBe(1);
  await expect(f.rally(1, 'attack_kill', 9, 4)).rejects.toThrow('Invalid event');
});
it('profile numbers are optional, unique among active adults; start snapshots names/numbers and retains history after roster edits', async () => {
  const f = await fresh(); const current = await f.port.match(f.id);
  expect(await f.port.setProfile({ athleteId: demoAthlete(7), jerseyNumber: 9, primaryPosition: 'OH', secondaryPosition: null, reason: '' })).toEqual({ ok: false, error: 'jersey_taken' });
  expect(await f.port.setProfile({ athleteId: demoAthlete(7), jerseyNumber: 17, primaryPosition: 'OH', secondaryPosition: null, reason: '' })).toEqual({ ok: true });
  expect((await f.port.match(f.id)).participants.find(p => p.athlete_id === demoAthlete(7))?.jersey_number).toBe(7); expect((await f.port.workspace(DEMO_TEAM)).roster.find(a => a.id === demoAthlete(7))?.jersey_number).toBe(17);
});
it('same-session suspension/revocation blocks reads and retry receipts; wrong team never falls back; active minor cannot join', async () => {
  const f = await fresh(); const input = { setId: f.setId, operationId: op(), revision: f.revision, event: { kind: 'rally' as const, winnerSide: 1 as Side, ...attribution('point', null, null) } }; await f.port.record(input);
  f.access.approved = false; expect((await f.port.match(f.id)).match).toBeNull(); await expect(f.port.record(input)).rejects.toThrow('Forbidden'); await expect(f.port.statistics({ teamId: DEMO_TEAM })).rejects.toThrow('Forbidden');
  f.access.approved = true; f.access.assigned = false; expect(await f.port.workspace(DEMO_TEAM)).toEqual({ canManage: false, roster: [], matches: [] });
  f.access.assigned = true; expect((await f.port.workspace(op())).canManage).toBe(false);
  const minor = { ...f.data.athletes[0]!, id: op(), adult: false, jersey_number: null }; f.data.athletes.push(minor); expect((await f.port.workspace(DEMO_TEAM)).roster.some(a => a.id === minor.id)).toBe(false);
  await expect(f.port.save({ id: op(), teamId: DEMO_TEAM, operationId: op(), revision: 0, match: { kind: 'internal', homeLabel: '', awayLabel: '', scheduledAt: null, participants: [{ athleteId: minor.id, side: 0 }] } })).rejects.toThrow('active adult');
});
it('synthetic read-back after reconstructing an adapter uses stored revisions, not a new game (not database proof)', async () => {
  const f = await fresh(); await f.rally(0, 'serve_error', 9); const port = createMatchEngine(structuredClone(f.data)); const d = await port.match(f.id); expect(d.sets[0]!.state.points).toEqual([1, 0]); expect(d.sets[0]!.revision).toBe(f.revision); expect(d.participants.find(p => p.jersey_number === 9)?.id).toBe(f.pid(9));
});
it('aggregates the same athlete across two games, excludes undone points, isolates match/set/date ranges, and never claims efficiency', async () => {
  const f = await fresh(); await f.rally(0, 'serve_error', 9); await f.rally(0, 'attack_kill', 7, 4);
  const all = await f.port.statistics({ teamId: DEMO_TEAM }); expect(all.matches).toBe(2); expect(all.players.find(p => p.athlete_id === demoAthlete(7))?.points).toBe(3);
  const only = await f.port.statistics({ teamId: DEMO_TEAM, from: '2027-01-03T00:00:00Z', to: '2027-01-04T00:00:00Z' }); expect(only.matches).toBe(1); expect(only.players.find(p => p.jersey_number === 7)?.points).toBe(1);
  const set = await f.port.statistics({ teamId: DEMO_TEAM, matchId: f.id, setId: f.setId }); expect(set.sets).toBe(1); expect(set.sides.map(s => s.points)).toEqual([2, 0]); expect(JSON.stringify(all)).not.toMatch(/efficien|percent/);
});
it('lineup helpers keep physical geometry, reject duplicates/seventh-on-court, check prior athlete identity, and suggest only current active roster', async () => {
  const f = await fresh(); const d = await f.port.match(f.id); expect(detailInTeam(d, DEMO_TEAM)).toBe(true); expect(detailInTeam(d, op())).toBe(false); const pool = d.participants.filter(p => p.side === 0); const l = proposeLineup(pool); expect(lineupIssue(l, pool)).toBeNull(); expect(COURT_ORDER).toEqual([4, 3, 2, 5, 6, 1]);
  expect(lineupIssue({ ...l, libero: l.slots[0]! }, pool)).toBe('duplicate'); expect(lineupIssue({ ...l, slots: [...l.slots, l.libero] }, pool)).toBe('incomplete');
  expect(reuseLineup(lastLineup(d, 0), pool.filter(p => p.jersey_number !== 7)).ok).toBe(false);
  const roster = (await f.port.workspace(DEMO_TEAM)).roster; const inactive = { ...roster[0]!, active: false }; expect(proposeSides([inactive, ...roster.slice(1)], 'internal').some(p => p.athleteId === inactive.id)).toBe(false);
  expect(proposeSides(roster, 'external').every(p => p.side === 0)).toBe(true);
});
it('detail options respect serving context and contact-area validations, and share complete translations', () => {
  expect(allowedActions(0, 1)).toContain('serve_error'); expect(allowedActions(0, 1)).not.toContain('ace'); expect(attribution('point', op(), 4)).toEqual({ action: 'point', participantId: null, contactArea: 'unknown', contactZone: null });
  expect(attribution('serve_error', null, 4).contactArea).toBe('service'); expect(attribution('attack_kill', null, 2).contactZone).toBe(2);
  for (const locale of ['he', 'en', 'ru'] as const) { expect(Object.keys(MATCH_COPY[locale]).sort()).toEqual(Object.keys(MATCH_COPY.he).sort()); expect(Object.values(MATCH_COPY[locale]).every(Boolean)).toBe(true); }
});

it('rapid same-side repeat taps are one gesture, but another side or a later tap is another point', () => { expect(repeatPointTap(null, 0, 1000)).toBe(false); expect(repeatPointTap({side:0,at:1000}, 0, 1120)).toBe(true); expect(repeatPointTap({side:0,at:1000}, 1, 1120)).toBe(false); expect(repeatPointTap({side:0,at:1000}, 0, 1350)).toBe(false); });

it('only the receiving winner rotates, clockwise, and both sides return to their starting six',async()=>{
 const f=await fresh();
 const state=async()=>(await f.port.match(f.id)).sets[0]!.state;
 const order=(s:Awaited<ReturnType<typeof state>>,i:Side)=>[...s.court[i]].sort((a,b)=>a.position-b.position).map(a=>a.participant_id);
 const initial=await state();
 for(let i=0;i<6;i++)for(const winner of [0,1] as const){
   const before=await state(),other=winner===0?1:0;
   await f.rally(winner,'point');
   const after=await state(),previous=order(before,winner);
   expect(order(after,winner)).toEqual([...previous.slice(1),previous[0]]);
   expect(order(after,other)).toEqual(order(before,other));
   expect(after.server).toEqual(previous[1]);
   await f.rally(winner,'point');
   expect(order(await state(),winner)).toEqual(order(after,winner));
 }
 for(const side of [0,1] as const)expect(order(await state(),side)).toEqual(order(initial,side));
});

import { actingSide, commandSchema, correctionSchema, eventSchema, matchSchema, profileSchema, type MatchSetState, type MatchStatistics, type Side } from './match-model';
import type { EventReceipt, EventRow, LineupSlot, MatchDetail, MatchPort, MatchSummary, Participant, Receipt, RosterRow, SetRow } from './match-center-model';

/**
 * Synthetic stand-in for the match storage, for the labelled demonstration, the browser harness and offline tests only.
 * It answers the same nine operations with the same refusals as the database functions (migration 0028): replayed
 * operation ids, revision conflicts, state rebuilt from the starting lineup plus the non-voided log, counts only.
 * Everything lives in the object passed in — invented people, memory only, no request, no real roster.
 * It is not the product's storage and proves nothing about database access rules.
 */
type Athlete = RosterRow & { adult: boolean };
type Match = MatchSummary & { team_id: string; cancel_reason: string; created: number };
type Stored = { match_id: string };
export type DemoData = {
  teamId: string; athletes: Athlete[]; matches: Match[]; participants: (Participant & Stored)[]; sets: (SetRow & Stored & { next_sequence: number })[];
  lineups: (LineupSlot & Stored)[]; events: (EventRow & Stored & { operation_id: string })[]; history: { event_id: string; change: 'undo' | 'correction'; reason: string }[];
  ops: Record<string, { payload: string; result: unknown }>; counter: number;
};
export const emptyDemo = (teamId: string, athletes: Athlete[] = []): DemoData => ({ teamId, athletes, matches: [], participants: [], sets: [], lineups: [], events: [], history: [], ops: {}, counter: 0 });

const SCORING = ['attack_kill', 'block', 'ace', 'tip']; const ERRORS = ['serve_error', 'other_error'];
const refuse = (message: string): never => { throw new Error(message); };

export function createMatchEngine(data: DemoData, opts: { can?: (teamId: string) => boolean; now?: () => number } = {}): MatchPort {
  const can = (teamId: string | undefined) => teamId === data.teamId && (opts.can ? opts.can(teamId) : true);
  const stamp = () => new Date(opts.now ? opts.now() : Date.now()).toISOString();
  const newId = () => { data.counter += 1; return `d0000000-0000-4000-8000-${data.counter.toString(16).padStart(12, '0')}`; };
  /** One operation either applies completely or leaves nothing behind; a repeated id returns the first answer. */
  const once = <T>(operationId: string, payload: unknown, run: () => T): T => {
    const sig = JSON.stringify(payload); const old = data.ops[operationId];
    if (old) { if (old.payload !== sig) refuse('Operation mismatch'); return structuredClone((old as { result: T }).result); }
    const before = structuredClone(data);
    try { const result = run(); data.ops[operationId] = { payload: sig, result: structuredClone(result) }; return result; }
    catch (e) { Object.assign(data, before); throw e; }
  };
  const matchOf = (id: string) => data.matches.find(m => m.id === id);
  const setOf = (id: string) => data.sets.find(s => s.id === id);
  const people = (matchId: string) => data.participants.filter(p => p.match_id === matchId);

  function setState(setId: string): MatchSetState {
    const s = setOf(setId) as SetRow; const pts: [number, number] = [0, 0]; const rot: [number, number] = [0, 0]; const tos: [number, number] = [0, 0]; const subs: [number, number] = [0, 0];
    const court: (string | null)[][] = [Array.from({ length: 6 }, () => null), Array.from({ length: 6 }, () => null)]; const lib: (string | null)[] = [null, null]; const lfor: (string | null)[] = [null, null];
    let serving = s.first_serving_side as Side;
    for (const l of data.lineups.filter(x => x.set_id === setId)) { if (l.slot === 0) lib[l.side] = l.participant_id; else (court[l.side] as (string | null)[])[l.slot - 1] = l.participant_id; }
    for (const e of data.events.filter(x => x.set_id === setId && !x.voided_at).sort((a, b) => a.sequence - b.sequence)) {
      if (e.kind === 'rally') { const w = e.winner_side as Side; pts[w] += 1; if (w !== serving) { serving = w; rot[w] = (rot[w] + 1) % 6; } continue; }
      const i = e.acting_side as Side;
      if (e.kind === 'timeout') { tos[i] += 1; continue; }
      const row = court[i] as (string | null)[]; row.forEach((id, j) => { if (id === e.participant_out_id) row[j] = e.participant_id; });
      if (e.kind === 'substitution') subs[i] += 1; else lfor[i] = e.kind === 'libero_in' ? e.participant_out_id : null;
    }
    const cells = (i: Side) => (court[i] as (string | null)[]).flatMap((id, j) => (id ? [{ position: ((j - rot[i]) % 6 + 6) % 6 + 1, participant_id: id }] : []));
    const libero = (i: Side) => (lib[i] ? { participant_id: lib[i] as string, replaced: lfor[i] ?? null } : null);
    return { points: pts, serving_side: serving, rotations: [rot[0] + 1, rot[1] + 1], server: (court[serving] as (string | null)[])[rot[serving]] ?? null, court: [cells(0), cells(1)], libero: [libero(0), libero(1)], timeouts: tos, substitutions: subs };
  }
  function refresh(setId: string): MatchSetState {
    const s = setOf(setId) as SetRow; const st = setState(setId);
    s.state = st; s.home_points = st.points[0]; s.away_points = st.points[1]; s.serving_side = st.serving_side; s.revision += 1; return st;
  }
  const liveAdult = (athleteId: string) => data.athletes.some(a => a.id === athleteId && a.adult && a.active);

  return {
    async workspace(teamId) {
      if (!can(teamId)) return { canManage: false, roster: [], matches: [] };
      return structuredClone({ canManage: true, roster: data.athletes.filter(a => a.adult).map(({ adult: _adult, ...r }) => r).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
        matches: [...data.matches].sort((a, b) => b.created - a.created).map(({ team_id: _t, cancel_reason: _c, created: _n, ...m }) => m) });
    },
    async match(matchId) {
      const m = matchOf(matchId); if (!m || !can(m.team_id)) return { match: null, participants: [], sets: [], lineups: [], events: [] };
      const { created: _n, ...match } = m; const strip = <T extends Stored>({ match_id: _m, ...row }: T) => row;
      return structuredClone({ match, participants: people(matchId).map(strip).sort((a, b) => a.side - b.side || (a.jersey_number ?? 100) - (b.jersey_number ?? 100)), sets: data.sets.filter(s => s.match_id === matchId).map(strip).sort((a, b) => a.number - b.number),
        lineups: data.lineups.filter(l => l.match_id === matchId).map(strip), events: data.events.filter(e => e.match_id === matchId).map(strip).sort((a, b) => a.set_id.localeCompare(b.set_id) || a.sequence - b.sequence) }) as MatchDetail;
    },
    async setProfile(raw) {
      const p = profileSchema.parse(raw); const a = data.athletes.find(x => x.id === p.athleteId);
      if (!a || !can(data.teamId) || !a.adult) return { ok: false, error: 'denied' };
      if (p.jerseyNumber !== null && a.active && data.athletes.some(o => o.active && o.jersey_number === p.jerseyNumber && o.id !== a.id)) return { ok: false, error: 'jersey_taken' };
      a.jersey_number = p.jerseyNumber; a.primary_position = p.primaryPosition; a.secondary_position = p.secondaryPosition; return { ok: true };
    },
    async save(raw) {
      if (!can(raw.teamId)) refuse('Forbidden'); const input = matchSchema.parse(raw.match);
      return once<Receipt>(raw.operationId, { kind: 'match', id: raw.id, team: raw.teamId, revision: raw.revision, match: input }, () => {
        let m = matchOf(raw.id);
        if (!m) { if (raw.revision !== 0) refuse('Conflict');
          m = { id: raw.id, team_id: raw.teamId, kind: input.kind, home_label: input.homeLabel, away_label: input.awayLabel, status: 'draft', scheduled_at: input.scheduledAt, started_at: null, finished_at: null, cancel_reason: '', revision: 1, created: opts.now ? opts.now() : Date.now() };
          data.matches.push(m);
        } else {
          if (m.team_id !== raw.teamId) refuse('Forbidden');
          if (m.revision !== raw.revision || !['draft', 'live'].includes(m.status) || (m.status === 'live' && m.kind !== input.kind)) refuse('Conflict');
          const kept = (p: Participant) => input.participants.some(x => x.athleteId === p.athlete_id && x.side === p.side);
          if (m.status === 'live' && people(m.id).some(p => !kept(p))) refuse('Conflict');
          if (m.status === 'draft') data.participants = data.participants.filter(p => p.match_id !== raw.id || kept(p));
          Object.assign(m, { kind: input.kind, home_label: input.homeLabel, away_label: input.awayLabel, scheduled_at: input.scheduledAt, revision: m.revision + 1 });
        }
        for (const x of input.participants) { if (people(raw.id).some(p => p.athlete_id === x.athleteId)) continue;
          const a = data.athletes.find(r => r.id === x.athleteId); if (!a) return refuse('Unknown athlete');
          if (!liveAdult(a.id)) refuse('Match data is limited to active adult athletes');
          data.participants.push({ id: newId(), match_id: raw.id, athlete_id: a.id, side: x.side, name: a.name, jersey_number: a.jersey_number, primary_position: a.primary_position, secondary_position: a.secondary_position }); }
        if (people(raw.id).length !== input.participants.length) refuse('Unknown athlete');
        return { id: m.id, status: m.status, revision: m.revision };
      });
    },
    async command(raw) {
      const found = matchOf(raw.matchId); if (!found || !can(found.team_id)) refuse('Forbidden'); const c = commandSchema.parse(raw.command);
      return once<Receipt>(raw.operationId, { kind: 'command', match: raw.matchId, revision: raw.revision, command: c }, () => {
        const m = matchOf(raw.matchId) as Match; let setId: string | null = null; const at = stamp();
        if (m.revision !== raw.revision) refuse('Conflict');
        const open = data.sets.find(s => s.match_id === m.id && s.status === 'live');
        if (c.action === 'start') {
          if (m.status !== 'draft') refuse('Conflict');
          if (people(m.id).some(p => !liveAdult(p.athlete_id))) refuse('Match data is limited to active adult athletes');
          for (const p of people(m.id)) { const a = data.athletes.find(r => r.id === p.athlete_id) as Athlete; Object.assign(p, { name: a.name, jersey_number: a.jersey_number, primary_position: a.primary_position, secondary_position: a.secondary_position }); }
          m.status = 'live'; m.started_at = at;
        } else if (c.action === 'open_set') {
          const n = data.sets.filter(s => s.match_id === m.id).length + 1; if (m.status !== 'live' || n > 5 || open) refuse('Conflict');
          setId = newId(); const id = setId;
          data.sets.push({ id, match_id: m.id, number: n, status: 'live', first_serving_side: c.firstServingSide, serving_side: c.firstServingSide, home_points: 0, away_points: 0, state: null as unknown as MatchSetState, next_sequence: 1, revision: 1, started_at: at, finished_at: null });
          ([0, 1] as const).forEach(side => { const l = side === 0 ? c.lineups.home : c.lineups.away; if (!l) return;
            const ids = [...l.slots.map((participant_id, i) => ({ participant_id, slot: i + 1 })), ...(l.libero ? [{ participant_id: l.libero, slot: 0 }] : [])];
            for (const x of ids) { if (!people(m.id).some(p => p.id === x.participant_id && p.side === side) || data.lineups.some(o => o.set_id === id && o.participant_id === x.participant_id)) refuse('Invalid command'); data.lineups.push({ set_id: id, match_id: m.id, side, ...x }); } });
          refresh(id);
        } else if (c.action === 'finish_set') {
          if (m.status !== 'live' || !open) return refuse('Conflict');
          open.status = 'completed'; open.finished_at = at; open.revision += 1; setId = open.id;
        } else if (c.action === 'complete') {
          if (m.status !== 'live' || open) refuse('Conflict'); m.status = 'completed'; m.finished_at = at;
        } else {
          if (!['draft', 'live'].includes(m.status)) refuse('Conflict');
          if (open) { open.status = 'completed'; open.finished_at = at; open.revision += 1; }
          m.status = 'cancelled'; m.finished_at = at; m.cancel_reason = c.reason;
        }
        m.revision += 1; return { id: m.id, status: m.status, revision: m.revision, set_id: setId };
      });
    },
    async record(raw) {
      const s0 = setOf(raw.setId); if (!s0 || !can(matchOf(s0.match_id)?.team_id)) refuse('Forbidden'); const e = eventSchema.parse(raw.event);
      return once<EventReceipt>(raw.operationId, { kind: 'event', set: raw.setId, revision: raw.revision, event: e }, () => {
        const s = setOf(raw.setId) as DemoData['sets'][number]; const m = matchOf(s.match_id) as Match;
        if (m.status !== 'live' || s.status !== 'live' || s.revision !== raw.revision) refuse('Conflict');
        const st = s.state; const inMatch = (id: string | null, side: number | null) => id === null || people(m.id).some(p => p.id === id && p.side === side);
        const row = { id: newId(), match_id: m.id, set_id: s.id, sequence: s.next_sequence, kind: e.kind, acting_side: null as number | null, winner_side: null as number | null, action: null as string | null, participant_id: null as string | null, participant_out_id: null as string | null,
          contact_area: null as string | null, contact_zone: null as number | null, serving_side: st.serving_side, server_participant_id: st.server, revision: 1, voided_at: null, operation_id: raw.operationId };
        if (e.kind === 'rally') {
          const aside = actingSide(e.action, e.winnerSide); const serve = e.action === 'ace' || e.action === 'serve_error';
          if (serve && e.participantId && st.server && e.participantId !== st.server) refuse('Invalid event');
          if (serve && aside !== st.serving_side) refuse('Invalid event');
          if (!inMatch(e.participantId, aside)) refuse('Invalid event');
          Object.assign(row, { acting_side: aside, winner_side: e.winnerSide, action: e.action, participant_id: e.participantId, contact_area: e.contactArea, contact_zone: e.contactZone });
        } else if (e.kind === 'timeout') {
          if ((st.timeouts[e.side] ?? 0) >= 2) refuse('Conflict'); row.acting_side = e.side;
        } else {
          const court = st.court[e.side].map(c => c.participant_id); const lb = st.libero[e.side];
          if (!court.includes(e.participantOutId) || court.includes(e.participantId) || !inMatch(e.participantId, e.side) || !inMatch(e.participantOutId, e.side)) refuse('Invalid event');
          if (e.kind === 'substitution' && lb && (e.participantId === lb.participant_id || e.participantId === lb.replaced || e.participantOutId === lb.participant_id)) refuse('Invalid event');
          if (e.kind === 'libero_in' && (!lb || lb.participant_id !== e.participantId || lb.replaced !== null)) refuse('Invalid event');
          if (e.kind === 'libero_out' && (!lb || lb.participant_id !== e.participantOutId || lb.replaced !== e.participantId)) refuse('Invalid event');
          Object.assign(row, { acting_side: e.side, participant_id: e.participantId, participant_out_id: e.participantOutId });
        }
        data.events.push(row); s.next_sequence += 1; const state = refresh(s.id);
        return { event_id: row.id, sequence: row.sequence, revision: s.revision, state };
      });
    },
    async undo(raw) {
      const s0 = setOf(raw.setId); if (!s0 || !can(matchOf(s0.match_id)?.team_id)) refuse('Forbidden'); const reason = raw.reason.trim().slice(0, 500);
      return once<EventReceipt>(raw.operationId, { kind: 'undo', set: raw.setId, revision: raw.revision, reason }, () => {
        const s = setOf(raw.setId) as DemoData['sets'][number]; const m = matchOf(s.match_id) as Match;
        if (m.status !== 'live' || s.status !== 'live' || s.revision !== raw.revision) refuse('Conflict');
        const ev = data.events.filter(x => x.set_id === s.id && !x.voided_at).sort((a, b) => b.sequence - a.sequence)[0]; if (!ev) return refuse('Nothing to undo');
        ev.voided_at = stamp(); data.history.push({ event_id: ev.id, change: 'undo', reason }); const state = refresh(s.id);
        return { event_id: ev.id, sequence: ev.sequence, revision: s.revision, state };
      });
    },
    async correct(raw) {
      const e0 = data.events.find(x => x.id === raw.eventId); if (!e0 || !can(matchOf(e0.match_id)?.team_id)) refuse('Forbidden'); const c = correctionSchema.parse(raw.correction); const reason = raw.reason.trim();
      return once(raw.operationId, { kind: 'correction', event: raw.eventId, revision: raw.revision, patch: c, reason }, () => {
        const ev = data.events.find(x => x.id === raw.eventId) as DemoData['events'][number]; const m = matchOf(ev.match_id) as Match;
        if (!['live', 'completed'].includes(m.status) || ev.kind !== 'rally' || ev.voided_at || ev.revision !== raw.revision) refuse('Conflict');
        if (reason.length < 3 || reason.length > 500) refuse('Reason required');
        const aside = actingSide(c.action, ev.winner_side as Side); const serve = c.action === 'ace' || c.action === 'serve_error';
        if (serve && c.participantId && ev.server_participant_id && c.participantId !== ev.server_participant_id) refuse('Invalid correction');
        if (serve && aside !== ev.serving_side) refuse('Invalid correction');
        if (c.participantId && !people(m.id).some(p => p.id === c.participantId && p.side === aside)) refuse('Invalid correction');
        Object.assign(ev, { action: c.action, acting_side: aside, participant_id: c.participantId, contact_area: c.contactArea, contact_zone: c.contactZone, revision: ev.revision + 1 });
        data.history.push({ event_id: ev.id, change: 'correction', reason });
        return { event_id: ev.id, revision: ev.revision };
      });
    },
    async statistics(q): Promise<MatchStatistics> {
      if (!can(q.teamId)) refuse('Forbidden');
      const scope = data.matches.filter(m => ['live', 'completed'].includes(m.status) && (!q.matchId || m.id === q.matchId) && (!q.from || (m.started_at !== null && m.started_at >= q.from)) && (!q.to || (m.started_at !== null && m.started_at < q.to)));
      const ev = data.events.filter(e => e.kind === 'rally' && !e.voided_at && (!q.setId || e.set_id === q.setId)).flatMap(e => { const m = scope.find(x => x.id === e.match_id); return m ? [{ ...e, mk: m.kind as 'external' | 'internal', z: e.contact_area === 'zone' ? String(e.contact_zone) : String(e.contact_area) }] : []; });
      const tally = (rows: typeof ev) => { const zones: Record<string, number> = {}; for (const r of rows) zones[r.z] = (zones[r.z] ?? 0) + 1; const n = (a: string) => rows.filter(r => r.action === a).length;
        return { attack_kills: n('attack_kill'), blocks: n('block'), aces: n('ace'), tips: n('tip'), serve_errors: n('serve_error'), other_errors: n('other_error'), zones }; };
      const sides = [...new Set(ev.map(e => e.mk))].sort().flatMap(mk => ([0, 1] as const).map(side => { const mine = ev.filter(e => e.mk === mk); const won = mine.filter(e => e.winner_side === side);
        return { match_kind: mk, side, points: won.length, unattributed_points: won.filter(e => e.action === 'point').length, opponent_error_points: won.filter(e => ERRORS.includes(e.action ?? '')).length, ...tally(mine.filter(e => e.acting_side === side)) }; }));
      const athleteOf = (participantId: string | null) => data.participants.find(p => p.id === participantId)?.athlete_id;
      const players = data.athletes.flatMap(a => { const rows = ev.filter(e => athleteOf(e.participant_id) === a.id); if (!rows.length) return [];
        return [{ athlete_id: a.id, name: a.name, jersey_number: a.jersey_number, points: rows.filter(e => SCORING.includes(e.action ?? '')).length, ...tally(rows) }]; })
        .sort((x, y) => y.points - x.points || x.name.localeCompare(y.name) || x.athlete_id.localeCompare(y.athlete_id));
      return { matches: scope.length, sets: new Set(ev.map(e => e.set_id)).size, sides, players };
    },
  };
}

// ---- The demonstration team. Every name and number is invented; nothing here is read from an account or a roster. ----
export const DEMO_TEAM = 'de300000-0000-4000-8000-000000000001';
const A = (n: number) => `de300000-0000-4000-8000-0000000001${n.toString().padStart(2, '0')}`;
const CAST: [number, string, 'S' | 'OH' | 'MB' | 'OPP' | 'L'][] = [[1, 'אלון', 'S'], [2, 'ברק', 'S'], [3, 'גל', 'OH'], [4, 'דור', 'OH'], [5, 'הדר', 'MB'], [6, 'זיו', 'MB'], [7, 'חן', 'OH'], [8, 'טל', 'OH'], [9, 'יובל', 'OPP'], [10, 'ליאור', 'OPP'], [11, 'מור', 'MB'], [12, 'ניר', 'MB'], [13, 'עומר', 'L'], [14, 'שחר', 'L'], [15, 'איתי', 'OH'], [16, 'רון', 'OH']];
/** Side A wears the odd numbers except 9 and 13; side B the rest. B #9 starts in position 1; A #7 reaches zone 4 after A's first side-out. */
export const DEMO_SIDES: Record<number, Side> = { 1: 0, 3: 0, 5: 0, 7: 0, 10: 0, 12: 0, 14: 0, 15: 0, 2: 1, 4: 1, 6: 1, 8: 1, 9: 1, 11: 1, 13: 1, 16: 1 };
export const DEMO_ORDER: [number[], number[]] = [[1, 3, 5, 10, 7, 12], [9, 4, 6, 2, 8, 11]];
export const DEMO_LIBERO: [number, number] = [14, 13];
export const demoAthlete = (jersey: number) => A(jersey);
/** A fresh demonstration: the invented roster and one finished practice game from last week, recorded through the same operations. */
export async function demoMatchData(now = Date.now()): Promise<DemoData> {
  const data = emptyDemo(DEMO_TEAM, CAST.map(([n, name, pos]) => ({ id: A(n), name, active: true, adult: true, jersey_number: n, primary_position: pos, secondary_position: null })));
  let clock = now - 7 * 86400000; const port = createMatchEngine(data, { now: () => (clock += 20000) }); let k = 0; const op = () => `de300000-0000-4000-8000-0000000009${(k += 1).toString().padStart(2, '0')}`;
  const id = 'de300000-0000-4000-8000-000000000800';
  let rev = (await port.save({ id, teamId: DEMO_TEAM, operationId: op(), revision: 0, match: { kind: 'internal', homeLabel: '', awayLabel: '', scheduledAt: null, participants: CAST.map(([n]) => ({ athleteId: A(n), side: DEMO_SIDES[n] as Side })) } })).revision;
  rev = (await port.command({ matchId: id, operationId: op(), revision: rev, command: { action: 'start' } })).revision;
  const d = await port.match(id); const pid = (n: number) => (d.participants.find(p => p.jersey_number === n) as Participant).id; const line = (side: Side) => ({ slots: (DEMO_ORDER[side] as number[]).map(pid), libero: pid(DEMO_LIBERO[side] as number) });
  const opened = await port.command({ matchId: id, operationId: op(), revision: rev, command: { action: 'open_set', firstServingSide: 0, lineups: { home: line(0), away: line(1) } } }); rev = opened.revision; const setId = opened.set_id as string; let srev = 2;
  const script: [Side, 'point' | 'attack_kill' | 'tip' | 'block' | 'ace' | 'serve_error' | 'other_error', number | null, number | null][] = [[0, 'ace', 1, null], [0, 'attack_kill', 7, 4], [1, 'attack_kill', 8, 4], [0, 'serve_error', null, null], [0, 'block', 5, 3], [1, 'point', null, null], [1, 'tip', 2, 2], [0, 'other_error', 6, 3], [0, 'attack_kill', 10, 2], [1, 'attack_kill', 8, 4], [0, 'attack_kill', 7, 4], [0, 'point', null, null]];
  for (const [winnerSide, action, jersey, zone] of script) { const serve = action === 'ace' || action === 'serve_error';
    srev = (await port.record({ setId, operationId: op(), revision: srev, event: { kind: 'rally', winnerSide, action, participantId: jersey ? pid(jersey) : null, contactArea: action === 'point' ? 'unknown' : serve ? 'service' : zone ? 'zone' : 'unknown', contactZone: serve ? null : zone } })).revision; }
  rev = (await port.command({ matchId: id, operationId: op(), revision: rev, command: { action: 'finish_set' } })).revision;
  await port.command({ matchId: id, operationId: op(), revision: rev, command: { action: 'complete' } });
  return data;
}

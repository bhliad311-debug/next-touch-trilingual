import type {Attempt} from './player-attempts';
import type {Touch} from './guided-rally';
import type { Action, MatchCommand, MatchCorrection, MatchEventInput, MatchInput, MatchSetState, MatchStatistics, Side } from './match-model';

/**
 * Match center screens: one port, two adapters. Pure — no storage, no network.
 * The screens never score: every number shown comes back from the port (the database for a signed-in coach, the
 * labelled synthetic stand-in for the demonstration). This file only shapes input and reads replies.
 */
export type RosterRow = { youth?:boolean; id: string; name: string; active: boolean; jersey_number: number | null; primary_position: string | null; secondary_position: string | null };
export type MatchSummary = { id: string; kind: string; home_label: string; away_label: string; status: string; scheduled_at: string | null; started_at: string | null; finished_at: string | null; revision: number };
export type Workspace = { canManage: boolean; roster: RosterRow[]; matches: MatchSummary[] };
export type Participant = { id: string; athlete_id: string; side: number; name: string; jersey_number: number | null; primary_position: string | null; secondary_position: string | null };
export type SetRow = { id: string; number: number; status: string; first_serving_side: number; serving_side: number; home_points: number; away_points: number; state: MatchSetState; revision: number; started_at: string; finished_at: string | null };
export type LineupSlot = { set_id: string; side: number; slot: number; participant_id: string };
export type EventRow = { home_rotation?: number; away_rotation?: number; id: string; set_id: string; sequence: number; kind: string; acting_side: number | null; winner_side: number | null; action: string | null; participant_id: string | null; participant_out_id: string | null; contact_area: string | null; contact_zone: number | null; serving_side: number; server_participant_id: string | null; revision: number; voided_at: string | null };
export type MatchDetail = { match: (MatchSummary & { team_id: string; cancel_reason: string }) | null; participants: Participant[]; sets: SetRow[]; lineups: LineupSlot[]; events: EventRow[]; observations?:Record<string,Touch>; samples?:Attempt[] };
export type Receipt = { id: string; status: string; revision: number; set_id?: string | null | undefined };
export type EventReceipt = { event_id: string; sequence: number; revision: number; state: MatchSetState };
export type ProfileInput = { athleteId: string; jerseyNumber: number | null; primaryPosition: 'S' | 'OH' | 'MB' | 'OPP' | 'L' | null; secondaryPosition: 'S' | 'OH' | 'MB' | 'OPP' | 'L' | null; reason: string };
export type StatsQuery = { teamId: string; from?: string; to?: string; matchId?: string; setId?: string };

/** The nine existing operations, nothing else. Each write keeps its own revision scope: match, set or event. */
export interface MatchPort {
  workspace(teamId: string): Promise<Workspace>;
  match(matchId: string): Promise<MatchDetail>;
  setProfile(input: ProfileInput): Promise<{ ok: true } | { ok: false; error: 'jersey_taken' | 'denied' }>;
  save(input: { id: string; teamId: string; operationId: string; revision: number; match: MatchInput }): Promise<Receipt>;
  command(input: { matchId: string; operationId: string; revision: number; command: MatchCommand }): Promise<Receipt>;
  record(input: { setId: string; operationId: string; revision: number; event: MatchEventInput }): Promise<EventReceipt>;
  undo(input: { setId: string; operationId: string; revision: number; reason: string }): Promise<EventReceipt>;
  correct(input: { eventId: string; operationId: string; revision: number; correction: MatchCorrection; reason: string; observation?:Omit<Touch,'id'|'revision'> }): Promise<{ event_id: string; revision: number }>;
  otherSample?(input:{id:string;setId:string;participantId:string;skill:string;result:string;area:string}):Promise<boolean>;
  voidSample?(id:string):Promise<boolean>;
  statistics(input: StatsQuery): Promise<MatchStatistics>;
}

/** Physical half court seen facing the net, left to right. Never mirrored for right-to-left languages. */
export const FRONT_ROW = [4, 3, 2] as const;
export const BACK_ROW = [5, 6, 1] as const;
export const COURT_ORDER = [...FRONT_ROW, ...BACK_ROW] as const;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);
export const asSide = (n: number | null | undefined): Side | null => (n === 0 || n === 1 ? n : null);

/** Players who may be put in a match now: on the current roster and active. The server checks again. */
export const eligible = (roster: RosterRow[]) => roster.filter(r => r.active);
const byJersey = (a: { jersey_number: number | null; name: string }, b: { jersey_number: number | null; name: string }) => (a.jersey_number ?? 100) - (b.jersey_number ?? 100) || a.name.localeCompare(b.name);

export type Pick = { athleteId: string; side: Side };
/** A suggestion only: every eligible player on our side (external), or dealt alternately by position (internal). */
export function proposeSides(roster: RosterRow[], kind: 'external' | 'internal'): Pick[] {
  const pool = eligible(roster);
  if (kind === 'external') return pool.map(r => ({ athleteId: r.id, side: 0 as Side }));
  const order = ['S', 'OPP', 'OH', 'MB', 'L', ''];
  const sorted = [...pool].sort((a, b) => order.indexOf(a.primary_position ?? '') - order.indexOf(b.primary_position ?? '') || byJersey(a, b));
  return sorted.map((r, i) => ({ athleteId: r.id, side: (i % 2) as Side }));
}

export type LineupDraft = { slots: (string | null)[]; libero: string | null };
const ORDER_51 = ['S', 'OH', 'MB', 'OPP', 'OH', 'MB'];
/** A suggested starting six in serving order (setter in 1, 5–1 order where positions are known) and a libero if one is left over. */
export function proposeLineup(players: Participant[]): LineupDraft {
  const free = [...players].sort(byJersey); const slots: (string | null)[] = Array.from({ length: 6 }, () => null);
  ORDER_51.forEach((pos, i) => { const k = free.findIndex(p => p.primary_position === pos); if (k >= 0) slots[i] = (free.splice(k, 1)[0] as Participant).id; });
  for (let i = 0; i < 6; i += 1) if (!slots[i]) { const k = free.findIndex(p => p.primary_position !== 'L'); const p = free.splice(k >= 0 ? k : 0, 1)[0]; slots[i] = p ? p.id : null; }
  return { slots, libero: free.find(p => p.primary_position === 'L')?.id ?? null };
}
/** An earlier lineup, re-read against today's participants by athlete identity. Any player no longer taking part makes it unavailable. */
export function reuseLineup(previous: { athleteId: string; slot: number }[], now: Participant[]): { ok: true; lineup: LineupDraft } | { ok: false; missing: string[] } {
  const here = new Map(now.map(p => [p.athlete_id, p.id])); const missing = previous.filter(p => !here.has(p.athleteId)).map(p => p.athleteId);
  if (missing.length || previous.filter(p => p.slot >= 1).length !== 6) return { ok: false, missing };
  const slots: (string | null)[] = Array.from({ length: 6 }, () => null); let libero: string | null = null;
  for (const p of previous) { const id = here.get(p.athleteId) ?? null; if (p.slot === 0) libero = id; else slots[p.slot - 1] = id; }
  return { ok: true, lineup: { slots, libero } };
}
export function lineupIssue(l: LineupDraft, pool: Participant[]): 'incomplete' | 'duplicate' | 'unknown' | null {
  if (l.slots.length !== 6 || l.slots.some(s => !s)) return 'incomplete';
  const all = [...l.slots, ...(l.libero ? [l.libero] : [])] as string[];
  if (new Set(all).size !== all.length) return 'duplicate';
  return all.every(id => pool.some(p => p.id === id)) ? null : 'unknown';
}
/** A lineup the server takes, or none: a side without six listed players plays without a lineup and without a known server. */
export const toLineup = (l: LineupDraft | null, pool: Participant[]) => (l && lineupIssue(l, pool) === null ? { slots: l.slots as string[], libero: l.libero } : undefined);

/** Detail a rally can take, given who won it and who was serving. A serve play belongs to the serving side only. */
export function allowedActions(winner: Side, servingSide: Side): Action[] {
  return ['attack_kill', 'tip', 'block', ...(winner === servingSide ? ['ace' as const] : ['serve_error' as const]), 'other_error', 'point'];
}
/** Who may be named: nobody for a bare point, the known server for a serve play, otherwise the acting side's listed players. */
export function nameable(action: Action, pool: Participant[], server: string | null): Participant[] {
  if (action === 'point') return [];
  if ((action === 'ace' || action === 'serve_error') && server) return pool.filter(p => p.id === server);
  return pool;
}
export const isServe = (a: Action) => a === 'ace' || a === 'serve_error';
/** The attribution sent for a rally: a serve comes from the service area, anything else from a court zone or an unknown spot. */
export function attribution(action: Action, participantId: string | null, zone: number | null): MatchCorrection {
  if (action === 'point') return { action, participantId: null, contactArea: 'unknown', contactZone: null };
  if (isServe(action)) return { action, participantId, contactArea: 'service', contactZone: null };
  return zone ? { action, participantId, contactArea: 'zone', contactZone: zone } : { action, participantId, contactArea: 'unknown', contactZone: null };
}

export function setsWon(sets: SetRow[]): [number, number] {
  const done = sets.filter(s => s.status === 'completed');
  return [done.filter(s => s.home_points > s.away_points).length, done.filter(s => s.away_points > s.home_points).length];
}
export type SideStats = MatchStatistics['sides'][number];
const ZERO = { points: 0, unattributed_points: 0, opponent_error_points: 0, attack_kills: 0, blocks: 0, aces: 0, tips: 0, serve_errors: 0, other_errors: 0 };
/** One side's counts over every match kind in the reply. Team points include bare points; personal counts never do. */
export function sideTotal(stats: MatchStatistics, side: Side, kind?: 'external' | 'internal'): Omit<SideStats, 'match_kind' | 'side'> {
  const out = { ...ZERO, zones: {} as Record<string, number> };
  for (const row of stats.sides) { if (row.side !== side || (kind && row.match_kind !== kind)) continue;
    for (const k of Object.keys(ZERO) as (keyof typeof ZERO)[]) out[k] += row[k];
    for (const [z, n] of Object.entries(row.zones)) out.zones[z] = (out.zones[z] ?? 0) + n; }
  return out;
}
export const personalWinners = (stats: MatchStatistics) => stats.players.reduce((n, p) => n + p.points, 0);
export const errorsOf = (p: { serve_errors: number; other_errors: number }) => p.serve_errors + p.other_errors;

/** What the next tap should do for a match, read from the server's own status. */
export function matchStage(d: MatchDetail): 'missing' | 'draft' | 'lineup' | 'live' | 'done' {
  if (!d.match) return 'missing';
  if (d.match.status === 'draft') return 'draft';
  if (d.match.status !== 'live') return 'done';
  return d.sets.some(s => s.status === 'live') ? 'live' : 'lineup';
}
/** Starting lineup of the newest set that listed this side, by athlete identity. */
export function lastLineup(d: MatchDetail, side: Side): { athleteId: string; slot: number }[] {
  const set = [...d.sets].reverse().find(s => d.lineups.some(l => l.set_id === s.id && l.side === side)); if (!set) return [];
  return d.lineups.filter(l => l.set_id === set.id && l.side === side).flatMap(l => { const p = d.participants.find(x => x.id === l.participant_id); return p ? [{ athleteId: p.athlete_id, slot: l.slot }] : []; });
}

/** A write that has been sent and not confirmed. It keeps its operation id until it succeeds or the server state is re-read. */
export type Pending = { operationId: string; label: string; status: 'sending' | 'uncertain' };

/** Same-side rapid repeated taps are a duplicate gesture, not another rally (different sides are never merged). */
export function repeatPointTap(previous: { side: Side; at: number } | null, side: Side, at: number) { return previous !== null && previous.side === side && at - previous.at < 350; }

/** An exact match URL never opens a match of another selected team, even if the coach has both teams. */
export const detailInTeam = (d: MatchDetail, teamId: string) => d.match !== null && d.match.team_id === teamId;

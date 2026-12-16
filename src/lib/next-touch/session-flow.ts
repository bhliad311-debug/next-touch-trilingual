/**
 * Coach session workflow rules: venue-time week, session → plan matching, next action,
 * attendance counts, plan totals and regrouping after a headcount change.
 * Pure and deterministic; nothing here writes or starts anything.
 */
import { groupsByCount, includeAll } from './court-planner';
import type { CourtBlock, CourtRun, SavedCourtPlan } from './court-model';

export const VENUE_TZ = 'Asia/Jerusalem';
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: VENUE_TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Calendar date and wall-clock time at the venue, whatever the device's own time zone is. */
export function venue(iso: string | number | Date): { date: string; time: string } {
  const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return { date: `${p['year']}-${p['month']}-${p['day']}`, time: `${p['hour']}:${p['minute']}` };
}
export function venueRange(startsAt: string, minutes: number): string { return `${venue(startsAt).time}–${venue(Date.parse(startsAt) + minutes * 60000).time}`; }
export function addDays(date: string, n: number): string { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
/** 0 = Sunday … 6 = Saturday for a calendar date. */
export function weekday(date: string): number { return new Date(`${date}T12:00:00Z`).getUTCDay(); }
/** The Sunday that opens the week containing `date`. */
export function weekStart(date: string): string { return addDays(date, -weekday(date)); }
export function weekDays(start: string): string[] { return Array.from({ length: 7 }, (_, i) => addDays(start, i)); }
export type SessionLike = { id: string; team_id: string; title: string; starts_at: string; minutes: number; cancelled_at?: string | null };
/** Sessions of one venue week, grouped by venue date and ordered by start. */
export function sessionsByDay<S extends SessionLike>(sessions: S[], start: string): Map<string, S[]> {
  const days = new Map<string, S[]>(weekDays(start).map(d => [d, []]));
  for (const s of [...sessions].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) days.get(venue(s.starts_at).date)?.push(s);
  return days;
}

/** The court plan that belongs to a calendar session: same team, starting inside the session window (15 min early allowed). Closest start wins. */
export function matchPlan<P extends Pick<SavedCourtPlan, 'id' | 'team_id' | 'starts_at'>>(s: SessionLike, plans: P[]): P | undefined {
  const start = Date.parse(s.starts_at); const end = start + s.minutes * 60000;
  return plans.filter(p => p.team_id === s.team_id && Date.parse(p.starts_at) >= start - 15 * 60000 && Date.parse(p.starts_at) < end)
    .sort((a, b) => Math.abs(Date.parse(a.starts_at) - start) - Math.abs(Date.parse(b.starts_at) - start) || a.id.localeCompare(b.id))[0];
}
export function matchSession<S extends SessionLike>(p: Pick<SavedCourtPlan, 'id' | 'team_id' | 'starts_at'>, sessions: S[]): S | undefined {
  return sessions.filter(s => matchPlan(s, [p])).sort((a, b) => Math.abs(Date.parse(a.starts_at) - Date.parse(p.starts_at)) - Math.abs(Date.parse(b.starts_at) - Date.parse(p.starts_at)))[0];
}
export type NextAction = 'cancelled' | 'continue' | 'summary' | 'start' | 'plan';
/** One next step for a session. A cancelled session never offers start; a finished run only ever opens its summary. */
export function nextAction(s: SessionLike, plan: unknown, run: Pick<CourtRun, 'state'> | undefined): NextAction {
  if (s.cancelled_at) return run?.state === 'completed' ? 'summary' : 'cancelled';
  if (run) return run.state === 'completed' ? 'summary' : 'continue';
  return plan ? 'start' : 'plan';
}
export function canStart(s: SessionLike | undefined, run: unknown): boolean { return !run && !s?.cancelled_at; }

export type Mark = 'attended' | 'absent' | 'not_marked';
/** Unmarked is its own state and is never counted as absent. */
export function attendanceCounts(athleteIds: string[], marks: { athlete_id: string; state: string }[]): { attended: number; absent: number; unmarked: number; total: number } {
  const out = { attended: 0, absent: 0, unmarked: 0, total: athleteIds.length };
  for (const id of athleteIds) { const m = marks.find(x => x.athlete_id === id)?.state; if (m === 'attended') out.attended++; else if (m === 'absent') out.absent++; else out.unmarked++; }
  return out;
}

/** Running total against the session length. The coach's drills are never shortened; an overrun is only reported. */
export function planTotals(blocks: Pick<CourtBlock, 'minutes'>[], minutes: number): { total: number; remaining: number; overrun: number } {
  const total = blocks.reduce((n, b) => n + (Number.isFinite(b.minutes) ? b.minutes : 0), 0);
  return { total, remaining: Math.max(0, minutes - total), overrun: Math.max(0, total - minutes) };
}

const sum = (g: number[]) => g.reduce((a, b) => a + b, 0);
export type Regroup = { old: number[]; proposed: number[]; kept: boolean; unassigned: number; balls: { need: number; have: number } | null };
/**
 * Grouping for a new headcount. A grouping the coach already set that still covers everyone is kept as is.
 * Otherwise small fixed-size groups (pairs, triads) keep their size and sides keep their number,
 * so 12 → 8 gives four pairs for passing and two sides of four for play. Nobody is left out.
 */
export function regroup(block: Pick<CourtBlock, 'groups' | 'catalogRef'>, present: number, balls: number | null): Regroup {
  const old = block.groups ?? []; const a = block.catalogRef?.attributes;
  let proposed: number[]; let kept = false;
  if (present <= 0) proposed = [];
  else if (old.length && sum(old) === present) { proposed = old; kept = true; }
  else if (a && a.grouping !== 'small_teams') proposed = includeAll(present, a.grouping === 'pairs' ? 2 : a.grouping === 'triads' ? 3 : 1);
  else if (old.length) proposed = Math.max(...old) <= 3 ? includeAll(present, Math.min(...old)) : groupsByCount(present, old.length);
  else if (a) proposed = includeAll(present, Math.max(a.groupMin, 4));
  else proposed = [];
  const needsBall = a?.equipmentTags.includes('ball') ?? false;
  return { old, proposed, kept, unassigned: Math.max(0, present - sum(proposed)), balls: needsBall && balls !== null && balls < proposed.length ? { need: proposed.length, have: balls } : null };
}

/** Figures for the finished-session summary, from saved results only. */
export function runSummary(run: Pick<CourtRun, 'snapshot' | 'results'>): { plannedSeconds: number; actualSeconds: number; skipped: string[]; completed: number; pending: number } {
  const b = run.snapshot.blocks; const st = (id: string) => run.results[id]?.status ?? 'pending';
  return { plannedSeconds: b.reduce((n, x) => n + x.minutes * 60, 0), actualSeconds: Math.floor(b.reduce((n, x) => n + Number(run.results[x.id]?.seconds ?? 0), 0)), skipped: b.filter(x => st(x.id) === 'skipped').map(x => x.name), completed: b.filter(x => st(x.id) === 'completed').length, pending: b.filter(x => st(x.id) === 'pending').length };
}

export type GroupingMode = 'pairs' | 'sides';
/**
 * A preview only: splits the players marked present into pairs or two sides, in the given order, each exactly once.
 * An odd headcount makes the last pair a group of three; nothing is saved and attendance is never changed.
 */
export function groupingPreview<T>(present: T[], mode: GroupingMode): T[][] {
  const n = present.length; if (n === 0) return [];
  if (mode === 'sides') { const half = Math.ceil(n / 2); return n === 1 ? [present.slice()] : [present.slice(0, half), present.slice(half)]; }
  const out: T[][] = []; for (let i = 0; i < n; i += 2) out.push(present.slice(i, i + 2));
  if (out.length > 1 && (out[out.length - 1] as T[]).length === 1) { const last = out.pop() as T[]; (out[out.length - 1] as T[]).push(...last); }
  return out;
}

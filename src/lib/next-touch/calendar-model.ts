/**
 * Calendar rules for team sessions: views, ranges, month grid, day layout and "next practice".
 * Pure and deterministic. Every date is a venue (Asia/Jerusalem) calendar date; durations are absolute time,
 * so midnight, daylight-saving changes and month edges need no special cases in the screens.
 */
import { addDays, venue, weekStart, type SessionLike } from './session-flow';

export type CalView = 'day' | 'week' | 'month';
export const CAL_VIEWS: CalView[] = ['day', 'week', 'month'];
export const isView = (v: unknown): v is CalView => v === 'day' || v === 'week' || v === 'month';
export const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

const monthFirst = (date: string) => `${date.slice(0, 8)}01`;
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** Same day of the neighbouring month, clamped to that month's length (31 Jan → 28/29 Feb). */
export function addMonths(date: string, n: number): string {
  const y = Number(date.slice(0, 4)); const m = Number(date.slice(5, 7)) - 1 + n; const year = y + Math.floor(m / 12); const month = ((m % 12) + 12) % 12 + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(Number(date.slice(8, 10)), daysIn(year, month))).padStart(2, '0')}`;
}
export function shift(view: CalView, date: string, dir: 1 | -1): string { return view === 'day' ? addDays(date, dir) : view === 'week' ? addDays(date, 7 * dir) : addMonths(date, dir); }
/** Whole weeks (Sunday first) that cover the month of `date`. */
export function monthGrid(date: string): string[] {
  const first = monthFirst(date); const last = addDays(addMonths(first, 1), -1); const out: string[] = [];
  for (let d = weekStart(first); d <= addDays(weekStart(last), 6); d = addDays(d, 1)) out.push(d);
  return out;
}
/** The bounded range of venue dates a view needs. Day and week both load one week; month loads its grid (at most 42 days). */
export function rangeFor(view: CalView, date: string): { from: string; to: string } {
  if (view === 'month') { const g = monthGrid(date); return { from: g[0] as string, to: g[g.length - 1] as string }; }
  const from = weekStart(date); return { from, to: addDays(from, 6) };
}
export const MAX_RANGE_DAYS = 42;
export function validRange(from: string, to: string): boolean { return isDay(from) && isDay(to) && from <= to && (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000 < MAX_RANGE_DAYS; }

/** Only the requested team's sessions, by venue date, ordered by start. A session from another team is never shown, whatever a response contains. */
export function byDay<S extends SessionLike>(sessions: S[], teamId: string, from: string, to: string): Map<string, S[]> {
  const out = new Map<string, S[]>();
  for (const s of [...sessions].sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.id.localeCompare(b.id))) {
    if (s.team_id !== teamId) continue; const d = venue(s.starts_at).date; if (d < from || d > to) continue;
    out.set(d, [...(out.get(d) ?? []), s]);
  }
  return out;
}
const minuteOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export type Placed<S> = { session: S; start: number; end: number; column: number; columns: number; overnight: boolean };
/**
 * Positions for the day time axis, in venue minutes from midnight. A session that runs past midnight is cut at 24:00
 * and flagged. Sessions that overlap share the width in columns; one that starts exactly when another ends does not overlap.
 */
export function dayLayout<S extends SessionLike>(sessions: S[]): Placed<S>[] {
  const items = sessions.map(s => { const a = venue(s.starts_at); const b = venue(Date.parse(s.starts_at) + Math.max(0, s.minutes) * 60000); const start = minuteOf(a.time); const overnight = b.date !== a.date; return { session: s, start, end: overnight ? 1440 : Math.max(minuteOf(b.time), start), overnight }; })
    .sort((x, y) => x.start - y.start || x.end - y.end || x.session.id.localeCompare(y.session.id));
  const out: Placed<S>[] = []; let cluster: Placed<S>[] = []; let clusterEnd = -1;
  const close = () => { const n = Math.max(1, ...cluster.map(c => c.column + 1)); for (const c of cluster) c.columns = n; cluster = []; };
  for (const it of items) {
    if (cluster.length && it.start >= clusterEnd) close();
    const taken = new Set(cluster.filter(c => c.end > it.start).map(c => c.column)); let column = 0; while (taken.has(column)) column++;
    const placed: Placed<S> = { ...it, column, columns: 1 }; cluster.push(placed); out.push(placed); clusterEnd = Math.max(clusterEnd, it.end);
  }
  if (cluster.length) close();
  return out;
}
/** Whole hours to draw for a day: one hour of margin around its sessions. */
export function axisHours(placed: { start: number; end: number }[]): { from: number; to: number } {
  if (!placed.length) return { from: 16, to: 21 };
  return { from: Math.max(0, Math.floor(Math.min(...placed.map(p => p.start)) / 60) - 1), to: Math.min(24, Math.ceil(Math.max(...placed.map(p => p.end)) / 60) + 1) };
}
/** The next practice is the earliest session that is not cancelled and has not ended. A cancelled session is never it. */
export function nextPractice<S extends { starts_at: string; minutes: number; cancelled_at?: string | null }>(sessions: S[], now: number): S | null {
  return [...sessions].filter(s => !s.cancelled_at && Date.parse(s.starts_at) + Math.max(0, s.minutes) * 60000 > now).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0] ?? null;
}
export const inProgress = (s: { starts_at: string; minutes: number }, now: number) => Date.parse(s.starts_at) <= now && Date.parse(s.starts_at) + s.minutes * 60000 > now;

export type TeamTab = 'roster' | 'calendar' | 'announcements' | 'guardians' | 'history';
export type TeamSearch = { tab?: TeamTab; team?: string; view?: CalView; date?: string; session?: string };
const TABS: TeamTab[] = ['roster', 'calendar', 'announcements', 'guardians', 'history'];
/** Only well-formed values survive; anything else is dropped rather than guessed. Access is still decided by the server. */
export function teamSearch(raw: Record<string, unknown>): TeamSearch {
  const out: TeamSearch = {}; const tab = raw['tab'];
  if (typeof tab === 'string' && (TABS as string[]).includes(tab)) out.tab = tab as TeamTab;
  if (isId(raw['team'])) out.team = raw['team']; if (isView(raw['view'])) out.view = raw['view']; if (isDay(raw['date'])) out.date = raw['date']; if (isId(raw['session'])) out.session = raw['session'];
  return out;
}

/** The agenda already scopes practices by team and venue date. Attribute the entire
 * duration to the start day, even for a session ending after midnight. */
export function practiceTotals(days: readonly string[], agenda: ReadonlyMap<string, readonly SessionLike[]>, date: string) {
  const minutes = new Map<string, number>();
  let count = 0, total = 0, peak = 0;
  let next: string | undefined;
  for (const day of days) {
    let sum = 0;
    for (const practice of agenda.get(day) ?? []) {
      if (practice.cancelled_at) continue;
      count++;
      sum += practice.minutes;
      if (day > date && (!next || day < next)) next = day;
    }
    total += sum;
    peak = Math.max(peak, sum);
    minutes.set(day, sum);
  }
  return { count, total, peak, next, minutes };
}

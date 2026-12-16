/**
 * Weekly training load. Pure and deterministic.
 * Session load = minutes × session effort (0–10), in arbitrary units. Set effort (per set, 1–10) is a different
 * thing and never feeds this. Missing minutes, effort or jump counts stay unknown — never zero, never inferred.
 * This describes what was recorded; it prescribes nothing and predicts nothing.
 */
import { comparableKey, type StrengthSet, type Workout } from './strength-model';
import { addDays, venue, weekStart } from './session-flow';

export type LoadKind = 'court' | 'gym';
export type LoadChange = { at: string; reason: string; before: { minutes: number | null; effort: number | null; jumps: number | null }; after: { minutes: number | null; effort: number | null; jumps: number | null } };
export type LoadSession = { id: string; kind: LoadKind; startedAt: string; minutes: number | null; effort: number | null; jumps: number | null; source: 'recorded' | 'manual'; revision: number; history: LoadChange[] };

export function validEffort(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10 && Math.round(v * 2) === v * 2; }
export function validMinutes(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 600; }
export function validJumps(v: unknown): v is number { return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 2000; }
/** 60 min × 7 = 420. Unknown when either part is missing or invalid. */
export function sessionLoad(minutes: number | null, effort: number | null): number | null { return validMinutes(minutes) && validEffort(effort) ? Math.round(minutes * effort) : null; }

/** A hand-logged session on the same venue day and of the same kind as a recorded one is the same session: the recorded one counts, once. */
export function dedupe(list: LoadSession[]): LoadSession[] {
  const recorded = new Set(list.filter(s => s.source === 'recorded').map(s => `${s.kind}|${venue(s.startedAt).date}`));
  const seen = new Set<string>();
  return list.filter(s => { if (seen.has(s.id)) return false; seen.add(s.id); return s.source === 'recorded' || !recorded.has(`${s.kind}|${venue(s.startedAt).date}`); });
}
export type WeekLoad = { start: string; end: string; sessions: number; courtMinutes: number; gymMinutes: number; unknownMinutes: number; jumps: number | null; jumpSessions: number; load: number | null; loadSessions: number; missingEffort: number };
/** One venue week, Sunday to Saturday. Each session is counted once, with its current (corrected) values. */
export function weekLoad(list: LoadSession[], anyDateInWeek: string): WeekLoad {
  const start = weekStart(anyDateInWeek); const end = addDays(start, 6);
  const rows = dedupe(list).filter(s => { const d = venue(s.startedAt).date; return d >= start && d <= end; });
  const out: WeekLoad = { start, end, sessions: rows.length, courtMinutes: 0, gymMinutes: 0, unknownMinutes: 0, jumps: null, jumpSessions: 0, load: null, loadSessions: 0, missingEffort: 0 };
  for (const s of rows) {
    if (validMinutes(s.minutes)) out[s.kind === 'court' ? 'courtMinutes' : 'gymMinutes'] += s.minutes; else out.unknownMinutes++;
    if (validJumps(s.jumps)) { out.jumps = (out.jumps ?? 0) + s.jumps; out.jumpSessions++; }
    const l = sessionLoad(s.minutes, s.effort);
    if (l === null) out.missingEffort++; else { out.load = (out.load ?? 0) + l; out.loadSessions++; }
  }
  return out;
}
/** Correction with a reason; the earlier values stay in history and totals read only the current ones. */
export function correctSession(s: LoadSession, patch: Partial<Pick<LoadSession, 'minutes' | 'effort' | 'jumps'>>, reason: string, at: string, revision: number): LoadSession | null {
  const next = { minutes: patch.minutes === undefined ? s.minutes : patch.minutes, effort: patch.effort === undefined ? s.effort : patch.effort, jumps: patch.jumps === undefined ? s.jumps : patch.jumps };
  if (reason.trim().length < 3 || revision !== s.revision) return null;
  if ((next.minutes !== null && !validMinutes(next.minutes)) || (next.effort !== null && !validEffort(next.effort)) || (next.jumps !== null && !validJumps(next.jumps))) return null;
  return { ...s, ...next, revision: s.revision + 1, history: [...s.history, { at, reason: reason.trim(), before: { minutes: s.minutes, effort: s.effort, jumps: s.jumps }, after: next }] };
}

/** Completed strength workouts as gym sessions: active minutes only; effort and jumps are not stored with a workout, so they stay unknown. */
export function gymSessions(workouts: Pick<Workout, 'id' | 'state' | 'started_at' | 'active_seconds' | 'revision'>[]): LoadSession[] {
  return workouts.filter(w => w.state === 'completed').map(w => { const m = Math.round(Number(w.active_seconds) / 60); return { id: `w:${w.id}`, kind: 'gym' as const, startedAt: w.started_at, minutes: m > 0 ? m : null, effort: null, jumps: null, source: 'recorded' as const, revision: w.revision, history: [] }; });
}
/** The user's own private journal entries with playing minutes, as hand-logged sessions. */
export function journalSessions(entries: { id: string; kind: string; occurred_on: string; played_minutes: number | null }[]): LoadSession[] {
  return entries.filter(j => j.kind === 'court' || j.kind === 'match' || j.kind === 'gym').map(j => ({ id: `j:${j.id}`, kind: j.kind === 'gym' ? 'gym' as const : 'court' as const, startedAt: `${j.occurred_on}T09:00:00Z`, minutes: j.played_minutes !== null && j.played_minutes > 0 ? j.played_minutes : null, effort: null, jumps: null, source: 'manual' as const, revision: 1, history: [] }));
}

export type Best = { key: string; exercise: string; loadKg: number | null; reps: number | null; workoutId: string; on: string };
/**
 * Personal bests per comparable exercise from completed workouts, checked sets only.
 * External load: heaviest kg (more reps break a tie). Bodyweight: most reps. Assisted: least assistance. Unknown values never win.
 */
export function personalBests(history: Pick<Workout, 'id' | 'state' | 'started_at' | 'sets'>[]): Map<string, Best> {
  const out = new Map<string, Best>();
  for (const w of [...history].filter(x => x.state === 'completed').sort((a, b) => a.started_at.localeCompare(b.started_at))) for (const s of w.sets) {
    if (s.status !== 'done' || s.loadMode === 'not_recorded') continue;
    if (s.loadMode !== 'bodyweight' && s.loadKg === null) continue;
    if (s.loadMode === 'bodyweight' && s.reps === null) continue;
    const key = comparableKey(s); const cur = out.get(key);
    const wins = !cur || (s.loadMode === 'bodyweight' ? (s.reps ?? 0) > (cur.reps ?? 0) : s.loadMode === 'assisted' ? (s.loadKg ?? 0) < (cur.loadKg ?? 0) : (s.loadKg ?? 0) > (cur.loadKg ?? 0) || (s.loadKg === cur.loadKg && (s.reps ?? -1) > (cur.reps ?? -1)));
    if (wins) out.set(key, { key, exercise: s.exercise, loadKg: s.loadMode === 'bodyweight' ? null : s.loadKg, reps: s.reps, workoutId: w.id, on: w.started_at });
  }
  return out;
}
/** Checked sets only; a planned target that was not ticked is not a completed set. */
export function completedSets(sets: StrengthSet[]): number { return sets.filter(s => s.status === 'done').length; }

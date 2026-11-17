export const HABITS = ['sleep_routine', 'hydration', 'preparation', 'meal_timing', 'recovery'] as const;
export type Habit = (typeof HABITS)[number];
export type DayState = 'done' | 'skipped' | 'not_recorded';
type Log = { habit: string; day: string; state: string };
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function lastDays(today: Date, n: number) { return Array.from({ length: n }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - (n - 1 - i)); return isoDay(d); }); }
/** A missing log is "not recorded" — never counted as failure. */
export function dayStates(logs: Log[], habit: string, days: string[]): DayState[] {
  return days.map(day => { const l = logs.find(x => x.habit === habit && x.day === day); return l?.state === 'done' ? 'done' : l?.state === 'skipped' ? 'skipped' : 'not_recorded'; });
}
/** Neutral summary: counts only recorded days; no streaks, no percentages over unrecorded days. */
export function summary(states: DayState[]) { return { done: states.filter(s => s === 'done').length, skipped: states.filter(s => s === 'skipped').length, notRecorded: states.filter(s => s === 'not_recorded').length }; }
/** Gentle in-app reminder: only when the user opted in, the time has passed and nothing is recorded today. */
export function reminderDue(goal: { active: boolean; reminders: boolean; reminder_time: string | null }, now: Date, todayState: DayState) {
  if (!goal.active || !goal.reminders || !goal.reminder_time || todayState !== 'not_recorded') return false;
  const [h, m] = goal.reminder_time.split(':').map(Number); return now.getHours() * 60 + now.getMinutes() >= (h ?? 0) * 60 + (m ?? 0);
}

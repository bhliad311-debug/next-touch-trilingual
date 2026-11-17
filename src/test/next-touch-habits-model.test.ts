import { describe, expect, it } from 'vitest';
import { dayStates, reminderDue, summary } from '@/lib/next-touch/habits-model';
describe('habits model', () => {
  const logs = [{ habit: 'hydration', day: '2026-11-16', state: 'done' }, { habit: 'hydration', day: '2026-11-17', state: 'skipped' }];
  it('missing days are "not recorded", not failures', () => {
    const s = dayStates(logs, 'hydration', ['2026-11-15', '2026-11-16', '2026-11-17']);
    expect(s).toEqual(['not_recorded', 'done', 'skipped']); expect(summary(s)).toEqual({ done: 1, skipped: 1, notRecorded: 1 });
  });
  it('reminder only when opted in, after the chosen time and nothing recorded', () => {
    const g = { active: true, reminders: true, reminder_time: '18:00:00' };
    expect(reminderDue(g, new Date(2026, 10, 17, 18, 5), 'not_recorded')).toBe(true);
    expect(reminderDue(g, new Date(2026, 10, 17, 17, 59), 'not_recorded')).toBe(false);
    expect(reminderDue(g, new Date(2026, 10, 17, 19), 'skipped')).toBe(false);
    expect(reminderDue({ ...g, reminders: false }, new Date(2026, 10, 17, 19), 'not_recorded')).toBe(false);
  });
});

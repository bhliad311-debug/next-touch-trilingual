import { describe, expect, it } from 'vitest';
import { completedSets, correctSession, dedupe, gymSessions, journalSessions, personalBests, sessionLoad, validEffort, weekLoad, type LoadSession } from '@/lib/next-touch/load-model';
import { externalVolume, setSchema, type StrengthSet, type Workout } from '@/lib/next-touch/strength-model';

const set = (id: string, over: Partial<StrengthSet> = {}): StrengthSet => ({ id, exercise: 'Squat', exerciseVersionId: null, variant: '', equipment: 'barbell', plannedReps: 5, plannedRestSec: 90, status: 'done', reps: 5, loadMode: 'external', loadKg: 50, convention: 'total', effort: null, note: '', ...over });
const ses = (id: string, startedAt: string, over: Partial<LoadSession> = {}): LoadSession => ({ id, kind: 'court', startedAt, minutes: 60, effort: null, jumps: null, source: 'manual', revision: 1, history: [], ...over });
const workout = (id: string, started_at: string, sets: StrengthSet[], over: Partial<Workout> = {}): Workout => ({ id, user_id: 'u', program_version_id: null, session_id: null, title: 'W', state: 'completed', sets, active_seconds: 2700, running_since: null, rest_until: null, notes: '', started_at, finished_at: started_at, revision: 1, ...over });

describe('strength log and weekly load', () => {
  it('three sets at 50 kg × 5 with only two checked give 500 kg and two completed sets', () => {
    const sets = [set('1'), set('2'), set('3', { status: 'pending', reps: null, loadKg: null })];
    expect(externalVolume(sets).total).toBe(500); expect(completedSets(sets)).toBe(2);
  });
  it('a timed hold or bodyweight work adds no kg and cannot carry an invented load', () => {
    const hold = set('h', { exercise: 'Plank hold', loadMode: 'bodyweight', loadKg: null, convention: '', reps: null });
    expect(externalVolume([set('1'), set('2'), hold])).toEqual({ total: 500, per_hand: 0, excludedUnknown: 0 });
    expect(setSchema.safeParse({ ...hold, loadKg: 20 }).success).toBe(false);
  });
  it('60 minutes × effort 7 is 420; missing or invalid parts stay unknown', () => {
    expect(sessionLoad(60, 7)).toBe(420); expect(sessionLoad(60, 0)).toBe(0);
    expect(sessionLoad(60, null)).toBeNull(); expect(sessionLoad(null, 7)).toBeNull(); expect(sessionLoad(0, 7)).toBeNull();
    for (const bad of [-1, 11, NaN, Infinity, 6.3]) expect(validEffort(bad)).toBe(false);
    expect(validEffort(6.5)).toBe(true);
  });
  it('a session corrected from effort 7 to 6 contributes 360 instead of 420, counted once, with history kept', () => {
    const s = ses('s1', '2027-01-04T16:00:00Z', { effort: 7 });
    expect(weekLoad([s], '2027-01-04').load).toBe(420);
    expect(correctSession(s, { effort: 6 }, 'no', '2027-01-05T08:00:00Z', 1)).toBeNull();
    expect(correctSession(s, { effort: 6 }, 'entered the wrong value', '2027-01-05T08:00:00Z', 9)).toBeNull();
    expect(correctSession(s, { effort: 12 }, 'entered the wrong value', '2027-01-05T08:00:00Z', 1)).toBeNull();
    const fixed = correctSession(s, { effort: 6 }, 'entered the wrong value', '2027-01-05T08:00:00Z', 1) as LoadSession;
    expect(fixed.history).toEqual([{ at: '2027-01-05T08:00:00Z', reason: 'entered the wrong value', before: { minutes: 60, effort: 7, jumps: null }, after: { minutes: 60, effort: 6, jumps: null } }]);
    expect(weekLoad([fixed], '2027-01-04')).toMatchObject({ load: 360, loadSessions: 1, sessions: 1, missingEffort: 0 });
    expect(weekLoad([s, fixed], '2027-01-04').load).toBe(420); // same id listed twice is still one session
  });
  it('a week runs Sunday to Saturday in venue time', () => {
    const satLate = ses('a', '2027-01-09T21:30:00Z', { effort: 5 }); // Saturday 23:30 in Israel
    const sunEarly = ses('b', '2027-01-09T22:30:00Z', { effort: 5 }); // Sunday 00:30 in Israel
    const first = weekLoad([satLate, sunEarly], '2027-01-05'); const second = weekLoad([satLate, sunEarly], '2027-01-10');
    expect(first).toMatchObject({ start: '2027-01-03', end: '2027-01-09', sessions: 1, load: 300 });
    expect(second).toMatchObject({ start: '2027-01-10', end: '2027-01-16', sessions: 1, load: 300 });
  });
  it('separates court and gym time, counts jumps only from recorded counts and reports missing effort', () => {
    const w = weekLoad([ses('c1', '2027-01-03T15:30:00Z', { effort: 7, jumps: 40 }), ses('c2', '2027-01-05T15:30:00Z', { minutes: 75 }), ses('g1', '2027-01-06T15:30:00Z', { kind: 'gym', minutes: 45, effort: 6 }), ses('g2', '2027-01-07T15:30:00Z', { kind: 'gym', minutes: null })], '2027-01-03');
    expect(w).toMatchObject({ sessions: 4, courtMinutes: 135, gymMinutes: 45, unknownMinutes: 1, jumps: 40, jumpSessions: 1, load: 690, loadSessions: 2, missingEffort: 2 });
    expect(weekLoad([ses('c', '2027-01-03T15:30:00Z', { minutes: 120 })], '2027-01-03')).toMatchObject({ jumps: null, load: null, missingEffort: 1 });
    expect(weekLoad([], '2027-01-03')).toMatchObject({ sessions: 0, courtMinutes: 0, jumps: null, load: null });
  });
  it('the same session is not counted both as a recorded workout and a manual log', () => {
    const rec = gymSessions([workout('w1', '2027-01-06T16:00:00Z', [set('1')]), workout('w2', '2027-01-07T16:00:00Z', [], { state: 'running' })]);
    const manual = journalSessions([{ id: 'j1', kind: 'gym', occurred_on: '2027-01-06', played_minutes: 50 }, { id: 'j2', kind: 'match', occurred_on: '2027-01-06', played_minutes: 30 }, { id: 'j3', kind: 'reflection', occurred_on: '2027-01-06', played_minutes: 10 }, { id: 'j4', kind: 'court', occurred_on: '2027-01-08', played_minutes: null }]);
    expect(rec).toHaveLength(1); expect(rec[0]).toMatchObject({ minutes: 45, effort: null, jumps: null });
    expect(dedupe([...rec, ...manual]).map(s => s.id)).toEqual(['w:w1', 'j:j2', 'j:j4']);
    expect(weekLoad([...rec, ...manual], '2027-01-06')).toMatchObject({ gymMinutes: 45, courtMinutes: 30, unknownMinutes: 1, sessions: 3 });
  });
  it('personal bests use checked sets of completed workouts within one comparable exercise only', () => {
    const pb = personalBests([
      workout('a', '2027-01-01T10:00:00Z', [set('1', { loadKg: 50 }), set('2', { loadKg: 80, status: 'skipped', reps: null })]),
      workout('b', '2027-01-08T10:00:00Z', [set('1', { loadKg: 55 }), set('2', { loadKg: 55, reps: 6 }), set('3', { exercise: 'Push-up', equipment: '', loadMode: 'bodyweight', loadKg: null, convention: '', reps: 12 }), set('4', { loadKg: 30, convention: 'per_hand' })]),
      workout('c', '2027-01-09T10:00:00Z', [set('1', { loadKg: 90 })], { state: 'running' }),
    ]);
    expect([...pb.values()].map(b => [b.exercise, b.loadKg, b.reps, b.workoutId])).toEqual([['Squat', 55, 6, 'b'], ['Push-up', null, 12, 'b'], ['Squat', 30, 5, 'b']]);
  });
});

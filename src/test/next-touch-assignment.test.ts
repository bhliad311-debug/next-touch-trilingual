import { LEGAL_VERSION } from '@/lib/next-touch/legal-model';
import { PUBLICATION_VERSION } from '@/lib/next-touch/publication-model';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASSIGNMENTS_BACKEND_READY } from '@/lib/next-touch/assignment-readiness';
import { assignSchema, nextStep, progressSchema, recipientsOf, refusal, scheduleProblem, scheduleSchema, selfBuildSchema, snapshotSchema, statusCounts, templateFromCourt, templateFromStrength, todayPick, wallToInstant, whenOf, type MyWorkout, type RosterRow } from '@/lib/next-touch/assignment-model';
import { GUIDE, guideFor, usable } from '@/lib/next-touch/guide-model';
import { assignCopy } from '@/components/next-touch/assignment-workspace';

// Offline only. Pure rules of build 03 and source checks; the database cases live in scripts/verify-beta-02b-03-drafts.py.
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const base: MyWorkout = { recipientId: U(1), assignmentId: U(2), athleteId: U(3), teamId: U(4), title: 'Synthetic', kind: 'volleyball', minutes: 20, items: [{ name: 'a', exerciseVersionId: U(9), sets: 3, reps: 10, seconds: null, restSec: 60, instructions: '' }], mode: 'personal', windowFrom: '2027-01-03', windowTo: '2027-01-10', self: false, cancelled: false, session: null, state: 'assigned', scheduledAt: null, startedAt: null, completedAt: null, done: [], revision: 1 };
const w = (o: Partial<MyWorkout> = {}): MyWorkout => ({ ...base, ...o });

describe('venue time (Asia/Jerusalem) for a personal workout', () => {
  it('17:30 and 18:00 in winter are UTC+2, in summer UTC+3', () => {
    expect(wallToInstant('2027-01-04', '17:30')).toEqual({ ok: true, iso: '2027-01-04T15:30:00.000Z' }); expect(wallToInstant('2027-01-04', '18:00')).toEqual({ ok: true, iso: '2027-01-04T16:00:00.000Z' });
    expect(wallToInstant('2027-07-04', '17:30')).toEqual({ ok: true, iso: '2027-07-04T14:30:00.000Z' });
  });
  it('a time skipped by the spring change does not exist; the repeated autumn hour is its first occurrence; bad input is invalid', () => {
    expect(wallToInstant('2027-03-26', '02:30')).toEqual({ ok: false, reason: 'gap' }); expect(wallToInstant('2027-03-26', '03:00')).toEqual({ ok: true, iso: '2027-03-26T00:00:00.000Z' }); expect(wallToInstant('2027-03-26', '01:59')).toEqual({ ok: true, iso: '2027-03-25T23:59:00.000Z' });
    expect(wallToInstant('2027-10-31', '01:30')).toEqual({ ok: true, iso: '2027-10-30T22:30:00.000Z' });
    for (const [d, t] of [['2027-02-30', '10:00'], ['2027-01-04', '24:00'], ['2027-01-04', '9:00'], ['', '']] as const) expect(wallToInstant(d, t)).toEqual({ ok: false, reason: 'invalid' });
  });
  it('a chosen time must be inside the coach window, in the future and off every team practice; the practice itself is never an input that changes', () => {
    const practice = [{ startsAt: '2027-01-03T15:30:00.000Z', minutes: 60 }]; const frozen = JSON.stringify(practice); const now = Date.parse('2027-01-03T12:00:00.000Z');
    const at = (date: string, time: string) => scheduleProblem({ date, time, windowFrom: '2027-01-03', windowTo: '2027-01-10', now, minutes: 20, sessions: practice });
    expect(at('2027-01-04', '17:30')).toBeNull(); expect(at('2027-01-04', '18:00')).toBeNull(); expect(at('2027-01-03', '17:30')).toBe('overlap'); expect(at('2027-01-03', '17:15')).toBe('overlap'); expect(at('2027-01-03', '18:29')).toBe('overlap');
    expect(at('2027-01-03', '18:30')).toBeNull(); expect(at('2027-01-03', '17:10')).toBeNull(); expect(at('2027-01-03', '13:00')).toBe('past'); expect(at('2027-01-11', '10:00')).toBe('outside'); expect(at('2027-01-02', '10:00')).toBe('outside'); expect(at('x', '10:00')).toBe('invalid');
    expect(JSON.stringify(practice)).toBe(frozen);
  });
});

describe('what the athlete does next, and what Today shows', () => {
  it('one step per state; completed is final; a cancelled session or assignment can only be read', () => {
    expect(nextStep(w())).toBe('schedule'); expect(nextStep(w({ state: 'scheduled', scheduledAt: '2027-01-04T16:00:00.000Z' }))).toBe('start'); expect(nextStep(w({ state: 'in_progress' }))).toBe('continue'); expect(nextStep(w({ state: 'completed' }))).toBe('done');
    const fixed = { mode: 'session' as const, session: { id: U(5), title: 's', startsAt: '2027-01-05T16:00:00.000Z', minutes: 90, cancelled: false } };
    expect(nextStep(w(fixed))).toBe('start'); expect(whenOf(w(fixed))).toBe('2027-01-05T16:00:00.000Z'); expect(nextStep(w({ ...fixed, session: { ...fixed.session, cancelled: true } }))).toBe('sessionCancelled');
    expect(nextStep(w({ cancelled: true }))).toBe('cancelled'); expect(nextStep(w({ cancelled: true, state: 'completed' }))).toBe('done');
  });
  it('Today picks one: in progress, else the next timed one, else one that needs a time; never a finished or cancelled one', () => {
    const now = Date.parse('2027-01-03T12:00:00.000Z'); const later = w({ recipientId: U(11), state: 'scheduled', scheduledAt: '2027-01-06T16:00:00.000Z' }); const sooner = w({ recipientId: U(12), state: 'scheduled', scheduledAt: '2027-01-04T16:00:00.000Z' });
    const running = w({ recipientId: U(13), state: 'in_progress' }); const open = w({ recipientId: U(14) }); const done = w({ recipientId: U(15), state: 'completed' }); const off = w({ recipientId: U(16), cancelled: true });
    expect(todayPick([later, sooner, open, done, off, running], now)?.recipientId).toBe(U(13)); expect(todayPick([later, sooner, open, done, off], now)?.recipientId).toBe(U(12)); expect(todayPick([open, done, off], now)?.recipientId).toBe(U(14)); expect(todayPick([done, off], now)).toBeNull(); expect(todayPick([], now)).toBeNull();
  });
  it('status counts come from stored states only', () => { expect(statusCounts([{ state: 'assigned' }, { state: 'completed' }, { state: 'completed' }])).toEqual({ assigned: 1, scheduled: 0, in_progress: 0, completed: 2 }); expect(statusCounts([])).toEqual({ assigned: 0, scheduled: 0, in_progress: 0, completed: 0 }); });
});

describe('templates, recipients and requests', () => {
  const block = (o: object) => ({ id: U(21), kind: 'exercise', name: 'Pass to wall', minutes: 5, setup: 'COACH SETUP', instructions: 'Player instruction', cue: 'COACH CUE', easier: 'COACH EASIER', harder: 'COACH HARDER', ...o });
  it('a court template carries the player instructions only: set-up, cues and easier/harder notes stay with the coach', () => {
    const t = templateFromCourt({ id: U(20), revision: 3, title: 'Plan', minutes: 20, blocks: [block({ exerciseVersionId: U(22) }), { id: U(23), kind: 'water', name: 'Water', minutes: 2, setup: '', instructions: '', cue: '', easier: '', harder: '' }] });
    expect(t).toMatchObject({ key: `court:${U(20)}`, sourceKind: 'court_plan', sourceId: U(20), sourceRevision: 3, minutes: 20, reviewed: false }); expect(t?.items).toEqual([{ name: 'Pass to wall', exerciseVersionId: U(22), sets: null, reps: null, seconds: 300, restSec: 0, instructions: 'Player instruction' }]);
    expect(JSON.stringify(t)).not.toMatch(/COACH/); expect(snapshotSchema.safeParse({ items: t?.items }).success).toBe(true); expect(templateFromCourt({ id: U(20), revision: 1, title: 'x', minutes: 20, blocks: 'nope' })).toBeNull(); expect(templateFromCourt({ id: U(20), revision: 1, title: 'x', minutes: 20, blocks: [] })).toBeNull();
  });
  it('a strength template is one session of one version, counts as reviewed only with the approved strength review and catalogued exercises, and never carries a load', () => {
    const session = { id: 's1', title: 'Day A', exercises: [{ id: 'e1', exerciseVersionId: U(31), name: 'Squat', variant: 'bodyweight', equipment: '', sets: 3, reps: 10, restSec: 60, loadMode: 'bodyweight', convention: '', plannedLoadKg: null }] };
    const t = templateFromStrength({ id: U(30), version: 2, title: 'Base', approved: true }, session);
    expect(t).toMatchObject({ key: `strength:${U(30)}:s1`, sourceKind: 'strength_version', sourceRevision: 2, kind: 'fitness', reviewed: true, minutes: 5 }); expect(JSON.stringify(t)).not.toMatch(/load/i);
    expect(templateFromStrength({ id: U(30), version: 2, title: 'Base', approved: false }, session)?.reviewed).toBe(false); expect(templateFromStrength({ id: U(30), version: 2, title: 'Base', approved: true }, { ...session, exercises: [{ ...session.exercises[0], exerciseVersionId: null }] })?.reviewed).toBe(false);
    expect(templateFromStrength({ id: U(30), version: 2, title: 'Base', approved: true }, { id: 's1' })).toBeNull();
  });
  it('recipients are roster rows by id; an id that is not on this roster is never a recipient', () => {
    const roster: RosterRow[] = [1, 2, 3].map(n => ({ id: U(40 + n), name: `P${n}`, minor: true, bound: false, selfBuild: false }));
    expect(recipientsOf(roster, { whole: true, ids: [] }).map(a => a.id)).toEqual(roster.map(a => a.id)); expect(recipientsOf(roster, { whole: false, ids: [U(42), U(99)] }).map(a => a.name)).toEqual(['P2']); expect(recipientsOf(roster, { whole: false, ids: [] })).toEqual([]);
  });
  it('an assignment request needs explicit recipients or the whole team (never both), a bounded window or one session id, and the confirmation; the browser never sends exercises', () => {
    const ok = { operationId: U(50), teamId: U(4), templateKey: `court:${U(20)}`, whole: false, athleteIds: [U(41)], schedule: { mode: 'personal', from: '2027-01-03', to: '2027-01-10' }, staffNote: '', confirmed: true };
    expect(assignSchema.safeParse(ok).success).toBe(true); expect(assignSchema.safeParse({ ...ok, whole: true, athleteIds: [] }).success).toBe(true); expect(assignSchema.safeParse({ ...ok, schedule: { mode: 'session', sessionId: U(60) } }).success).toBe(true);
    for (const bad of [{ ...ok, athleteIds: [] }, { ...ok, whole: true }, { ...ok, athleteIds: [U(41), U(41)] }, { ...ok, confirmed: false }, { ...ok, schedule: { mode: 'personal', from: '2027-01-10', to: '2027-01-03' } }, { ...ok, schedule: { mode: 'personal', from: '2027-01-03', to: '2027-04-10' } }, { ...ok, schedule: { mode: 'session', sessionId: U(60), from: '2027-01-03' } },
      { ...ok, templateKey: 'court:x' }, { ...ok, snapshot: { items: [] } }, { ...ok, items: [] }, { ...ok, athleteIds: ['שחקנית 01'] }]) expect(assignSchema.safeParse(bad).success, JSON.stringify(bad).slice(0, 90)).toBe(false);
    expect(scheduleSchema.safeParse({ operationId: U(51), recipientId: U(1), date: '2027-01-04', time: '18:00', revision: 2 }).success).toBe(true); expect(scheduleSchema.safeParse({ operationId: U(51), recipientId: U(1), date: '2027-01-04', time: '18:00', revision: 2, at: '2027-01-04T16:00:00Z' }).success).toBe(false);
    expect(progressSchema.safeParse({ operationId: U(52), recipientId: U(1), action: 'complete', done: [0, 1], revision: 4 }).success).toBe(true); expect(progressSchema.safeParse({ operationId: U(52), recipientId: U(1), action: 'completed', done: [], revision: 4 }).success).toBe(false);
    expect(selfBuildSchema.safeParse({ operationId: U(53), title: 'Mine', versionIds: [U(31)], from: '2027-01-03', to: '2027-01-17' }).success).toBe(true); expect(selfBuildSchema.safeParse({ operationId: U(53), title: 'Mine', versionIds: [], from: '2027-01-03', to: '2027-01-17' }).success).toBe(false);
  });
  it('a database refusal is never read as success, and an unknown one is a plain failure', () => {
    expect(refusal('Conflict')).toBe('stale'); expect(refusal('Overlaps practice')).toBe('overlap'); expect(refusal('Unreviewed content')).toBe('unreviewed'); expect(refusal('Wrong team')).toBe('forbidden'); expect(refusal('Session cancelled')).toBe('sessionCancelled'); expect(refusal('Fixed session time')).toBe('fixed');
    for (const x of [undefined, '', 'ok', 'success', 'duplicate key']) expect(refusal(x)).toBe('failed');
  });
});

describe('source checks', () => {
  const read = (p: string) => readFileSync(p, 'utf8');
  it('the assignment backend is switched off in code and nothing a browser holds can switch it on', () => {
    expect(ASSIGNMENTS_BACKEND_READY).toBe(RELEASE_ACTIVE); const src = read('src/lib/next-touch/assignment-readiness.ts'); expect(src).toContain(`export const ASSIGNMENTS_BACKEND_READY: boolean = ${RELEASE_ACTIVE};`); expect(src).not.toMatch(/process\.env|import\.meta|window|location|localStorage|search/);
  });
  it('every assignment server function requires sign-in and refuses before reading while the storage is not installed; nothing is logged or run with elevated access', () => {
    const src = read('src/lib/next-touch/assignment.functions.ts'); const fns = [...src.matchAll(/export const (\w+) = createServerFn\(\{ method: 'POST' \}\)(\.middleware\(\[requireSupabaseAuth\]\))?/g)];
    expect(fns.map(m => m[1])).toEqual(['getMyWorkouts', 'getChildWorkouts', 'getTeamWorkouts', 'assignWorkout', 'scheduleWorkout', 'progressWorkout', 'setSelfBuild', 'buildOwnWorkout']); for (const m of fns) expect(m[2], m[1]).toBeTruthy();
    for (const [i, m] of fns.entries()) { const body = src.slice(m.index, fns[i + 1]?.index ?? src.length); expect(body, m[1]).toMatch(/if \(!ASSIGNMENTS_BACKEND_READY\) return \{ (ready: false|ok: false, reason: 'notReady') \};/); if (m[1] !== 'setSelfBuild') expect(body.indexOf('ASSIGNMENTS_BACKEND_READY'), m[1]).toBeLessThan(body.indexOf('rpc(')); }
    expect(src).not.toMatch(/console\.|client\.server|supabaseAdmin|SERVICE_ROLE/); expect(src).not.toMatch(/_snapshot: data\./);
  });
  it('the screens keep nothing in browser storage and the guide lists the feature only once it can be used', () => {
    const ui = read('src/components/next-touch/assignment-workspace.tsx'); expect(ui).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/); expect(ui).toMatch(/gcTime: 0/);
    expect(GUIDE.some(x => x.id === 'assignments')).toBe(true); expect(usable('assignments')).toBe(RELEASE_ACTIVE); expect(usable('assignments', true)).toBe(true); expect(usable('calendar')).toBe(true);
    expect(guideFor({ signedIn: true, state: 'approved', owner: true, kinds: ['staff', 'trainee', 'guardian'] }, 'en').flatMap(s => s.items.map(i => i.id)).includes('assignments')).toBe(RELEASE_ACTIVE);
  });
  it('the three languages carry the same assignment keys', () => {
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map(x => `${k}.${x}`) : [k]));
    expect(keys(assignCopy.en)).toEqual(keys(assignCopy.he)); expect(keys(assignCopy.ru)).toEqual(keys(assignCopy.he));
  });
  it('the drafts keep a rollback, and the only migrations that mention their objects are the reviewed bundle files', () => {
    for (const f of ['beta-02b-family-eligibility.sql', 'beta-03-workout-assignments.sql']) { const sql = read(`docs/drafts/${f}`); expect(sql).toMatch(/^-- DRAFT — NOT APPLIED ANYWHERE/); expect(sql).toMatch(/-- ROLLBACK/); }
    // Installed on 2026-12-22 from the reviewed bundle: the journal may list these objects only as the bundle's own files, byte-identical to it.
    const tags = (JSON.parse(read('drizzle/migrations/meta/_journal.json')) as { entries: { tag: string }[] }).entries.map(e => e.tag).filter(t => /workout_assign|family_eligib|beta_0/.test(t));
    expect(tags).toEqual(['0035_beta_family_eligibility', '0036_beta_workout_assignments']);
    for (const t of tags) expect(read(`drizzle/migrations/${t}.sql`), t).toBe(read(`docs/install/stage-16b/${t}.sql`));
  });
});

const RELEASE_ACTIVE = String(LEGAL_VERSION) === PUBLICATION_VERSION;

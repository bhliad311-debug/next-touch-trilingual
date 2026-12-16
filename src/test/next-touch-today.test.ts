import { describe, expect, it } from 'vitest';
import { consentSummary, deriveContexts, resultFor, selectContext, staffStage, lastFocus, timeRange, todayActions, todayStatus, type Capabilities, type StaffDetail, type TodayResult } from '@/lib/next-touch/today-model';
import { parseReturn } from '@/lib/next-touch/return-path';
import { messages } from '@/lib/next-touch/locales';
import { todayMessages } from '@/lib/next-touch/today-locales';

const T1 = '00000000-0000-4000-8000-0000000000a1'; const T2 = '00000000-0000-4000-8000-0000000000a2';
const A1 = '00000000-0000-4000-8000-0000000000b1'; const A2 = '00000000-0000-4000-8000-0000000000b2';
const base: Capabilities = { state: 'approved', owner: false, teams: [{ id: T1, name: 'Team One' }, { id: T2, name: 'Team Two' }], coachTeamIds: [], adult: false, ownAthletes: [], children: [] };
const now = new Date('2026-12-16T16:00:00.000Z');
const at = (hours: number) => new Date(now.getTime() + hours * 3600000).toISOString();

describe('Today contexts', () => {
  it('an owner without an explicit coach membership has no team context', () => {
    expect(deriveContexts({ ...base, owner: true })).toEqual([]);
    expect(todayStatus({ state: 'approved', contexts: [], denied: false, selectedKey: null, detail: null })).toBe('noTeam');
    expect(deriveContexts({ ...base, owner: true, coachTeamIds: [T2] }).map(c => c.key)).toEqual([`staff:${T2}`]);
  });
  it('pending, suspended and rejected accounts get no context whatever scope rows exist', () => {
    for (const state of ['pending', 'suspended', 'rejected'] as const) {
      expect(deriveContexts({ ...base, state, coachTeamIds: [T1], adult: true, children: [{ id: A1, name: 'Child', teamId: T1 }] })).toEqual([]);
      expect(todayStatus({ state, contexts: [], denied: false, selectedKey: null, detail: null })).toBe(state);
    }
  });
  it('a multi-role person gets one separate context per authorized scope, never a merged one', () => {
    const contexts = deriveContexts({ ...base, coachTeamIds: [T1, T1], adult: true, ownAthletes: [{ id: A2, name: 'Me', teamId: T2 }], children: [{ id: A1, name: 'Child A', teamId: T1 }, { id: A2, name: 'Child B', teamId: T2 }] });
    expect(contexts.map(c => c.key)).toEqual([`staff:${T1}`, 'adult', `trainee:${A2}`, `guardian:${A1}`, `guardian:${A2}`]);
    expect(new Set(contexts.map(c => c.key)).size).toBe(contexts.length);
  });
  it('scope pointing at a team the person cannot read is dropped', () => {
    const other = '00000000-0000-4000-8000-0000000000ff';
    expect(deriveContexts({ ...base, coachTeamIds: [other], children: [{ id: A1, name: 'Child', teamId: other }] })).toEqual([]);
  });
  it('a guardian who loses access is denied and is never moved to another child or team', () => {
    const before = deriveContexts({ ...base, children: [{ id: A1, name: 'Child A', teamId: T1 }, { id: A2, name: 'Child B', teamId: T2 }] });
    expect(selectContext(before, `guardian:${A1}`).selected?.athleteId).toBe(A1);
    const after = deriveContexts({ ...base, children: [{ id: A2, name: 'Child B', teamId: T2 }] });
    expect(selectContext(after, `guardian:${A1}`)).toEqual({ selected: null, denied: true });
    expect(todayStatus({ state: 'approved', contexts: after, denied: true, selectedKey: null, detail: null })).toBe('denied');
    expect(selectContext([], `guardian:${A1}`)).toEqual({ selected: null, denied: true });
    expect(selectContext(after, undefined).selected?.athleteId).toBe(A2);
  });
  it('a response is shown only under the header it was requested for', () => {
    const result = { requested: `staff:${T1}` } as TodayResult;
    expect(resultFor(`staff:${T1}`, result)).toBe(result);
    expect(resultFor(`staff:${T2}`, result)).toBeNull();
    expect(resultFor(undefined, result)).toBeNull();
    expect(resultFor(undefined, { requested: null } as TodayResult)).not.toBeNull();
    expect(resultFor(`staff:${T1}`, undefined)).toBeNull();
  });
  it('a selected context whose detail belongs to another kind is not rendered', () => {
    const contexts = deriveContexts({ ...base, coachTeamIds: [T1], adult: true });
    expect(todayStatus({ state: 'approved', contexts, denied: false, selectedKey: 'adult', detail: { kind: 'staff', plans: [], runs: [] } })).toBe('denied');
    expect(todayStatus({ state: 'approved', contexts, denied: false, selectedKey: 'adult', detail: { kind: 'adult', workout: null, programs: 0, goal: null } })).toBe('ready');
  });
});

describe('Staff next action', () => {
  const plan = { id: 'p1', title: 'Serve receive', startsAt: at(2), minutes: 75 };
  const empty: StaffDetail = { kind: 'staff', plans: [], runs: [] };
  it('empty team: plan training, without a session id', () => {
    expect(staffStage(empty, now)).toEqual({ stage: 'none' });
    const a = todayActions(empty, now);
    expect(a.primary).toEqual({ label: 'todayPlan', target: 'plan' });
    expect(a.secondary.length).toBeLessThanOrEqual(3);
  });
  it('scheduled → running → finished keeps the same session id and changes only the label', () => {
    const scheduled: StaffDetail = { kind: 'staff', plans: [plan], runs: [] };
    expect(todayActions(scheduled, now).primary).toEqual({ label: 'todayOpenSession', target: 'session', sessionId: 'p1' });
    const run = { planId: 'p1', title: 'Serve receive', minutes: 75, startedAt: at(2), finishedAt: null, nextFocus: '' };
    for (const state of ['running', 'paused'] as const) expect(todayActions({ kind: 'staff', plans: [plan], runs: [{ ...run, state }] }, new Date(at(2.5))).primary).toEqual({ label: 'todayResume', target: 'session', sessionId: 'p1' });
    const finished: StaffDetail = { kind: 'staff', plans: [plan], runs: [{ ...run, state: 'completed', finishedAt: at(3.2), nextFocus: ' Platform angle ' }] };
    expect(todayActions(finished, new Date(at(4))).primary).toEqual({ label: 'todayReview', target: 'session', sessionId: 'p1' });
    expect(lastFocus(finished)).toBe('Platform angle');
    expect(staffStage(finished, new Date(at(40)))).toEqual({ stage: 'none' });
  });
  it('a session in progress wins over a scheduled one, and a finished one does not hide the next scheduled soon', () => {
    const later = { id: 'p2', title: 'Later', startsAt: at(5), minutes: 60 };
    const running = { planId: 'p1', title: 'Now', minutes: 60, state: 'running' as const, startedAt: at(-0.5), finishedAt: null, nextFocus: '' };
    expect(staffStage({ plans: [plan, later], runs: [running] }, now)).toMatchObject({ stage: 'running', planId: 'p1' });
    expect(staffStage({ plans: [plan, later], runs: [{ ...running, state: 'completed', finishedAt: at(-0.1) }] }, now)).toMatchObject({ stage: 'scheduled', planId: 'p2' });
    const nextWeek = { id: 'p3', title: 'Next week', startsAt: at(150), minutes: 60 };
    expect(staffStage({ plans: [plan, nextWeek], runs: [{ ...running, state: 'completed', finishedAt: at(-0.1) }] }, now)).toMatchObject({ stage: 'finished', planId: 'p1' });
    expect(staffStage({ plans: [nextWeek], runs: [] }, now)).toMatchObject({ stage: 'scheduled', planId: 'p3' });
  });
});

describe('Other roles', () => {
  it('adult: one primary action and at most three shortcuts', () => {
    const idle = todayActions({ kind: 'adult', workout: null, programs: 0, goal: null }, now);
    expect(idle.primary?.label).toBe('todayStartWorkout');
    expect(todayActions({ kind: 'adult', workout: { title: 'W', startedAt: at(-1) }, programs: 1, goal: 'G' }, now).primary?.label).toBe('todayResumeWorkout');
    expect(idle.secondary.length).toBe(3);
  });
  it('trainee always has the route to their own progress history (batch B); nothing else is invented', () => {
    const none = todayActions({ kind: 'trainee', focus: null, task: null, reviewed: null, session: null }, now); expect(none.primary).toEqual({ label: 'todayMyProgress', target: 'progress' }); expect(none.secondary.map(a => a.label)).toEqual(['todayLessons', 'todayHabits', 'todayCalendar']);
    expect(todayActions({ kind: 'trainee', focus: { title: 'F', dueOn: null }, task: null, reviewed: null, session: null }, now).primary?.label).toBe('todayMyProgress');
  });
  it('guardian: a signing action exists only with approved wording and an unanswered current version', () => {
    expect(consentSummary([], [])).toEqual({ available: false, pending: 0, granted: 0 });
    const texts = [{ purpose: 'participation', version: 1 }, { purpose: 'participation', version: 2 }, { purpose: 'data', version: 1 }];
    expect(consentSummary(texts, [])).toEqual({ available: true, pending: 2, granted: 0 });
    const history = [{ purpose: 'participation', version: 1, granted: true, signedAt: '2026-01-01' }, { purpose: 'data', version: 1, granted: false, signedAt: '2026-01-02' }];
    expect(consentSummary(texts, history)).toEqual({ available: true, pending: 1, granted: 0 });
    expect(consentSummary(texts, [...history, { purpose: 'participation', version: 2, granted: true, signedAt: '2026-02-01' }])).toEqual({ available: true, pending: 0, granted: 1 });
    const session = { title: 'S', startsAt: at(20), minutes: 60, location: '' };
    expect(todayActions({ kind: 'guardian', session, consent: { available: false, pending: 0, granted: 0 } }, now).primary?.label).toBe('todayCalendar');
    expect(todayActions({ kind: 'guardian', session: null, consent: { available: false, pending: 3, granted: 0 } }, now).primary).toBeNull();
    expect(todayActions({ kind: 'guardian', session, consent: { available: true, pending: 1, granted: 0 } }, now).primary?.label).toBe('todayConsent');
    expect(todayActions({ kind: 'guardian', session, consent: { available: true, pending: 1, granted: 0 } }, now).secondary).toEqual([]);
  });
});

describe('Text and return rules', () => {
  it('time ranges are plain start–end text in reading order', () => {
    const start = new Date(2026, 11, 16, 18, 0).toISOString();
    expect(timeRange(start, 75)).toBe('18:00–19:15');
    expect(timeRange(start, 0)).toBe('18:00');
    expect(timeRange(new Date(2026, 11, 16, 23, 30).toISOString(), 60)).toBe('23:30–00:30');
  });
  it('sign-in can return only to listed in-app destinations', () => {
    expect(parseReturn('habits')).toBe('habits');
    expect(parseReturn('ai')).toBe('ai');
    for (const bad of ['https://example.test', '//example.test', '/habits', 'javascript:alert(1)', '', 5, null, undefined, 'admin']) expect(parseReturn(bad)).toBeUndefined();
  });
  it('every Today string exists in Hebrew, Russian and English and does not replace an existing key', () => {
    const keys = Object.keys(todayMessages.he).sort();
    expect(Object.keys(todayMessages.en).sort()).toEqual(keys);
    expect(Object.keys(todayMessages.ru).sort()).toEqual(keys);
    for (const l of ['he', 'ru', 'en'] as const) for (const k of keys) expect((messages[l] as Record<string, string>)[k], `${l}:${k}`).toBe((todayMessages[l] as Record<string, string>)[k]);
  });
});

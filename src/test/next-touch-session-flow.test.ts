import { describe, expect, it } from 'vitest';
import { addDays, attendanceCounts, canStart, matchPlan, nextAction, planTotals, regroup, runSummary, sessionsByDay, venue, venueRange, weekDays, weekStart, weekday } from '@/lib/next-touch/session-flow';
import { blockSeconds, duplicatePlan, runSeconds, type CourtBlock, type CourtRun, type SavedCourtPlan } from '@/lib/next-touch/court-model';

// Synthetic Sunday 3 Jan 2027, 17:30–18:30 at the venue (UTC+2 in winter), one court, eight balls, 12 planned, 8 attending.
const START = '2027-01-03T15:30:00.000Z';
const blk = (id: string, name: string, minutes: number, groups?: number[]): CourtBlock => ({ id, kind: 'exercise', name, minutes, setup: 's', instructions: 'i', cue: 'c', easier: 'e', harder: 'h', ...(groups ? { groups } : {}) });
const blocks = [blk('b1', 'Warm-up', 8, [12]), blk('b2', 'Passing', 12, [2, 2, 2, 2, 2, 2]), blk('b3', 'Reception', 15, [3, 3, 3, 3]), blk('b4', 'Small-sided play', 20, [6, 6]), blk('b5', 'Recap', 5, [12])];
const session = { id: 's1', team_id: 't1', title: 'Sunday', starts_at: START, minutes: 60, cancelled_at: null as string | null };
const plan: SavedCourtPlan = { id: 'p1', team_id: 't1', title: 'Sunday plan', starts_at: START, minutes: 60, participants: 12, equipment: '8 balls', blocks, revision: 3, logistics: { balls: 8, courts: 1, openArea: false, staff: 1 } };
const run = (over: Partial<CourtRun>): CourtRun => ({ id: 'r1', plan_id: 'p1', snapshot: { title: plan.title, minutes: 60, blocks }, state: 'running', current_index: 1, results: {}, running_since: null, revision: 1, notes: '', next_focus: '', started_at: START, finished_at: null, ...over });

describe('coach session workflow', () => {
  it('shows venue time in Asia/Jerusalem and a Sunday-first week', () => {
    expect(venue(START)).toEqual({ date: '2027-01-03', time: '17:30' });
    expect(venueRange(START, 60)).toBe('17:30–18:30');
    expect(venue('2027-07-04T14:30:00Z').time).toBe('17:30');
    expect(venue('2027-01-03T22:30:00Z').date).toBe('2027-01-04');
    expect(weekday('2027-01-03')).toBe(0); expect(weekStart('2027-01-06')).toBe('2027-01-03'); expect(weekStart('2027-01-03')).toBe('2027-01-03');
    expect(weekDays('2027-01-03')).toHaveLength(7); expect(addDays('2027-01-03', 7)).toBe('2027-01-10');
    const days = sessionsByDay([session, { ...session, id: 's2', starts_at: '2027-01-05T15:30:00Z', minutes: 75 }, { ...session, id: 's3', starts_at: '2027-01-12T15:30:00Z' }], '2027-01-03');
    expect(days.get('2027-01-03')?.map(s => s.id)).toEqual(['s1']); expect(days.get('2027-01-05')?.map(s => s.id)).toEqual(['s2']); expect([...days.values()].flat()).toHaveLength(2);
  });
  it('8 + 12 + 15 + 20 + 5 stays 60 and an overrun is reported, never trimmed', () => {
    expect(planTotals(blocks, 60)).toEqual({ total: 60, remaining: 0, overrun: 0 });
    const longer = blocks.map(b => (b.id === 'b3' ? { ...b, minutes: 18 } : b));
    expect(planTotals(longer, 60)).toEqual({ total: 63, remaining: 0, overrun: 3 });
    expect(longer.map(b => b.minutes)).toEqual([8, 12, 18, 20, 5]);
    expect(planTotals(blocks.slice(0, 2), 60).remaining).toBe(40);
  });
  it('12 planned → 8 attending: four pairs in passing, two sides of four in play, every player once per block', () => {
    const r = blocks.map(b => regroup(b, 8, 8));
    expect(r[1]).toMatchObject({ old: [2, 2, 2, 2, 2, 2], proposed: [2, 2, 2, 2], kept: false, unassigned: 0 });
    expect(r[3]).toMatchObject({ old: [6, 6], proposed: [4, 4], unassigned: 0 });
    for (const x of r) { expect(x.proposed.reduce((a, b) => a + b, 0)).toBe(8); expect(x.unassigned).toBe(0); }
    expect(regroup(blk('x', 'Odd', 5, [2, 2, 2, 2, 2, 2]), 9, 8).proposed).toEqual([3, 2, 2, 2]);
  });
  it('keeps a coach override that still covers everyone and warns about unassigned players and balls', () => {
    expect(regroup(blk('x', 'Play', 20, [5, 3]), 8, 8)).toMatchObject({ proposed: [5, 3], kept: true, unassigned: 0 });
    expect(regroup(blk('x', 'No groups', 10), 8, 8)).toMatchObject({ proposed: [], unassigned: 8 });
    const ball = { ...blk('x', 'Pairs', 10, [2, 2, 2, 2, 2, 2]), catalogRef: { versionId: '00000000-0000-4000-8000-000000000001', version: 1, locale: 'en' as const, reviewed: false, attributes: { space: 'half_court' as const, grouping: 'pairs' as const, minStaff: 1, groupMin: 2, groupMax: 12, minutes: 10, equipmentTags: ['ball' as const] } } };
    expect(regroup(ball, 8, 3)).toMatchObject({ proposed: [2, 2, 2, 2], balls: { need: 4, have: 3 } });
    expect(regroup(ball, 8, 8).balls).toBeNull();
  });
  it('attendance: unmarked is not absent', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `a${i}`);
    const marks = [...ids.slice(0, 8).map(athlete_id => ({ athlete_id, state: 'attended' })), { athlete_id: 'a8', state: 'absent' }, { athlete_id: 'a9', state: 'not_marked' }];
    expect(attendanceCounts(ids, marks)).toEqual({ attended: 8, absent: 1, unmarked: 3, total: 12 });
  });
  it('a cancelled session cannot start and a finished one only opens its summary', () => {
    expect(matchPlan(session, [plan, { ...plan, id: 'other', team_id: 't2' }, { ...plan, id: 'late', starts_at: '2027-01-03T16:30:00Z' }])?.id).toBe('p1');
    expect(nextAction(session, undefined, undefined)).toBe('plan');
    expect(nextAction(session, plan, undefined)).toBe('start');
    expect(nextAction(session, plan, run({ state: 'paused' }))).toBe('continue');
    expect(nextAction(session, plan, run({ state: 'completed' }))).toBe('summary');
    const cancelled = { ...session, cancelled_at: '2027-01-02T10:00:00Z' };
    expect(nextAction(cancelled, plan, undefined)).toBe('cancelled'); expect(canStart(cancelled, undefined)).toBe(false);
    expect(canStart(session, run({ state: 'completed' }))).toBe(false); expect(canStart(session, undefined)).toBe(true);
  });
  it('pause, resume and a reload read the same saved time and never advance twice', () => {
    const paused = run({ state: 'paused', results: { b2: { seconds: 37, status: 'pending', note: '' } } });
    const later = Date.parse(START) + 3600_000;
    expect(blockSeconds(paused, 'b2', later)).toBe(37); expect(blockSeconds(JSON.parse(JSON.stringify(paused)), 'b2', later + 999_000)).toBe(37);
    const resumed = run({ state: 'running', running_since: '2027-01-03T15:40:00.000Z', results: { b2: { seconds: 37, status: 'pending', note: '' } } });
    const now = Date.parse('2027-01-03T15:41:00.000Z');
    expect(blockSeconds(resumed, 'b2', now)).toBe(97); expect(blockSeconds(resumed, 'b2', now)).toBe(97); expect(resumed.current_index).toBe(1);
    expect(runSeconds(resumed, now)).toBe(97);
  });
  it('summary: planned versus actual and skipped blocks', () => {
    const done = run({ state: 'completed', results: { b1: { seconds: 500, status: 'completed', note: '' }, b2: { seconds: 700, status: 'completed', note: '' }, b3: { seconds: 0, status: 'skipped', note: '' }, b4: { seconds: 1250, status: 'completed', note: '' } } });
    expect(runSummary(done)).toEqual({ plannedSeconds: 3600, actualSeconds: 2450, skipped: ['Reception'], completed: 3, pending: 1 });
  });
  it('a duplicate is a new draft: no attendance, notes or run history, and changing it leaves the original untouched', () => {
    const before = JSON.stringify(plan);
    const copy = duplicatePlan(plan, '2027-01-10T15:30:00.000Z');
    expect(Object.keys(copy).sort()).toEqual(['blocks', 'equipment', 'logistics', 'minutes', 'participants', 'startsAt', 'title']);
    expect(copy.blocks.every((b, i) => b.id !== blocks[i]?.id)).toBe(true);
    copy.blocks[1]!.minutes = 30; copy.blocks[1]!.groups = [4, 4]; copy.blocks.pop(); copy.participants = 8;
    expect(JSON.stringify(plan)).toBe(before);
  });
});

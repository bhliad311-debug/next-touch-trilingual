import { describe, expect, it } from 'vitest';
import { SCALAR_PROTOCOLS, bestAttempt, checkEntry, commit, correct, create, customProtocol, derivedHistory, derivedJump, derivedSeries, format, parseValue, persistDisabled, series, summarize, targetStatus, validDate, validTarget, editTarget, type Entry, type Measurement, type ScalarProtocol } from '@/lib/next-touch/measure-model';
import { rate, validCounts } from '@/lib/next-touch/progress-model';

const p = (m: string) => SCALAR_PROTOCOLS.find(x => x.metric === m) as ScalarProtocol;
const reach = p('standing_reach'), touch = p('approach_touch'), block = p('block_touch'), sprint = p('sprint');
const TODAY = '2026-12-16';
let n = 0;
const m = (athleteId: string, pr: ScalarProtocol, on: string, attempts: number[], sessionId = on, extra: Partial<Measurement> = {}): Measurement =>
  ({ ...create({ athleteId, protocolId: pr.id, sessionId, observedOn: on, attempts: [], shoes: 'shoes', method: 'wall', conditions: '' }, attempts, `m${++n}`, 'coach'), ...extra });
const entry = (pr: ScalarProtocol, attempts: string[], on = TODAY): Entry => ({ athleteId: 'a', protocolId: pr.id, sessionId: 's', observedOn: on, attempts, shoes: 'shoes', method: 'wall', conditions: '' });

describe('scalar measurements', () => {
  it('310 cm touch minus 234 cm reach is a 76 cm estimated approach jump, 12 cm short of a 322 cm touch goal', () => {
    const d = derivedJump(m('a', touch, '2026-12-01', [310]), m('a', reach, '2026-12-01', [234]));
    expect(d?.value).toBe(76);
    expect(targetStatus(322, 310, touch)).toEqual({ state: 'open', remaining: 12 });
  });
  it('a missing reach never produces a zero-based jump', () => {
    const t = m('a', touch, '2026-12-01', [310]);
    expect(derivedJump(t, undefined)).toBeNull();
    expect(derivedJump(t, m('a', reach, '2026-11-01', [234]))).toBeNull();
    expect(derivedJump(t, m('a', reach, '2026-12-01', [234], 'other-session'))).toBeNull();
    expect(derivedJump(t, m('a', reach, '2026-12-01', []))).toBeNull();
    expect(derivedSeries([t], 'a', 'approach_touch')).toEqual([]);
  });
  it('310 → 314 cm is +4 cm, latest 314, best 314; one result is only a baseline', () => {
    const rows = [m('a', touch, '2026-11-01', [310]), m('a', touch, '2026-12-01', [312, 314])];
    expect(summarize(rows, touch)).toMatchObject({ latest: 314, previous: 310, change: 4, improved: true, best: 314, baselineOnly: false });
    expect(summarize(rows.slice(0, 1), touch)).toMatchObject({ latest: 310, change: null, improved: null, baselineOnly: true });
    expect(summarize([], touch)).toMatchObject({ latest: null, best: null, count: 0 });
  });
  it('a sprint of 1.90 → 1.82 s is an improvement of 0.08 s and the lower time is the best', () => {
    const s = summarize([m('a', sprint, '2026-11-01', [1.9]), m('a', sprint, '2026-12-01', [1.82, 1.95])], sprint);
    expect(s.change).toBe(-0.08); expect(Math.abs(s.change as number)).toBe(0.08); expect(s.improved).toBe(true); expect(s.best).toBe(1.82);
    expect(bestAttempt([1.95, 1.82], sprint)).toBe(1.82);
    expect(targetStatus(1.8, 1.82, sprint)).toEqual({ state: 'open', remaining: 0.02 });
    expect(targetStatus(1.8, 1.75, sprint)).toEqual({ state: 'achieved', exceededBy: 0.05 });
  });
  it('a reached target shows achieved and the amount exceeded; unknown stays unknown', () => {
    expect(targetStatus(322, 325, touch)).toEqual({ state: 'achieved', exceededBy: 3 });
    expect(targetStatus(322, 322, touch)).toEqual({ state: 'achieved', exceededBy: 0 });
    expect(targetStatus(322, null, touch)).toEqual({ state: 'unknown' });
  });
  it('a corrected reach updates the derived jump and keeps the earlier value in history', () => {
    const t = m('a', touch, '2026-12-01', [310]); const r = m('a', reach, '2026-12-01', [230]);
    expect(derivedJump(t, r)?.value).toBe(80);
    expect(correct(r, [234], 'x', 'coach', '2026-12-02T10:00:00Z', 1, reach)).toBeNull();
    expect(correct(r, [234], 'misread tape', 'coach', '2026-12-02T10:00:00Z', 7, reach)).toBeNull();
    const fixed = correct(r, [234], 'misread tape', 'coach', '2026-12-02T10:00:00Z', 1, reach) as Measurement;
    expect(fixed.revision).toBe(2); expect(fixed.history[0]).toMatchObject({ before: [230], after: [234], reason: 'misread tape' });
    const d = derivedJump(t, fixed); expect(d?.value).toBe(76); expect(d).toMatchObject({ touchId: t.id, reachId: r.id, reachRevision: 2 });
    expect(derivedHistory(t, fixed)).toEqual([{ at: '2026-12-02T10:00:00Z', reason: 'misread tape', before: 80, after: 76 }]);
  });
  it('two athletes on the same day stay separate', () => {
    const list = [m('a', touch, '2026-12-01', [310]), m('a', reach, '2026-12-01', [234]), m('b', touch, '2026-12-01', [290]), m('b', reach, '2026-12-01', [225])];
    expect(derivedSeries(list, 'a', 'approach_touch').map(d => d.value)).toEqual([76]);
    expect(derivedSeries(list, 'b', 'approach_touch').map(d => d.value)).toEqual([65]);
    expect(derivedJump(list[0], list[3])).toBeNull();
    expect(series(list).size).toBe(4);
  });
  it('approach touch, block touch and different methods or footwear are never merged', () => {
    const list = [m('a', touch, '2026-11-01', [310]), m('a', block, '2026-11-01', [295]), m('a', touch, '2026-12-01', [316], undefined, { method: 'vane' }), m('a', touch, '2026-12-02', [305], undefined, { shoes: 'barefoot' })];
    expect(series(list).size).toBe(4);
    expect(derivedSeries([...list, m('a', reach, '2026-11-01', [234])], 'a', 'block_touch').map(d => d.value)).toEqual([61]);
  });
  it('rejects invalid values, unit mismatch and bad dates', () => {
    for (const bad of ['', 'abc', '-5', 'Infinity', 'NaN', '1e3', '9999', '310.5']) expect(parseValue(bad, touch).ok, bad).toBe(false);
    expect(parseValue('-5', touch)).toEqual({ ok: false, error: 'negative' });
    expect(parseValue('1,82', sprint)).toEqual({ ok: true, value: 1.82 });
    expect(parseValue('1.823', sprint)).toEqual({ ok: false, error: 'precision' });
    expect(checkEntry(entry(touch, ['310', 'x']), TODAY)).toMatchObject({ ok: false, index: 1 });
    expect(checkEntry(entry(touch, ['', ' ']), TODAY)).toEqual({ ok: false, error: 'noAttempts' });
    expect(checkEntry(entry(touch, ['310'], '2026-02-30'), TODAY)).toEqual({ ok: false, error: 'date' });
    expect(checkEntry(entry(touch, ['310'], '2027-01-01'), TODAY)).toEqual({ ok: false, error: 'date' });
    expect(checkEntry(entry(touch, ['308', '', '312']), TODAY)).toEqual({ ok: true, values: [308, 312], best: 312 });
    expect(validDate('2026-12-16', TODAY)).toBe(true);
    const kg = customProtocol('med_ball', 'kg', 1, 'higher') as ScalarProtocol;
    expect(derivedJump(m('a', kg, '2026-12-01', [5]), m('a', reach, '2026-12-01', [234]))).toBeNull();
    expect(customProtocol('Bad Key', 'cm', 0, 'higher')).toBeNull();
    expect(format(1.9, sprint)).toBe('1.90 s'); expect(format(310, touch)).toBe('310 cm');
    expect(validTarget({ target: -1, baseline: null, dueOn: null }, touch)).toBe(false);
    expect(editTarget({ protocolId: touch.id, athleteId: 'a', baseline: 310, target: 322, dueOn: null, visibility: 'private', history: [] }, 325, null, 't').history).toEqual([{ at: 't', target: 322, dueOn: null }]);
  });
  it('a failed save never updates the personal best; new records are private', async () => {
    const store = { measurements: [m('a', touch, '2026-11-01', [310])] };
    const next = m('a', touch, '2026-12-01', [320]);
    const failed = await commit(store, next, persistDisabled);
    expect(failed.ok).toBe(false); expect(failed.store).toBe(store); expect(summarize(failed.store.measurements, touch).best).toBe(310);
    const ok = await commit(store, next, async () => {});
    expect(summarize(ok.store.measurements, touch).best).toBe(320);
    expect(next.visibility).toBe('private');
  });
  it('existing counts are unchanged: 17/25 is 68%, successes above attempts are refused, zero attempts is untested', () => {
    expect(rate({ successes: 17, attempts: 25 })).toBe(0.68);
    expect(validCounts(26, 25)).toBe(false); expect(validCounts(0, 0)).toBe(false);
    expect(rate({ successes: 0, attempts: 0 })).toBeNull(); expect(rate({ successes: null, attempts: null })).toBeNull();
  });
});

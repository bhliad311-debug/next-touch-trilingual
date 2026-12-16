/**
 * Scalar measurements (reach, touch, sprint…) beside the existing success/attempt counts.
 * Pure and deterministic. Unknown is never zero; only the same protocol version, method and
 * footwear are compared; a derived jump always names its two same-session sources.
 */
export type Unit = 'cm' | 's' | 'kg' | 'km/h' | '%';
export type Better = 'higher' | 'lower';
export type Metric = 'standing_reach' | 'approach_touch' | 'block_touch' | 'standing_touch' | 'sprint' | 'custom';
export type ScalarProtocol = { id: string; metric: Metric; version: number; unit: Unit; precision: number; better: Better };
export type Visibility = 'private' | 'team' | 'guardian';
export type Shoes = 'shoes' | 'barefoot';
export type Method = 'wall' | 'vane' | 'tape' | 'gates' | 'stopwatch' | 'other';
export type Change = { at: string; by: string; reason: string; before: number[]; after: number[] };
export type Measurement = {
  id: string; athleteId: string; protocolId: string; sessionId: string; observedOn: string;
  attempts: number[]; shoes: Shoes; method: Method; conditions: string; authorId: string;
  visibility: Visibility; revision: number; history: Change[];
};
export type Profile = { position: string | null; dominantHand: 'left' | 'right' | null; hittingArm: 'left' | 'right' | null; standingReachCm: number | null };

const proto = (metric: Metric, unit: Unit, precision: number, better: Better): ScalarProtocol => ({ id: `${metric}@1`, metric, version: 1, unit, precision, better });
/** Built-in protocol versions. A changed definition gets a new version and so a new, separate series. */
export const SCALAR_PROTOCOLS: ScalarProtocol[] = [
  proto('standing_reach', 'cm', 0, 'higher'),
  proto('approach_touch', 'cm', 0, 'higher'),
  proto('block_touch', 'cm', 0, 'higher'),
  proto('standing_touch', 'cm', 0, 'higher'),
  proto('sprint', 's', 2, 'lower'),
];
export function customProtocol(key: string, unit: Unit, precision: number, better: Better, version = 1): ScalarProtocol | null {
  if (!/^[a-z_]{2,40}$/.test(key) || !UNITS.includes(unit) || !Number.isInteger(precision) || precision < 0 || precision > 3 || !Number.isInteger(version) || version < 1) return null;
  return { id: `custom:${key}@${version}`, metric: 'custom', version, unit, precision, better };
}
export const UNITS: Unit[] = ['cm', 's', 'kg', 'km/h', '%'];
/** Plausibility limits per unit; anything outside is refused instead of stored. */
const LIMIT: Record<Unit, [number, number]> = { cm: [1, 400], s: [0.01, 3600], kg: [0.1, 500], 'km/h': [0.1, 150], '%': [0, 100] };

export type ValueError = 'empty' | 'notNumber' | 'negative' | 'range' | 'precision';
/** Parses one typed attempt. Accepts a decimal comma. Never returns NaN, Infinity or a negative distance. */
export function parseValue(text: string, p: ScalarProtocol): { ok: true; value: number } | { ok: false; error: ValueError } {
  const s = text.trim().replace(',', '.');
  if (!s) return { ok: false, error: 'empty' };
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { ok: false, error: 'notNumber' };
  const v = Number(s);
  if (!Number.isFinite(v)) return { ok: false, error: 'notNumber' };
  if (v < 0) return { ok: false, error: 'negative' };
  if ((s.split('.')[1]?.length ?? 0) > p.precision) return { ok: false, error: 'precision' };
  const [lo, hi] = LIMIT[p.unit];
  if (v < lo || v > hi) return { ok: false, error: 'range' };
  return { ok: true, value: v };
}
export function validValue(v: unknown, p: ScalarProtocol): v is number {
  return typeof v === 'number' && parseValue(String(v), p).ok;
}
/** A real calendar date that is not in the future. */
export function validDate(d: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d && d <= today && d >= '2000-01-01';
}
const round = (v: number, precision: number) => { const f = 10 ** precision; return Math.round((v + Number.EPSILON) * f) / f; };
export function format(v: number, p: Pick<ScalarProtocol, 'unit' | 'precision'>): string { return `${v.toFixed(p.precision)} ${p.unit}`; }
export function isBetter(a: number, b: number, better: Better): boolean { return better === 'higher' ? a > b : a < b; }
/** Best valid attempt of one entry; null when there is none (never 0). */
export function bestAttempt(attempts: number[], p: ScalarProtocol): number | null {
  const ok = attempts.filter(v => validValue(v, p));
  if (!ok.length) return null;
  return ok.reduce((b, v) => (isBetter(v, b, p.better) ? v : b));
}
export function value(m: Measurement, p: ScalarProtocol): number | null { return bestAttempt(m.attempts, p); }

/** Comparable = same athlete, same protocol version, same method and footwear. */
export function seriesKey(m: Pick<Measurement, 'athleteId' | 'protocolId' | 'method' | 'shoes'>): string { return `${m.athleteId}|${m.protocolId}|${m.method}|${m.shoes}`; }
export function series(list: Measurement[]): Map<string, Measurement[]> {
  const out = new Map<string, Measurement[]>();
  for (const m of [...list].sort((a, b) => a.observedOn.localeCompare(b.observedOn) || a.id.localeCompare(b.id))) out.set(seriesKey(m), [...(out.get(seriesKey(m)) ?? []), m]);
  return out;
}
export type Summary = { count: number; latest: number | null; latestOn: string | null; previous: number | null; change: number | null; improved: boolean | null; best: number | null; bestOn: string | null; baselineOnly: boolean };
/** Latest, change since the previous test and personal best of one comparable series. One result is a baseline, not a change. */
export function summarize(rows: Measurement[], p: ScalarProtocol): Summary {
  const known = rows.map(m => ({ on: m.observedOn, v: value(m, p) })).filter((x): x is { on: string; v: number } => x.v !== null);
  const last = known.at(-1); const prev = known.at(-2);
  const best = known.reduce<{ on: string; v: number } | null>((b, x) => (!b || isBetter(x.v, b.v, p.better) ? x : b), null);
  const change = last && prev ? round(last.v - prev.v, p.precision) : null;
  return { count: known.length, latest: last?.v ?? null, latestOn: last?.on ?? null, previous: prev?.v ?? null, change, improved: change === null || change === 0 ? null : (p.better === 'higher' ? change > 0 : change < 0), best: best?.v ?? null, bestOn: best?.on ?? null, baselineOnly: known.length === 1 };
}

export type Derived = { athleteId: string; sessionId: string; observedOn: string; value: number; touch: number; reach: number; touchId: string; reachId: string; touchRevision: number; reachRevision: number; kind: Metric };
const P = (id: string, extra: ScalarProtocol[] = []) => [...SCALAR_PROTOCOLS, ...extra].find(x => x.id === id);
/**
 * Estimated jump = touch − standing reach, only for one athlete inside one session, both in cm.
 * No reach in that session → null. A profile reach or another day's reach is never substituted.
 */
export function derivedJump(touch: Measurement | undefined, reach: Measurement | undefined): Derived | null {
  if (!touch || !reach) return null;
  const tp = P(touch.protocolId); const rp = P(reach.protocolId);
  if (!tp || !rp || rp.metric !== 'standing_reach' || !['approach_touch', 'block_touch', 'standing_touch'].includes(tp.metric)) return null;
  if (tp.unit !== 'cm' || rp.unit !== 'cm') return null;
  if (touch.athleteId !== reach.athleteId || touch.sessionId !== reach.sessionId || touch.observedOn !== reach.observedOn) return null;
  const t = value(touch, tp); const r = value(reach, rp);
  if (t === null || r === null || t < r) return null;
  return { athleteId: touch.athleteId, sessionId: touch.sessionId, observedOn: touch.observedOn, value: t - r, touch: t, reach: r, touchId: touch.id, reachId: reach.id, touchRevision: touch.revision, reachRevision: reach.revision, kind: tp.metric };
}
/** Every derived jump of an athlete for one touch type; approach, block and standing are never merged. */
export function derivedSeries(list: Measurement[], athleteId: string, touchMetric: Metric): Derived[] {
  const mine = list.filter(m => m.athleteId === athleteId);
  const reaches = mine.filter(m => P(m.protocolId)?.metric === 'standing_reach');
  return mine.filter(m => P(m.protocolId)?.metric === touchMetric)
    .map(t => derivedJump(t, reaches.find(r => r.sessionId === t.sessionId && r.observedOn === t.observedOn)))
    .filter((d): d is Derived => !!d).sort((a, b) => a.observedOn.localeCompare(b.observedOn));
}
/** What a derived jump was before each correction of its sources, oldest first. Nothing is erased. */
export function derivedHistory(touch: Measurement, reach: Measurement): { at: string; reason: string; before: number | null; after: number | null }[] {
  const tp = P(touch.protocolId); const rp = P(reach.protocolId); if (!tp || !rp) return [];
  const diff = (t: number[], r: number[]) => { const a = bestAttempt(t, tp); const b = bestAttempt(r, rp); return a === null || b === null || a < b ? null : a - b; };
  const events = [...touch.history.map(h => ({ h, src: 't' as const })), ...reach.history.map(h => ({ h, src: 'r' as const }))].sort((a, b) => a.h.at.localeCompare(b.h.at));
  let t = touch.history[0]?.before ?? touch.attempts; let r = reach.history[0]?.before ?? reach.attempts;
  return events.map(({ h, src }) => { const before = diff(t, r); if (src === 't') t = h.after; else r = h.after; return { at: h.at, reason: h.reason, before, after: diff(t, r) }; });
}

export type EntryError = ValueError | 'date' | 'noAttempts' | 'protocol';
export type Entry = { athleteId: string; protocolId: string; sessionId: string; observedOn: string; attempts: string[]; shoes: Shoes; method: Method; conditions: string };
/** Validates a typed entry. Empty attempt rows are ignored; one bad row refuses the whole entry. */
export function checkEntry(e: Entry, today: string, extra: ScalarProtocol[] = []): { ok: true; values: number[]; best: number } | { ok: false; error: EntryError; index?: number } {
  const p = P(e.protocolId, extra); if (!p) return { ok: false, error: 'protocol' };
  if (!validDate(e.observedOn, today)) return { ok: false, error: 'date' };
  const values: number[] = [];
  for (const [index, raw] of e.attempts.entries()) { if (!raw.trim()) continue; const r = parseValue(raw, p); if (!r.ok) return { ok: false, error: r.error, index }; values.push(r.value); }
  const best = bestAttempt(values, p);
  if (best === null) return { ok: false, error: 'noAttempts' };
  return { ok: true, values, best };
}
export function create(e: Entry, values: number[], id: string, authorId: string): Measurement {
  return { id, athleteId: e.athleteId, protocolId: e.protocolId, sessionId: e.sessionId, observedOn: e.observedOn, attempts: values, shoes: e.shoes, method: e.method, conditions: e.conditions.trim().slice(0, 500), authorId, visibility: 'private', revision: 1, history: [] };
}
/** Correction: needs a reason and the current revision; the previous values stay in history. */
export function correct(m: Measurement, values: number[], reason: string, by: string, at: string, revision: number, p: ScalarProtocol): Measurement | null {
  if (reason.trim().length < 3 || revision !== m.revision || bestAttempt(values, p) === null || values.some(v => !validValue(v, p))) return null;
  return { ...m, attempts: values, revision: m.revision + 1, history: [...m.history, { at, by, reason: reason.trim(), before: m.attempts, after: values }] };
}

export type Target = { protocolId: string; athleteId: string; baseline: number | null; target: number; dueOn: string | null; visibility: Visibility; history: { at: string; target: number; dueOn: string | null }[] };
export function validTarget(t: Pick<Target, 'target' | 'dueOn' | 'baseline'>, p: ScalarProtocol): boolean {
  return validValue(t.target, p) && (t.baseline === null || validValue(t.baseline, p)) && (t.dueOn === null || /^\d{4}-\d{2}-\d{2}$/.test(t.dueOn));
}
export function editTarget(t: Target, target: number, dueOn: string | null, at: string): Target { return { ...t, target, dueOn, history: [...t.history, { at, target: t.target, dueOn: t.dueOn }] }; }
export type TargetStatus = { state: 'unknown' } | { state: 'open'; remaining: number } | { state: 'achieved'; exceededBy: number };
/** Distance still to go in the metric's own direction: higher-is-better counts up, lower-is-better counts down. */
export function targetStatus(target: number, current: number | null, p: ScalarProtocol): TargetStatus {
  if (current === null) return { state: 'unknown' };
  const remaining = round(p.better === 'higher' ? target - current : current - target, p.precision);
  return remaining > 0 ? { state: 'open', remaining } : { state: 'achieved', exceededBy: -remaining || 0 };
}

export type Store = { measurements: Measurement[] };
/** Saves through `persist`; when it fails the store is returned untouched, so best and latest cannot move. */
export async function commit(store: Store, m: Measurement, persist: (m: Measurement) => Promise<void>): Promise<{ ok: true; store: Store } | { ok: false; store: Store }> {
  try { await persist(m); } catch { return { ok: false, store }; }
  return { ok: true, store: { measurements: [...store.measurements.filter(x => x.id !== m.id), m] } };
}
/** Storage for scalar measurements is not connected yet; this is the only persistence path and it always refuses. */
export const PERSISTENCE_READY = false;
export async function persistDisabled(): Promise<void> { throw new Error('measurement storage not connected'); }

/**
 * Coach assigns → athlete schedules and completes → parent watches. Pure rules shared by the screens and the server
 * functions. The database draft (docs/drafts/beta-03-workout-assignments.sql) is the authority; nothing here grants
 * anything. A workout shown to a player is a frozen, player-visible snapshot: staff notes are never part of it.
 */
import { z } from 'zod';
import { blockSchema } from './court-model';
import { sessionSchema } from './strength-model';
import { isDay } from './calendar-model';
import { venue } from './session-flow';

export const itemSchema = z.object({ name: z.string().trim().min(1).max(120), exerciseVersionId: z.string().uuid().nullable(), sets: z.number().int().min(1).max(20).nullable(), reps: z.number().int().min(1).max(100).nullable(), seconds: z.number().int().min(1).max(3600).nullable(), restSec: z.number().int().min(0).max(900), instructions: z.string().max(600) }).strict();
export type WorkoutItem = z.infer<typeof itemSchema>;
export const snapshotSchema = z.object({ items: z.array(itemSchema).min(1).max(30) }).strict();
export type WorkoutKind = 'fitness' | 'volleyball';
/** A saved plan a coach can assign. `key` names the exact source; the server rebuilds the snapshot from it, never from the browser. */
export type Template = { key: string; kind: WorkoutKind; sourceKind: 'strength_version' | 'court_plan'; sourceId: string; sourceRevision: number; title: string; minutes: number; items: WorkoutItem[]; reviewed: boolean };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** One session of a team strength program version. Loads are never part of a team draft, so none can leak into it. */
export function templateFromStrength(version: { id: string; version: number; title: string; approved: boolean }, rawSession: unknown): Template | null {
  const s = sessionSchema.safeParse(rawSession); if (!s.success) return null;
  const items: WorkoutItem[] = s.data.exercises.map(e => ({ name: e.name, exerciseVersionId: e.exerciseVersionId, sets: e.sets, reps: e.reps, seconds: null, restSec: e.restSec, instructions: [e.variant, e.equipment].filter(Boolean).join(' · ').slice(0, 600) }));
  const seconds = s.data.exercises.reduce((sum, e) => sum + e.sets * (40 + e.restSec), 0);
  return { key: `strength:${version.id}:${s.data.id}`, kind: 'fitness', sourceKind: 'strength_version', sourceId: version.id, sourceRevision: version.version, title: `${version.title} · ${s.data.title}`.slice(0, 120), minutes: clamp(Math.ceil(seconds / 60), 5, 240), items, reviewed: version.approved && items.every(i => i.exerciseVersionId !== null) };
}
/**
 * The exercise blocks of a court plan. Only the name and the player instructions are taken; set-up, coaching cues and
 * the easier/harder notes are the coach's own and stay out.
 */
export function templateFromCourt(plan: { id: string; revision: number; title: string; minutes: number; blocks: unknown }): Template | null {
  const blocks = z.array(blockSchema).safeParse(plan.blocks); if (!blocks.success) return null;
  const items: WorkoutItem[] = blocks.data.filter(b => b.kind === 'exercise').slice(0, 30).map(b => ({ name: b.name, exerciseVersionId: b.exerciseVersionId ?? null, sets: null, reps: null, seconds: clamp(b.minutes * 60, 1, 3600), restSec: 0, instructions: b.instructions.slice(0, 600) }));
  if (!items.length) return null;
  return { key: `court:${plan.id}`, kind: 'volleyball', sourceKind: 'court_plan', sourceId: plan.id, sourceRevision: plan.revision, title: plan.title, minutes: plan.minutes, items, reviewed: blocks.data.filter(b => b.kind === 'exercise').every(b => b.exerciseVersionId && b.catalogRef?.reviewed === true) };
}

export type WallResult = { ok: true; iso: string } | { ok: false; reason: 'invalid' | 'gap' };
/**
 * A venue (Asia/Jerusalem) calendar date and wall-clock time as an instant. Daylight saving is handled by asking the
 * time zone, not by arithmetic: a time skipped in spring does not exist (`gap`); a time repeated in autumn is its
 * first occurrence. The database repeats this check; this is only so the screen can say why before sending.
 */
export function wallToInstant(date: string, time: string): WallResult {
  if (!isDay(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { ok: false, reason: 'invalid' };
  const base = Date.parse(`${date}T${time}:00Z`);
  for (const hours of [3, 2]) { const t = base - hours * 3600000; const v = venue(t); if (v.date === date && v.time === time) return { ok: true, iso: new Date(t).toISOString() }; }
  return { ok: false, reason: 'gap' };
}
export type ScheduleProblem = 'invalid' | 'gap' | 'outside' | 'past' | 'overlap';
/** Why a chosen personal time cannot be used, or null. A personal time never changes a team session; it only may not sit on one. */
export function scheduleProblem(i: { date: string; time: string; windowFrom: string; windowTo: string; now: number; minutes: number; sessions: { startsAt: string; minutes: number }[] }): ScheduleProblem | null {
  const at = wallToInstant(i.date, i.time); if (!at.ok) return at.reason;
  if (i.date < i.windowFrom || i.date > i.windowTo) return 'outside';
  const start = Date.parse(at.iso); if (start <= i.now) return 'past';
  const end = start + i.minutes * 60000;
  return i.sessions.some(s => Date.parse(s.startsAt) < end && Date.parse(s.startsAt) + s.minutes * 60000 > start) ? 'overlap' : null;
}

export const WORKOUT_STATES = ['assigned', 'scheduled', 'in_progress', 'completed'] as const;
export type WorkoutState = (typeof WORKOUT_STATES)[number];
const day = z.string().refine(isDay);
export const workoutSchema = z.object({
  recipientId: z.string().uuid(), assignmentId: z.string().uuid(), athleteId: z.string().uuid(), teamId: z.string().uuid(), title: z.string(), kind: z.enum(['fitness', 'volleyball']), minutes: z.number().int(), items: z.array(itemSchema).min(1).max(30),
  mode: z.enum(['personal', 'session']), windowFrom: day.nullable(), windowTo: day.nullable(), self: z.boolean(), cancelled: z.boolean(),
  session: z.object({ id: z.string().uuid(), title: z.string(), startsAt: z.string(), minutes: z.number().int(), cancelled: z.boolean() }).nullable(),
  state: z.enum(WORKOUT_STATES), scheduledAt: z.string().nullable(), startedAt: z.string().nullable(), completedAt: z.string().nullable(), done: z.array(z.number().int().min(0)), revision: z.number().int().min(1),
}).strict();
export type MyWorkout = z.infer<typeof workoutSchema>;
export type NextStep = 'cancelled' | 'sessionCancelled' | 'done' | 'continue' | 'start' | 'schedule';
/** The one thing the athlete can do next with a workout. Completed is final; a cancelled session can only be read. */
export function nextStep(w: Pick<MyWorkout, 'cancelled' | 'state' | 'mode' | 'session'>): NextStep {
  if (w.state === 'completed') return 'done'; if (w.cancelled) return 'cancelled'; if (w.session?.cancelled) return 'sessionCancelled';
  if (w.state === 'in_progress') return 'continue';
  return w.mode === 'session' || w.state === 'scheduled' ? 'start' : 'schedule';
}
/** When the workout happens: the team session's start for a fixed one, the athlete's chosen time for a personal one. */
export const whenOf = (w: Pick<MyWorkout, 'mode' | 'session' | 'scheduledAt'>) => (w.mode === 'session' ? w.session?.startsAt ?? null : w.scheduledAt);
/** The single workout Today shows: one in progress, else the next with a time, else one that still needs a time. Never a finished or cancelled one. */
export function todayPick<W extends Pick<MyWorkout, 'cancelled' | 'state' | 'mode' | 'session' | 'scheduledAt'>>(list: W[], now: number): W | null {
  const open = list.filter(w => { const s = nextStep(w); return s === 'continue' || s === 'start' || s === 'schedule'; });
  const running = open.find(w => w.state === 'in_progress'); if (running) return running;
  const timed = open.filter(w => { const at = whenOf(w); return at !== null && Date.parse(at) > now - 12 * 3600000; }).sort((a, b) => (whenOf(a) ?? '').localeCompare(whenOf(b) ?? ''))[0];
  return timed ?? open.find(w => whenOf(w) === null) ?? null;
}
export type Counts = Record<WorkoutState, number>;
export function statusCounts(recipients: { state: WorkoutState }[]): Counts { const out: Counts = { assigned: 0, scheduled: 0, in_progress: 0, completed: 0 }; for (const r of recipients) out[r.state] += 1; return out; }
export type RosterRow = { id: string; name: string; minor: boolean; bound: boolean; selfBuild: boolean };
/** Who would receive the assignment, by stable roster id. Unknown ids are dropped; a whole team means its whole active roster. */
export function recipientsOf(roster: RosterRow[], pick: { whole: boolean; ids: string[] }): RosterRow[] { return pick.whole ? roster : roster.filter(a => pick.ids.includes(a.id)); }

export const WINDOW_MAX_DAYS = 60;
const spanOk = (from: string, to: string) => to >= from && (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000 <= WINDOW_MAX_DAYS;
export const assignSchema = z.object({
  operationId: z.string().uuid(), teamId: z.string().uuid(), templateKey: z.string().regex(/^(strength:[0-9a-f-]{36}:[\w-]{1,64}|court:[0-9a-f-]{36})$/),
  whole: z.boolean(), athleteIds: z.array(z.string().uuid()).max(60),
  schedule: z.discriminatedUnion('mode', [z.object({ mode: z.literal('personal'), from: day, to: day }).strict(), z.object({ mode: z.literal('session'), sessionId: z.string().uuid() }).strict()]),
  staffNote: z.string().max(2000), confirmed: z.literal(true),
}).strict().superRefine((v, c) => {
  if (v.whole ? v.athleteIds.length > 0 : v.athleteIds.length === 0 || new Set(v.athleteIds).size !== v.athleteIds.length) c.addIssue({ code: 'custom', path: ['athleteIds'], message: 'recipients' });
  if (v.schedule.mode === 'personal' && !spanOk(v.schedule.from, v.schedule.to)) c.addIssue({ code: 'custom', path: ['schedule'], message: 'window' });
});
export type AssignInput = z.infer<typeof assignSchema>;
export const scheduleSchema = z.object({ operationId: z.string().uuid(), recipientId: z.string().uuid(), date: day, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), revision: z.number().int().min(1) }).strict();
export const progressSchema = z.object({ operationId: z.string().uuid(), recipientId: z.string().uuid(), action: z.enum(['start', 'complete']), done: z.array(z.number().int().min(0).max(29)).max(30), revision: z.number().int().min(1) }).strict();
export const selfBuildSchema = z.object({ operationId: z.string().uuid(), title: z.string().trim().min(1).max(120), versionIds: z.array(z.string().uuid()).min(1).max(12), from: day, to: day }).strict().refine(v => spanOk(v.from, v.to));
export const selfGrantSchema = z.object({ athleteId: z.string().uuid(), allowed: z.boolean() }).strict();

export type Refusal = 'notReady' | 'stale' | 'overlap' | 'outside' | 'past' | 'invalid' | 'unreviewed' | 'forbidden' | 'sessionCancelled' | 'cancelled' | 'fixed' | 'failed';
/** The database's refusal as something a screen can say. Anything unrecognised is a plain failure; nothing is ever read as success. */
export function refusal(message: string | undefined): Refusal {
  switch (message) {
    case 'Conflict': return 'stale'; case 'Overlaps practice': return 'overlap'; case 'Outside window': return 'outside'; case 'Time passed': return 'past'; case 'Invalid schedule': return 'invalid';
    case 'Unreviewed content': return 'unreviewed'; case 'Forbidden': case 'Wrong team': case 'Not eligible': return 'forbidden'; case 'Session cancelled': return 'sessionCancelled'; case 'Assignment cancelled': return 'cancelled'; case 'Fixed session time': return 'fixed';
    default: return 'failed';
  }
}
export type TeamAssignment = { id: string; title: string; kind: WorkoutKind; minutes: number; mode: 'personal' | 'session'; windowFrom: string | null; windowTo: string | null; sessionId: string | null; createdAt: string; cancelled: boolean; note: string | null; recipients: { athleteId: string; state: WorkoutState; scheduledAt: string | null; completedAt: string | null }[] };
export const teamAssignmentSchema = z.object({ id: z.string().uuid(), title: z.string(), kind: z.enum(['fitness', 'volleyball']), minutes: z.number().int(), mode: z.enum(['personal', 'session']), windowFrom: z.string().nullable(), windowTo: z.string().nullable(), sessionId: z.string().nullable(), createdAt: z.string(), cancelled: z.boolean(), note: z.string().nullable(),
  recipients: z.array(z.object({ athleteId: z.string().uuid(), state: z.enum(WORKOUT_STATES), scheduledAt: z.string().nullable(), completedAt: z.string().nullable() })).nullable().transform(r => r ?? []) }).passthrough();

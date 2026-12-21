import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { ASSIGNMENTS_BACKEND_READY } from './assignment-readiness';
import { assignSchema, progressSchema, refusal, scheduleSchema, selfBuildSchema, selfGrantSchema, teamAssignmentSchema, templateFromCourt, templateFromStrength, workoutSchema, type MyWorkout, type Refusal, type RosterRow, type TeamAssignment, type Template, type WorkoutItem } from './assignment-model';
import { textFor, type VersionRow } from './exercise-model';

// Workout assignments. Every function runs as the signed-in caller; the database functions of
// docs/drafts/beta-03-workout-assignments.sql decide and are not installed on the connected backend, so each function
// refuses first while ASSIGNMENTS_BACKEND_READY is false. The objects are not in the generated types yet, hence the
// narrow untyped client. The snapshot a player receives is always rebuilt here from the saved template the coach may
// read; a browser never supplies exercises, and a staff note never travels with a player reply.
type Reply = { data: unknown; error: { code?: string; message?: string } | null };
const rpc = (client: unknown, name: string, args?: Record<string, unknown>) => (client as { rpc: (n: string, a?: Record<string, unknown>) => PromiseLike<Reply> }).rpc(name, args);
type Ok<T> = ({ ok: true } & T) | { ok: false; reason: Refusal };
const noStore = async () => { const { setResponseHeader } = await import('@tanstack/react-start/server'); setResponseHeader('Cache-Control', 'no-store'); };

export type MyWorkouts = { ready: false } | { ready: true; workouts: MyWorkout[]; sessions: { startsAt: string; minutes: number }[]; selfBuild: boolean; library: { versionId: string; name: string }[]; serverNow: string };
/** The caller's own assigned workouts, exactly as stored. A closed account is refused by the database, not filtered here. */
export const getMyWorkouts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ locale: z.enum(['he', 'ru', 'en']) }).strict()).handler(async ({ data, context }): Promise<MyWorkouts> => {
  if (!ASSIGNMENTS_BACKEND_READY) return { ready: false };
  const r = await rpc(context.supabase, 'my_workouts'); if (r.error) throw new Error('Workouts unavailable');
  const body = z.object({ workouts: z.array(workoutSchema), sessions: z.array(z.object({ startsAt: z.string(), minutes: z.number().int() })), selfBuild: z.boolean() }).parse(r.data);
  // Only an athlete the owner allowed to build gets the list of reviewed strength versions to build from.
  let library: { versionId: string; name: string }[] = [];
  if (body.selfBuild) {
    const [versions, reviews] = await Promise.all([context.supabase.from('exercise_versions').select('*').limit(500), context.supabase.from('exercise_reviews').select('version_id,locale,decision,created_at').order('created_at').limit(2000)]);
    if (versions.error || reviews.error) throw new Error('Workouts unavailable');
    const latest = new Map<string, string>(); for (const x of reviews.data) latest.set(`${x.version_id}|${x.locale}`, x.decision);
    const approved = new Set([...latest].filter(([, d]) => d === 'approved').map(([k]) => k.split('|')[0]));
    library = (versions.data as unknown as VersionRow[]).filter(v => approved.has(v.id)).map(v => ({ versionId: v.id, name: textFor(v, data.locale)?.title ?? '' })).filter(v => v.name).sort((a, b) => a.name.localeCompare(b.name));
  }
  await noStore(); return { ready: true, ...body, library, serverNow: new Date().toISOString() };
});

/** A linked parent's read-only view of one child's player-visible workouts. The database checks the link on every call. */
export const getChildWorkouts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ athleteId: z.string().uuid() }).strict()).handler(async ({ data, context }): Promise<{ ready: false } | { ready: true; workouts: MyWorkout[]; serverNow: string }> => {
  if (!ASSIGNMENTS_BACKEND_READY) return { ready: false };
  const r = await rpc(context.supabase, 'child_workouts', { _athlete_id: data.athleteId }); if (r.error) throw new Error('Workouts unavailable');
  await noStore(); return { ready: true, workouts: z.array(workoutSchema).parse(r.data), serverNow: new Date().toISOString() };
});

async function templatesFor(db: { from: (t: 'strength_programs' | 'strength_program_versions' | 'strength_assignments' | 'court_plans') => any }, teamId: string): Promise<Template[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const [programs, plans] = await Promise.all([db.from('strength_programs').select('id,current_version').eq('context', 'team').eq('team_id', teamId).limit(50), db.from('court_plans').select('id,title,minutes,blocks,revision').eq('team_id', teamId).order('starts_at', { ascending: false }).limit(30)]);
  if (programs.error || plans.error) throw new Error('Templates unavailable');
  const out: Template[] = [];
  const ids = (programs.data as { id: string }[]).map(p => p.id);
  if (ids.length) {
    const [versions, reviews] = await Promise.all([db.from('strength_program_versions').select('id,program_id,version,title,sessions').in('program_id', ids).limit(200), db.from('strength_assignments').select('version_id,status').eq('team_id', teamId).eq('status', 'approved').limit(200)]);
    if (versions.error || reviews.error) throw new Error('Templates unavailable');
    const approved = new Set((reviews.data as { version_id: string }[]).map(x => x.version_id));
    for (const p of programs.data as { id: string; current_version: number }[]) { const v = (versions.data as { id: string; program_id: string; version: number; title: string; sessions: unknown }[]).find(x => x.program_id === p.id && x.version === p.current_version); if (!v || !Array.isArray(v.sessions)) continue;
      for (const s of v.sessions) { const t = templateFromStrength({ id: v.id, version: v.version, title: v.title, approved: approved.has(v.id) }, s); if (t) out.push(t); } }
  }
  for (const p of plans.data as { id: string; revision: number; title: string; minutes: number; blocks: unknown }[]) { const t = templateFromCourt(p); if (t) out.push(t); }
  return out;
}
export type TeamWorkouts = { ready: false } | { ready: true; owner: boolean; roster: RosterRow[]; templates: Template[]; sessions: { id: string; title: string; startsAt: string; minutes: number }[]; assignments: TeamAssignment[]; serverNow: string };
/** Team staff only: the roster by stable id, the saved templates of this team, its coming sessions and every assignment with each athlete's state. */
export const getTeamWorkouts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ teamId: z.string().uuid() }).strict()).handler(async ({ data, context }): Promise<TeamWorkouts> => {
  if (!ASSIGNMENTS_BACKEND_READY) return { ready: false };
  const db = context.supabase; const staff = await db.rpc('is_team_staff', { _team_id: data.teamId }); if (staff.error || staff.data !== true) throw new Error('Forbidden');
  const [status, roster, sessions, owner, grants, templates] = await Promise.all([rpc(db, 'team_workouts', { _team_id: data.teamId }), db.from('athletes').select('id,name,age_group,user_id').eq('team_id', data.teamId).eq('active', true).order('name').limit(200),
    db.from('team_sessions').select('id,title,starts_at,minutes,cancelled_at').eq('team_id', data.teamId).gte('starts_at', new Date().toISOString()).order('starts_at').limit(30), db.rpc('is_approved_owner'), rpc(db, 'team_self_build', { _team_id: data.teamId }), templatesFor(db, data.teamId)]);
  if (status.error || roster.error || sessions.error || owner.error || grants.error) throw new Error('Workouts unavailable');
  const allowed = new Set(z.array(z.object({ athlete_id: z.string() })).parse(grants.data ?? []).map(g => g.athlete_id));
  await noStore();
  return { ready: true, owner: owner.data === true, roster: roster.data.map(a => ({ id: a.id, name: a.name, minor: a.age_group !== 'adult', bound: a.user_id !== null, selfBuild: allowed.has(a.id) })), templates,
    sessions: sessions.data.filter(s => !s.cancelled_at).map(s => ({ id: s.id, title: s.title, startsAt: s.starts_at, minutes: s.minutes })), assignments: z.array(teamAssignmentSchema).parse(status.data ?? []).map(a => ({ id: a.id, title: a.title, kind: a.kind, minutes: a.minutes, mode: a.mode, windowFrom: a.windowFrom, windowTo: a.windowTo, sessionId: a.sessionId, createdAt: a.createdAt, cancelled: a.cancelled, note: a.note, recipients: a.recipients })), serverNow: new Date().toISOString() };
});

/**
 * One assignment for one operation id. The template is read again here as the caller and frozen into the snapshot;
 * recipients are roster ids of that team; the database refuses another team, unreviewed content for a minor and a
 * changed retry. The confidential staff note is stored apart from what players read.
 */
export const assignWorkout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(assignSchema).handler(async ({ data, context }): Promise<Ok<{ recipients: number; replayed: boolean }>> => {
  if (!ASSIGNMENTS_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const template = (await templatesFor(context.supabase, data.teamId)).find(t => t.key === data.templateKey); if (!template) return { ok: false, reason: 'forbidden' };
  const items: WorkoutItem[] = template.items; const personal = data.schedule.mode === 'personal' ? data.schedule : null; const fixed = data.schedule.mode === 'session' ? data.schedule : null;
  const r = await rpc(context.supabase, 'assign_workout', { _operation_id: data.operationId, _team_id: data.teamId, _kind: template.kind, _source_kind: template.sourceKind, _source_id: template.sourceId, _title: template.title, _minutes: template.minutes, _snapshot: { items },
    _athlete_ids: data.whole ? null : data.athleteIds, _whole_team: data.whole, _mode: data.schedule.mode, _session_id: fixed?.sessionId ?? null, _window_from: personal?.from ?? null, _window_to: personal?.to ?? null, _staff_note: data.staffNote.trim() || null });
  if (r.error) return { ok: false, reason: refusal(r.error.message) };
  const out = z.object({ recipients: z.number().int(), replayed: z.boolean() }).parse(r.data); return { ok: true, ...out };
});

/** The athlete's own time for a personal workout, as a venue date and wall-clock time. The database converts, checks the window and never moves a team session. */
export const scheduleWorkout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(scheduleSchema).handler(async ({ data, context }): Promise<Ok<{ revision: number }>> => {
  if (!ASSIGNMENTS_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const r = await rpc(context.supabase, 'schedule_my_workout', { _operation_id: data.operationId, _recipient_id: data.recipientId, _date: data.date, _time: data.time, _revision: data.revision });
  return r.error ? { ok: false, reason: refusal(r.error.message) } : { ok: true, revision: z.number().int().parse(r.data) };
});
export const progressWorkout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(progressSchema).handler(async ({ data, context }): Promise<Ok<{ revision: number }>> => {
  if (!ASSIGNMENTS_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const r = await rpc(context.supabase, 'progress_my_workout', { _operation_id: data.operationId, _recipient_id: data.recipientId, _action: data.action, _done: data.action === 'complete' ? data.done : null, _revision: data.revision });
  return r.error ? { ok: false, reason: refusal(r.error.message) } : { ok: true, revision: z.number().int().parse(r.data) };
});

/** Owner only, one athlete at a time. No age rule is applied here: the owner decides per person, and the database needs a bound athlete with a verified band. */
export const setSelfBuild = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(selfGrantSchema).handler(async ({ data, context }): Promise<Ok<object>> => {
  const owner = await context.supabase.rpc('is_approved_owner'); if (owner.error || owner.data !== true) throw new Error('Forbidden');
  if (!ASSIGNMENTS_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const r = await rpc(context.supabase, 'owner_set_self_build', { _athlete_id: data.athleteId, _allowed: data.allowed });
  return r.error ? { ok: false, reason: refusal(r.error.message) } : { ok: true };
});
/** A personal draft for the caller only, from reviewed catalog versions. The grant is checked by the database at this write. */
export const buildOwnWorkout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(selfBuildSchema.and(z.object({ locale: z.enum(['he', 'ru', 'en']) }))).handler(async ({ data, context }): Promise<Ok<object>> => {
  if (!ASSIGNMENTS_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const versions = await context.supabase.from('exercise_versions').select('*').in('id', data.versionIds); if (versions.error || versions.data.length !== new Set(data.versionIds).size) return { ok: false, reason: 'unreviewed' };
  const rows = versions.data as unknown as VersionRow[];
  const items: WorkoutItem[] = data.versionIds.map(id => { const v = rows.find(x => x.id === id); return { name: (v ? textFor(v, data.locale)?.title : '') || '—', exerciseVersionId: id, sets: 3, reps: 10, seconds: null, restSec: 60, instructions: '' }; });
  const r = await rpc(context.supabase, 'self_build_workout', { _operation_id: data.operationId, _title: data.title, _minutes: Math.min(240, Math.max(5, items.length * 5)), _snapshot: { items }, _window_from: data.from, _window_to: data.to });
  return r.error ? { ok: false, reason: refusal(r.error.message) } : { ok: true };
});

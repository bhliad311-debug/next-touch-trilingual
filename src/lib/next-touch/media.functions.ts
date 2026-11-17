import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { judgeClip, MEDIA_POLICY } from './media-model';
const BUCKET = 'private-clips';
const fail = (m: string): never => { throw new Error(m); };
const admin = async () => (await import('@/integrations/supabase/client.server')).supabaseAdmin;
async function sha256(b: Uint8Array) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b as Uint8Array<ArrayBuffer>)); return Array.from(h, x => x.toString(16).padStart(2, '0')).join(''); }

export const getMediaWorkspace = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = context.supabase;
  const [account, clips, subjects, viewers, notes, history, teams, athletes, exercises, lessons, goals] = await Promise.all([
    db.from('account_access').select('state').eq('user_id', context.userId).single(),
    db.from('media_clips').select('id,owner_id,context,team_id,status,title,mime,size_bytes,duration_ms,rejection_reason,duplicate_of,shared_with_subjects,created_at,deleted_at').neq('status', 'abandoned').order('created_at', { ascending: false }).limit(60),
    db.from('media_clip_subjects').select('clip_id,athlete_id'),
    db.from('media_viewers').select('id,clip_id,grantee_id,revoked_at'),
    db.from('media_annotations').select('*').order('at_ms'),
    db.from('media_annotation_history').select('*').order('created_at'),
    db.from('teams').select('id,name'),
    db.from('athletes').select('id,team_id,name,age_group,active').eq('active', true).order('name'),
    db.from('exercise_versions').select('id,exercise_id,version,texts').order('created_at', { ascending: false }).limit(60),
    db.from('learn_versions').select('id,item_id,version,texts').order('created_at', { ascending: false }).limit(60),
    db.from('progress_goals').select('id,athlete_id,title').eq('active', true),
  ]);
  if ([account, clips, subjects, viewers, notes, history, teams, athletes].some(r => r.error)) fail('Media unavailable');
  const staffTeams = (await Promise.all((teams.data ?? []).map(async t => ((await db.rpc('is_team_staff', { _team_id: t.id })).data ? t : null)))).filter((t): t is { id: string; name: string } => !!t);
  const canPrivate = !!(await db.rpc('can_keep_private_strength')).data;
  const title = (texts: unknown) => { const x = texts as Record<string, { title?: string }> | null; return x?.['he']?.title ?? x?.['en']?.title ?? x?.['ru']?.title ?? ''; };
  return {
    userId: context.userId, accountState: account.data?.state ?? 'pending', staffTeams, canPrivate,
    clips: clips.data ?? [], subjects: subjects.data ?? [], viewers: viewers.data ?? [], notes: notes.data ?? [], history: history.data ?? [], athletes: athletes.data ?? [],
    links: { exercise_version: (exercises.data ?? []).map(v => ({ id: v.id, label: `${title(v.texts)} v${v.version}` })), learn_version: (lessons.data ?? []).map(v => ({ id: v.id, label: `${title(v.texts)} v${v.version}` })), goal: (goals.data ?? []).map(g => ({ id: g.id, label: g.title, athleteId: g.athlete_id })) },
    policy: MEDIA_POLICY,
  };
});

/** Creates (or reuses for the same retry request id) a pending clip and a short-lived upload URL for its generated key. */
export const startClipUpload = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ requestId: z.string().uuid(), context: z.enum(['adult_private', 'team']), teamId: z.string().uuid().nullable(), subjects: z.array(z.string().uuid()).max(12), unknownSubjects: z.boolean(), title: z.string().max(120), size: z.number().int().positive() })).handler(async ({ data, context }) => {
  if (data.size > MEDIA_POLICY.maxBytes) fail('too_large');
  const r = await context.supabase.rpc('create_media_clip', { _request_id: data.requestId, _context: data.context, _team_id: data.teamId as string, _subjects: data.subjects, _unknown_subjects: data.unknownSubjects, _title: data.title });
  if (r.error) fail(r.error.message.includes('permission') || r.error.message.includes('identified') ? 'permission' : r.error.message.includes('quota') ? 'quota' : 'denied');
  const row = r.data as { id: string; object_key: string };
  const up = await (await admin()).storage.from(BUCKET).createSignedUploadUrl(row.object_key, { upsert: true });
  if (up.error || !up.data) fail('storage');
  return { id: row.id, uploadUrl: up.data!.signedUrl };
});

/** Server-side validation of the uploaded bytes; until it succeeds the clip is unavailable to every viewer. */
export const finishClipUpload = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  const k = await context.supabase.rpc('media_clip_pending_key', { _clip: data.id });
  if (k.error || !k.data) fail('denied');
  const sb = await admin();
  const file = await sb.storage.from(BUCKET).download(k.data as string);
  if (file.error || !file.data) return { status: 'not_uploaded' as const };
  const bytes = new Uint8Array(await file.data.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  const v = judgeClip(bytes);
  const res = await sb.rpc('finish_media_validation', { _clip: data.id, _ok: v.ok, _mime: v.ok ? v.info.mime : '', _size: bytes.length, _duration_ms: v.ok ? v.info.durationMs : 0, _sha256: await sha256(bytes), _reason: v.ok ? '' : v.reason });
  if (res.error) fail('denied');
  const out = res.data as { status: 'available' | 'rejected' | 'duplicate'; duplicate_of?: string };
  if (out.status !== 'available') { await sb.storage.from(BUCKET).remove([k.data as string]); await sb.rpc('mark_media_object_removed', { _clip: data.id }); }
  return { status: out.status, reason: v.ok ? null : v.reason, duplicateOf: out.duplicate_of ?? null };
});

/** Permission is re-checked for every request; the link expires after a short time. */
export const getClipPlayback = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  const ok = await context.supabase.rpc('can_play_media_clip', { _clip: data.id });
  if (ok.error || !ok.data) fail('denied');
  const row = await context.supabase.from('media_clips').select('object_key').eq('id', data.id).single();
  if (row.error) fail('denied');
  const s = await (await admin()).storage.from(BUCKET).createSignedUrl(row.data!.object_key, MEDIA_POLICY.playbackSeconds);
  if (s.error || !s.data) fail('storage');
  return { url: s.data!.signedUrl, expiresInSeconds: MEDIA_POLICY.playbackSeconds };
});

export const removeClip = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  const r = await context.supabase.rpc('remove_media_clip', { _clip: data.id });
  if (r.error) fail('denied');
  if (r.data) { const sb = await admin(); const rm = await sb.storage.from(BUCKET).remove([r.data as string]); if (!rm.error) await sb.rpc('mark_media_object_removed', { _clip: data.id }); }
  return { ok: true };
});

/** Cleans only the caller's own abandoned pending uploads; never available media. */
export const cleanupMyStaleUploads = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const sb = await admin(); const r = await sb.rpc('claim_stale_media_uploads', { _owner: context.userId });
  if (r.error) fail('denied');
  const rows = (r.data ?? []) as { id: string; object_key: string }[];
  if (rows.length) { await sb.storage.from(BUCKET).remove(rows.map(x => x.object_key)); for (const x of rows) await sb.rpc('mark_media_object_removed', { _clip: x.id }); }
  return { cleaned: rows.length };
});

export const setClipSharing = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid(), shared: z.boolean() })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('set_media_sharing', { _clip: data.id, _shared: data.shared }); if (r.error) fail('denied'); return { ok: true }; });
export const grantClipViewer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid(), grantee: z.string().uuid() })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('grant_media_viewer', { _clip: data.id, _grantee: data.grantee }); if (r.error) fail('denied'); return { ok: true }; });
export const revokeClipViewer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('revoke_media_viewer', { _id: data.id }); if (r.error) fail('denied'); return { ok: true }; });
export const addClipNote = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid(), atMs: z.number().int().min(0), body: z.string().trim().min(1).max(1000), visibility: z.enum(['staff', 'learner']), linkKind: z.enum(['exercise_version', 'learn_version', 'goal', 'plan_version']).nullable(), linkId: z.string().uuid().nullable() }).refine(d => (d.linkKind === null) === (d.linkId === null))).handler(async ({ data, context }) => { const r = await context.supabase.rpc('add_media_annotation', { _clip: data.id, _at_ms: data.atMs, _body: data.body, _visibility: data.visibility, _link_kind: data.linkKind as string, _link_id: data.linkId as string }); if (r.error) fail('denied'); return { id: r.data }; });
export const correctClipNote = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid(), revision: z.number().int().min(1), body: z.string().trim().min(1).max(1000), visibility: z.enum(['staff', 'learner']), reason: z.string().trim().min(3).max(300) })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('correct_media_annotation', { _id: data.id, _revision: data.revision, _body: data.body, _visibility: data.visibility, _reason: data.reason }); if (r.error) fail('denied'); return { ok: true }; });

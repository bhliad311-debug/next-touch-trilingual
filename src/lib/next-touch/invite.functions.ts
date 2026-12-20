import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { INVITES_BACKEND_READY } from './invite-readiness';
import { LEGAL_STATUS } from './legal-model';
import { approvalLocked, claimResult, claimSchema, decideSchema, invitationSchema, issueSchema, issuedSchema, normalizeCode, revokeSchema, type ClaimResult, type Invitation } from './invite-model';

// Invitation-only entry. Every function runs as the signed-in caller; the database functions of
// docs/drafts/beta-01-invitations.sql are the authority and are not installed on the connected backend, so each
// function refuses first while INVITES_BACKEND_READY is false. A code is never logged, cached, echoed or returned by a
// list. The objects are not in the generated types yet, hence the narrow untyped client below.
type Reply = { data: unknown; error: { code?: string; message?: string } | null };
type Untyped = { rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<Reply>; from: (table: string) => { select: (columns: string) => { order: (column: string, options: { ascending: boolean }) => { limit: (n: number) => PromiseLike<Reply> } } } };
const untyped = (client: unknown) => client as Untyped;
async function requireOwner(client: { rpc: (name: 'is_approved_owner') => PromiseLike<{ data: boolean | null; error: unknown }> }) { const { data, error } = await client.rpc('is_approved_owner'); if (error || data !== true) throw new Error('Forbidden'); }
const COLUMNS = 'id,team_id,role,ref,expires_at,created_at,revoked_at,claimed_by,claimed_at,resolved_at,resolution';

/** Owner only. `ready: false` means the invitation storage is not installed; nothing was read. */
export const getInvitations = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<{ ready: false } | { ready: true; invitations: Invitation[]; serverNow: string }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ready: false };
  const r = await untyped(context.supabase).from('access_invitations').select(COLUMNS).order('created_at', { ascending: false }).limit(200);
  if (r.error) throw new Error('Invitations unavailable');
  return { ready: true, invitations: z.array(invitationSchema).parse(r.data ?? []), serverNow: new Date().toISOString() };
});

/** Owner only. The reply carries the plaintext code exactly once; it is stored nowhere and no later call returns it. */
export const issueInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(issueSchema).handler(async ({ data, context }): Promise<{ ok: true; id: string; ref: string; code: string; expiresAt: string } | { ok: false; reason: 'notReady' | 'failed' }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const r = await untyped(context.supabase).rpc('owner_issue_access_invitation', { _team_id: data.teamId, _role: data.role, _hours: data.hours });
  const issued = r.error ? null : issuedSchema.safeParse(r.data);
  if (!issued?.success) return { ok: false, reason: 'failed' };
  const { setResponseHeader } = await import('@tanstack/react-start/server'); setResponseHeader('Cache-Control', 'no-store');
  return { ok: true, id: issued.data.id, ref: issued.data.ref, code: issued.data.code, expiresAt: issued.data.expires_at };
});

export const revokeInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(revokeSchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'stale' | 'failed' }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const r = await untyped(context.supabase).rpc('owner_revoke_access_invitation', { _id: data.invitationId });
  return r.error ? { ok: false, reason: r.error.message === 'Conflict' ? 'stale' : 'failed' } : { ok: true };
});

/** The caller's own pending account only: there is no user, team or role in the input, and nothing is granted. */
export const claimInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(claimSchema).handler(async ({ data, context }): Promise<ClaimResult> => {
  if (!INVITES_BACKEND_READY) return { ok: false, reason: 'unavailable' };
  const canonical = normalizeCode(data.code);
  if (!canonical) return { ok: false, reason: 'invalid' };
  const r = await untyped(context.supabase).rpc('claim_access_invitation', { _code: canonical });
  return r.error ? { ok: false, reason: 'failed' } : claimResult(r.data);
});

/** Whether the caller has a request waiting. Nothing about the invitation itself is returned. */
export const getMyInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<{ status: 'waiting' | 'none' | 'unavailable' }> => {
  if (!INVITES_BACKEND_READY) return { status: 'unavailable' };
  const r = await untyped(context.supabase).rpc('my_access_invitation');
  if (r.error) throw new Error('Status unavailable');
  return { status: (r.data as { status?: string } | null)?.status === 'waiting' ? 'waiting' : 'none' };
});

/**
 * Owner only. One atomic database decision; the expected account, team, role and access are what the owner was shown
 * and can only cause a refusal. Approval is refused here as well while the legal prerequisites are not met.
 */
export const decideInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(decideSchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'locked' | 'stale' | 'failed' }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ok: false, reason: 'notReady' };
  if (data.decision === 'approve' && approvalLocked(LEGAL_STATUS)) return { ok: false, reason: 'locked' };
  const r = await untyped(context.supabase).rpc('owner_decide_access_invitation', { _id: data.invitationId, _decision: data.decision, _expected_user: data.expectedUser, _expected_team: data.expectedTeam, _expected_role: data.expectedRole, _expected_scopes: data.expectedScopes });
  if (!r.error) return { ok: true };
  return { ok: false, reason: r.error.message === 'Prerequisites not met' ? 'locked' : r.error.message === 'Conflict' ? 'stale' : 'failed' };
});

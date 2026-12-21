import {deliver,personalIssue,type Outcome} from './private-entry';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { INVITES_BACKEND_READY } from './invite-readiness';
import { BANDS, accessStatus, acknowledgeSchema, childDocs, childDocumentsSchema, eligibilitySchema, myRequest, noticesSchema, parseBlockers, type AccessStatus, type Band, type Blocker, type ChildDocs, type MyRequest, type RosterOption } from './family-access-model';
import { LEGAL_STATUS, LEGAL_VERSION } from './legal-model';
import { approvalLocked, claimResult, claimSchema, decideSchema, invitationSchema, normalizeCode, revokeSchema, type ClaimResult, type Invitation } from './invite-model';

// Invitation-only entry. Every function runs as the signed-in caller; the database functions of
// docs/drafts/beta-01-invitations.sql and beta-02a-family-access.sql are the authority and are not installed on the connected backend, so each
// function refuses first while INVITES_BACKEND_READY is false. A code is never logged, cached, echoed or returned by a
// list. The objects are not in the generated types yet, hence the narrow untyped client below.
type Reply = { data: unknown; error: { code?: string; message?: string; details?: string } | null };
type Untyped = { rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<Reply>; from: (table: string) => { select: (columns: string) => { order: (column: string, options: { ascending: boolean }) => { limit: (n: number) => PromiseLike<Reply> } } } };
const untyped = (client: unknown) => client as Untyped;
async function requireOwner(client: { rpc: (name: 'is_approved_owner') => PromiseLike<{ data: boolean | null; error: unknown }> }) { const { data, error } = await client.rpc('is_approved_owner'); if (error || data !== true) throw new Error('Forbidden'); }
const legalReady = () => INVITES_BACKEND_READY && LEGAL_STATUS.wordingApproved && LEGAL_STATUS.receiptStorageProven;
const COLUMNS = 'id,team_id,athlete_id,role,ref,expires_at,created_at,revoked_at,claimed_by,claimed_at,resolved_at,resolution';

/** Owner only. `ready: false` means the invitation storage is not installed; nothing was read. */
export const getInvitations = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<{ ready: false } | { ready: true; canIssue?: boolean; invitations: Invitation[]; blockers: Record<string, Blocker[]>; roster: RosterOption[]; serverNow: string }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ready: false };
  const r = await untyped(context.supabase).from('access_invitations').select(COLUMNS).order('created_at', { ascending: false }).limit(200);
  if (r.error) throw new Error('Invitations unavailable');
  // What each waiting request still lacks, and the roster names an invitation can be about. A request whose blockers
  // cannot be read is simply absent from the map, which the screen treats as blocked.
  const [why, roster, bands] = await Promise.all([untyped(context.supabase).rpc('owner_access_request_blockers'), context.supabase.from('athletes').select('id,team_id,name,age_group,user_id').eq('active', true).order('name').limit(500),
    untyped(context.supabase).from('athlete_eligibility').select('athlete_id,band,verified_at').order('verified_at', { ascending: true }).limit(1000)]);
  if (why.error || roster.error || bands.error) throw new Error('Invitations unavailable');
  // The newest owner-verified band per athlete; absent means unknown, which blocks.
  const band = new Map<string, Band>(); for (const row of z.array(z.object({ athlete_id: z.string(), band: z.enum(BANDS) }).passthrough()).parse(bands.data ?? [])) band.set(row.athlete_id, row.band);
  const blockers: Record<string, Blocker[]> = {};
  for (const row of z.array(z.object({ invitation_id: z.string().uuid(), blockers: z.array(z.string()) })).parse(why.data ?? [])) { const parsed = parseBlockers(row.blockers); if (parsed) blockers[row.invitation_id] = parsed; }
  return { ready: true, canIssue:deliveryReady(), invitations: z.array(invitationSchema).parse(r.data ?? []), blockers, roster: (roster.data ?? []).map(a => ({ id: a.id, teamId: a.team_id, name: a.name, minor: a.age_group !== 'adult', bound: a.user_id !== null, band: band.get(a.id) ?? null })), serverNow: new Date().toISOString() };
});

/** Owner only. The reply carries the plaintext code exactly once; it is stored nowhere and no later call returns it. */
function deliveryReady(){return INVITES_BACKEND_READY && !approvalLocked(LEGAL_STATUS);}
export const issueInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(personalIssue).handler(async ({ data, context }):Promise<Outcome> => {
  await requireOwner(context.supabase);
  const {setResponseHeader}=await import('@tanstack/react-start/server');
  setResponseHeader('Cache-Control','no-store');
  const db=untyped(context.supabase);
  return deliver(data,deliveryReady(),{
    issue:async()=>{
      const check=await db.rpc('owner_personal_entry_ready');
      if(check.error || check.data!==true)return null;
      const r=await db.rpc('owner_issue_family_invitation',{_team_id:data.teamId,_role:data.role,_athlete_id:data.athleteId,_hours:data.hours});
      return r.error?null:r.data;
    },
    send:async email=>{
      await requireOwner(context.supabase);
      const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
      // Provider's configured Site URL only. Never put child details or app codes in email.
      const r=await supabaseAdmin.auth.admin.inviteUserByEmail(email);
      return r.error?null:r.data.user?.id??null;
    },
    bind:async(id,email,expected)=>{
      const r=await db.rpc('owner_bind_recipient',{_invite:id,_email:email,_expected:expected});
      return !r.error && r.data===true;
    },
    revoke:async id=>!(await db.rpc('owner_revoke_access_invitation',{_id:id})).error
  });
});

export const revokeInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(revokeSchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'stale' | 'failed' }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const r = await untyped(context.supabase).rpc('owner_revoke_access_invitation', { _id: data.invitationId });
  return r.error ? { ok: false, reason: r.error.message === 'Conflict' ? 'stale' : 'failed' } : { ok: true };
});

/** The caller's own pending account only: there is no user, team or role in the input, and nothing is granted. */
export const claimInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(claimSchema).handler(async ({ data, context }): Promise<ClaimResult> => {
  if (!deliveryReady()) return { ok: false, reason: 'unavailable' };
  const canonical = normalizeCode(data.code);
  if (!canonical) return { ok: false, reason: 'invalid' };
  const r = await untyped(context.supabase).rpc('claim_access_invitation', { _code: canonical });
  return r.error ? { ok: false, reason: r.error.code==='42501'?'invalid':'failed' } : claimResult(r.data);
});

/** Whether the caller has a request waiting, the role it asked for and who acts next. No team, child or name is returned. */
export const getMyInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<MyRequest> => {
  if (!INVITES_BACKEND_READY) return { status: 'unavailable' };
  const r = await untyped(context.supabase).rpc('my_access_request');
  if (r.error) throw new Error('Status unavailable');
  return myRequest(r.data);
});

/**
 * The caller accepts the terms and the privacy notice for their own account: two separate receipts, written by the
 * database for the caller only, for the approved wording of the current version in the stated language. Refused while
 * the wording is a draft or the receipt storage is not proven; a tick in the browser is never a receipt.
 */
export const acceptNotices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(noticesSchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'failed' }> => {
  if (!legalReady()) return { ok: false, reason: 'notReady' };
  for (const kind of ['terms', 'privacy'] as const) {
    const r = await untyped(context.supabase).rpc('record_legal_receipt', { _operation_id: crypto.randomUUID(), _kind: kind, _version: LEGAL_VERSION, _locale: data.locale, _decision: 'accepted' });
    if (r.error) return { ok: false, reason: 'failed' };
  }
  return { ok: true };
});

/**
 * Owner only. One atomic database decision; the expected account, team, role and access are what the owner was shown
 * and can only cause a refusal. Approval is refused here as well while the legal prerequisites are not met. Approving
 * a parent records the owner's verification note and links exactly the invited child; approving a player binds the
 * invited roster athlete. A minor is refused until a verified guardian granted both required permissions.
 */
export const decideInvitation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(decideSchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'locked' | 'blocked' | 'evidence' | 'stale' | 'failed' }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ok: false, reason: 'notReady' };
  if (data.decision === 'approve' && approvalLocked(LEGAL_STATUS)) return { ok: false, reason: 'locked' };
  const r = await untyped(context.supabase).rpc('owner_decide_family_invitation', { _id: data.invitationId, _decision: data.decision, _expected_user: data.expectedUser, _expected_team: data.expectedTeam, _expected_role: data.expectedRole, _expected_scopes: data.expectedScopes, _expected_athlete: data.expectedAthlete, _verification_note: data.verificationNote ?? null });
  if (!r.error) return { ok: true };
  // A named blocker means someone still has to act; an unnamed refusal is the trusted lock itself.
  if (r.error.message === 'Prerequisites not met') return { ok: false, reason: (parseBlockers(r.error.details ?? '') ?? []).length ? 'blocked' : 'locked' };
  return { ok: false, reason: r.error.message === 'Verification evidence required' ? 'evidence' : r.error.message === 'Conflict' ? 'stale' : 'failed' };
});

/**
 * Whether the caller's approved account is open right now and, when it is not, who acts next. The database applies
 * the whole family rule; nothing about another person is returned. `unavailable` while the storage is not installed.
 */
export const getMyAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<AccessStatus | { open: null }> => {
  if (!INVITES_BACKEND_READY) return { open: null };
  const r = await untyped(context.supabase).rpc('my_access_status');
  return r.error ? accessStatus(null) : accessStatus(r.data);
});

/** A linked guardian accepts both child documents on behalf of one named child. The database checks the link and writes the receipts. */
export const acceptChildDocuments = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(childDocumentsSchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'failed' }> => {
  if (!legalReady()) return { ok: false, reason: 'notReady' };
  for (const kind of ['terms', 'privacy'] as const) {
    const r = await untyped(context.supabase).rpc('record_child_document', { _operation_id: crypto.randomUUID(), _athlete_id: data.athleteId, _kind: kind, _version: LEGAL_VERSION, _locale: data.locale, _decision: 'accepted' });
    if (r.error) return { ok: false, reason: 'failed' };
  }
  return { ok: true };
});
export const getChildDocuments = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ athleteId: z.string().uuid() }).strict()).handler(async ({ data, context }): Promise<ChildDocs | { state: 'unavailable' }> => {
  if (!INVITES_BACKEND_READY) return { state: 'unavailable' };
  const r = await untyped(context.supabase).rpc('child_documents_status', { _athlete_id: data.athleteId });
  if (r.error) throw new Error('Status unavailable');
  return childDocs(r.data);
});
/** The child's own step: they read the short explanation and say so. Not consent and not acceptance of terms. */
export const acknowledgeExplanation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(acknowledgeSchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'failed' }> => {
  if (!legalReady()) return { ok: false, reason: 'notReady' };
  const r = await untyped(context.supabase).rpc('acknowledge_child_explanation', { _operation_id: crypto.randomUUID(), _version: LEGAL_VERSION, _locale: data.locale });
  return r.error ? { ok: false, reason: 'failed' } : { ok: true };
});
/** Owner only: the eligibility band the owner verified outside the app for one roster athlete. No birth date is sent or stored. */
export const verifyEligibility = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(eligibilitySchema).handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; reason: 'notReady' | 'failed' }> => {
  await requireOwner(context.supabase);
  if (!INVITES_BACKEND_READY) return { ok: false, reason: 'notReady' };
  const r = await untyped(context.supabase).rpc('owner_verify_eligibility', { _athlete_id: data.athleteId, _band: data.band });
  return r.error ? { ok: false, reason: 'failed' } : { ok: true };
});

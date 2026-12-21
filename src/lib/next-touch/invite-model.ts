/**
 * Invitation-only entry. Pure rules shared by the entry screen, the Owner center and the server functions.
 * A code is a request, never access: submitting one leaves the account pending, and the owner decides separately.
 * It is unrelated to guardian invitations and links, which record a verified family relationship.
 */
import { z } from 'zod';
import { EVIDENCE_MAX, evidenceOk, type Blocker } from './family-access-model';
import { activationBlockers, type LegalStatus } from './legal-model';
import { scopeKeys, scopesOf, type Admin } from './owner-model';

/** No I, L, O, 0 or 1: they are misread when a code is typed from a message. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 12;
export const EXPIRY_HOURS = [24, 48, 72, 168] as const;
export const DEFAULT_EXPIRY_HOURS = 48;
export const INVITE_ROLES = ['trainee', 'parent', 'coach'] as const;
export type InviteRole = (typeof INVITE_ROLES)[number];

/** The canonical 12 characters, or null when the text cannot be a code. Case, spaces and dashes are ignored. */
export function normalizeCode(raw: string): string | null {
  const text = raw.toUpperCase().replace(/[\s-]/g, '');
  return text.length === CODE_LENGTH && [...text].every(c => CODE_ALPHABET.includes(c)) ? text : null;
}
/** What the input shows while typing: allowed characters only, in groups of four. Always left to right. */
export function formatCode(raw: string): string {
  const text = [...raw.toUpperCase()].filter(c => CODE_ALPHABET.includes(c)).slice(0, CODE_LENGTH).join('');
  return text.replace(/(.{4})(?=.)/g, '$1-');
}

/** A list row as an owner may read it. There is no code and no stored hash in it. */
export type Invitation = { id: string; team_id: string; athlete_id: string | null; role: InviteRole; ref: string; expires_at: string; created_at: string; revoked_at: string | null; claimed_by: string | null; claimed_at: string | null; resolved_at: string | null; resolution: 'approved' | 'declined' | 'superseded' | null };
export const invitationSchema = z.object({ id: z.string().uuid(), team_id: z.string().uuid(), athlete_id: z.string().uuid().nullable(), role: z.enum(INVITE_ROLES), ref: z.string().regex(/^[A-HJKMNP-Z2-9]{6}$/), expires_at: z.string(), created_at: z.string(), revoked_at: z.string().nullable(), claimed_by: z.string().uuid().nullable(), claimed_at: z.string().nullable(), resolved_at: z.string().nullable(), resolution: z.enum(['approved', 'declined', 'superseded']).nullable() }).strict();
export type InviteStatus = 'issued' | 'expired' | 'revoked' | 'claimed' | 'resolved';
/** A request that lapsed before a decision counts as expired: it can only be declined, never approved. */
export function inviteStatus(i: Pick<Invitation, 'expires_at' | 'revoked_at' | 'claimed_by' | 'resolved_at'>, now: number): InviteStatus {
  if (i.revoked_at) return 'revoked'; if (i.resolved_at) return 'resolved';
  if (!(Date.parse(i.expires_at) > now)) return 'expired';
  return i.claimed_by ? 'claimed' : 'issued';
}
/** Requests that still need a decision, oldest first. */
export const openRequests = (list: Invitation[]) => list.filter(i => i.claimed_by && !i.resolved_at && !i.revoked_at).sort((a, b) => (a.claimed_at ?? '').localeCompare(b.claimed_at ?? ''));
export const canRevoke = (i: Invitation) => !i.revoked_at && !i.resolved_at;

/** Family invitations name a roster athlete; a coach invitation names a team and carries a null athlete. */
export const issueFields = z.object({ teamId: z.string().uuid(), athleteId: z.string().uuid().nullable(), role: z.enum(INVITE_ROLES), hours: z.union([z.literal(24), z.literal(48), z.literal(72), z.literal(168)]) }).strict();
export const validateInviteBinding = (v: {role: InviteRole; athleteId: string | null}, ctx: z.RefinementCtx) => {
  if ((v.role === 'coach') !== (v.athleteId === null)) ctx.addIssue({ code: 'custom', path: ['athleteId'], message: 'Coaches name a team; families name an athlete' });
};
export const issueSchema = issueFields.superRefine(validateInviteBinding);
export const claimSchema = z.object({ code: z.string().max(64) }).strict();
export const revokeSchema = z.object({ invitationId: z.string().uuid() }).strict();
export const decideSchema = z.object({ invitationId: z.string().uuid(), decision: z.enum(['approve', 'decline']), expectedUser: z.string().uuid(), expectedTeam: z.string().uuid(), expectedRole: z.enum(INVITE_ROLES), expectedScopes: z.array(z.string().max(80)).max(60), expectedAthlete: z.string().uuid().nullable(), verificationNote: z.string().trim().min(5).max(EVIDENCE_MAX).optional(), identityConfirmed: z.literal(true) }).strict().superRefine((v, ctx) => validateInviteBinding({role: v.expectedRole, athleteId: v.expectedAthlete}, ctx));
export type DecideInput = z.infer<typeof decideSchema>;
export const issuedSchema = z.object({ id: z.string().uuid(), ref: z.string(), code: z.string().regex(/^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){2}$/), expires_at: z.string() });

/** One answer for every code that does not work: wrong, expired, revoked and used are deliberately indistinguishable. */
export type ClaimResult = { ok: true } | { ok: false; reason: 'invalid' | 'unavailable' | 'tooMany' | 'failed' };
export function claimResult(raw: unknown): ClaimResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (r['ok'] === true && r['status'] === 'received') return { ok: true };
  const reason = r['reason'];
  return { ok: false, reason: reason === 'invalid' ? 'invalid' : reason === 'unavailable' ? 'unavailable' : reason === 'too_many' ? 'tooMany' : 'failed' };
}

/**
 * What the "I have an invitation code" screen may show.
 * contact  — guest while joining is closed: how to reach the owner; no input, nothing collected.
 * signIn   — guest once joining is open: sign in first; a code is only ever accepted from a signed-in account.
 * notReady — pending account while the backend is not installed: an explanation; no input.
 * form     — pending account: the single code input.
 * none     — approved, suspended, rejected or unknown state: the screen is not offered.
 */
export type EntryInvite = 'contact' | 'signIn' | 'notReady' | 'form' | 'none';
export function entryInvite(i: { signedIn: boolean; state: string | undefined; signupOpen: boolean; backendReady: boolean }): EntryInvite {
  if (!i.signedIn) return i.signupOpen && i.backendReady ? 'signIn' : 'contact';
  if (i.state !== 'pending') return 'none';
  return i.backendReady ? 'form' : 'notReady';
}

/** Approval through an invitation stays locked until every legal prerequisite is true in reality. Declining is never locked. */
export const approvalLocked = (legal: LegalStatus) => activationBlockers(legal).length > 0;
export type InviteRefusal = 'notFound' | 'notClaimed' | 'revoked' | 'resolved' | 'expired' | 'ownerTarget' | 'wrongState' | 'teamMissing' | 'unbound' | 'locked' | 'blocked' | 'evidence' | 'confirmIdentity';
export type InvitePlan = { ok: true; request: DecideInput } | { ok: false; reason: InviteRefusal };
/**
 * Turns one owner decision on one request into the exact request sent, or the reason it is not offered. Role and team
 * are read from the invitation and sent back only as what the owner saw; the database refuses when they differ.
 * Approval also needs the athlete the invitation names, no open blocker reported by the server (an unknown list counts
 * as blocked) and, for a parent, the owner's own note on how the relationship was verified outside the app.
 */
export function planInviteDecision(input: { admin: Admin; invitation: Invitation | undefined; decision: 'approve' | 'decline'; now: number; identityConfirmed: boolean; legal: LegalStatus; blockers: Blocker[] | null; evidence: string }): InvitePlan {
  const { admin, invitation: inv, decision } = input; const no = (reason: InviteRefusal): InvitePlan => ({ ok: false, reason });
  if (!inv) return no('notFound');
  if (inv.revoked_at) return no('revoked'); if (inv.resolved_at) return no('resolved');
  const user = inv.claimed_by; if (!user) return no('notClaimed');
  const account = admin.accounts.find(a => a.user_id === user); if (!account) return no('notFound');
  if (admin.roles.some(r => r.user_id === user && r.role === 'owner')) return no('ownerTarget');
  if ((inv.role === 'coach') !== (inv.athlete_id === null)) return no('unbound');
  if (decision === 'approve') {
    if (account.state !== 'pending') return no('wrongState');
    if (inviteStatus(inv, input.now) !== 'claimed') return no('expired');
    if (!admin.teams.some(t => t.id === inv.team_id)) return no('teamMissing');
    if (approvalLocked(input.legal)) return no('locked');
    if (!input.blockers || input.blockers.length) return no('blocked');
    if (inv.role === 'coach' && scopeKeys(scopesOf(admin, user)).length) return no('blocked');
    if ((inv.role === 'parent' || inv.role === 'coach') && !evidenceOk(input.evidence)) return no('evidence');
  }
  if (!input.identityConfirmed) return no('confirmIdentity');
  return { ok: true, request: { invitationId: inv.id, decision, expectedUser: user, expectedTeam: inv.team_id, expectedRole: inv.role, expectedScopes: scopeKeys(scopesOf(admin, user)), expectedAthlete: inv.athlete_id, ...(decision === 'approve' && (inv.role === 'parent' || inv.role === 'coach') ? { verificationNote: input.evidence.trim() } : {}), identityConfirmed: true } };
}

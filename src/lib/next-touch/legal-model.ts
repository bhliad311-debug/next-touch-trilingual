/**
 * Terms, privacy and consent rules. Pure. Nothing here records anything, and nothing a browser holds
 * (a tick, a URL, auth metadata) is ever treated as acceptance: only server-written receipts count, and the
 * storage for app-terms receipts does not exist yet (see docs/drafts/sprint-17-legal-receipts.sql).
 */
export const LEGAL_VERSION = '0.1-draft';
/** Facts only the operator can change. Every value is false until it is true in reality, not when a screen looks finished. */
export const LEGAL_STATUS = { wordingApproved: false, operatorDetailsSet: false, receiptStorageProven: false, signupEnforcedByProvider: false, ownerVerified: false } as const;
export type LegalStatus = { [K in keyof typeof LEGAL_STATUS]: boolean };
export type Blocker = 'lgBlockWording' | 'lgBlockOperator' | 'lgBlockStorage' | 'lgBlockBypass' | 'lgBlockOwner';
/** What still blocks activation of consent-dependent signup, in the order the operator should resolve it. */
export function activationBlockers(s: LegalStatus = LEGAL_STATUS): Blocker[] {
  const out: Blocker[] = [];
  if (!s.wordingApproved) out.push('lgBlockWording'); if (!s.operatorDetailsSet) out.push('lgBlockOperator'); if (!s.receiptStorageProven) out.push('lgBlockStorage');
  if (!s.signupEnforcedByProvider) out.push('lgBlockBypass'); if (!s.ownerVerified) out.push('lgBlockOwner');
  return out;
}
export type RequiredNotice = 'terms' | 'privacy';
/**
 * The signup form. While the wording is a draft, ticks are a preview: they are not required, not sent and not recorded,
 * and signup behaves exactly as before. Once wording is approved, both separate ticks are required before any data
 * entry is submitted or a provider redirect starts. A tick alone is never a receipt.
 */
export function signupGate(s: Pick<LegalStatus, 'wordingApproved'>, ticks: { terms: boolean; privacy: boolean }): { allowed: boolean; missing: RequiredNotice[]; recorded: false } {
  const missing: RequiredNotice[] = s.wordingApproved ? [...(!ticks.terms ? ['terms' as const] : []), ...(!ticks.privacy ? ['privacy' as const] : [])] : [];
  return { allowed: missing.length === 0, missing, recorded: false };
}
export type Activation = 'locked' | 'needsAcceptance' | 'stale' | 'active';
/**
 * Whether an account counts as having accepted the current terms and privacy notice. Reads server receipts only.
 * Locked for everyone until wording, operator details and proven storage all exist; first sign-in through email or a
 * provider starts with no receipts, so it can never arrive "already complete".
 */
export function activation(s: LegalStatus, currentVersion: string, receipts: { terms: string | null; privacy: string | null }): Activation {
  if (!s.wordingApproved || !s.operatorDetailsSet || !s.receiptStorageProven) return 'locked';
  if (!receipts.terms || !receipts.privacy) return 'needsAcceptance';
  return receipts.terms === currentVersion && receipts.privacy === currentVersion ? 'active' : 'stale';
}

/** The four existing guardian purposes. Media purposes are optional; refusing them leaves every other feature available. */
export const PURPOSES = ['participation', 'data', 'internal_filming', 'publication'] as const;
export type Purpose = typeof PURPOSES[number];
export const OPTIONAL_PURPOSES: Purpose[] = ['internal_filming', 'publication'];
export const isOptional = (p: Purpose) => OPTIONAL_PURPOSES.includes(p);
export type PurposeState = 'blockedLink' | 'blockedText' | 'waiting' | 'stale' | 'granted' | 'declined' | 'withdrawn';
export type GuardianLink = { guardianId: string; athleteId: string; revokedAt: string | null };
export type ConsentRow = { purpose: string; version: number; granted: boolean; signedAt: string; athleteId: string; signerId: string };
/**
 * One purpose for one child, as the signed-in person may act on it. Only an active verified link of this very person
 * to this very child allows a decision; a revoked, missing or other-child link blocks it, as does missing approved wording
 * in the reader's language. An answer to an older version is stale and must be asked again. Age is never inferred here.
 */
export function purposeState(input: { actorId: string; athleteId: string; purpose: Purpose; link: GuardianLink | null; approvedVersion: number | null; history: ConsentRow[] }): PurposeState {
  const { link } = input;
  if (!link || link.revokedAt || link.guardianId !== input.actorId || link.athleteId !== input.athleteId) return 'blockedLink';
  if (input.approvedVersion === null) return 'blockedText';
  const rows = input.history.filter(h => h.athleteId === input.athleteId && h.purpose === input.purpose).sort((a, b) => b.signedAt.localeCompare(a.signedAt));
  const latest = rows[0]; if (!latest) return 'waiting';
  if (latest.version < input.approvedVersion) return 'stale';
  if (latest.granted) return 'granted';
  return rows.slice(1).some(r => r.granted) ? 'withdrawn' : 'declined';
}
/** A purpose is in force only when granted for the current version. Everything else, including "waiting", is not permission. */
export const permits = (s: PurposeState) => s === 'granted';
export type InvitationState = 'waiting' | 'expired' | 'used' | 'revoked';
export function invitationState(i: { expires_at: string; consumed_at: string | null; revoked_at: string | null }, now: number): InvitationState {
  return i.revoked_at ? 'revoked' : i.consumed_at ? 'used' : Date.parse(i.expires_at) <= now ? 'expired' : 'waiting';
}

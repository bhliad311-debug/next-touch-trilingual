/**
 * Private beta access for families. Pure rules shared by the entry screen, the Owner center, the guardian panel and the
 * server functions. The database draft (docs/drafts/beta-02a-family-access.sql) is the authority; nothing here grants
 * anything. Unknown always means "not eligible".
 */
import { z } from 'zod';
import { OPTIONAL_PURPOSES, PURPOSES, type Purpose, type PurposeState } from './legal-model';

/**
 * Every way an account can come to exist or to hold access. Creating an identity (email or Google) is not access: it
 * yields a pending account with no role. `ruled` says where the one decision rule is enforced once the draft is installed.
 */
export type AccessPath = { id: string; kind: 'identity' | 'request' | 'decision' | 'grant' | 'trusted'; givesAccess: boolean; ruled: 'none-needed' | 'decision' | 'commit-check' | 'every-request' | 'not-covered' };
export const ACCESS_PATHS: readonly AccessPath[] = [
  { id: 'email sign-up', kind: 'identity', givesAccess: false, ruled: 'none-needed' },
  { id: 'Google sign-in', kind: 'identity', givesAccess: false, ruled: 'none-needed' },
  { id: 'sign-up metadata (role, locale)', kind: 'identity', givesAccess: false, ruled: 'none-needed' },
  { id: 'claim_access_invitation', kind: 'request', givesAccess: false, ruled: 'none-needed' },
  { id: 'accept_guardian_invitation', kind: 'grant', givesAccess: true, ruled: 'commit-check' },
  { id: 'owner_decide_family_invitation', kind: 'decision', givesAccess: true, ruled: 'decision' },
  { id: 'owner_review_account (approve, grant, reactivate)', kind: 'decision', givesAccess: true, ruled: 'commit-check' },
  { id: 'owner_decide_account / owner_grant_coach (sprint-10 draft)', kind: 'decision', givesAccess: true, ruled: 'commit-check' },
  { id: 'owner_assign_self_coach', kind: 'grant', givesAccess: true, ruled: 'none-needed' },
  { id: 'pending account that kept earlier memberships', kind: 'decision', givesAccess: true, ruled: 'commit-check' },
  { id: 'roster binding (athletes.user_id)', kind: 'grant', givesAccess: true, ruled: 'commit-check' },
  { id: 'direct table write by an app user', kind: 'grant', givesAccess: false, ruled: 'none-needed' },
  { id: 'trusted write to account_access, team_memberships, user_roles', kind: 'trusted', givesAccess: true, ruled: 'commit-check' },
  { id: 'trusted write to guardian_links, consent_history, legal_receipts', kind: 'trusted', givesAccess: true, ruled: 'not-covered' },
  { id: 'staff sets age group when adding a roster athlete', kind: 'trusted', givesAccess: false, ruled: 'decision' },
  { id: 'account approved before the rule was installed', kind: 'decision', givesAccess: true, ruled: 'every-request' },
] as const;

export const BLOCKERS = ['terms', 'athlete_binding', 'guardian_link', 'guardian_terms', 'permission_participation', 'permission_data', 'minor_adult_role', 'eligibility', 'guardian_documents', 'guardian_conflict', 'child_acknowledgement'] as const;
export type Blocker = (typeof BLOCKERS)[number];
/** What the database reported. Anything unreadable or unrecognised is treated as "still blocked", never as clear. */
export function parseBlockers(raw: unknown): Blocker[] | null {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',').map(x => x.trim()).filter(Boolean) : null;
  if (!list || !list.every((x): x is Blocker => (BLOCKERS as readonly string[]).includes(x as string))) return null;
  return [...new Set(list)];
}
export type Actor = 'you' | 'guardian' | 'owner';
/** Who has to do something next for a waiting request. The applicant first, then the guardian, then the owner. */
export function nextActor(blockers: Blocker[] | null): Actor {
  if (!blockers) return 'owner';
  if (blockers.includes('terms') || blockers.includes('child_acknowledgement')) return 'you';
  // Something only the owner can settle (a missing link the request does not create, a conflict, eligibility) comes before the guardian's own steps.
  if (blockers.some(b => b === 'guardian_conflict' || b === 'eligibility' || b === 'athlete_binding' || b === 'minor_adult_role')) return 'owner';
  return blockers.some(b => b === 'guardian_link' || b === 'guardian_terms' || b === 'guardian_documents' || b === 'permission_participation' || b === 'permission_data') ? 'guardian' : 'owner';
}
/** `step` is the waiting account's own form: adult notices, or a child's acknowledgement of the short explanation. */
export type MyRequest = { status: 'none' | 'unavailable' } | { status: 'waiting'; role: 'trainee' | 'parent' | 'coach' | null; next: Actor; step?: 'terms' | 'acknowledge' };
export function myRequest(raw: unknown): MyRequest {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (r['status'] !== 'waiting') return { status: 'none' };
  const role = r['role'] === 'trainee' || r['role'] === 'parent' || r['role'] === 'coach' ? r['role'] : null; const next = r['next'];
  const actor: Actor = next === 'you' || next === 'guardian' ? next : 'owner'; const step = r['step'] === 'acknowledge' ? 'acknowledge' : r['step'] === 'terms' || (actor === 'you' && r['step'] == null) ? 'terms' : null;
  return { status: 'waiting', role, next: actor, ...(actor === 'you' && step ? { step } : {}) };
}

export const REQUIRED_PURPOSES: Purpose[] = PURPOSES.filter(p => !OPTIONAL_PURPOSES.includes(p));
/**
 * What a linked guardian is told about one child. `decide` — a required purpose still has no valid "yes" from them, so
 * the child's account cannot open (or has closed); `owner` — both required purposes are granted and the owner acts
 * next. Optional purposes never change this, whatever was answered.
 */
export function guardianNext(states: Partial<Record<Purpose, PurposeState>>): { next: 'decide' | 'owner'; missing: Purpose[]; optionalOpen: Purpose[] } {
  const missing = REQUIRED_PURPOSES.filter(p => states[p] !== 'granted');
  return { next: missing.length ? 'decide' : 'owner', missing, optionalOpen: OPTIONAL_PURPOSES.filter(p => states[p] === 'waiting' || states[p] === 'stale') };
}

/** A roster row as the owner's invitation form needs it. */
export const BANDS = ['minor_10_17', 'adult', 'not_eligible'] as const; export type Band = (typeof BANDS)[number];
export const MINIMUM_AGE = 10;
/** A band counts only when the owner recorded it and it agrees with the roster age group. Unknown blocks. */
export const bandOk = (minor: boolean, band: Band | null | undefined) => (minor ? band === 'minor_10_17' : band === 'adult');
export type RosterOption = { id: string; teamId: string; name: string; minor: boolean; bound: boolean; band?: Band | null };
/** Athletes an invitation of this role may name: a parent code needs a minor, a player code an athlete with no account yet. */
export const rosterFor = (list: RosterOption[], teamId: string, role: 'trainee' | 'parent' | 'coach') => list.filter(a => role !== 'coach' && a.teamId === teamId && (role === 'parent' ? a.minor : !a.bound));
export const EVIDENCE_MIN = 5; export const EVIDENCE_MAX = 500;
export const evidenceOk = (text: string) => { const n = text.trim().length; return n >= EVIDENCE_MIN && n <= EVIDENCE_MAX; };
export const noticesSchema = z.object({ terms: z.literal(true), privacy: z.literal(true), locale: z.enum(['he', 'ru', 'en']) }).strict();

/**
 * What an approved account is told when the rule closes it: nothing about anyone else, only who acts next and its own
 * step. `unknown` (unreadable reply) is treated as closed, never as open.
 */
export type AccessStatus = { open: true } | { open: false; state: 'approved' | 'other'; next: Actor; reason: 'terms' | 'acknowledge' | 'guardian' | 'review' | 'unknown' };
export function accessStatus(raw: unknown): AccessStatus {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (r['open'] === true && r['state'] === 'approved') return { open: true };
  if (r['open'] !== false) return { open: false, state: 'other', next: 'owner', reason: 'unknown' };
  if (r['state'] !== 'approved') return { open: false, state: 'other', next: 'owner', reason: 'review' };
  const reason = r['reason']; const known = reason === 'terms' || reason === 'acknowledge' || reason === 'guardian' || reason === 'review' ? reason : 'unknown';
  return { open: false, state: 'approved', next: known === 'terms' || known === 'acknowledge' ? 'you' : known === 'guardian' ? 'guardian' : 'owner', reason: known };
}
/** Query keys that survive a loss of access. Everything else an account loaded is dropped at once. */
export const ENTRY_KEYS = ['entry-approval', 'entry-access', 'entry-invitation'] as const;
export const keepsOnBlock = (key: readonly unknown[]) => (ENTRY_KEYS as readonly unknown[]).includes(key[0]);
export type ChildDocs = { state: 'current' | 'conflict' | 'none'; acknowledged: boolean };
export function childDocs(raw: unknown): ChildDocs { const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>; const s = r['state']; return { state: s === 'current' || s === 'conflict' ? s : 'none', acknowledged: r['acknowledged'] === true }; }
/** The guardian accepts both child documents for one named child: two separate ticks, both required, never pre-set. */
export const childDocumentsSchema = z.object({ athleteId: z.string().uuid(), terms: z.literal(true), privacy: z.literal(true), locale: z.enum(['he', 'ru', 'en']) }).strict();
export const acknowledgeSchema = z.object({ understood: z.literal(true), locale: z.enum(['he', 'ru', 'en']) }).strict();
export const eligibilitySchema = z.object({ athleteId: z.string().uuid(), band: z.enum(BANDS), verified: z.literal(true) }).strict();

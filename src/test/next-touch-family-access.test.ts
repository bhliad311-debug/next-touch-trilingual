import { LEGAL_VERSION } from '@/lib/next-touch/legal-model';
import { PUBLICATION_VERSION } from '@/lib/next-touch/publication-model';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { accessStatus, acknowledgeSchema, bandOk, childDocs, childDocumentsSchema, eligibilitySchema, keepsOnBlock, MINIMUM_AGE, ACCESS_PATHS, BLOCKERS, REQUIRED_PURPOSES, evidenceOk, guardianNext, myRequest, nextActor, noticesSchema, parseBlockers, rosterFor, type RosterOption } from '@/lib/next-touch/family-access-model';
import { planInviteDecision, type Invitation } from '@/lib/next-touch/invite-model';
import { INVITES_BACKEND_READY } from '@/lib/next-touch/invite-readiness';
import { LEGAL_STATUS, OPTIONAL_PURPOSES, type LegalStatus } from '@/lib/next-touch/legal-model';
import type { Admin } from '@/lib/next-touch/owner-model';

// PURE RULES AND SOURCE CHECKS. No database, no network, no accounts.
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OWNER = U(1), KID = U(2), TA = U(101), ATH = U(300); const NOW = Date.parse('2027-01-10T12:00:00Z');
const OPEN: LegalStatus = { wordingApproved: true, operatorDetailsSet: true, receiptStorageProven: true, signupEnforcedByProvider: true, ownerVerified: true };
const inv = (over: Partial<Invitation> = {}): Invitation => ({ id: U(900), team_id: TA, athlete_id: ATH, role: 'trainee', ref: 'ABC234', expires_at: '2027-01-12T12:00:00Z', created_at: '2027-01-10T10:00:00Z', revoked_at: null, claimed_by: KID, claimed_at: '2027-01-10T11:00:00Z', resolved_at: null, resolution: null, ...over });
const admin: Admin = { accounts: [{ user_id: OWNER, state: 'approved', created_at: '' }, { user_id: KID, state: 'pending', created_at: '' }], teams: [{ id: TA, name: 'Team A' }], memberships: [], roles: [{ id: 'r1', user_id: OWNER, role: 'owner' }], events: [] };
const plan = (o: Partial<Parameters<typeof planInviteDecision>[0]> = {}) => planInviteDecision({ admin, invitation: inv(), decision: 'approve', now: NOW, identityConfirmed: true, legal: OPEN, blockers: [], evidence: '', ...o });

describe('access paths', () => {
  it('creating an identity or redeeming a code never gives access by itself', () => {
    for (const p of ACCESS_PATHS.filter(p => p.kind === 'identity' || p.kind === 'request')) expect(p.givesAccess, p.id).toBe(false);
    expect(ACCESS_PATHS.some(p => p.id === 'Google sign-in')).toBe(true); expect(ACCESS_PATHS.some(p => p.id === 'email sign-up')).toBe(true);
  });
  it('every path that gives access is either ruled by the decision, by the commit check, or named as not covered', () => {
    for (const p of ACCESS_PATHS.filter(p => p.givesAccess)) expect(['decision', 'commit-check', 'every-request', 'not-covered', 'none-needed'], p.id).toContain(p.ruled);
    expect(ACCESS_PATHS.filter(p => p.ruled === 'not-covered').map(p => p.id)).toEqual(['trusted write to guardian_links, consent_history, legal_receipts']);
    // 02B: a coach's roster age group opens nothing by itself, and old approvals are re-checked on every request.
    expect(ACCESS_PATHS.find(p => p.id.startsWith('staff sets age group'))).toMatchObject({ givesAccess: false, ruled: 'decision' }); expect(ACCESS_PATHS.find(p => p.id.startsWith('account approved before'))?.ruled).toBe('every-request');
    expect(ACCESS_PATHS.find(p => p.id.startsWith('owner_review_account'))?.ruled).toBe('commit-check');
  });
});

describe('blockers and who acts next', () => {
  it('unreadable or unknown blockers are never read as "nothing missing"', () => {
    expect(parseBlockers(['terms', 'permission_data'])).toEqual(['terms', 'permission_data']); expect(parseBlockers('guardian_link, permission_data')).toEqual(['guardian_link', 'permission_data']); expect(parseBlockers([])).toEqual([]); expect(parseBlockers('')).toEqual([]);
    for (const bad of [null, undefined, 7, {}, ['terms', 'something_new'], 'approved']) expect(parseBlockers(bad), JSON.stringify(bad)).toBeNull();
  });
  it('the applicant acts first, then the guardian, then the owner; unknown waits on the owner and never unlocks anything', () => {
    expect(nextActor(['terms', 'guardian_link'])).toBe('you'); expect(nextActor(['permission_participation'])).toBe('guardian'); expect(nextActor(['guardian_terms'])).toBe('guardian');
    expect(nextActor(['athlete_binding'])).toBe('owner'); expect(nextActor(['minor_adult_role'])).toBe('owner'); expect(nextActor([])).toBe('owner'); expect(nextActor(null)).toBe('owner');
    for (const b of BLOCKERS) expect(['you', 'guardian', 'owner']).toContain(nextActor([b]));
  });
  it('a status reply carries only waiting, the requested role and the next actor', () => {
    expect(myRequest({ status: 'waiting', role: 'parent', next: 'you' })).toEqual({ status: 'waiting', role: 'parent', next: 'you', step: 'terms' }); expect(myRequest({ status: 'waiting', role: 'trainee', next: 'you', step: 'acknowledge' })).toEqual({ status: 'waiting', role: 'trainee', next: 'you', step: 'acknowledge' }); expect(myRequest({ status: 'waiting', role: 'trainee', next: 'guardian', step: 'terms' })).toEqual({ status: 'waiting', role: 'trainee', next: 'guardian' });
    expect(myRequest({ status: 'waiting', role: 'coach', next: 'approved', team: 'x' })).toEqual({ status: 'waiting', role: 'coach', next: 'owner' });
    for (const none of [null, {}, { status: 'approved' }, 'waiting']) expect(myRequest(none)).toEqual({ status: 'none' });
  });
});

describe('owner decision with family prerequisites', () => {
  it('approval needs an athlete on the invitation, a known empty blocker list and, for a parent, verification evidence', () => {
    expect(plan().ok).toBe(true);
    expect(plan({ invitation: inv({ athlete_id: null }) })).toEqual({ ok: false, reason: 'unbound' });
    expect(plan({ blockers: null })).toEqual({ ok: false, reason: 'blocked' }); for (const b of BLOCKERS) expect(plan({ blockers: [b] }), b).toEqual({ ok: false, reason: 'blocked' });
    expect(plan({ invitation: inv({ role: 'parent' }) })).toEqual({ ok: false, reason: 'evidence' }); expect(plan({ invitation: inv({ role: 'parent' }), evidence: ' ok ' })).toEqual({ ok: false, reason: 'evidence' });
    const p = plan({ invitation: inv({ role: 'parent' }), evidence: '  Synthetic: met in person  ' }); expect(p.ok && p.request.verificationNote).toBe('Synthetic: met in person'); expect(p.ok && p.request.expectedAthlete).toBe(ATH);
    const t = plan(); expect(t.ok && 'verificationNote' in t.request).toBe(false);
  });
  it('the product lock comes first: with the real legal status nothing can be approved, whatever the blockers say', () => {
    expect(plan({ legal: { ...LEGAL_STATUS, wordingApproved:false } })).toEqual({ ok: false, reason: 'locked' }); expect(plan({ legal: { ...LEGAL_STATUS, wordingApproved:false }, invitation: inv({ role: 'parent' }), evidence: 'Synthetic: met in person' })).toEqual({ ok: false, reason: 'locked' });
    expect(plan({ legal: { ...LEGAL_STATUS, wordingApproved:false }, decision: 'decline', blockers: null }).ok).toBe(true);
  });
  it('declining never depends on blockers or evidence', () => { expect(plan({ decision: 'decline', blockers: ['terms'], invitation: inv({ role: 'parent' }) }).ok).toBe(true); });
});

describe('guardian step', () => {
  it('participation and data are required; filming and publication are optional and never decide the next step', () => {
    expect(REQUIRED_PURPOSES).toEqual(['participation', 'data']); expect(OPTIONAL_PURPOSES).toEqual(['internal_filming', 'publication']);
    expect(guardianNext({}).next).toBe('decide'); expect(guardianNext({ participation: 'granted', data: 'declined' })).toEqual({ next: 'decide', missing: ['data'], optionalOpen: [] });
    for (const state of ['waiting', 'declined', 'withdrawn', 'stale', 'blockedLink', 'blockedText'] as const) expect(guardianNext({ participation: state, data: 'granted' }).next, state).toBe('decide');
    for (const optional of ['waiting', 'declined', 'withdrawn', 'granted'] as const) expect(guardianNext({ participation: 'granted', data: 'granted', internal_filming: optional, publication: optional }).next).toBe('owner');
    expect(guardianNext({ participation: 'granted', data: 'granted', internal_filming: 'waiting' }).optionalOpen).toEqual(['internal_filming']);
  });
});

describe('request shapes', () => {
  const roster: RosterOption[] = [{ id: 'a', teamId: TA, name: 'A', minor: true, bound: false }, { id: 'b', teamId: TA, name: 'B', minor: false, bound: false }, { id: 'c', teamId: TA, name: 'C', minor: true, bound: true }, { id: 'd', teamId: U(102), name: 'D', minor: true, bound: false }];
  it('a parent code can only name a minor of that team; a player code only an athlete with no account', () => {
    expect(rosterFor(roster, TA, 'parent').map(a => a.id)).toEqual(['a', 'c']); expect(rosterFor(roster, TA, 'trainee').map(a => a.id)).toEqual(['a', 'b']); expect(rosterFor(roster, '', 'parent')).toEqual([]);
  });
  it('acceptance needs both notices, each explicitly true, and carries no account, version or child', () => {
    expect(noticesSchema.safeParse({ terms: true, privacy: true, locale: 'he' }).success).toBe(true);
    for (const bad of [{ terms: true, privacy: false, locale: 'he' }, { terms: true, locale: 'he' }, { terms: true, privacy: true, locale: 'fr' }, { terms: true, privacy: true, locale: 'he', userId: KID }, { terms: true, privacy: true, locale: 'he', version: '9' }]) expect(noticesSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    expect(evidenceOk('abcd')).toBe(false); expect(evidenceOk('  abcde ')).toBe(true); expect(evidenceOk('x'.repeat(501))).toBe(false);
  });
});

describe('source checks', () => {
  const read = (p: string) => readFileSync(p, 'utf8');
  it('every gate is still off in code, and the legal status cannot be switched by a browser, address or environment', () => {
    expect(INVITES_BACKEND_READY).toBe(RELEASE_ACTIVE); expect(LEGAL_STATUS).toEqual({ wordingApproved: RELEASE_ACTIVE, operatorDetailsSet: RELEASE_ACTIVE, receiptStorageProven: RELEASE_ACTIVE, signupEnforcedByProvider: true, ownerVerified: true });
    const src = read('src/lib/next-touch/legal-status.ts').replace(/\/\*[\s\S]*?\*\//g, ''); expect(src.trim().split('\n')).toHaveLength(1); expect(src).not.toMatch(/process\.env|import\.meta|window|location|localStorage|search/); expect(src.match(/true/g)).toHaveLength(RELEASE_ACTIVE ? 5 : 2);
  });
  it('acceptance is written only by the server for the caller, and refuses while the wording is a draft', () => {
    const src = read('src/lib/next-touch/invite.functions.ts'); const body = src.slice(src.indexOf('export const acceptNotices'), src.indexOf('/**', src.indexOf('export const acceptNotices')));
    expect(body).toMatch(/requireSupabaseAuth/); expect(body.indexOf('LEGAL_STATUS.wordingApproved')).toBeLessThan(body.indexOf("rpc('record_legal_receipt'")); expect(body).not.toMatch(/subject|actor|user/i);
  });
  it('the family draft is outside applied migrations, carries a rollback, and leaves the trusted lock closed', () => {
    const sql = read('docs/drafts/beta-02a-family-access.sql'); expect(sql.startsWith('-- DRAFT — NOT APPLIED ANYWHERE')).toBe(true); expect(sql).toContain('-- ROLLBACK'); expect(sql).toContain('INSTALL ORDER');
    expect(sql).not.toMatch(/CREATE (OR REPLACE )?FUNCTION public\.access_invitation_prerequisites_met/); expect(sql).not.toMatch(/40001/);
    expect(read('docs/drafts/beta-01-invitations.sql')).toMatch(/access_invitation_prerequisites_met\(_user_id uuid, _role public\.app_role\) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS \$\$ SELECT false \$\$/);
  });
  it('the guardian and notice components keep nothing in browser storage or the address', () => {
    const src = read('src/components/next-touch/family-next.tsx'); expect(src).not.toMatch(/localStorage|sessionStorage|document\.cookie|console\.|history\.|URLSearchParams/); expect(src).not.toMatch(/defaultChecked|checked=\{true\}|useState\(true\)/);
  });
});

describe('build 02B: eligibility, the child\'s own step and a closed account', () => {
  const U = '11111111-1111-4111-8111-111111111111';
  it('a band counts only when the owner recorded it and it agrees with the roster; unknown blocks; the minimum age is 10', () => {
    expect(MINIMUM_AGE).toBe(10); expect(bandOk(true, 'minor_10_17')).toBe(true); expect(bandOk(false, 'adult')).toBe(true);
    for (const [minor, band] of [[true, 'adult'], [false, 'minor_10_17'], [true, 'not_eligible'], [false, 'not_eligible'], [true, null], [false, undefined]] as const) expect(bandOk(minor, band), `${minor} ${band}`).toBe(false);
    expect(eligibilitySchema.safeParse({ athleteId: U, band: 'adult', verified: true }).success).toBe(true);
    for (const bad of [{ athleteId: U, band: 'adult' }, { athleteId: U, band: 'adult', verified: false }, { athleteId: U, band: 'over_9', verified: true }, { athleteId: U, band: 'adult', verified: true, birthDate: '2010-01-01' }]) expect(eligibilitySchema.safeParse(bad).success).toBe(false);
  });
  it('the child acts on their own acknowledgement first, the owner on conflicts and eligibility, the guardian on documents and permissions', () => {
    expect(nextActor(['child_acknowledgement', 'guardian_documents'])).toBe('you'); expect(nextActor(['guardian_documents', 'permission_data'])).toBe('guardian');
    expect(nextActor(['guardian_conflict', 'permission_data'])).toBe('owner'); expect(nextActor(['eligibility', 'guardian_documents'])).toBe('owner'); expect(nextActor(['guardian_link', 'eligibility'])).toBe('owner');
  });
  it('an unreadable or unexpected access reply is closed, never open, and names no one', () => {
    expect(accessStatus({ open: true, state: 'approved' })).toEqual({ open: true });
    for (const bad of [null, undefined, 'open', {}, { open: 'true' }, { open: true }, { open: true, state: 'pending' }]) expect(accessStatus(bad).open, JSON.stringify(bad)).toBe(false);
    expect(accessStatus({ open: false, state: 'approved', next: 'guardian', reason: 'guardian', child: 'x' })).toEqual({ open: false, state: 'approved', next: 'guardian', reason: 'guardian' });
    expect(accessStatus({ open: false, state: 'approved', reason: 'terms', next: 'owner' })).toMatchObject({ next: 'you', reason: 'terms' }); expect(accessStatus({ open: false, state: 'approved', reason: 'acknowledge' })).toMatchObject({ next: 'you' });
    expect(accessStatus({ open: false, state: 'approved', reason: 'something' })).toMatchObject({ next: 'owner', reason: 'unknown' }); expect(accessStatus({ open: false, state: 'suspended' })).toMatchObject({ state: 'other', reason: 'review' });
  });
  it('losing access keeps only the entry checks in memory', () => {
    for (const k of [['entry-approval', 'u'], ['entry-access', 'u'], ['entry-invitation', 'u']]) expect(keepsOnBlock(k)).toBe(true);
    for (const k of [['today', 'u'], ['team', 'u'], ['child-documents', 'u', 'a'], ['my-workouts', 'u'], []]) expect(keepsOnBlock(k), String(k)).toBe(false);
  });
  it('the guardian\'s acceptance needs both separate ticks for one named child; the child\'s needs their own tick; neither can be sent pre-set to false', () => {
    expect(childDocumentsSchema.safeParse({ athleteId: U, terms: true, privacy: true, locale: 'he' }).success).toBe(true);
    for (const bad of [{ athleteId: U, terms: true, privacy: false, locale: 'he' }, { athleteId: U, terms: true, locale: 'he' }, { terms: true, privacy: true, locale: 'he' }, { athleteId: 'x', terms: true, privacy: true, locale: 'he' }]) expect(childDocumentsSchema.safeParse(bad).success).toBe(false);
    expect(acknowledgeSchema.safeParse({ understood: true, locale: 'ru' }).success).toBe(true); expect(acknowledgeSchema.safeParse({ understood: false, locale: 'ru' }).success).toBe(false);
    expect(childDocs({ state: 'current', acknowledged: true })).toEqual({ state: 'current', acknowledged: true }); expect(childDocs({ state: 'yes', acknowledged: 'true' })).toEqual({ state: 'none', acknowledged: false }); expect(childDocs(null)).toEqual({ state: 'none', acknowledged: false });
  });
});

const RELEASE_ACTIVE = String(LEGAL_VERSION) === PUBLICATION_VERSION;

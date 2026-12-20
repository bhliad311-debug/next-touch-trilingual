import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCESS_PATHS, BLOCKERS, REQUIRED_PURPOSES, evidenceOk, guardianNext, myRequest, nextActor, noticesSchema, parseBlockers, rosterFor, type RosterOption } from '@/lib/next-touch/family-access-model';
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
    for (const p of ACCESS_PATHS.filter(p => p.givesAccess)) expect(['decision', 'commit-check', 'not-covered', 'none-needed'], p.id).toContain(p.ruled);
    expect(ACCESS_PATHS.filter(p => p.ruled === 'not-covered').map(p => p.id)).toEqual(['trusted write to guardian_links, consent_history, legal_receipts', 'staff sets age group when adding a roster athlete']);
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
    expect(myRequest({ status: 'waiting', role: 'parent', next: 'you' })).toEqual({ status: 'waiting', role: 'parent', next: 'you' });
    expect(myRequest({ status: 'waiting', role: 'coach', next: 'approved', team: 'x' })).toEqual({ status: 'waiting', role: null, next: 'owner' });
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
    expect(plan({ legal: LEGAL_STATUS })).toEqual({ ok: false, reason: 'locked' }); expect(plan({ legal: LEGAL_STATUS, invitation: inv({ role: 'parent' }), evidence: 'Synthetic: met in person' })).toEqual({ ok: false, reason: 'locked' });
    expect(plan({ legal: LEGAL_STATUS, decision: 'decline', blockers: null }).ok).toBe(true);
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
    expect(INVITES_BACKEND_READY).toBe(false); expect(Object.values(LEGAL_STATUS).every(v => v === false)).toBe(true);
    const src = read('src/lib/next-touch/legal-status.ts').replace(/\/\*[\s\S]*?\*\//g, ''); expect(src.trim().split('\n')).toHaveLength(1); expect(src).not.toMatch(/process\.env|import\.meta|window|location|localStorage|search|true/);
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

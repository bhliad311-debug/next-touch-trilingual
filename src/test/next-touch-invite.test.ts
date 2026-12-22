import { LEGAL_VERSION } from '@/lib/next-touch/legal-model';
import { PUBLICATION_VERSION } from '@/lib/next-touch/publication-model';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { entryView } from '@/components/next-touch/entry-view';
import { CODE_ALPHABET, DEFAULT_EXPIRY_HOURS, EXPIRY_HOURS, approvalLocked, canRevoke, claimResult, claimSchema, decideSchema, entryInvite, formatCode, inviteStatus, issueSchema, normalizeCode, openRequests, planInviteDecision, type Invitation } from '@/lib/next-touch/invite-model';
import { INVITES_BACKEND_READY } from '@/lib/next-touch/invite-readiness';
import { activationBlockers, LEGAL_STATUS, type LegalStatus } from '@/lib/next-touch/legal-model';
import type { Admin } from '@/lib/next-touch/owner-model';

// PURE RULES AND SOURCE CHECKS. No database, no network, no accounts.
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OWNER = U(1), KID = U(2), TA = U(101), TB = U(102), ATH = U(300); const NOW = Date.parse('2027-01-10T12:00:00Z');
const inv = (over: Partial<Invitation> = {}): Invitation => ({ id: U(900), team_id: TA, athlete_id: ATH, role: 'trainee', ref: 'ABC234', expires_at: '2027-01-12T12:00:00Z', created_at: '2027-01-10T10:00:00Z', revoked_at: null, claimed_by: KID, claimed_at: '2027-01-10T11:00:00Z', resolved_at: null, resolution: null, ...over });
const admin = (over: Partial<Admin> = {}): Admin => ({ accounts: [{ user_id: OWNER, state: 'approved', created_at: '' }, { user_id: KID, state: 'pending', created_at: '' }], teams: [{ id: TA, name: 'Team A' }, { id: TB, name: 'Team B' }], memberships: [], roles: [{ id: 'r1', user_id: OWNER, role: 'owner' }], events: [], ...over });
const OPEN: LegalStatus = { wordingApproved: true, operatorDetailsSet: true, receiptStorageProven: true, signupEnforcedByProvider: true, ownerVerified: true };
const plan = (o: Partial<Parameters<typeof planInviteDecision>[0]> = {}) => planInviteDecision({ admin: admin(), invitation: inv(), decision: 'approve', now: NOW, identityConfirmed: true, legal: OPEN, blockers: [], evidence: '', ...o });

describe('invitation codes', () => {
  it('accepts a code in any case with spaces or dashes and refuses everything else', () => {
    expect(normalizeCode('abcd-efgh-jkmn')).toBe('ABCDEFGHJKMN'); expect(normalizeCode(' ABCD EFGH JKMN ')).toBe('ABCDEFGHJKMN');
    for (const bad of ['', 'ABCD-EFGH-JKM', 'ABCD-EFGH-JKMNP', 'ABCD-EFGH-JKM0', 'ABCD-EFGH-JKMI', 'ABCD-EFGH-JKML', 'ABCD-EFGH-JKMO', 'ABCD-EFGH-JKM1', "ABCD'EFGH;JKMN", 'אבגד-הוזח-טיכל']) expect(normalizeCode(bad), bad).toBeNull();
    expect(CODE_ALPHABET).toHaveLength(31); for (const c of 'ILO01') expect(CODE_ALPHABET).not.toContain(c);
  });
  it('formats what is typed or pasted into groups of four and drops everything that cannot be part of a code', () => {
    expect(formatCode('abcdefghjkmn')).toBe('ABCD-EFGH-JKMN'); expect(formatCode('  ab-cd ef\n')).toBe('ABCD-EF'); expect(formatCode('ABCDEFGHJKMNPQRS')).toBe('ABCD-EFGH-JKMN'); expect(formatCode('a0b1c')).toBe('ABC');
  });
  it('offers a limited expiry choice with 48 hours suggested', () => { expect([...EXPIRY_HOURS]).toEqual([24, 48, 72, 168]); expect(DEFAULT_EXPIRY_HOURS).toBe(48); });
  it('every code that does not work gets one answer; only an explicit received is success', () => {
    expect(claimResult({ ok: true, status: 'received' })).toEqual({ ok: true });
    expect(claimResult({ ok: false, reason: 'invalid' })).toEqual({ ok: false, reason: 'invalid' }); expect(claimResult({ ok: false, reason: 'too_many' })).toEqual({ ok: false, reason: 'tooMany' }); expect(claimResult({ ok: false, reason: 'unavailable' })).toEqual({ ok: false, reason: 'unavailable' });
    for (const odd of [null, undefined, 'ok', {}, { ok: true }, { ok: true, status: 'approved' }, { ok: false, reason: 'expired' }, { ok: 'true', status: 'received' }]) expect(claimResult(odd)).toEqual({ ok: false, reason: 'failed' });
  });
});

describe('invitation status', () => {
  it('distinguishes issued, expired, revoked, claimed and resolved', () => {
    expect(inviteStatus(inv({ claimed_by: null, claimed_at: null }), NOW)).toBe('issued'); expect(inviteStatus(inv(), NOW)).toBe('claimed');
    expect(inviteStatus(inv({ claimed_by: null, expires_at: '2027-01-10T12:00:00Z' }), NOW)).toBe('expired'); expect(inviteStatus(inv({ expires_at: '2027-01-10T11:59:59Z' }), NOW)).toBe('expired'); expect(inviteStatus(inv({ expires_at: 'not a date' }), NOW)).toBe('expired');
    expect(inviteStatus(inv({ revoked_at: '2027-01-10T11:30:00Z' }), NOW)).toBe('revoked'); expect(inviteStatus(inv({ resolved_at: '2027-01-10T11:30:00Z', resolution: 'approved' }), NOW)).toBe('resolved');
    expect(inviteStatus(inv({ revoked_at: 'x', resolved_at: 'y', resolution: 'declined' }), NOW)).toBe('revoked');
  });
  it('lists only requests that still need a decision and allows revoking only what is unresolved', () => {
    const list = [inv({ id: U(1) }), inv({ id: U(2), claimed_by: null, claimed_at: null }), inv({ id: U(3), revoked_at: 'x' }), inv({ id: U(4), resolved_at: 'x', resolution: 'declined' }), inv({ id: U(5), claimed_at: '2027-01-10T09:00:00Z' })];
    expect(openRequests(list).map(i => i.id)).toEqual([U(5), U(1)]); expect(list.map(canRevoke)).toEqual([true, true, false, false, true]);
  });
});

describe('entry screen', () => {
  it('today: a guest is told how to reach the owner and a pending account is told code entry is not active; no input in either', () => {
    const signupOpen = activationBlockers(LEGAL_STATUS).length === 0; expect(signupOpen).toBe(RELEASE_ACTIVE); expect(INVITES_BACKEND_READY).toBe(RELEASE_ACTIVE);
    expect(entryInvite({ signedIn: false, state: undefined, signupOpen, backendReady: INVITES_BACKEND_READY })).toBe(RELEASE_ACTIVE ? 'signIn' : 'contact');
    expect(entryInvite({ signedIn: true, state: 'pending', signupOpen, backendReady: INVITES_BACKEND_READY })).toBe(RELEASE_ACTIVE ? 'form' : 'notReady');
  });
  it('the code input exists only for a signed-in pending account with the backend installed', () => {
    for (const signupOpen of [true, false]) for (const backendReady of [true, false]) {
      expect(entryInvite({ signedIn: true, state: 'pending', signupOpen, backendReady })).toBe(backendReady ? 'form' : 'notReady');
      expect(entryInvite({ signedIn: false, state: 'pending', signupOpen, backendReady })).toBe(signupOpen && backendReady ? 'signIn' : 'contact');
      for (const state of ['approved', 'suspended', 'rejected', 'other', undefined]) expect(entryInvite({ signedIn: true, state, signupOpen, backendReady }), String(state)).toBe('none');
    }
  });
  it('guest deep links and a pending OAuth callback never reach the app', () => {
    for (const path of ['/owner', '/team', '/progress', '/clips', '/training', '/owner/', '/owner?tab=invites', '/?code=ABCD-EFGH-JKMN', '/invite/ABCD']) expect(entryView(path, true, false), path).toBe('preview');
    expect(entryView('/auth', true, true, 'pending')).toBe('waiting'); expect(entryView('/owner', true, true, 'pending')).toBe('waiting'); expect(entryView('/owner', true, true, undefined)).toBe('loading');
    for (const path of ['/auth', '/reset-password', '/legal']) expect(entryView(path, true, false)).toBe('public');
  });
});

describe('owner decision on a request', () => {
  it('sends exactly what the owner saw: the claiming account, the invitation team and role, and the account’s current access', () => {
    expect(plan()).toEqual({ ok: true, request: { invitationId: U(900), decision: 'approve', expectedUser: KID, expectedTeam: TA, expectedRole: 'trainee', expectedScopes: [], expectedAthlete: ATH, identityConfirmed: true } });
    const withAccess = admin({ memberships: [{ id: 'm', user_id: KID, role: 'parent', team_id: TB }] }); const p = plan({ admin: withAccess }); expect(p.ok && p.request.expectedScopes).toEqual([`parent:${TB}`]);
  });
  it('approval is locked while any legal prerequisite is false; declining is not', () => {
    expect(approvalLocked(LEGAL_STATUS)).toBe(!RELEASE_ACTIVE); expect(approvalLocked(OPEN)).toBe(false);
    for (const k of Object.keys(OPEN) as (keyof LegalStatus)[]) expect(plan({ legal: { ...OPEN, [k]: false } })).toEqual({ ok: false, reason: 'locked' });
    expect(plan({ legal: LEGAL_STATUS, decision: 'decline' }).ok).toBe(true);
  });
  it('refuses an expired, revoked, already resolved or unclaimed invitation and a request for a team that no longer exists', () => {
    expect(plan({ invitation: inv({ expires_at: '2027-01-10T11:00:00Z' }) })).toEqual({ ok: false, reason: 'expired' });
    expect(plan({ invitation: inv({ revoked_at: 'x' }) })).toEqual({ ok: false, reason: 'revoked' }); expect(plan({ invitation: inv({ revoked_at: 'x' }), decision: 'decline' })).toEqual({ ok: false, reason: 'revoked' });
    for (const resolution of ['approved', 'declined', 'superseded'] as const) expect(plan({ invitation: inv({ resolved_at: 'x', resolution }) })).toEqual({ ok: false, reason: 'resolved' });
    expect(plan({ invitation: inv({ claimed_by: null, claimed_at: null }) })).toEqual({ ok: false, reason: 'notClaimed' }); expect(plan({ invitation: undefined })).toEqual({ ok: false, reason: 'notFound' });
    expect(plan({ invitation: inv({ team_id: U(999) }) })).toEqual({ ok: false, reason: 'teamMissing' });
    expect(plan({ invitation: inv({ expires_at: '2027-01-10T11:00:00Z' }), decision: 'decline' }).ok).toBe(true);
  });
  it('an account suspended, rejected or already approved while the owner was reviewing cannot be approved; an owner is never a target', () => {
    for (const state of ['suspended', 'rejected', 'approved'] as const) expect(plan({ admin: admin({ accounts: [{ user_id: KID, state, created_at: '' }] }) })).toEqual({ ok: false, reason: 'wrongState' });
    expect(plan({ admin: admin({ accounts: [] }) })).toEqual({ ok: false, reason: 'notFound' });
    expect(plan({ admin: admin({ roles: [{ id: 'r', user_id: KID, role: 'owner' }] }) })).toEqual({ ok: false, reason: 'ownerTarget' });
  });
  it('needs the identity confirmation, and a parent request stays a parent request for that team only', () => {
    expect(plan({ identityConfirmed: false })).toEqual({ ok: false, reason: 'confirmIdentity' }); expect(plan({ identityConfirmed: false, decision: 'decline' })).toEqual({ ok: false, reason: 'confirmIdentity' });
    const p = plan({ invitation: inv({ role: 'parent', team_id: TB }), evidence: 'Synthetic: met in person' }); expect(p.ok && [p.request.expectedRole, p.request.expectedTeam]).toEqual(['parent', TB]);
  });
});

describe('request shapes', () => {
  it('an invitation is for a trainee or a parent of one team with a listed expiry, nothing else', () => {
    expect(issueSchema.safeParse({ teamId: TA, athleteId: ATH, role: 'trainee', hours: 48 }).success).toBe(true); expect(issueSchema.safeParse({ teamId: TA, role: 'trainee', hours: 48 }).success).toBe(false);
    for (const bad of [{ teamId: TA, role: 'coach', hours: 48 }, { teamId: TA, role: 'owner', hours: 48 }, { teamId: TA, role: 'adult_player', hours: 48 }, { teamId: TA, role: 'trainee', hours: 1 }, { teamId: TA, role: 'trainee', hours: 8760 }, { teamId: 'x', role: 'trainee', hours: 48 }, { teamId: TA, role: 'trainee', hours: 48, userId: KID }, { teamId: TA, role: 'trainee', hours: 48, code: 'ABCD-EFGH-JKMN' }]) expect(issueSchema.safeParse({ athleteId: ATH, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
  it('a claim carries a code and nothing that could name another account, team or role', () => {
    expect(claimSchema.safeParse({ code: 'ABCD-EFGH-JKMN' }).success).toBe(true);
    for (const extra of [{ userId: KID }, { teamId: TA }, { role: 'coach' }, { state: 'approved' }]) expect(claimSchema.safeParse({ code: 'ABCD-EFGH-JKMN', ...extra }).success).toBe(false);
    expect(claimSchema.safeParse({ code: 'A'.repeat(65) }).success).toBe(false);
  });
  it('a decision cannot carry a grant of its own or skip the identity confirmation', () => {
    const ok = { invitationId: U(900), decision: 'approve', expectedUser: KID, expectedTeam: TA, expectedRole: 'trainee', expectedScopes: [], expectedAthlete: ATH, identityConfirmed: true };
    expect(decideSchema.safeParse(ok).success).toBe(true);
    for (const bad of [{ ...ok, expectedRole: 'coach' }, { ...ok, expectedRole: 'owner' }, { ...ok, decision: 'grant' }, { ...ok, identityConfirmed: false }, { ...ok, role: 'coach' }, { ...ok, state: 'approved' }, { ...ok, grant: { role: 'coach', teamId: TA } }]) expect(decideSchema.safeParse(bad).success, JSON.stringify(bad).slice(0, 90)).toBe(false);
  });
});

describe('source checks', () => {
  const read = (p: string) => readFileSync(p, 'utf8');
  it('the invitation backend is switched off in code, and nothing a browser or address holds can switch it on', () => {
    const src = read('src/lib/next-touch/invite-readiness.ts'); expect(src).toContain(`export const INVITES_BACKEND_READY: boolean = ${RELEASE_ACTIVE};`); expect(src).not.toMatch(/process\.env|import\.meta|window|location|localStorage|search/);
  });
  it('every invitation server function requires sign-in, management functions check the owner first, and nothing is logged', () => {
    const src = read('src/lib/next-touch/invite.functions.ts'); const fns = [...src.matchAll(/export const (\w+) = createServerFn\(\{ method: 'POST' \}\)(\.middleware\(\[requireSupabaseAuth\]\))?/g)];
    expect(fns.map(m => m[1])).toEqual(['getInvitations', 'issueInvitation', 'revokeInvitation', 'claimInvitation', 'getMyInvitation', 'acceptNotices', 'decideInvitation', 'getMyAccess', 'acceptChildDocuments', 'getChildDocuments', 'acknowledgeExplanation', 'verifyEligibility']); for (const m of fns) expect(m[2], m[1]).toBeTruthy();
    for (const name of ['getInvitations', 'issueInvitation', 'revokeInvitation', 'decideInvitation', 'verifyEligibility']) { const body = src.slice(src.indexOf(`export const ${name} `)); expect(body.indexOf('await requireOwner(context.supabase);'), name).toBeGreaterThan(0); expect(body.indexOf('await requireOwner(context.supabase);')).toBeLessThan(body.indexOf('INVITES_BACKEND_READY')); }
    // The new personal invitation delivery is the only privileged provider operation.
    const start=src.indexOf('export const issueInvitation '), end=src.indexOf('export const revokeInvitation ');
    const issue=src.slice(start,end), others=src.slice(0,start)+src.slice(end);
    expect(others).not.toMatch(/client\.server|supabaseAdmin|SERVICE_ROLE/);
    expect(src).not.toMatch(/console\.|SERVICE_ROLE/);
    expect(issue).toMatch(/send:async email=>\{\s*await requireOwner\(context\.supabase\);\s*const \{supabaseAdmin\}=await import/);
    expect(issue).toContain('supabaseAdmin.auth.admin.inviteUserByEmail(email)');
    expect(issue.match(/supabaseAdmin\.auth\.admin\./g)).toHaveLength(1); expect(src).not.toMatch(/userId|_user_id/);
  });
  it('the code is kept out of the address, query keys and browser storage on both screens', () => {
    for (const file of ['src/components/next-touch/invite-entry.tsx', 'src/components/next-touch/owner-invites.tsx', 'src/components/next-touch/entry-gate.tsx']) { const src = read(file); expect(src, file).not.toMatch(/localStorage|sessionStorage|document\.cookie|console\.|history\.|URLSearchParams/); expect(src, file).not.toMatch(/queryKey: \[[^\]]*code/i); }
    expect(read('src/components/next-touch/invite-entry.tsx')).not.toMatch(/search=\{\{[^}]*code/);
  });
  it('the database change is a reviewable draft with a rollback, outside the applied migrations', () => {
    const draft = read('docs/drafts/beta-01-invitations.sql'); expect(draft).toMatch(/^-- DRAFT — NOT APPLIED ANYWHERE/); expect(draft).toContain('-- ROLLBACK'); expect(draft).toMatch(/SET search_path=public/);
    expect(draft).not.toMatch(/GRANT[^;]*\bTO[^;]*\banon\b/); expect(draft).toMatch(/access_invitation_prerequisites_met\([^)]*\) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS \$\$ SELECT false \$\$/);
    // Installed on 2026-12-22 as 0033: the switch must still be the locked one, and no applied change may redefine it.
    const defs = readdirSync('drizzle/migrations').filter(n => n.endsWith('.sql')).flatMap(f => (read(`drizzle/migrations/${f}`).match(/FUNCTION public\.access_invitation_prerequisites_met\([^)]*\)[^;]*/g) ?? []).filter(d => /^FUNCTION[^;]*RETURNS/.test(d)).map(d => [f, d] as const));
    expect(defs.map(([f]) => f)).toEqual(['0033_beta_invitations.sql']); for (const [f, d] of defs) expect(d, f).toMatch(/AS \$\$ SELECT false \$\$$/);
    expect(read('docs/install/stage-17a/0043_invitation_prerequisites.sql')).toMatch(/PREPARED, NOT APPLIED/);
  });
  it('no legal prerequisite was marked satisfied by this work', () => { expect(LEGAL_STATUS).toEqual({ wordingApproved: RELEASE_ACTIVE, operatorDetailsSet: RELEASE_ACTIVE, receiptStorageProven: RELEASE_ACTIVE, signupEnforcedByProvider: true, ownerVerified: true }); });
});


describe('explicit coaching invitations', () => {
  it('names a team without an athlete and requires owner verification evidence before approval', () => {
    const invitation=inv({role:'coach',athlete_id:null});
    expect(issueSchema.safeParse({teamId:TA,athleteId:null,role:'coach',hours:48}).success).toBe(true);
    expect(issueSchema.safeParse({teamId:TA,athleteId:ATH,role:'coach',hours:48}).success).toBe(false);
    expect(issueSchema.safeParse({teamId:TA,athleteId:null,role:'trainee',hours:48}).success).toBe(false);
    expect(plan({invitation})).toEqual({ok:false,reason:'evidence'});
    const approved=plan({invitation,evidence:'Verified adult assistant in person'});
    expect(approved.ok&&approved.request).toMatchObject({expectedRole:'coach',expectedTeam:TA,expectedAthlete:null,verificationNote:'Verified adult assistant in person'});
    expect(plan({invitation:inv({role:'coach'}),evidence:'Verified adult assistant'})).toEqual({ok:false,reason:'unbound'});
    expect(plan({invitation,blockers:['terms'],evidence:'Verified adult assistant'})).toEqual({ok:false,reason:'blocked'});
    expect(plan({invitation,admin:admin({memberships:[{id:'old',user_id:KID,role:'coach',team_id:TB}]}),evidence:'Verified adult assistant'})).toEqual({ok:false,reason:'blocked'});
  });
});

const RELEASE_ACTIVE = String(LEGAL_VERSION) === PUBLICATION_VERSION;

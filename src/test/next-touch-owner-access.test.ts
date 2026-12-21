import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COACH_GRANT_ENFORCED, authorizeDecision, coachesByTeam, decisionInputSchema, filterAccounts, historyLines, ownerSummary, pendingAccounts, planDecision, scopeKeys, scopesOf, shortRef, stateCounts, type Admin, type Current } from '@/lib/next-touch/owner-model';
import { deriveContexts } from '@/lib/next-touch/today-model';

// Layer 1 (rules) and layer 3 (database rules as written in source). Nothing here ran against a database.
const dir = 'drizzle/migrations';
const sql = readdirSync(dir).filter(n => n.endsWith('.sql')).sort().map(n => readFileSync(`${dir}/${n}`, 'utf8')).join('\n');
function splitStatements(text: string) { const out: string[] = []; let cur = ''; let tag: string | null = null; for (const piece of text.split(/(\$[A-Za-z_]*\$|;)/)) { if (piece === ';' && tag === null) { out.push(cur.trim()); cur = ''; continue; } if (/^\$[A-Za-z_]*\$$/.test(piece)) tag = tag === null ? piece : tag === piece ? null : tag; cur += piece; } if (cur.trim()) out.push(cur.trim()); return out; }
const statements = splitStatements(sql);
const fn = (name: string) => { const f = statements.filter(s => new RegExp(`CREATE\\s+(OR\\s+REPLACE\\s+)?FUNCTION\\s+public\\.${name}\\s*\\(`, 'i').test(s)).at(-1); if (!f) throw new Error(`${name} not in source`); return f; };

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [OWNER, OWNER2, PEND, COACH, ADULT] = [U(1), U(2), U(3), U(4), U(5)]; const [TA, TB] = [U(101), U(102)];
const admin = (over: Partial<Admin> = {}): Admin => ({
  accounts: [{ user_id: OWNER, state: 'approved', created_at: '2027-01-01T00:00:00Z' }, { user_id: PEND, state: 'pending', created_at: '2027-01-02T00:00:00Z' }, { user_id: COACH, state: 'approved', created_at: '2027-01-03T00:00:00Z' }, { user_id: ADULT, state: 'approved', created_at: '2027-01-04T00:00:00Z' }],
  teams: [{ id: TA, name: 'Team A' }, { id: TB, name: 'Team B' }],
  memberships: [{ id: 'm1', user_id: COACH, role: 'coach', team_id: TA }],
  roles: [{ id: 'r1', user_id: OWNER, role: 'owner' }, { id: 'r2', user_id: ADULT, role: 'adult_player' }],
  events: [], ...over });
const c = (seenState: Admin['accounts'][number]['state'], identityConfirmed = true, confirmedCoachTeamIds: string[] = []) => ({ identityConfirmed, seenState, confirmedCoachTeamIds });

describe('owner decision rules (rules layer, no database)', () => {
  const both = (over: Partial<Admin> = {}) => admin({ memberships: [{ id: 'm1', user_id: COACH, role: 'coach', team_id: TA }, { id: 'm2', user_id: PEND, role: 'coach', team_id: TA }, { id: 'm3', user_id: PEND, role: 'coach', team_id: TB }, { id: 'm4', user_id: PEND, role: 'trainee', team_id: TA }], ...over });
  it('ordinary approval names everything that becomes active and never adds coaching', () => {
    const a = admin();
    expect(planDecision(a, { kind: 'approve', userId: PEND, grant: null }, c('pending'))).toMatchObject({ ok: false, reason: 'needsAccess', activeAfter: [], coachTeams: [] });
    expect(planDecision(a, { kind: 'approve', userId: PEND, grant: { role: 'coach', teamId: TA } as never }, c('pending'))).toMatchObject({ ok: false, reason: 'coachSeparate' });
    expect(planDecision(a, { kind: 'approve', userId: PEND, grant: { role: 'trainee', teamId: '' } }, c('pending'))).toMatchObject({ ok: false, reason: 'teamRequired' });
    expect(planDecision(a, { kind: 'approve', userId: PEND, grant: { role: 'adult_player' } }, c('pending', false))).toMatchObject({ ok: false, reason: 'confirmIdentity', coachTeams: [] });
    const ok = planDecision(a, { kind: 'approve', userId: PEND, grant: { role: 'trainee', teamId: TA } }, c('pending'));
    expect(ok).toMatchObject({ ok: true, call: 'decide', coachTeams: [], activeAfter: [{ role: 'trainee', teamId: TA, teamName: 'Team A' }] });
    expect(ok.ok && ok.request).toEqual({ kind: 'approve', userId: PEND, expectedState: 'pending', expectedScopes: [], grant: { role: 'trainee', teamId: TA }, acknowledgedCoachTeamIds: [], identityConfirmed: true });
  });
  it('an account that already has coach memberships shows each team and needs each one confirmed before approval or reactivation', () => {
    for (const state of ['pending', 'suspended', 'rejected'] as const) {
      const a = both({ accounts: admin().accounts.map(x => (x.user_id === PEND ? { ...x, state } : x)) });
      const shown = planDecision(a, { kind: 'approve', userId: PEND, grant: null }, c(state));
      expect(shown).toMatchObject({ ok: false, reason: 'confirmCoaching', coachTeams: [{ teamId: TA, teamName: 'Team A', existing: true }, { teamId: TB, teamName: 'Team B', existing: true }] });
      expect(shown.activeAfter.map(s => `${s.role}:${s.teamName}`)).toEqual(['coach:Team A', 'coach:Team B', 'trainee:Team A']);
      expect(planDecision(a, { kind: 'approve', userId: PEND, grant: null }, c(state, true, [TA]))).toMatchObject({ ok: false, reason: 'confirmCoaching' });
      const ok = planDecision(a, { kind: 'approve', userId: PEND, grant: null }, c(state, true, [TB, TA]));
      expect(ok.ok && ok.request).toEqual({ kind: 'approve', userId: PEND, expectedState: state, expectedScopes: [`coach:${TA}`, `coach:${TB}`, `trainee:${TA}`], grant: null, acknowledgedCoachTeamIds: [TA, TB], identityConfirmed: true });
    }
  });
  it('coach-only onboarding is its own decision: pending account, named team, identity and coaching confirmed, no invented role', () => {
    const a = admin();
    expect(planDecision(a, { kind: 'approveCoach', userId: PEND, teamId: '' }, c('pending'))).toMatchObject({ ok: false, reason: 'teamRequired' });
    expect(planDecision(a, { kind: 'approveCoach', userId: PEND, teamId: TA }, c('pending'))).toMatchObject({ ok: false, reason: 'confirmCoaching', coachTeams: [{ teamId: TA, teamName: 'Team A', existing: false }] });
    expect(planDecision(a, { kind: 'approveCoach', userId: PEND, teamId: TA }, c('pending', false, [TA]))).toMatchObject({ ok: false, reason: 'confirmIdentity' });
    const ok = planDecision(a, { kind: 'approveCoach', userId: PEND, teamId: TA }, c('pending', true, [TA]));
    expect(ok.ok && ok.request).toEqual({ kind: 'approveCoach', userId: PEND, expectedState: 'pending', expectedScopes: [], teamId: TA, acknowledgedCoachTeamIds: [TA], identityConfirmed: true });
    expect(ok.activeAfter).toEqual([{ role: 'coach', teamId: TA, teamName: 'Team A' }]); expect(JSON.stringify(ok)).not.toMatch(/adult_player|trainee|parent/);
    for (const state of ['suspended', 'rejected', 'approved'] as const) { const b = admin({ accounts: admin().accounts.map(x => (x.user_id === PEND ? { ...x, state } : x)) }); expect(planDecision(b, { kind: 'approveCoach', userId: PEND, teamId: TA }, c(state, true, [TA]))).toMatchObject({ ok: false, reason: 'wrongState' }); }
    expect(planDecision(both(), { kind: 'approveCoach', userId: PEND, teamId: TA }, c('pending', true, [TA, TB]))).toMatchObject({ ok: false, reason: 'alreadyAssigned' });
  });
  it('a generic coach grant is never offered: refused for pending, suspended and rejected accounts, and switched off for approved ones', () => {
    expect(COACH_GRANT_ENFORCED).toBe(false);
    for (const state of ['pending', 'suspended', 'rejected'] as const) { const b = admin({ accounts: admin().accounts.map(x => (x.user_id === ADULT ? { ...x, state } : x)) }); expect(planDecision(b, { kind: 'grantCoach', userId: ADULT, teamId: TA }, c(state, true, [TA]))).toMatchObject({ ok: false, reason: 'wrongState' }); }
    expect(planDecision(admin(), { kind: 'grantCoach', userId: ADULT, teamId: TA }, c('approved', true, [TA]))).toMatchObject({ ok: false, reason: 'grantDisabled' });
  });
  it('owner accounts are never a target, unknown accounts are refused, a changed state is stale, and pointless state changes are refused', () => {
    const a = admin();
    for (const action of [{ kind: 'setState', userId: OWNER, state: 'suspended' }, { kind: 'approve', userId: OWNER, grant: null }, { kind: 'approveCoach', userId: OWNER, teamId: TA }, { kind: 'grantCoach', userId: OWNER, teamId: TA }, { kind: 'revoke', userId: OWNER, role: 'coach', teamId: TA }] as const) expect(planDecision(a, action, c('approved'))).toMatchObject({ ok: false, reason: 'ownerTarget' });
    expect(planDecision(a, { kind: 'setState', userId: U(77), state: 'suspended' }, c('approved'))).toMatchObject({ ok: false, reason: 'notFound' });
    expect(planDecision(a, { kind: 'setState', userId: PEND, state: 'rejected' }, c('approved'))).toMatchObject({ ok: false, reason: 'stale' });
    expect(planDecision(a, { kind: 'setState', userId: PEND, state: 'pending' }, c('pending'))).toMatchObject({ ok: false, reason: 'wrongState' });
    expect(planDecision(a, { kind: 'approve', userId: ADULT, grant: null }, c('approved'))).toMatchObject({ ok: false, reason: 'wrongState' });
    const s = planDecision(a, { kind: 'setState', userId: ADULT, state: 'suspended' }, c('approved'));
    expect(s.ok && s.request).toEqual({ kind: 'setState', userId: ADULT, expectedState: 'approved', state: 'suspended' }); expect(s.activeAfter).toEqual([]);
  });
  it('revoking the last access returns an approved account to pending; other revokes do not', () => {
    const a = admin({ memberships: [{ id: 'm1', user_id: COACH, role: 'coach', team_id: TA }, { id: 'm2', user_id: COACH, role: 'coach', team_id: TB }] });
    expect(planDecision(a, { kind: 'revoke', userId: COACH, role: 'coach', teamId: TA }, c('approved'))).toMatchObject({ ok: true, call: 'revoke', backToPending: false, request: { userId: COACH, role: 'coach', teamId: TA }, activeAfter: [{ role: 'coach', teamId: TB }] });
    expect(planDecision(admin(), { kind: 'revoke', userId: COACH, role: 'coach', teamId: TA }, c('approved'))).toMatchObject({ ok: true, backToPending: true, activeAfter: [] });
    expect(planDecision(admin(), { kind: 'revoke', userId: COACH, role: 'coach', teamId: TB }, c('approved'))).toMatchObject({ ok: false, reason: 'noSuchScope' });
    expect(planDecision(admin(), { kind: 'revoke', userId: ADULT, role: 'adult_player', teamId: null }, c('approved'))).toMatchObject({ ok: true, request: { userId: ADULT, role: 'adult_player' } });
  });
  it('counts owners without choosing one, warns only above one, and counts states without owners', () => {
    expect(ownerSummary(admin())).toEqual({ count: 1, approved: 1, warn: false });
    const two = admin({ accounts: [...admin().accounts, { user_id: OWNER2, state: 'pending', created_at: '2027-01-05T00:00:00Z' }], roles: [...admin().roles, { id: 'r9', user_id: OWNER2, role: 'owner' }, { id: 'r10', user_id: OWNER2, role: 'owner' }] });
    expect(ownerSummary(two)).toEqual({ count: 2, approved: 1, warn: true });
    expect(pendingAccounts(two).map(x => x.user_id)).toEqual([PEND]); expect(stateCounts(two)).toEqual({ pending: 1, approved: 2, rejected: 0, suspended: 0 });
    expect(filterAccounts(two, { query: '', state: '' }).some(x => x.user_id === OWNER2 || x.user_id === OWNER)).toBe(false);
  });
  it('lists, filters and labels with a reference only', () => {
    const a = admin({ events: [{ id: 'e1', user_id: PEND, action: 'review_account', details: { state: 'approved', role: 'trainee', team_id: TA }, created_at: '2027-01-06T00:00:00Z' }, { id: 'e2', user_id: OWNER, action: 'create_team', details: {}, created_at: '2027-01-05T00:00:00Z' }] });
    expect(shortRef(PEND)).toBe('00000000'); expect(shortRef('abcdef12-3456-4000-8000-000000000000')).toBe('ABCDEF12');
    expect(scopesOf(a, COACH)).toEqual([{ role: 'coach', teamId: TA, teamName: 'Team A' }]); expect(scopeKeys(scopesOf(a, ADULT))).toEqual(['adult_player:']);
    expect(filterAccounts(a, { query: 'team a', state: '' }).map(x => x.user_id)).toEqual([COACH]); expect(filterAccounts(a, { query: '', state: 'pending' }).map(x => x.user_id)).toEqual([PEND]);
    expect(coachesByTeam(a)).toEqual([{ team: { id: TA, name: 'Team A' }, coaches: [COACH] }, { team: { id: TB, name: 'Team B' }, coaches: [] }]);
    expect(historyLines(a)[0]).toMatchObject({ kind: 'state', state: 'approved', role: 'trainee', teamName: 'Team A' }); expect(historyLines(a)[1]).toMatchObject({ kind: 'team' });
  });
});

describe('server check at write time (server layer, pure function and source; no database)', () => {
  const approve = (over: object = {}) => ({ kind: 'approve' as const, userId: PEND, expectedState: 'pending' as const, expectedScopes: [] as string[], grant: { role: 'adult_player' as const }, acknowledgedCoachTeamIds: [] as string[], identityConfirmed: true as const, ...over });
  const coach = (over: object = {}) => ({ kind: 'approveCoach' as const, userId: PEND, expectedState: 'pending' as const, expectedScopes: [] as string[], teamId: TA, acknowledgedCoachTeamIds: [TA], identityConfirmed: true as const, ...over });
  const cur = (state: Current['state'], scopes: Current['scopes'] = [], owner = false): Current => ({ state, scopes, owner });
  it('the input cannot carry a coach role in ordinary approval, an owner role, an unconfirmed identity, a non-pending coach onboarding or a generic coach grant', () => {
    expect(decisionInputSchema.safeParse(approve()).success).toBe(true); expect(decisionInputSchema.safeParse(coach()).success).toBe(true);
    expect(decisionInputSchema.safeParse(approve({ grant: { role: 'coach', teamId: TA } })).success).toBe(false);
    expect(decisionInputSchema.safeParse(approve({ grant: { role: 'owner' } })).success).toBe(false);
    expect(decisionInputSchema.safeParse(approve({ grant: { role: 'trainee' } })).success).toBe(false);
    expect(decisionInputSchema.safeParse(approve({ identityConfirmed: false })).success).toBe(false);
    expect(decisionInputSchema.safeParse(approve({ expectedState: 'approved' })).success).toBe(false);
    expect(decisionInputSchema.safeParse(approve({ state: 'approved' })).success).toBe(false);
    for (const s of ['suspended', 'rejected', 'approved']) expect(decisionInputSchema.safeParse(coach({ expectedState: s })).success, s).toBe(false);
    expect(decisionInputSchema.safeParse(coach({ acknowledgedCoachTeamIds: [] })).success).toBe(false);
    expect(decisionInputSchema.safeParse({ kind: 'grantCoach', userId: PEND, teamId: TA }).success).toBe(false);
    expect(decisionInputSchema.safeParse({ kind: 'setState', userId: PEND, expectedState: 'pending', state: 'approved' }).success).toBe(false);
    expect(decisionInputSchema.safeParse({ kind: 'setState', userId: PEND, state: 'suspended' }).success).toBe(false);
  });
  it('writes exactly what was confirmed when the account is as the owner saw it', () => {
    expect(authorizeDecision(cur('pending'), approve())).toEqual({ ok: true, rpc: { _user_id: PEND, _state: 'approved', _role: 'adult_player' } });
    expect(authorizeDecision(cur('pending'), approve({ grant: { role: 'trainee', teamId: TB } }))).toEqual({ ok: true, rpc: { _user_id: PEND, _state: 'approved', _role: 'trainee', _team_id: TB } });
    expect(authorizeDecision(cur('pending'), coach())).toEqual({ ok: true, rpc: { _user_id: PEND, _state: 'approved', _role: 'coach', _team_id: TA } });
    expect(authorizeDecision(cur('suspended', [{ role: 'coach', teamId: TA }]), approve({ expectedState: 'suspended', expectedScopes: [`coach:${TA}`], grant: null, acknowledgedCoachTeamIds: [TA] }))).toEqual({ ok: true, rpc: { _user_id: PEND, _state: 'approved' } });
    expect(authorizeDecision(cur('approved'), { kind: 'setState', userId: PEND, expectedState: 'approved', state: 'suspended' })).toEqual({ ok: true, rpc: { _user_id: PEND, _state: 'suspended' } });
  });
  it('a stale decision is refused and sends nothing: changed state, an unseen team, a removed team, or unacknowledged coaching', () => {
    expect(authorizeDecision(cur('suspended'), approve())).toEqual({ ok: false, reason: 'stale' });
    expect(authorizeDecision(cur('rejected'), coach())).toEqual({ ok: false, reason: 'stale' });
    expect(authorizeDecision(cur('pending', [{ role: 'coach', teamId: TB }]), approve())).toEqual({ ok: false, reason: 'stale' });
    expect(authorizeDecision(cur('pending', [{ role: 'coach', teamId: TB }]), coach())).toEqual({ ok: false, reason: 'stale' });
    expect(authorizeDecision(cur('pending'), approve({ expectedScopes: [`trainee:${TA}`], grant: null }))).toEqual({ ok: false, reason: 'stale' });
    expect(authorizeDecision(cur('pending', [{ role: 'coach', teamId: TA }]), approve({ expectedScopes: [`coach:${TA}`], grant: null, acknowledgedCoachTeamIds: [] }))).toEqual({ ok: false, reason: 'stale' });
    expect(authorizeDecision(cur('pending'), coach({ acknowledgedCoachTeamIds: [TB] }))).toEqual({ ok: false, reason: 'stale' });
    expect(authorizeDecision(cur('suspended'), { kind: 'setState', userId: PEND, expectedState: 'approved', state: 'pending' })).toEqual({ ok: false, reason: 'stale' });
  });
  it('conflicting simultaneous decisions: whichever is checked second sees the first one and is refused', () => {
    // Owner tab 1 suspends; owner tab 2, opened earlier, then tries to approve what it saw as rejected → refused.
    let state: Current['state'] = 'rejected';
    const first = authorizeDecision(cur(state), { kind: 'setState', userId: PEND, expectedState: 'rejected', state: 'suspended' }); if (first.ok) state = first.rpc._state;
    expect(state).toBe('suspended'); expect(authorizeDecision(cur(state, [{ role: 'adult_player', teamId: null }]), approve({ expectedState: 'rejected', expectedScopes: ['adult_player:'], grant: null }))).toEqual({ ok: false, reason: 'stale' });
    // Approval prepared before a coach team was added by another decision → refused, so the unseen team is not activated.
    expect(authorizeDecision(cur('pending', [{ role: 'adult_player', teamId: null }, { role: 'coach', teamId: TA }]), approve({ expectedScopes: ['adult_player:'], grant: null }))).toEqual({ ok: false, reason: 'stale' });
  });
  it('owner targets, missing accounts and approval with no access are refused', () => {
    expect(authorizeDecision(cur('pending', [], true), approve())).toEqual({ ok: false, reason: 'ownerTarget' });
    expect(authorizeDecision(null, approve())).toEqual({ ok: false, reason: 'notFound' });
    expect(authorizeDecision(cur('pending'), approve({ grant: null }))).toEqual({ ok: false, reason: 'invalid' });
    expect(authorizeDecision(cur('pending', [{ role: 'coach', teamId: TA }]), coach({ expectedScopes: [`coach:${TA}`] }))).toEqual({ ok: false, reason: 'invalid' });
  });
  it('the server action re-reads the account as the caller before the single write, and no action sends a browser-supplied state for a coach grant', () => {
    const src = readFileSync('src/lib/next-touch/admin.functions.ts', 'utf8');
    expect(src.match(/createServerFn\(/g)).toHaveLength(6); expect(src.match(/\.middleware\(\[requireSupabaseAuth\]\)/g)).toHaveLength(6);
    expect(src).not.toMatch(/supabaseAdmin|service_role|auth\.admin|from\('profiles'\)|auth\.users/);
    const d = src.slice(src.indexOf('export const decideAccount'), src.indexOf('export const getOwnerPending'));
    const order = ["rpc('is_approved_owner')", "throw new Error('Forbidden')", ".from('account_access').select('state')", 'authorizeDecision(current,data)', "if(!decision.ok)return", "rpc('owner_review_account',decision.rpc)"].map(x => d.indexOf(x));
    expect(order.every(i => i >= 0)).toBe(true); expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(src.match(/rpc\('owner_review_account'/g)).toHaveLength(1); expect(src).toContain('.inputValidator(decisionInputSchema)'); expect(src).not.toMatch(/_state:data\./);
    const get = src.slice(src.indexOf('export const getAdministration'), src.indexOf('export const decideAccount'));
    expect(get.indexOf("throw new Error('Forbidden')")).toBeLessThan(get.indexOf(".from('account_access')"));
    const pending = src.slice(src.indexOf('export const getOwnerPending'), src.indexOf('export const createTeam'));
    expect(pending).toContain("if(!owner)return {owner:false}"); expect(pending).not.toMatch(/account_review_events|team_memberships|teams/);
  });
  it('the owner screen asks for administration data only after the owner check, keyed by account; More asks only for the count; no owner management or generic coach grant exists', () => {
    const ui = readFileSync('src/components/next-touch/owner-center.tsx', 'utf8');
    expect(ui).toContain("queryKey: ['owner-administration', user?.id], gcTime:0, enabled: Boolean(user) && owner.data === true");
    expect(ui).toContain("queryKey: ['owner-pending', user?.id], enabled: Boolean(user)");
    const entry = ui.slice(ui.indexOf('export function OwnerEntry'), ui.indexOf('type Tab ='));
    expect(entry).not.toMatch(/getAdministration|useOwnerAdmin|refetchInterval/);
    expect(ui).not.toMatch(/role: 'owner'|value="owner"|profiles|email|assignCoach/); expect(ui).toContain('disabled={busy || !COACH_GRANT_ENFORCED}');
    const auth = readFileSync('src/components/next-touch/auth-provider.tsx', 'utf8');
    expect(auth).toMatch(/SIGNED_OUT'\) \{[^}]*client\.clear\(\)/); expect(auth).toMatch(/cancelQueries\(\); client\.clear\(\)/);
  });
  it('the drafted database functions are outside the applied migrations and the app does not call them', () => {
    const draft = readFileSync('docs/drafts/sprint-10-owner-decisions.sql', 'utf8');
    expect(draft).toMatch(/NOT APPLIED ANYWHERE/); expect(draft).toMatch(/-- ROLLBACK:/); expect(draft).not.toMatch(/40001'/);
    expect(sql).not.toMatch(/owner_decide_account|owner_grant_coach/);
    expect(readFileSync('src/lib/next-touch/admin.functions.ts', 'utf8')).not.toMatch(/owner_decide_account|owner_grant_coach/);
  });
});

describe('database rules as written in source (layer 3, not executed)', () => {
  it('a new account starts pending with no role', () => {
    expect(sql).toMatch(/state public\.account_state NOT NULL DEFAULT 'pending'/i);
    const init = fn('initialize_next_touch_account');
    expect(init).toMatch(/INSERT INTO public\.account_access/i); expect(init).not.toMatch(/user_roles|team_memberships|'approved'/i);
  });
  it('only an approved owner decides on accounts, coach grants and revocations; coaches cannot', () => {
    for (const name of ['owner_review_account', 'owner_revoke_scope', 'owner_create_team']) { const body = fn(name); expect(body, name).toMatch(/IF NOT public\.is_approved_owner\(\) THEN RAISE EXCEPTION 'Forbidden'/); expect(body, name).not.toMatch(/is_team_staff|role='coach' AND user_id=auth\.uid\(\)/); }
    expect(fn('is_approved_owner')).toMatch(/public\.has_approved_access\(\) AND EXISTS\(SELECT 1 FROM public\.user_roles WHERE user_id=auth\.uid\(\) AND role='owner'\)/);
    expect(statements.some(s => /^REVOKE ALL ON FUNCTION public\.owner_create_team\(text\), public\.owner_review_account[^;]*FROM PUBLIC,\s*anon/i.test(s))).toBe(true);
  });
  it('nobody can promote themselves: signed-in users have no write path to states, roles or memberships', () => {
    for (const table of ['account_access', 'user_roles', 'team_memberships']) {
      expect(statements.filter(s => /CREATE\s+POLICY/i.test(s) && new RegExp(`ON\\s+public\\.${table}\\b`, 'i').test(s) && /FOR\s+(INSERT|UPDATE|DELETE|ALL)/i.test(s)), table).toEqual([]);
      const grants = statements.filter(s => /^GRANT\b/i.test(s) && new RegExp(`\\bON\\s+(TABLE\\s+)?public\\.${table}\\b`, 'i').test(s) && /\bTO\s+[^;]*\b(authenticated|anon)\b/i.test(s));
      for (const g of grants) expect(g, table).not.toMatch(/\b(INSERT|UPDATE|DELETE|ALL)\b/i);
    }
  });
  it('a coach always needs an explicit team, and approval needs some access', () => {
    const body = fn('owner_review_account');
    expect(body).toMatch(/IF _team_id IS NULL THEN RAISE EXCEPTION 'Team scope required'/); expect(body).toMatch(/RAISE EXCEPTION 'Approval requires explicit scope'/);
    expect(body).toMatch(/_role='owner' THEN RAISE EXCEPTION 'Owner configuration is trusted-only'/);
  });
  it('team staff is checked for the named team only, and every check reads the current account state rather than the sign-in token', () => {
    expect(fn('is_team_staff')).toMatch(/team_memberships WHERE team_id=_team_id AND user_id=auth\.uid\(\) AND role='coach'/);
    const access = fn('has_approved_access');
    expect(access).toMatch(/account_access/); expect(access).toMatch(/state\s*=\s*'approved'/); expect(access).not.toMatch(/auth\.jwt\(\)|app_metadata|user_metadata/);
    expect(sql).not.toMatch(/auth\.jwt\(\)\s*->\s*'(app|user)_metadata'/);
  });
  it('scope differs by layer: the database counts an approved owner as staff of every team, Today does not create a coaching context for one', () => {
    expect(fn('is_team_staff')).toMatch(/public\.is_approved_owner\(\) OR EXISTS/);
    const base = { state: 'approved' as const, owner: true, coachTeamIds: [] as string[], adult: false, ownAthletes: [], children: [], teams: [{ id: TA, name: 'Team A' }] };
    expect(deriveContexts(base)).toEqual([]);
    expect(deriveContexts({ ...base, coachTeamIds: [TA] }).map(c => c.kind)).toEqual(['staff']);
  });
});

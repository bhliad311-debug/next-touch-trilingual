import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkAction, coachesByTeam, filterAccounts, historyLines, ownerSummary, pendingAccounts, reviewInputSchema, scopesOf, shortRef, type Admin } from '@/lib/next-touch/owner-model';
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
const opts = (seenState: Admin['accounts'][number]['state'], identityConfirmed = true) => ({ identityConfirmed, seenState });

describe('owner center rules', () => {
  it('approval never carries coaching, needs confirmed identity and some access', () => {
    const a = admin();
    expect(checkAction(a, { kind: 'approve', userId: PEND, access: null }, opts('pending'))).toEqual({ ok: false, reason: 'needsAccess' });
    expect(checkAction(a, { kind: 'approve', userId: PEND, access: { role: 'adult_player' } }, opts('pending', false))).toEqual({ ok: false, reason: 'confirmIdentity' });
    expect(checkAction(a, { kind: 'approve', userId: PEND, access: { role: 'coach', teamId: TA } as never }, opts('pending'))).toEqual({ ok: false, reason: 'coachSeparate' });
    expect(checkAction(a, { kind: 'approve', userId: PEND, access: { role: 'trainee', teamId: '' } }, opts('pending'))).toEqual({ ok: false, reason: 'teamRequired' });
    const ok = checkAction(a, { kind: 'approve', userId: PEND, access: { role: 'adult_player' } }, opts('pending'));
    expect(ok).toEqual({ ok: true, call: 'review', grantsCoach: false, backToPending: false, request: { userId: PEND, state: 'approved', role: 'adult_player' } });
    expect(JSON.stringify(ok)).not.toContain('coach');
  });
  it('coach assignment always names an existing team, is separate, and leaves the account state unchanged', () => {
    const a = admin();
    expect(checkAction(a, { kind: 'assignCoach', userId: ADULT, teamId: '' }, opts('approved'))).toEqual({ ok: false, reason: 'teamRequired' });
    expect(checkAction(a, { kind: 'assignCoach', userId: ADULT, teamId: U(999) }, opts('approved'))).toEqual({ ok: false, reason: 'teamRequired' });
    expect(checkAction(a, { kind: 'assignCoach', userId: COACH, teamId: TA }, opts('approved'))).toEqual({ ok: false, reason: 'alreadyAssigned' });
    expect(checkAction(a, { kind: 'assignCoach', userId: ADULT, teamId: TA }, opts('approved'))).toMatchObject({ ok: true, grantsCoach: true, request: { userId: ADULT, state: 'approved', role: 'coach', teamId: TA } });
    expect(checkAction(a, { kind: 'assignCoach', userId: PEND, teamId: TB }, opts('pending'))).toMatchObject({ ok: true, request: { state: 'pending', role: 'coach', teamId: TB } });
  });
  it('owner accounts are never a target, unknown accounts are refused, and a changed state is stale', () => {
    const a = admin();
    for (const action of [{ kind: 'setState', userId: OWNER, state: 'suspended' }, { kind: 'approve', userId: OWNER, access: null }, { kind: 'assignCoach', userId: OWNER, teamId: TA }, { kind: 'revoke', userId: OWNER, role: 'coach', teamId: TA }] as const) expect(checkAction(a, action, opts('approved'))).toEqual({ ok: false, reason: 'ownerTarget' });
    expect(checkAction(a, { kind: 'setState', userId: U(77), state: 'suspended' }, opts('approved'))).toEqual({ ok: false, reason: 'notFound' });
    expect(checkAction(a, { kind: 'setState', userId: PEND, state: 'rejected' }, opts('approved'))).toEqual({ ok: false, reason: 'stale' });
    expect(reviewable(a)).not.toContain(OWNER);
    function reviewable(x: Admin) { return filterAccounts(x, { query: '', state: '' }).map(y => y.user_id); }
  });
  it('revoking the last access returns an approved account to pending; other revokes do not', () => {
    const a = admin({ memberships: [{ id: 'm1', user_id: COACH, role: 'coach', team_id: TA }, { id: 'm2', user_id: COACH, role: 'coach', team_id: TB }] });
    expect(checkAction(a, { kind: 'revoke', userId: COACH, role: 'coach', teamId: TA }, opts('approved'))).toMatchObject({ ok: true, call: 'revoke', backToPending: false, request: { userId: COACH, role: 'coach', teamId: TA } });
    expect(checkAction(admin(), { kind: 'revoke', userId: COACH, role: 'coach', teamId: TA }, opts('approved'))).toMatchObject({ ok: true, backToPending: true });
    expect(checkAction(admin(), { kind: 'revoke', userId: COACH, role: 'coach', teamId: TB }, opts('approved'))).toEqual({ ok: false, reason: 'noSuchScope' });
    expect(checkAction(admin(), { kind: 'revoke', userId: ADULT, role: 'adult_player', teamId: null }, opts('approved'))).toMatchObject({ ok: true, request: { userId: ADULT, role: 'adult_player' } });
  });
  it('counts owners without choosing one, and warns only above one', () => {
    expect(ownerSummary(admin())).toEqual({ count: 1, approved: 1, warn: false });
    const two = admin({ accounts: [...admin().accounts, { user_id: OWNER2, state: 'approved', created_at: '2027-01-05T00:00:00Z' }], roles: [...admin().roles, { id: 'r9', user_id: OWNER2, role: 'owner' }] });
    expect(ownerSummary(two)).toEqual({ count: 2, approved: 2, warn: true });
    expect(pendingAccounts(two).map(x => x.user_id)).toEqual([PEND]); expect(filterAccounts(two, { query: '', state: '' }).some(x => x.user_id === OWNER2)).toBe(false);
  });
  it('lists, filters and labels with a reference only', () => {
    const a = admin({ events: [{ id: 'e1', user_id: PEND, action: 'review_account', details: { state: 'approved', role: 'trainee', team_id: TA }, created_at: '2027-01-06T00:00:00Z' }, { id: 'e2', user_id: OWNER, action: 'create_team', details: {}, created_at: '2027-01-05T00:00:00Z' }] });
    expect(shortRef(PEND)).toBe('00000000'); expect(shortRef('abcdef12-3456-4000-8000-000000000000')).toBe('ABCDEF12');
    expect(scopesOf(a, COACH)).toEqual([{ role: 'coach', teamId: TA, teamName: 'Team A' }]); expect(scopesOf(a, ADULT)).toEqual([{ role: 'adult_player', teamId: null, teamName: null }]);
    expect(filterAccounts(a, { query: 'team a', state: '' }).map(x => x.user_id)).toEqual([COACH]); expect(filterAccounts(a, { query: '', state: 'pending' }).map(x => x.user_id)).toEqual([PEND]);
    expect(coachesByTeam(a)).toEqual([{ team: { id: TA, name: 'Team A' }, coaches: [COACH] }, { team: { id: TB, name: 'Team B' }, coaches: [] }]);
    expect(historyLines(a)[0]).toMatchObject({ kind: 'state', state: 'approved', role: 'trainee', teamName: 'Team A' }); expect(historyLines(a)[1]).toMatchObject({ kind: 'team' });
  });
});

describe('server input (layer 2)', () => {
  it('a team role without a team, a private role with a team, a team without a role and the owner role are all rejected before any database call', () => {
    const base = { userId: PEND, state: 'approved' as const };
    expect(reviewInputSchema.safeParse({ ...base, role: 'coach' }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ ...base, role: 'trainee' }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ ...base, role: 'adult_player', teamId: TA }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ ...base, teamId: TA }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ ...base, role: 'owner', teamId: TA }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ ...base, role: 'coach', teamId: TA }).success).toBe(true);
    expect(reviewInputSchema.safeParse({ ...base, role: 'adult_player' }).success).toBe(true); expect(reviewInputSchema.safeParse(base).success).toBe(true);
  });
  it('every owner server action runs as the caller behind sign-in, and administration data is refused to non-owners first', () => {
    const src = readFileSync('src/lib/next-touch/admin.functions.ts', 'utf8');
    expect(src.match(/createServerFn\(/g)).toHaveLength(5); expect(src.match(/\.middleware\(\[requireSupabaseAuth\]\)/g)).toHaveLength(5);
    expect(src).not.toMatch(/supabaseAdmin|service_role|auth\.admin|from\('profiles'\)|auth\.users/);
    const get = src.slice(src.indexOf('export const getAdministration'), src.indexOf('export const reviewAccount'));
    expect(get.indexOf("rpc('is_approved_owner')")).toBeGreaterThan(-1); expect(get.indexOf("throw new Error('Forbidden')")).toBeLessThan(get.indexOf(".from('account_access')"));
    expect(src).toContain('.inputValidator(reviewInputSchema)');
  });
  it('the owner screen asks for administration data only after the owner check says yes, keyed by account, and exposes no owner management', () => {
    const ui = readFileSync('src/components/next-touch/owner-center.tsx', 'utf8');
    expect(ui).toContain("queryKey: ['owner-administration', user?.id], enabled: Boolean(user) && owner.data === true");
    expect(ui).toContain("queryKey: ['owner-access', user?.id], enabled: Boolean(user)");
    expect(ui).not.toMatch(/role: 'owner'|value="owner"|profiles|email/);
    const auth = readFileSync('src/components/next-touch/auth-provider.tsx', 'utf8');
    expect(auth).toMatch(/SIGNED_OUT'\) \{[^}]*client\.clear\(\)/); expect(auth).toMatch(/cancelQueries\(\); client\.clear\(\)/);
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

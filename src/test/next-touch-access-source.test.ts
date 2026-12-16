import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { teamActionSchema } from '@/lib/next-touch/team-validation';

// Offline review of the access rules as written in source. It proves what the repository
// declares, not what any live database currently contains.
const dir = 'drizzle/migrations';
const sql = readdirSync(dir).filter(n => n.endsWith('.sql')).sort().map(n => readFileSync(`${dir}/${n}`, 'utf8')).join('\n');
/** Splits on semicolons outside dollar-quoted function bodies. */
function splitStatements(text: string) {
  const out: string[] = []; let current = ''; let tag: string | null = null;
  for (const piece of text.split(/(\$[A-Za-z_]*\$|;)/)) {
    if (piece === ';' && tag === null) { out.push(current.trim()); current = ''; continue; }
    if (/^\$[A-Za-z_]*\$$/.test(piece)) tag = tag === null ? piece : tag === piece ? null : tag;
    current += piece;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}
const statements = splitStatements(sql);
function lastFunction(name: string) {
  const found = statements.filter(s => new RegExp(`CREATE\\s+(OR\\s+REPLACE\\s+)?FUNCTION\\s+public\\.${name}\\s*\\(`, 'i').test(s));
  const body = found[found.length - 1];
  if (!body) throw new Error(`function ${name} not found in source`);
  return body;
}
function lastPolicy(policy: string, table: string) {
  const found = statements.filter(s => new RegExp(`(CREATE|ALTER)\\s+POLICY\\s+${policy}\\s+ON\\s+public\\.${table}\\b`, 'i').test(s));
  const body = found[found.length - 1];
  if (!body) throw new Error(`policy ${policy} not found in source`);
  return body;
}

describe('owner provisioning in source', () => {
  it('signed-in users can only read roles; no statement lets them write one', () => {
    const grants = statements.filter(s => /^\s*GRANT\b/i.test(s) && /\bpublic\.user_roles\b/i.test(s) && /\b(authenticated|anon|public)\s*$/i.test(s.trim()));
    expect(grants.length).toBeGreaterThan(0);
    for (const g of grants) expect(g).toMatch(/GRANT\s+SELECT\s+ON/i);
    expect(statements.filter(s => /CREATE\s+POLICY/i.test(s) && /ON\s+public\.user_roles\b/i.test(s) && /FOR\s+(INSERT|UPDATE|DELETE|ALL)/i.test(s))).toEqual([]);
  });
  it('account review refuses to create, change or approve an owner', () => {
    const fn = lastFunction('owner_review_account');
    expect(fn).toMatch(/IF NOT public\.is_approved_owner\(\) THEN RAISE EXCEPTION 'Forbidden'/);
    expect(fn).toMatch(/role='owner'\) OR _role='owner' THEN RAISE EXCEPTION 'Owner configuration is trusted-only'/);
    expect(fn).toContain("'Approval requires explicit scope'");
    expect(fn.indexOf('trusted-only')).toBeLessThan(fn.indexOf('INSERT INTO public.user_roles'));
  });
  it('no database function inserts an owner role, and owner status needs an approved account', () => {
    const inserts = statements.filter(s => /INSERT\s+INTO\s+public\.user_roles/i.test(s));
    for (const s of inserts) expect(s).not.toMatch(/VALUES\s*\([^)]*'owner'/i);
    expect(lastFunction('is_approved_owner')).toMatch(/has_approved_access\(\) AND EXISTS\(SELECT 1 FROM public\.user_roles WHERE user_id=auth\.uid\(\) AND role='owner'\)/);
  });
  it('the app-side review and revoke inputs cannot name the owner role', () => {
    const admin = readFileSync('src/lib/next-touch/admin.functions.ts', 'utf8') + readFileSync('src/lib/next-touch/owner-model.ts', 'utf8').replace(/role: z\.enum/g, 'role:z.enum'); // the review input schema lives in owner-model.ts since Sprint 09
    const enums = admin.match(/role:z\.enum\(\[[^\]]*\]\)/g) ?? [];
    expect(enums.length).toBeGreaterThanOrEqual(2);
    for (const e of enums) expect(e).not.toContain('owner');
    expect(admin).not.toMatch(/client\.server|supabaseAdmin/);
  });
});

describe('team scope and guardian revocation in source', () => {
  it('team staff means an approved owner or an explicit coach membership of that team', () => {
    expect(lastFunction('is_team_staff')).toMatch(/has_approved_access\(\) AND \(public\.is_approved_owner\(\) OR EXISTS\(SELECT 1 FROM public\.team_memberships WHERE team_id=_team_id AND user_id=auth\.uid\(\) AND role='coach'\)\)/);
  });
  it('guardian link rows are readable by team staff only', () => {
    const policy = lastPolicy('link_read', 'guardian_links');
    expect(policy).toMatch(/USING\s*\(public\.is_team_staff\(team_id\)\)\s*$/);
    expect(policy).not.toMatch(/guardian_id/);
  });
  it('a revoked link, or a parent without a current team membership, gives no child access', () => {
    const fn = lastFunction('is_linked_guardian');
    expect(fn).toMatch(/g\.guardian_id=auth\.uid\(\)/);
    expect(fn).toMatch(/g\.revoked_at IS NULL/);
    expect(fn).toMatch(/m\.user_id=g\.guardian_id AND m\.role='parent'/);
    expect(fn).toMatch(/has_approved_access\(\)/);
  });
  it('revocation is staff-only, checks the team of the row, and keeps the row', () => {
    const fn = lastFunction('revoke_guardian_access');
    expect(fn).toMatch(/team IS NULL OR NOT public\.is_team_staff\(team\) THEN RAISE EXCEPTION 'Forbidden'/);
    expect(fn).toMatch(/UPDATE public\.guardian_links SET revoked_at=now\(\)/);
    expect(fn).not.toMatch(/DELETE\s+FROM/i);
  });
  it('team action input rejects malformed ids and tokens before any database call', () => {
    const id = '00000000-0000-4000-8000-000000000001';
    expect(teamActionSchema.safeParse({ kind: 'revoke', id, invitation: false }).success).toBe(true);
    expect(teamActionSchema.safeParse({ kind: 'revoke', id: 'not-an-id', invitation: false }).success).toBe(false);
    expect(teamActionSchema.safeParse({ kind: 'revoke', id }).success).toBe(false);
    expect(teamActionSchema.safeParse({ kind: 'accept', token: 'short' }).success).toBe(false);
    expect(teamActionSchema.safeParse({ kind: 'invite', athleteId: id, guardianId: id, evidence: 'x' }).success).toBe(false);
    expect(teamActionSchema.safeParse({ kind: 'owner', id }).success).toBe(false);
  });
});

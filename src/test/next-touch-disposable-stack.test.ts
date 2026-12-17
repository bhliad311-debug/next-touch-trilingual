import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { checkDbTargetOffline, resolveDbTarget, DB_TEST_ENV, DB_TEST_OPT_IN_VALUE } from './support/db-target';
import { STACK_PREFIX, acceptReportedApi, acceptReportedDb, migrationInventory, manifestFile, markerFile, newRunId, newRunMarker, planStack, runtimeDecision, scanMigration, sentinelSql, teardownDecision, type StackPlan } from './support/disposable-stack';

const APP = ['SUPA', 'BASE_'].join(''); // app variable prefix, spelled indirectly so the isolation scan stays strict
let seed = 1; const random = (n: number) => Uint8Array.from({ length: n }, () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff);
const journal = JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json', 'utf8')) as { entries: { idx: number; tag: string }[] };
const base = () => ({ runId: newRunId(random), repoRoot: '/repo', tmpRoot: '/tmp/next-touch-test-stacks', appProjectId: 'appprojectref', ports: { api: 54421, db: 54422, shadow: 54420 }, journal, exists: () => false });
const good = () => { const d = planStack(base()); if (!d.ok) throw new Error(d.reason); return d.value; };
const env = (p: StackPlan) => ({ [DB_TEST_ENV.optIn]: DB_TEST_OPT_IN_VALUE, [DB_TEST_ENV.url]: p.origin, [DB_TEST_ENV.publishableKey]: 'local-publishable-key-for-tests', [DB_TEST_ENV.secretKey]: 'local-secret-key-for-tests' });

describe('disposable local stack planning', () => {
  it('preflight needs Bun, psql, the stack CLI and a Docker daemon on a local socket; remote Docker is refused', () => {
    const ok = { bun: true, psql: true, cli: true, dockerHostEnv: undefined, contextHost: 'unix:///var/run/docker.sock\n', daemon: true };
    const r = (o: object) => { const d = runtimeDecision({ ...ok, ...o }); return d.ok ? 'ok' : d.reason; };
    expect(r({})).toBe('ok'); expect(r({ dockerHostEnv: 'unix:///run/user/1000/docker.sock' })).toBe('ok');
    expect(r({ bun: false })).toBe('Bun not found'); expect(r({ psql: false })).toBe('psql not found'); expect(r({ cli: false })).toBe('local stack CLI not found');
    for (const host of ['tcp://10.0.0.5:2376', 'ssh://user@build.example.invalid', 'tcp://127.0.0.1:2375', 'https://docker.example.invalid', '']) expect(r({ dockerHostEnv: host }), host).toBe('DOCKER_HOST is not a local socket');
    for (const host of ['tcp://10.0.0.5:2376', 'ssh://user@build.example.invalid', 'npipe:////./pipe/docker_engine']) expect(r({ contextHost: host }), host).toBe('the Docker context is remote');
    expect(r({ contextHost: null })).toMatch(/Docker CLI not found/); expect(r({ daemon: false })).toBe('no local Docker daemon is reachable');
  });
  it('the migration count comes from the checkout: journal, files on disk and tracked files must be the same set', () => {
    const files = readdirSync('drizzle/migrations'); const tracked = files.filter(f => f.endsWith('.sql')).map(f => `drizzle/migrations/${f}`);
    expect(migrationInventory({ journal, files, tracked })).toEqual({ ok: true, value: { count: journal.entries.length } });
    expect(journal.entries.length).toBe(files.filter(f => f.endsWith('.sql')).length);
    const reason = (o: object) => { const d = migrationInventory({ journal, files, tracked, ...o }); return d.ok ? 'ok' : d.reason; };
    expect(reason({ files: files.slice(1) })).toMatch(/have no SQL file/); expect(reason({ files: [...files, '9999_extra.sql'] })).toMatch(/not in the migration journal/);
    expect(reason({ tracked: tracked.slice(1) })).toMatch(/not tracked by git/); expect(reason({ journal: { entries: [...journal.entries, journal.entries[0]!] } })).toMatch(/twice/);
  });
  it('the reported database must be the planned loopback one', () => {
    const p = good();
    expect(acceptReportedDb(p, 'postgresql://postgres:local@127.0.0.1:54422/postgres').ok).toBe(true);
    for (const bad of ['postgresql://postgres:local@127.0.0.1:54322/postgres', 'postgresql://postgres:local@localhost:54422/postgres', 'postgresql://postgres:local@db.example.invalid:54422/postgres', 'postgresql://postgres:local@127.0.0.1:54422/other', 'postgresql://postgres:local@127.0.0.1:54422/postgres?host=db.example.invalid', 'http://127.0.0.1:54422/postgres', undefined, 'x']) expect(acceptReportedDb(p, bad).ok, String(bad)).toBe(false);
  });
  it('a plan is a fresh identity, a temporary folder outside the repository and loopback-only endpoints with no external delivery', () => {
    const a = good(); const b = good();
    expect(a.projectId).toMatch(/^ntd-[0-9a-f]{32}$/); expect(a.projectId).not.toBe(b.projectId);
    expect(a.workdir).toBe(`/tmp/next-touch-test-stacks/${a.projectId}`); expect(a.workdir.startsWith('/repo')).toBe(false);
    expect(a.origin).toBe('http://127.0.0.1:54421');
    expect(a.configToml).toContain(`project_id = "${a.projectId}"`); expect(a.configToml).not.toContain('appprojectref');
    expect(a.configToml).not.toMatch(/smtp|https:\/\/|webhook|env\(/i);
    for (const off of ['realtime', 'studio', 'inbucket', 'analytics', 'edge_runtime']) expect(a.configToml).toContain(`[${off}]\nenabled = false`);
    for (const on of ['api', 'auth', 'storage']) expect(a.configToml).toContain(`[${on}]\nenabled = true`);
    expect(a.configToml).toContain('enable_confirmations = false');
  });
  it('uses every repository migration once, in journal order', () => {
    const p = good(); const files = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql'));
    expect(p.migrations).toHaveLength(journal.entries.length); expect(files).toHaveLength(journal.entries.length);
    expect(p.migrations.map(m => m.from.split('/').pop())).toEqual([...journal.entries].sort((x, y) => x.idx - y.idx).map(e => `${e.tag}.sql`));
    const targets = p.migrations.map(m => m.to); expect([...targets].sort()).toEqual(targets); expect(new Set(targets).size).toBe(targets.length);
    expect(targets.every(t => t.startsWith(`${p.workdir}/supabase/migrations/`))).toBe(true);
  });
  it('no repository migration reaches outside the stack, and one that would is flagged', () => {
    for (const f of readdirSync('drizzle/migrations').filter(n => n.endsWith('.sql'))) expect(scanMigration(readFileSync(`drizzle/migrations/${f}`, 'utf8')), f).toEqual([]);
    expect(scanMigration("SELECT net.http_post('https://example.invalid')")).not.toEqual([]);
    expect(scanMigration("SELECT cron.schedule('x','* * * * *','select 1')")).not.toEqual([]);
    expect(scanMigration("INSERT INTO t(url) VALUES ('https://example.invalid/video')")).toEqual([]);
  });
  it('refuses a reused identity, a folder inside the repository, the app identity, bad ports, an existing folder or an existing marker', () => {
    const r = (o: object) => { const d = planStack({ ...base(), ...o }); return d.ok ? 'ok' : d.reason; };
    expect(r({ runId: 'abc' })).toMatch(/run identity/);
    expect(r({ tmpRoot: '/repo/tmp' })).toMatch(/outside the repository/); expect(r({ tmpRoot: 'relative' })).toMatch(/outside the repository/); expect(r({ tmpRoot: '/repo' })).toMatch(/outside the repository/);
    expect(r({ appProjectId: STACK_PREFIX.slice(0, -1) })).toMatch(/matches the app project/);
    expect(r({ ports: { api: 80, db: 54422, shadow: 54420 } })).toMatch(/ports/); expect(r({ ports: { api: 54421, db: 54421, shadow: 54420 } })).toMatch(/ports/);
    expect(r({ journal: { entries: [] } })).toMatch(/journal/); expect(r({ journal: { entries: [{ idx: 0, tag: '../evil' }] } })).toMatch(/journal/);
    expect(r({ exists: (p: string) => p.startsWith('/tmp/') })).toMatch(/already exists/);
    expect(r({ exists: (p: string) => p.endsWith('.next-touch-test-db.local') })).toMatch(/tear that stack down/);
    expect(r({ exists: (p: string) => p.endsWith('.env.local') })).toMatch(/tear that stack down/);
  });
  it('accepts only the planned loopback address from the running stack', () => {
    const p = good();
    expect(acceptReportedApi(p, 'http://127.0.0.1:54421').ok).toBe(true);
    for (const bad of ['http://127.0.0.1:54321', 'http://localhost:54421', 'https://127.0.0.1:54421', 'http://0.0.0.0:54421', 'https://example.invalid', undefined, 'x']) expect(acceptReportedApi(p, bad).ok, String(bad)).toBe(false);
  });
  it('the sentinel is test-only, privileged-read-only and carries a fresh marker; the marker file satisfies the unchanged gate', async () => {
    const p = good(); const marker = newRunMarker(random);
    expect(marker).toMatch(/^[0-9a-f]{64}$/); expect(newRunMarker(random)).not.toBe(marker);
    const sql = sentinelSql(marker); if (!sql.ok) throw new Error(sql.reason);
    expect(sql.value.startsWith('BEGIN;')).toBe(true);
    expect(sql.value.endsWith('COMMIT;')).toBe(true);
    expect(sql.value).toContain("INSERT INTO public.organizations(name) VALUES ('NEXT TOUCH disposable fixture');");
    expect(sql.value).not.toMatch(/ON CONFLICT|INSERT INTO public\.(?:user_roles|account_access|team_memberships)/i);
    expect(sql.value).toContain('ENABLE ROW LEVEL SECURITY'); expect(sql.value).toContain('FROM PUBLIC, anon, authenticated'); expect(sql.value).toContain('GRANT SELECT ON public.next_touch_test_sentinel TO service_role');
    expect(sentinelSql("x'; DROP TABLE t; --").ok).toBe(false);
    expect(readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).some(f => readFileSync(`drizzle/migrations/${f}`, 'utf8').includes('next_touch_test_sentinel'))).toBe(false);
    const file = markerFile(p, marker);
    expect(checkDbTargetOffline({ env: env(p), readMarker: () => file }).ok).toBe(true);
    const fetchOk = vi.fn(async (_url: string) => ({ ok: true, json: async () => [{ run_marker: marker }] }));
    expect((await resolveDbTarget({ env: env(p), readMarker: () => file, fetch: fetchOk })).ok).toBe(true);
    expect(fetchOk).toHaveBeenCalledTimes(1); expect(String(fetchOk.mock.calls[0]?.[0])).toMatch(/^http:\/\/127\.0\.0\.1:54421\//);
  });
  it('refuses, before any network, a missing, remote, ambiguous, app-matching or mismatched target; a sentinel mismatch is refused after the single loopback read', async () => {
    const p = good(); const marker = newRunMarker(random); const file = markerFile(p, marker); const fetch = vi.fn(async () => ({ ok: true, json: async () => [{ run_marker: marker }] }));
    const refuse = async (e: Record<string, string | undefined>, read: () => string | null = () => file) => { const d = await resolveDbTarget({ env: e, readMarker: read, fetch }); return d.ok ? 'ok' : d.reason; };
    expect(await refuse({})).toMatch(/opt-in/);
    expect(await refuse({ ...env(p), [DB_TEST_ENV.optIn]: 'yes' })).toMatch(/opt-in/);
    expect(await refuse({ ...env(p), [DB_TEST_ENV.secretKey]: undefined })).toMatch(/incomplete/);
    expect(await refuse({ ...env(p), [DB_TEST_ENV.url]: 'https://project.example.invalid' })).toMatch(/loopback/);
    expect(await refuse({ ...env(p), [DB_TEST_ENV.url]: 'http://localhost:54421' })).toMatch(/loopback/);
    expect(await refuse({ ...env(p), [DB_TEST_ENV.url]: 'http://127.0.0.1' })).toMatch(/ambiguous/);
    expect(await refuse({ ...env(p), [DB_TEST_ENV.url]: 'http://127.0.0.1:54421/rest' })).toMatch(/ambiguous/);
    expect(await refuse({ ...env(p), [`${APP}URL`]: p.origin })).toMatch(/matches the app/);
    expect(await refuse({ ...env(p), [`${APP}SERVICE_ROLE_KEY`]: 'local-secret-key-for-tests' })).toMatch(/matches the app/);
    expect(await refuse(env(p), () => null)).toMatch(/marker not found/);
    expect(await refuse({ ...env(p), [DB_TEST_ENV.url]: 'http://127.0.0.1:54999' })).toMatch(/does not match/);
    expect(fetch).toHaveBeenCalledTimes(0);
    const other = vi.fn(async () => ({ ok: true, json: async () => [{ run_marker: newRunMarker(random) }] }));
    expect(await resolveDbTarget({ env: env(p), readMarker: () => file, fetch: other })).toEqual({ ok: false, reason: 'database did not prove it is the disposable test database' });
    expect(other).toHaveBeenCalledTimes(1);
  });
  it('teardown touches only a stack whose manifest proves this tooling created it', () => {
    const p = good(); const marker = newRunMarker(random); const mk = markerFile(p, marker); const mf = manifestFile(p, marker);
    const t = (m: string | null, manifest: string | null, root = '/tmp/next-touch-test-stacks') => { const d = teardownDecision({ tmpRoot: root, marker: m, readManifest: path => (path === `${p.workdir}/next-touch-stack.json` ? manifest : null) }); return d.ok ? d.value : d.reason; };
    expect(t(mk, mf)).toEqual({ projectId: p.projectId, workdir: p.workdir, runId: p.runId });
    expect(t(null, mf)).toMatch(/no readable/); expect(t('{', mf)).toMatch(/no readable/);
    expect(t(JSON.stringify({ ...JSON.parse(mk), createdBy: 'someone-else' }), mf)).toMatch(/not written by this tooling/);
    expect(t(JSON.stringify({ ...JSON.parse(mk), runId: '../../etc' }), mf)).toMatch(/not written by this tooling/);
    expect(t(mk, null)).toMatch(/no manifest/); expect(t(mk, mf, '/tmp/elsewhere')).toMatch(/no manifest/);
    expect(t(mk, manifestFile(p, newRunMarker(random)))).toMatch(/does not prove/);
    expect(t(mk, manifestFile({ ...p, projectId: 'hmv-other-project' }, marker))).toMatch(/does not prove/);
    expect(t(mk, manifestFile({ ...p, workdir: '/home/user/project' }, marker))).toMatch(/does not prove/);
  });
  it('the runner script reads no app variable or env file, forwards no key-bearing output, and keeps link, reset and push out', () => {
    const src = readFileSync('scripts/next-touch-test-db.ts', 'utf8') + readFileSync('src/test/support/stack-runner.ts', 'utf8');
    // The only project variable allowed is the outgoing local ID generated by the runner.
    const variable = APP + 'PROJECT_ID';
    const localBinding = 'env: { ' + variable + ': stack.projectId }';
    expect(src).toContain(localBinding);
    const checked = src.replace(localBinding, '').replace('// CLI v2.121 resolves ' + variable + ' before config.toml.', '');
    expect(checked).not.toMatch(new RegExp(`${APP}|VITE_|DATABASE${'_'}URL|\\.env['"\`]|dotenv`));
    expect(src).not.toMatch(/\b(supabase link|db reset|db push|'link'|'reset'|'push')\b/);
    expect(src).not.toMatch(/(log|note)[^\n]{0,80}\$\{(runMarker|anon|service|dbUrl|env)/);
    expect(readFileSync('scripts/next-touch-test-db.ts', 'utf8').match(/spawnSync\(/g)).toHaveLength(2);
    expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\*\.local$/m);
  });
});

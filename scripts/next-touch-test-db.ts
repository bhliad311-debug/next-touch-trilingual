#!/usr/bin/env bun
/**
 * Disposable local test stack for the database suites. Local only: loopback endpoints, a fresh
 * identity per run, a temporary work folder outside the repository, no external delivery.
 * It never reads app credentials, never links or touches another project, and never prints
 * keys or marker values. See docs/next-touch-sprint-09.md.
 *
 *   bun scripts/next-touch-test-db.ts check | setup | verify | test | teardown
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DB_TEST_ENV, DB_TEST_MARKER_FILE, DB_TEST_OPT_IN_VALUE, resolveDbTarget } from '../src/test/support/db-target';
import { STACK_ENV_FILE, acceptReportedApi, manifestFile, markerFile, newRunId, newRunMarker, planStack, runtimeDecision, scanMigration, sentinelSql, teardownDecision, type Journal } from '../src/test/support/disposable-stack';

const repo = path.resolve(import.meta.dirname, '..');
const tmpRoot = path.join(tmpdir(), 'next-touch-test-stacks');
/** Child processes get no app variables: only what a local tool needs to run. */
const cleanEnv = (extra: Record<string, string> = {}) => ({ PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '', ...(process.env['DOCKER_HOST'] ? { DOCKER_HOST: process.env['DOCKER_HOST'] } : {}), ...extra });
const run = (cmd: string, args: string[], opts: { input?: string; env?: Record<string, string>; quiet?: boolean } = {}) => spawnSync(cmd, args, { env: opts.env ?? cleanEnv(), input: opts.input, encoding: 'utf8', stdio: opts.quiet ? ['pipe', 'pipe', 'pipe'] : ['pipe', 'pipe', 'inherit'] });
const has = (cmd: string, args: string[]) => { const r = run(cmd, args, { quiet: true }); return !r.error && r.status === 0; };
const cli = () => (has('supabase', ['--version']) ? 'supabase' : existsSync(path.join(repo, 'node_modules/.bin/supabase')) ? path.join(repo, 'node_modules/.bin/supabase') : null);
const stop = (message: string, code = 1): never => { console.error(message); process.exit(code); };
const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : null);
const markerPath = path.join(repo, DB_TEST_MARKER_FILE); const envPath = path.join(repo, STACK_ENV_FILE);

function runtime() { const bin = cli(); const d = runtimeDecision({ cli: bin !== null, containers: has('docker', ['info']) }); if (!d.ok) stop(`BLOCKED: ${d.reason}. Nothing was created.`, 2); return bin as string; }
function freePort() { const s = Bun.listen({ hostname: '127.0.0.1', port: 0, socket: { data() {} } }); const p = s.port; s.stop(true); return p; }
function testEnv(): Record<string, string> {
  const text = read(envPath); if (text === null) stop('No disposable stack is set up (run setup first).');
  const out: Record<string, string> = {};
  for (const line of (text as string).split('\n')) { const i = line.indexOf('='); if (i > 0) out[line.slice(0, i)] = line.slice(i + 1); }
  return out;
}
async function verify() {
  const d = await resolveDbTarget({ env: testEnv(), readMarker: () => read(markerPath), fetch: (url, init) => fetch(url, init) });
  if (!d.ok) stop(`Not verified: ${d.reason}`);
  console.log('Verified: the target is the disposable local stack created by this tooling.');
}
function teardown() {
  const d = teardownDecision({ tmpRoot, marker: read(markerPath), readManifest: read });
  if (!d.ok) stop(`Teardown refused: ${d.reason}. Nothing was stopped or removed.`);
  else {
    const bin = cli(); if (bin) run(bin, ['stop', '--no-backup', '--workdir', d.value.workdir], { quiet: true });
    rmSync(d.value.workdir, { recursive: true, force: true }); rmSync(markerPath, { force: true }); rmSync(envPath, { force: true });
    console.log('Disposable stack stopped and its files removed.');
  }
}
async function setup() {
  const bin = runtime();
  const journal = JSON.parse(readFileSync(path.join(repo, 'drizzle/migrations/meta/_journal.json'), 'utf8')) as Journal;
  const appId = /project_id\s*=\s*"([^"]+)"/.exec(read(path.join(repo, 'supabase/config.toml')) ?? '')?.[1] ?? null;
  const plan = planStack({ runId: newRunId(randomBytes), repoRoot: repo, tmpRoot, appProjectId: appId, ports: { api: freePort(), db: freePort(), shadow: freePort() }, journal, exists: existsSync });
  if (!plan.ok) return stop(`Setup refused: ${plan.reason}`);
  const p = plan.value;
  for (const m of p.migrations) { const found = scanMigration(readFileSync(m.from, 'utf8')); if (found.length) stop(`Setup refused: ${path.basename(m.from)} would reach outside the stack.`); }
  mkdirSync(path.join(p.workdir, 'supabase/migrations'), { recursive: true });
  writeFileSync(path.join(p.workdir, 'supabase/config.toml'), p.configToml);
  for (const m of p.migrations) copyFileSync(m.from, m.to);
  const runMarker = newRunMarker(randomBytes);
  // From here on the stack is ours: the manifest lets teardown prove it.
  writeFileSync(p.manifestPath, manifestFile(p, runMarker)); writeFileSync(markerPath, markerFile(p, runMarker));
  const fail = (why: string): never => { teardown(); return stop(`Setup failed: ${why}`); };
  if (run(bin, ['start', '--workdir', p.workdir]).status !== 0) fail('the local stack did not start');
  const status = run(bin, ['status', '--workdir', p.workdir, '-o', 'json'], { quiet: true });
  let info: Record<string, unknown> = {}; try { info = JSON.parse(status.stdout) as Record<string, unknown>; } catch { fail('the local stack did not report its state'); }
  const api = acceptReportedApi(p, info['API_URL']); if (!api.ok) fail(api.reason);
  const anon = info['ANON_KEY']; const service = info['SERVICE_ROLE_KEY']; const dbUrl = info['DB_URL'];
  if (typeof anon !== 'string' || typeof service !== 'string' || typeof dbUrl !== 'string' || !/^postgres(ql)?:\/\/[^@]+@127\.0\.0\.1:\d+\//.test(dbUrl)) fail('the local stack did not report loopback credentials');
  const sql = sentinelSql(runMarker); if (!sql.ok) return fail(sql.reason);
  if (run('psql', [dbUrl as string, '-v', 'ON_ERROR_STOP=1', '-q', '-f', '-'], { input: sql.value, quiet: true }).status !== 0) fail('the test sentinel could not be written');
  writeFileSync(envPath, [`${DB_TEST_ENV.optIn}=${DB_TEST_OPT_IN_VALUE}`, `${DB_TEST_ENV.url}=${p.origin}`, `${DB_TEST_ENV.publishableKey}=${anon as string}`, `${DB_TEST_ENV.secretKey}=${service as string}`].join('\n'));
  chmodSync(envPath, 0o600);
  await verify();
}

const command = process.argv[2];
if (command === 'check') { runtime(); console.log('Runtime available: a disposable stack can be created.'); }
else if (command === 'setup') await setup();
else if (command === 'verify') await verify();
else if (command === 'test') { const r = spawnSync('bun', ['run', 'test:db'], { cwd: repo, env: cleanEnv(testEnv()), stdio: 'inherit' }); process.exit(r.status ?? 1); }
else if (command === 'teardown') teardown();
else stop('Usage: bun scripts/next-touch-test-db.ts check | setup | verify | test | teardown');

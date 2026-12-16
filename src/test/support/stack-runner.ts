/**
 * Orchestration of the disposable local stack with every side effect injected, so each failure path is
 * tested offline with fakes. It never reads app variables or a repository env file, never falls back to
 * another stack, and its messages carry no key, marker, address or id.
 */
import { DB_TEST_ENV, DB_TEST_MARKER_FILE, DB_TEST_OPT_IN_VALUE, resolveDbTarget, type DbTargetDeps } from './db-target';
import { STACK_ENV_FILE, acceptReportedApi, acceptReportedDb, bindingsAreLoopback, manifestFile, markerFile, migrationInventory, newRunId, newRunMarker, planStack, runtimeDecision, scanMigration, sentinelSql, teardownDecision, type Journal } from './disposable-stack';
import { DB_BASELINE, baselineSummary, evaluateBaseline, type BaselineReport } from './db-baseline';

export type ExecResult = { status: number | null; stdout: string };
export type RunnerDeps = {
  repo: string; tmpRoot: string; cli: string | null; dockerHostEnv: string | undefined; summaryPath: string | undefined;
  /** Runs a local tool with a minimal environment. `env` adds test-only variables; app variables are never passed. */
  exec: (cmd: string, args: string[], opts?: { input?: string; env?: Record<string, string> }) => ExecResult;
  fs: { exists: (p: string) => boolean; read: (p: string) => string | null; write: (p: string, text: string, mode?: number) => void; append: (p: string, text: string) => void; mkdir: (p: string) => void; copy: (from: string, to: string) => void; remove: (p: string) => void; list: (dir: string) => string[] };
  random: (n: number) => Uint8Array; freePort: () => number; fetch: DbTargetDeps['fetch']; log: (line: string) => void;
};
export type Outcome = { ok: true; note: string } | { ok: false; code: number; note: string };
const fail = (note: string, code = 1): Outcome => ({ ok: false, code, note });
const good = (e: ExecResult) => e.status === 0;
const label = (projectId: string) => `label=com.supabase.cli.project=${projectId}`;
const paths = (d: RunnerDeps) => ({ marker: `${d.repo}/${DB_TEST_MARKER_FILE}`, env: `${d.repo}/${STACK_ENV_FILE}` });

export function preflight(d: RunnerDeps): Outcome {
  const ctx = d.exec('docker', ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}']);
  const r = runtimeDecision({ bun: good(d.exec('bun', ['--version'])), psql: good(d.exec('psql', ['--version'])), cli: d.cli !== null && good(d.exec(d.cli, ['--version'])), dockerHostEnv: d.dockerHostEnv, contextHost: good(ctx) ? ctx.stdout : null, daemon: good(d.exec('docker', ['info', '--format', '{{.ServerVersion}}'])) });
  return r.ok ? { ok: true, note: 'Runtime available: a disposable stack can be created.' } : fail(`BLOCKED: ${r.reason}. Nothing was created.`, 2);
}
function testEnv(d: RunnerDeps): Record<string, string> | null {
  const text = d.fs.read(paths(d).env); if (text === null) return null; const out: Record<string, string> = {};
  for (const line of text.split('\n')) { const i = line.indexOf('='); if (i > 0) out[line.slice(0, i)] = line.slice(i + 1); }
  return out;
}
export async function verify(d: RunnerDeps): Promise<Outcome> {
  const env = testEnv(d); if (!env) return fail('No disposable stack is set up (run setup first).');
  const r = await resolveDbTarget({ env, readMarker: () => d.fs.read(paths(d).marker), fetch: d.fetch });
  return r.ok ? { ok: true, note: 'Verified: the target is the disposable local stack created by this tooling.' } : fail(`Not verified: ${r.reason}`);
}
/**
 * Stops and removes only the stack that the marker and manifest prove this tooling created. If the stop
 * fails or cannot be confirmed, the marker, manifest and work folder are kept so a later teardown can retry.
 */
export function teardown(d: RunnerDeps): Outcome {
  const p = paths(d); const t = teardownDecision({ tmpRoot: d.tmpRoot, marker: d.fs.read(p.marker), readManifest: d.fs.read });
  if (!t.ok) return fail(`Teardown refused: ${t.reason}. Nothing was stopped or removed.`);
  if (d.cli === null) return fail('Teardown incomplete: the stack CLI is unavailable. Recovery files were kept.');
  const stop = d.exec(d.cli, ['stop', '--no-backup', '--workdir', t.value.workdir]);
  const left = d.exec('docker', ['ps', '-a', '-q', '--filter', label(t.value.projectId)]);
  if (!good(stop) || !good(left) || left.stdout.trim() !== '') return fail('Teardown incomplete: the stack stop failed or could not be confirmed. Recovery files were kept; run teardown again.');
  d.fs.remove(t.value.workdir); d.fs.remove(p.marker); d.fs.remove(p.env);
  return { ok: true, note: 'Disposable stack stopped and its files removed.' };
}
export async function setup(d: RunnerDeps): Promise<Outcome> {
  const pre = preflight(d); if (!pre.ok) return pre; const cli = d.cli as string;
  let journal: Journal; try { journal = JSON.parse(d.fs.read(`${d.repo}/drizzle/migrations/meta/_journal.json`) ?? '') as Journal; } catch { return fail('Setup refused: migration journal unreadable.'); }
  const tracked = d.exec('git', ['-C', d.repo, 'ls-files', 'drizzle/migrations']); if (!good(tracked)) return fail('Setup refused: tracked migration files could not be listed.');
  const inventory = migrationInventory({ journal, files: d.fs.list(`${d.repo}/drizzle/migrations`), tracked: tracked.stdout.split('\n').filter(Boolean) }); if (!inventory.ok) return fail(`Setup refused: ${inventory.reason}.`);
  const appId = /project_id\s*=\s*"([^"]+)"/.exec(d.fs.read(`${d.repo}/supabase/config.toml`) ?? '')?.[1] ?? null;
  const plan = planStack({ runId: newRunId(d.random), repoRoot: d.repo, tmpRoot: d.tmpRoot, appProjectId: appId, ports: { api: d.freePort(), db: d.freePort(), shadow: d.freePort() }, journal, exists: d.fs.exists });
  if (!plan.ok) return fail(`Setup refused: ${plan.reason}.`); const p = plan.value;
  for (const m of p.migrations) if (scanMigration(d.fs.read(m.from) ?? '').length) return fail('Setup refused: a migration would reach outside the stack.');
  d.fs.mkdir(`${p.workdir}/supabase/migrations`); d.fs.write(`${p.workdir}/supabase/config.toml`, p.configToml); for (const m of p.migrations) d.fs.copy(m.from, m.to);
  const runMarker = newRunMarker(d.random);
  // From here on the stack is this run's: the manifest lets teardown prove it.
  d.fs.write(p.manifestPath, manifestFile(p, runMarker)); d.fs.write(paths(d).marker, markerFile(p, runMarker));
  const abort = (why: string): Outcome => { const t = teardown(d); return fail(`Setup failed: ${why}. ${t.ok ? 'The partial stack was removed.' : t.note}`, t.ok ? 1 : 3); };
  if (!good(d.exec(cli, ['start', '--workdir', p.workdir]))) return abort('the local stack did not start');
  let info: Record<string, unknown>; try { info = JSON.parse(d.exec(cli, ['status', '--workdir', p.workdir, '-o', 'json']).stdout) as Record<string, unknown>; } catch { return abort('the local stack did not report its state'); }
  const api = acceptReportedApi(p, info['API_URL']); if (!api.ok) return abort(api.reason);
  const dbUrl = info['DB_URL']; const dbOk = acceptReportedDb(p, dbUrl); if (!dbOk.ok) return abort(dbOk.reason);
  const anon = info['ANON_KEY']; const service = info['SERVICE_ROLE_KEY']; if (typeof anon !== 'string' || typeof service !== 'string' || !anon || !service || anon === service) return abort('the local stack did not report its local keys');
  const ports = d.exec('docker', ['ps', '--filter', label(p.projectId), '--format', '{{.Ports}}']); const bound = good(ports) ? bindingsAreLoopback(ports.stdout) : null;
  if (!bound) return abort('the port bindings could not be read'); if (!bound.ok) return abort(bound.reason);
  const sql = sentinelSql(runMarker); if (!sql.ok) return abort(sql.reason);
  if (!good(d.exec('psql', [dbUrl as string, '-v', 'ON_ERROR_STOP=1', '-q', '-f', '-'], { input: sql.value }))) return abort('the test sentinel could not be written');
  d.fs.write(paths(d).env, [`${DB_TEST_ENV.optIn}=${DB_TEST_OPT_IN_VALUE}`, `${DB_TEST_ENV.url}=${p.origin}`, `${DB_TEST_ENV.publishableKey}=${anon}`, `${DB_TEST_ENV.secretKey}=${service}`].join('\n'), 0o600);
  const v = await verify(d); if (!v.ok) return abort('final verification did not pass');
  return { ok: true, note: `Disposable stack ready: ${inventory.value.count} repository migrations applied, test sentinel written (not a migration), ${bound.value.published} service ports bound to loopback only. ${v.note}` };
}
/**
 * Baseline: verify, classify the 13 files with no target, run the unchanged `test:db`, then judge the result
 * against the pinned baseline. Fails for any missing, skipped, uncollected or failed expected case, and for an
 * unsuccessful process or report in either run.
 */
export async function baseline(d: RunnerDeps): Promise<Outcome & { report?: BaselineReport }> {
  const v = await verify(d); if (!v.ok) return v;
  const env = testEnv(d) as Record<string, string>; const t = teardownDecision({ tmpRoot: d.tmpRoot, marker: d.fs.read(paths(d).marker), readManifest: d.fs.read }); if (!t.ok) return fail(`Baseline refused: ${t.reason}.`);
  const out = { offline: `${t.value.workdir}/baseline-offline.json`, db: `${t.value.workdir}/baseline-db.json` }; d.fs.remove(out.offline); d.fs.remove(out.db);
  const json = (p: string): unknown => { try { return JSON.parse(d.fs.read(p) ?? '') as unknown; } catch { return null; } };
  // Both exit statuses are evidence: an unsuccessful or unfinished process fails the baseline even if every reported row passed.
  const classify = d.exec('bun', ['run', 'test', ...Object.keys(DB_BASELINE).map(f => `src/test/${f}`), '--reporter=json', `--outputFile=${out.offline}`]);
  const dbRun = d.exec('bun', ['run', 'test:db', '--reporter=default', '--reporter=json', `--outputFile=${out.db}`], { env });
  const report = evaluateBaseline(json(out.offline), json(out.db), { offline: classify.status, db: dbRun.status });
  const revision = d.exec('git', ['-C', d.repo, 'rev-parse', '--short', 'HEAD']); const tracked = d.exec('git', ['-C', d.repo, 'ls-files', 'drizzle/migrations']);
  const summary = baselineSummary(report, { migrations: tracked.stdout.split('\n').filter(x => x.endsWith('.sql')).length, revision: good(revision) ? revision.stdout.trim() : 'unknown' });
  d.log(summary); if (d.summaryPath) d.fs.append(d.summaryPath, `${summary}\n`);
  return report.ok ? { ok: true, note: 'Baseline PASS: all 87 expected database cases passed.', report } : { ok: false, code: 1, note: `Baseline FAIL: ${report.problems.length} problem(s). See the summary above.`, report };
}

/**
 * Orchestration of the disposable local stack with every side effect injected, so each failure path is
 * tested offline with fakes. It never reads app variables or a repository env file, never falls back to
 * another stack, and its messages carry no key, marker, address or id.
 */
import { baselineJournal } from './baseline-migrations';
import { DB_TEST_ENV, DB_TEST_MARKER_FILE, DB_TEST_OPT_IN_VALUE, resolveDbTarget, type DbTargetDeps } from './db-target';
import { STACK_ENV_FILE, acceptReportedApi, acceptReportedDb, cleanupReceipt, evidenceLine, inspectStack, receiptDecision, remainingOfRun, INSPECT_FORMAT, STACK_CLEANUP_RECEIPT, STACK_STAGE, manifestFile, markerFile, migrationInventory, newRunId, newRunMarker, planStack, runtimeDecision, scanMigration, sentinelSql, teardownDecision, type Journal } from './disposable-stack';
import { DB_ADDITIONS, DB_BASELINE, baselineSummary, evaluateBaseline, type BaselineReport } from './db-baseline';

export type ExecResult = { status: number | null; stdout: string };
export type RunnerDeps = {
  repo: string; tmpRoot: string; cli: string | null; dockerHostEnv: string | undefined; summaryPath: string | undefined;
  /** Runs a local tool with a minimal environment. `env` adds test-only variables; app variables are never passed. */
  exec: (cmd: string, args: string[], opts?: { cwd?: string; input?: string; env?: Record<string, string> }) => ExecResult;
  fs: { exists: (p: string) => boolean; read: (p: string) => string | null; write: (p: string, text: string, mode?: number) => void; append: (p: string, text: string) => void; mkdir: (p: string) => void; copy: (from: string, to: string) => void; remove: (p: string) => void; list: (dir: string) => string[] };
  random: (n: number) => Uint8Array; freePort: () => number; fetch: DbTargetDeps['fetch']; log: (line: string) => void;
};
export type Outcome = { ok: true; note: string } | { ok: false; code: number; note: string };
const fail = (note: string, code = 1): Outcome => ({ ok: false, code, note });
const good = (e: ExecResult) => e.status === 0;
const receiptPath = (d: RunnerDeps) => `${d.tmpRoot.replace(/\/+$/, '')}/${STACK_CLEANUP_RECEIPT}`;
/**
 * Structured local inspection of every container on this daemon, reduced to name, the two stack labels,
 * running state and port bindings. No filter is used, so an identity the daemon holds under another label
 * value cannot hide behind an empty result. Null when either command fails.
 */
function containers(d: RunnerDeps): string | null {
  const ids = d.exec('docker', ['ps', '-a', '-q', '--no-trunc']); if (!good(ids)) return null;
  const list = ids.stdout.split('\n').map(x => x.trim()).filter(Boolean); if (!list.length) return '';
  if (list.some(id => !/^[0-9a-f]{12,64}$/.test(id))) return null;
  const seen = d.exec('docker', ['inspect', '--format', INSPECT_FORMAT, ...list]); return good(seen) ? seen.stdout : null;
}
/** Networks and volumes still named after this run. Null when a listing fails. */
function leftovers(d: RunnerDeps, projectId: string): number | null {
  let n = 0;
  for (const kind of ['network', 'volume']) { const r = d.exec('docker', [kind, 'ls', '--format', '{{.Name}}']); if (!good(r)) return null; n += r.stdout.split('\n').filter(x => x.includes(projectId)).length; }
  return n;
}
const paths = (d: RunnerDeps) => ({ marker: `${d.repo}/${DB_TEST_MARKER_FILE}`, env: `${d.repo}/${STACK_ENV_FILE}` });

// CLI v2.121 resolves SUPABASE_PROJECT_ID before config.toml. Keep both
// the process cwd and the explicit project ID scoped to the generated stack.
// Only a fresh plan or a validated teardown manifest supplies these values.
function stackProcess(stack: { workdir: string; projectId: string }) {
  return { cwd: stack.workdir, env: { SUPABASE_PROJECT_ID: stack.projectId } };
}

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
 * Stops and removes only the stack that the marker and manifest prove this tooling created, then confirms
 * the removal from an unfiltered container report plus the network and volume lists. If the stop fails or
 * removal cannot be confirmed, the marker, manifest and work folder are kept so a later teardown can retry.
 * A repeated teardown succeeds only on this tooling's own receipt of a finished cleanup and a daemon that
 * holds nothing of that run; a missing or foreign marker alone never does.
 */
export function teardown(d: RunnerDeps): Outcome {
  const p = paths(d); const markerText = d.fs.read(p.marker);
  if (markerText === null && !d.fs.exists(p.env)) {
    const done = receiptDecision(d.fs.read(receiptPath(d)));
    if (done.ok) {
      const workdir = `${d.tmpRoot.replace(/\/+$/, '')}/${done.value.projectId}`; const seen = containers(d); const left = seen === null ? null : remainingOfRun(seen, done.value.projectId, workdir); const other = leftovers(d, done.value.projectId);
      if (!d.fs.exists(workdir) && left !== null && left.mine === 0 && other === 0) return { ok: true, note: 'Already cleaned up: this run removed its disposable stack earlier and nothing of it remains.' };
      return fail('Teardown refused: an earlier cleanup is recorded but its result could not be confirmed again. Nothing was stopped or removed.');
    }
  }
  const t = teardownDecision({ tmpRoot: d.tmpRoot, marker: markerText, readManifest: d.fs.read });
  if (!t.ok) return fail(`Teardown refused: ${t.reason}. Nothing was stopped or removed.`);
  if (d.cli === null) return fail('Teardown incomplete: the stack CLI is unavailable. Recovery files were kept.');
  const stage = d.fs.read(`${t.value.workdir}/${STACK_STAGE}`);
  const stop = d.exec(d.cli, ['stop', '--no-backup', '--workdir', t.value.workdir], stackProcess(t.value));
  const seen = containers(d); const left = seen === null ? null : remainingOfRun(seen, t.value.projectId, t.value.workdir); const other = leftovers(d, t.value.projectId);
  // Started but never identified: an empty match proves nothing, so only an entirely empty daemon counts.
  const blind = stage === 'started' && left !== null && left.total > 0;
  d.log(`Stack cleanup: stop ${good(stop) ? 'succeeded' : 'failed'}, containers of this run remaining ${left === null ? 'unknown' : left.mine}, networks and volumes of this run remaining ${other === null ? 'unknown' : other}${blind ? ', services were never identified after start' : ''}.`);
  if (!good(stop) || left === null || left.mine !== 0 || other !== 0 || blind) return fail('Teardown incomplete: the stack stop failed or could not be confirmed. Recovery files were kept; run teardown again.');
  d.fs.remove(t.value.workdir); d.fs.remove(p.marker); d.fs.remove(p.env); d.fs.mkdir(d.tmpRoot); d.fs.write(receiptPath(d), cleanupReceipt(t.value.runId));
  return { ok: true, note: 'Disposable stack stopped, its removal confirmed and its files removed.' };
}
export async function setup(d: RunnerDeps): Promise<Outcome> {
  const pre = preflight(d); if (!pre.ok) return pre; const cli = d.cli as string;
  let journal: Journal; try { journal = JSON.parse(d.fs.read(`${d.repo}/drizzle/migrations/meta/_journal.json`) ?? '') as Journal; } catch { return fail('Setup refused: migration journal unreadable.'); }
  const tracked = d.exec('git', ['-C', d.repo, 'ls-files', 'drizzle/migrations']); if (!good(tracked)) return fail('Setup refused: tracked migration files could not be listed.');
  const inventory = migrationInventory({ journal, files: d.fs.list(`${d.repo}/drizzle/migrations`), tracked: tracked.stdout.split('\n').filter(Boolean) }); if (!inventory.ok) return fail(`Setup refused: ${inventory.reason}.`);
  let originalJournal: Journal;
  try { originalJournal = baselineJournal(journal, p => d.fs.read(d.repo + '/' + p)); }
  catch { return fail('Setup refused: installed migrations do not match the reviewed baseline and bundle chain.'); }
  const appId = /project_id\s*=\s*"([^"]+)"/.exec(d.fs.read(`${d.repo}/supabase/config.toml`) ?? '')?.[1] ?? null;
  const plan = planStack({ runId: newRunId(d.random), repoRoot: d.repo, tmpRoot: d.tmpRoot, appProjectId: appId, ports: { api: d.freePort(), db: d.freePort(), shadow: d.freePort() }, journal: originalJournal, exists: d.fs.exists });
  if (!plan.ok) return fail(`Setup refused: ${plan.reason}.`); const p = plan.value;
  for (const m of p.migrations) if (scanMigration(d.fs.read(m.from) ?? '').length) return fail('Setup refused: a migration would reach outside the stack.');
  d.fs.remove(receiptPath(d));
  d.fs.mkdir(`${p.workdir}/supabase/migrations`); d.fs.write(`${p.workdir}/supabase/config.toml`, p.configToml); for (const m of p.migrations) d.fs.copy(m.from, m.to);
  const runMarker = newRunMarker(d.random);
  // From here on the stack is this run's: the manifest lets teardown prove it.
  d.fs.write(p.manifestPath, manifestFile(p, runMarker)); d.fs.write(paths(d).marker, markerFile(p, runMarker));
  const abort = (why: string): Outcome => { const t = teardown(d); return fail(`Setup failed: ${why}. ${t.ok ? 'The partial stack was removed.' : t.note}`, t.ok ? 1 : 3); };
  d.fs.write(`${p.workdir}/${STACK_STAGE}`, 'started');
  if (!good(d.exec(cli, ['start', '--workdir', p.workdir], stackProcess(p)))) return abort('the local stack did not start');
  let info: Record<string, unknown>; try { info = JSON.parse(d.exec(cli, ['status', '--workdir', p.workdir, '-o', 'json'], stackProcess(p)).stdout) as Record<string, unknown>; } catch { return abort('the local stack did not report its state'); }
  const api = acceptReportedApi(p, info['API_URL']); if (!api.ok) return abort(api.reason);
  const dbUrl = info['DB_URL']; const dbOk = acceptReportedDb(p, dbUrl); if (!dbOk.ok) return abort(dbOk.reason);
  const anon = info['ANON_KEY']; const service = info['SERVICE_ROLE_KEY']; if (typeof anon !== 'string' || typeof service !== 'string' || !anon || !service || anon === service) return abort('the local stack did not report its local keys');
  const seen = containers(d); if (seen === null) { d.log('Stack check (before SQL): the local container report could not be read.'); return abort('the services of this run could not be inspected'); }
  const bound = inspectStack(seen, { projectId: p.projectId, workdir: p.workdir, apiPort: p.apiPort, dbPort: p.dbPort }); d.log(evidenceLine('before SQL', bound));
  if (bound.evidence.matched > 0) d.fs.write(`${p.workdir}/${STACK_STAGE}`, 'observed');
  if (!bound.ok) return abort(`the services of this run were not confirmed (${bound.reason})`);
  const sql = sentinelSql(runMarker); if (!sql.ok) return abort(sql.reason);
  if (!good(d.exec('psql', [dbUrl as string, '-v', 'ON_ERROR_STOP=1', '-q', '-f', '-'], { input: sql.value }))) return abort('the test sentinel could not be written');
  d.fs.write(paths(d).env, [`${DB_TEST_ENV.optIn}=${DB_TEST_OPT_IN_VALUE}`, `${DB_TEST_ENV.url}=${p.origin}`, `${DB_TEST_ENV.publishableKey}=${anon}`, `${DB_TEST_ENV.secretKey}=${service}`].join('\n'), 0o600);
  // NOTIFY is asynchronous. Only retry the explicit missing-table schema cache response.
  let detail = 'before response';
  const v = await verify({ ...d, fetch: async (url, init) => {
    for (let attempt = 0; ; attempt++) {
      detail = 'request failed';
      const response = await d.fetch(url, init);
      const status = 'status' in response ? response.status : undefined;
      detail = typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599
        ? 'HTTP ' + status : response.ok ? 'marker check' : 'HTTP failure';
      if (response.ok || status !== 404) return response;
      const body = await response.json();
      if (!body || typeof body !== 'object' || !('code' in body) || body.code !== 'PGRST205') return response;
      detail = 'HTTP 404 PGRST205';
      if (attempt >= 5) return response;
      await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
    }
  } });
  if (!v.ok) return abort('final verification did not pass (' + detail + ')');
  return { ok: true, note: `Disposable stack ready: ${p.migrations.length} baseline migrations applied (${inventory.value.count} repository migrations verified), test sentinel written (not a migration), ${bound.evidence.matched} services identified, ${bound.evidence.published} published ports all bound to loopback, planned API and database ports confirmed. ${v.note}` };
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
  const classify = d.exec('bun', ['run', 'test', ...[...Object.keys(DB_BASELINE), ...Object.keys(DB_ADDITIONS)].map(f => `src/test/${f}`), '--reporter=json', `--outputFile=${out.offline}`]);
  const dbRun = d.exec('bun', ['run', 'test:db', '--reporter=default', '--reporter=json', `--outputFile=${out.db}`], { env });
  const report = evaluateBaseline(json(out.offline), json(out.db), { offline: classify.status, db: dbRun.status });
  const revision = d.exec('git', ['-C', d.repo, 'rev-parse', '--short', 'HEAD']); const tracked = d.exec('git', ['-C', d.repo, 'ls-files', 'drizzle/migrations']);
  const summary = baselineSummary(report, { migrations: tracked.stdout.split('\n').filter(x => x.endsWith('.sql')).length, revision: good(revision) ? revision.stdout.trim() : 'unknown' });
  d.log(summary); if (d.summaryPath) d.fs.append(d.summaryPath, `${summary}\n`);
  return report.ok ? { ok: true, note: 'Baseline PASS: all 87 expected database cases passed.', report } : { ok: false, code: 1, note: `Baseline FAIL: ${report.problems.length} problem(s). See the summary above.`, report };
}

/** Full bundle rehearsal on the same proven disposable stack, AFTER the unchanged baseline.
 * Re-read CLI state and unfiltered container identities before passing any local SQL credential.
 * The child gets its configuration over stdin; neither its config nor raw errors are logged. */
export async function installedJourney(d: RunnerDeps): Promise<Outcome> {
  const checked = await verify(d); if (!checked.ok) return checked;
  const scope = teardownDecision({tmpRoot:d.tmpRoot, marker:d.fs.read(paths(d).marker), readManifest:d.fs.read});
  if (!scope.ok || !d.cli) return fail('Installed journey refused: stack ownership missing.');
  const env = testEnv(d); if (!env) return fail('Installed journey refused: test configuration missing.');
  const config = d.fs.read(`${scope.value.workdir}/supabase/config.toml`) ?? '';
  const dbPort = Number(/^\[db\]\s*\nport = ([0-9]+)$/m.exec(config)?.[1]);
  if (!Number.isInteger(dbPort) || dbPort < 1024 || dbPort > 65535) return fail('Installed journey refused: planned database port missing.');
  const origin = env[DB_TEST_ENV.url]; if (!origin) return fail('Installed journey refused: origin missing.');
  let info: Record<string,unknown>;
  try {
    const reported=d.exec(d.cli,['status','--workdir',scope.value.workdir,'-o','json'],stackProcess(scope.value));
    if (!good(reported)) return fail('Installed journey refused: stack status failed.');
    info=JSON.parse(reported.stdout) as Record<string,unknown>;
  } catch { return fail('Installed journey refused: unreadable stack status.'); }
  if (!acceptReportedApi({origin},info['API_URL']).ok || !acceptReportedDb({dbPort},info['DB_URL']).ok ||
      info['ANON_KEY']!==env[DB_TEST_ENV.publishableKey] || info['SERVICE_ROLE_KEY']!==env[DB_TEST_ENV.secretKey])
    return fail('Installed journey refused: target changed.');
  const seen=containers(d); if (seen===null) return fail('Installed journey refused: container report missing.');
  const bound=inspectStack(seen,{...scope.value,apiPort:Number(new URL(origin).port),dbPort});
  d.log(evidenceLine('before bundle',bound));
  if (!bound.ok) return fail('Installed journey refused: local services do not match.');
  const r=d.exec('bun',['scripts/next-touch-integration/full-stack.mjs'],{input:JSON.stringify({env,db:info['DB_URL']})});
  // Only allow the intentionally sanitized result line out of the child.
  const lines=r.stdout.split('\n').filter(x=>/^FULL STACK: (PASS|FAIL) [a-zA-Z0-9 ;:=()._-]+$/.test(x));
  for (const line of lines) d.log(line);
  if(d.summaryPath) d.fs.append(d.summaryPath,lines.join('\n')+'\n');
  return good(r) && lines.some(x=>x.startsWith('FULL STACK: PASS ')) ? {ok:true,note:'Installed bundle journey PASS on disposable Auth, REST, Storage and PostgreSQL.'} : fail('Installed bundle journey FAIL; see sanitized step summary.');
}

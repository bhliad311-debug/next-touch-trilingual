import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DB_BASELINE, DB_BASELINE_TOTAL, baselineSummary, evaluateBaseline, sanitize, type VitestJson } from './support/db-baseline';
import { baseline, preflight, setup, teardown, verify, type ExecResult, type RunnerDeps } from './support/stack-runner';

// OFFLINE ORCHESTRATION TESTS: fake processes, fake files, fake loopback read. No container, database or network is used.
const REPO = '/repo'; const TMP = '/tmp/next-touch-test-stacks'; const ANON = 'fake-local-anon-key-000000000000000000000000'; const SERVICE = 'fake-local-service-key-11111111111111111111111';
const journalText = readFileSync('drizzle/migrations/meta/_journal.json', 'utf8'); const sqlFiles = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql'));
const suites = Object.entries(DB_BASELINE);
const results = (mode: 'offline' | 'db', tweak: (suite: string, name: string, status: string) => string | null = (_s, _n, st) => st): VitestJson => ({ success: true, numFailedTestSuites: 0, testResults: suites.map(([suite, n]) => ({ name: `/somewhere/src/test/${suite}`, status: 'passed', assertionResults: [...Array.from({ length: n }, (_, i) => ({ fullName: `${suite} database case ${i + 1}`, status: mode === 'offline' ? 'skipped' : 'passed' })), { fullName: `${suite} pure rule`, status: 'passed' }].flatMap(a => { const st = mode === 'db' ? tweak(suite, a.fullName, a.status) : a.status; return st === null ? [] : [{ ...a, status: st }]; }) })) });
const RAN = { offline: 0, db: 0 }; const ev = (o: unknown, d: unknown, exits: { offline: number | null; db: number | null } = RAN) => evaluateBaseline(o, d, exits);
type Step = (cmd: string, args: string[], input?: string) => ExecResult | undefined;
function world(over: { step?: Step; dockerHost?: string; cli?: string | null; markerFromDb?: (written: string) => string; dbJson?: unknown; offlineJson?: unknown; dbExit?: number | null; offlineExit?: number | null; files?: Record<string, string>; listed?: string[] } = {}) {
  const files = new Map<string, string>([[`${REPO}/drizzle/migrations/meta/_journal.json`, journalText], [`${REPO}/supabase/config.toml`, 'project_id = "appprojectref"'], ...sqlFiles.map(f => [`${REPO}/drizzle/migrations/${f}`, 'SELECT 1;'] as [string, string]), ...Object.entries(over.files ?? {})]);
  const calls: { cmd: string; args: string[]; env?: Record<string, string> }[] = []; const logs: string[] = []; const modes = new Map<string, number>(); let written = ''; let port = 54420; let seed = 7;
  const d: RunnerDeps = {
    repo: REPO, tmpRoot: TMP, cli: over.cli === undefined ? 'supabase' : over.cli, dockerHostEnv: over.dockerHost, summaryPath: '/gh/summary.md', log: l => logs.push(l), freePort: () => ++port,
    random: n => Uint8Array.from({ length: n }, () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff),
    fetch: async () => ({ ok: true, json: async () => [{ run_marker: (over.markerFromDb ?? (x => x))(written) }] }),
    fs: { exists: p => files.has(p) || [...files.keys()].some(k => k.startsWith(`${p}/`)), read: p => files.get(p) ?? null, write: (p, t, mode) => { files.set(p, t); if (mode) modes.set(p, mode); }, append: (p, t) => files.set(p, (files.get(p) ?? '') + t), mkdir: () => {}, copy: (a, b) => files.set(b, files.get(a) ?? ''), remove: p => { for (const k of [...files.keys()]) if (k === p || k.startsWith(`${p}/`)) files.delete(k); }, list: () => over.listed ?? [...sqlFiles, 'meta'] },
    exec: (cmd, args, opts) => {
      calls.push({ cmd, args, ...(opts?.env ? { env: opts.env } : {}) });
      const custom = over.step?.(cmd, args, opts?.input); if (custom) return custom;
      const ok = (stdout = ''): ExecResult => ({ status: 0, stdout });
      if (cmd === 'docker' && args[0] === 'context') return ok('unix:///var/run/docker.sock\n');
      if (cmd === 'docker' && args[0] === 'ps' && args.includes('-a')) return ok('');
      if (cmd === 'docker' && args[0] === 'ps') return ok('127.0.0.1:54421->8000/tcp\n127.0.0.1:54422->5432/tcp');
      if (cmd === 'git' && args.includes('ls-files')) return ok(sqlFiles.map(f => `drizzle/migrations/${f}`).join('\n'));
      if (cmd === 'git') return ok('abc1234\n');
      if (cmd === 'supabase' && args[0] === 'status') return ok(JSON.stringify({ API_URL: 'http://127.0.0.1:54421', DB_URL: 'postgresql://postgres:localpw@127.0.0.1:54422/postgres', ANON_KEY: ANON, SERVICE_ROLE_KEY: SERVICE }));
      if (cmd === 'psql' && args[0] !== '--version') { written = /VALUES \('([0-9a-f]{64})'\)/.exec(opts?.input ?? '')?.[1] ?? ''; return ok(); }
      if (cmd === 'bun' && args[1] === 'test') { const out = args.find(a => a.startsWith('--outputFile='))?.slice(13); const j = over.offlineJson === undefined ? results('offline') : over.offlineJson; if (out && j) files.set(out, JSON.stringify(j)); return { status: over.offlineExit === undefined ? 0 : over.offlineExit, stdout: '' }; }
      if (cmd === 'bun' && args[1] === 'test:db') { const out = args.find(a => a.startsWith('--outputFile='))?.slice(13); const j = over.dbJson === undefined ? results('db') : over.dbJson; if (out && j) files.set(out, JSON.stringify(j)); return { status: over.dbExit === undefined ? 0 : over.dbExit, stdout: '' }; }
      return ok();
    },
  };
  const ran = (cmd: string, first?: string) => calls.filter(c => c.cmd === cmd && (first === undefined || c.args[0] === first || c.args.includes(first)));
  const stackFiles = () => [...files.keys()].filter(k => k.startsWith(TMP) || k.endsWith('.local')).sort();
  return { d, files, calls, logs, modes, ran, stackFiles, said: (o: { note: string }) => [o.note, ...logs].join('\n') };
}
const marker = `${REPO}/.next-touch-test-db.local`; const envFile = `${REPO}/.next-touch-test-db.env.local`;

describe('disposable stack orchestration (offline, fake processes)', () => {
  it('preflight refuses before anything is created when a tool is missing or Docker is not a local daemon', () => {
    const cases: [Parameters<typeof world>[0], RegExp][] = [
      [{ step: (c, a) => (c === 'bun' && a[0] === '--version' ? { status: null, stdout: '' } : undefined) }, /Bun not found/], [{ step: (c, a) => (c === 'psql' && a[0] === '--version' ? { status: 127, stdout: '' } : undefined) }, /psql not found/],
      [{ cli: null }, /stack CLI not found/], [{ dockerHost: 'tcp://10.1.2.3:2376' }, /DOCKER_HOST is not a local socket/], [{ step: (c, a) => (c === 'docker' && a[0] === 'context' ? { status: 0, stdout: 'ssh://ci@remote.example.invalid' } : undefined) }, /context is remote/],
      [{ step: (c, a) => (c === 'docker' && a[0] === 'context' ? { status: 1, stdout: '' } : undefined) }, /Docker CLI not found/], [{ step: (c, a) => (c === 'docker' && a[0] === 'info' ? { status: 1, stdout: '' } : undefined) }, /no local Docker daemon/],
    ];
    for (const [over, why] of cases) { const w = world(over); const o = preflight(w.d); expect(o).toMatchObject({ ok: false, code: 2 }); expect(o.note).toMatch(why); expect(o.note).toMatch(/Nothing was created/); expect(w.stackFiles()).toEqual([]); }
  });
  it('setup creates one stack, checks the reported database and bindings before any SQL, writes the sentinel, and verifies; nothing secret is printed', async () => {
    const w = world(); const o = await setup(w.d);
    expect(o).toMatchObject({ ok: true }); expect(o.note).toContain(`${sqlFiles.length} repository migrations applied, test sentinel written (not a migration), 2 service ports bound to loopback only`);
    expect(w.files.has(marker) && w.files.has(envFile)).toBe(true); expect(w.modes.get(envFile)).toBe(0o600);
    const order = w.calls.map(c => `${c.cmd} ${c.args[0]}`); const sql = w.calls.findIndex(c => c.cmd === 'psql' && c.args[0] !== '--version');
    expect(order.indexOf('supabase start')).toBeLessThan(order.indexOf('supabase status')); expect(order.indexOf('supabase status')).toBeLessThan(sql); expect(w.calls.findIndex(c => c.cmd === 'docker' && c.args[0] === 'ps')).toBeLessThan(sql);
    expect(w.calls[sql]?.args[0]).toBe('postgresql://postgres:localpw@127.0.0.1:54422/postgres');
    expect(w.ran('supabase', 'start')[0]?.args).toEqual(['start', '--workdir', expect.stringMatching(/^\/tmp\/next-touch-test-stacks\/nt-disposable-[0-9a-f]{32}$/)]);
    const text = w.said(o); const run = JSON.parse(w.files.get(marker) as string) as { runMarker: string; runId: string };
    for (const secret of [ANON, SERVICE, 'localpw', run.runMarker, run.runId, '54421', '54422']) expect(text).not.toContain(secret);
    expect(w.calls.every(c => !c.env)).toBe(true); expect((await verify(w.d)).ok).toBe(true);
  });
  it.each([
    ['a database on another port', { DB_URL: 'postgresql://postgres:localpw@127.0.0.1:54322/postgres' }], ['a database on another host', { DB_URL: 'postgresql://postgres:localpw@db.example.invalid:54422/postgres' }],
    ['another database name', { DB_URL: 'postgresql://postgres:localpw@127.0.0.1:54422/app' }], ['another API address', { API_URL: 'http://127.0.0.1:54321' }], ['missing keys', { SERVICE_ROLE_KEY: '' }],
  ])('setup aborts on %s before any SQL and removes the partial stack', async (_name, patch) => {
    const w = world({ step: (c, a) => (c === 'supabase' && a[0] === 'status' ? { status: 0, stdout: JSON.stringify({ API_URL: 'http://127.0.0.1:54421', DB_URL: 'postgresql://postgres:localpw@127.0.0.1:54422/postgres', ANON_KEY: ANON, SERVICE_ROLE_KEY: SERVICE, ...patch }) } : undefined) });
    const o = await setup(w.d);
    expect(o).toMatchObject({ ok: false, code: 1 }); expect(o.note).toMatch(/Setup failed: .*The partial stack was removed\./);
    expect(w.calls.filter(c => c.cmd === 'psql' && c.args[0] !== '--version')).toEqual([]); expect(w.ran('supabase', 'stop')).toHaveLength(1); expect(w.stackFiles()).toEqual([]);
  });
  it('setup aborts when a service is published beyond loopback or the bindings cannot be confirmed', async () => {
    for (const ports of ['0.0.0.0:54421->8000/tcp\n127.0.0.1:54422->5432/tcp', '', null]) {
      const w = world({ step: (c, a) => (c === 'docker' && a[0] === 'ps' && !a.includes('-a') ? (ports === null ? { status: 1, stdout: '' } : { status: 0, stdout: ports }) : undefined) }); const o = await setup(w.d);
      expect(o.ok).toBe(false); expect(o.note).toMatch(/beyond loopback|could not confirm|could not be read/); expect(w.calls.filter(c => c.cmd === 'psql' && c.args[0] !== '--version')).toEqual([]); expect(w.stackFiles()).toEqual([]);
    }
  });
  it('setup aborts and cleans up when start, the status report, the sentinel write or the final verification fails', async () => {
    const steps: Step[] = [(c, a) => (c === 'supabase' && a[0] === 'start' ? { status: 1, stdout: '' } : undefined), (c, a) => (c === 'supabase' && a[0] === 'status' ? { status: 0, stdout: 'not json' } : undefined), (c, a) => (c === 'psql' && a[0] !== '--version' ? { status: 3, stdout: '' } : undefined)];
    for (const step of steps) { const w = world({ step }); const o = await setup(w.d); expect(o).toMatchObject({ ok: false, code: 1 }); expect(w.ran('supabase', 'stop')).toHaveLength(1); expect(w.stackFiles()).toEqual([]); }
    const w = world({ markerFromDb: () => 'f'.repeat(64) }); const o = await setup(w.d);
    expect(o).toMatchObject({ ok: false, code: 1 }); expect(o.note).toMatch(/final verification did not pass/); expect(w.stackFiles()).toEqual([]);
  });
  it('when cleanup after a failed setup cannot be confirmed, recovery files are kept and the exit code says so', async () => {
    const w = world({ step: (c, a) => (c === 'supabase' && a[0] === 'start' ? { status: 1, stdout: '' } : c === 'supabase' && a[0] === 'stop' ? { status: 1, stdout: '' } : undefined) }); const o = await setup(w.d);
    expect(o).toMatchObject({ ok: false, code: 3 }); expect(o.note).toMatch(/Recovery files were kept; run teardown again/);
    expect(w.files.has(marker)).toBe(true); expect(w.stackFiles().some(f => f.endsWith('next-touch-stack.json'))).toBe(true);
  });
  it('setup refuses a checkout whose migrations do not match the journal or git, an existing marker, and a failed git listing — before creating anything', async () => {
    for (const over of [{ listed: [...sqlFiles.slice(1), 'meta'] }, { listed: [...sqlFiles, '9999_untracked_extra.sql', 'meta'] }, { step: ((c, a) => (c === 'git' && a.includes('ls-files') ? { status: 0, stdout: sqlFiles.slice(1).map(f => `drizzle/migrations/${f}`).join('\n') } : undefined)) as Step }, { step: ((c, a) => (c === 'git' && a.includes('ls-files') ? { status: 128, stdout: '' } : undefined)) as Step }, { files: { [marker]: '{}' } }]) {
      const w = world(over); const o = await setup(w.d); expect(o.ok, JSON.stringify(Object.keys(over))).toBe(false); expect(o.note).toMatch(/^Setup refused:/); expect(w.ran('supabase', 'start')).toEqual([]); expect(w.stackFiles().filter(f => f.startsWith(TMP))).toEqual([]);
    }
  });
  it('teardown removes files only after the stop is confirmed, keeps them otherwise, and never touches a stack it cannot prove is its own', async () => {
    let leftovers = 'c0ffee\n'; const w = world({ step: (c, a) => (c === 'docker' && a[0] === 'ps' && a.includes('-a') ? { status: 0, stdout: leftovers } : undefined) }); await setup(w.d); const before = w.stackFiles();
    const first = teardown(w.d); expect(first).toMatchObject({ ok: false, code: 1 }); expect(first.note).toMatch(/could not be confirmed/); expect(w.stackFiles()).toEqual(before);
    leftovers = ''; expect(teardown(w.d)).toMatchObject({ ok: true }); expect(w.stackFiles()).toEqual([]);
    const stop = w.ran('supabase', 'stop').at(-1)?.args; expect(stop?.slice(0, 3)).toEqual(['stop', '--no-backup', '--workdir']); expect(w.ran('docker', 'ps').at(-1)?.args.join(' ')).toMatch(/label=com\.supabase\.cli\.project=nt-disposable-[0-9a-f]{32}$/);
    const foreign = world({ files: { [marker]: JSON.stringify({ createdBy: 'someone-else', runId: 'a'.repeat(32) }), [`${TMP}/nt-disposable-${'a'.repeat(32)}/next-touch-stack.json`]: '{}' } }); const o = teardown(foreign.d);
    expect(o.note).toMatch(/Teardown refused.*Nothing was stopped or removed/); expect(foreign.calls).toEqual([]); expect(foreign.files.has(marker)).toBe(true);
    const none = world(); expect(teardown(none.d).ok).toBe(false); expect(none.calls).toEqual([]);
  });
});

describe('database baseline judgement (offline, fake results)', () => {
  it('the pinned baseline is 13 suites and 87 database cases, the same files the database command lists', () => {
    expect(suites).toHaveLength(13); expect(suites.reduce((n, [, c]) => n + c, 0)).toBe(DB_BASELINE_TOTAL); expect(DB_BASELINE_TOTAL).toBe(87);
    const config = readFileSync('vitest.integration.config.ts', 'utf8'); for (const [suite] of suites) expect(config).toContain(`src/test/${suite}`); expect(config.match(/src\/test\/next-touch-[a-z-]+\.test\.ts/g)).toHaveLength(13);
  });
  it('passes only when every expected database case was collected and passed; pure and newly added tests are counted apart', () => {
    const ok = ev(results('offline'), results('db')); expect(ok.ok).toBe(true); expect(ok.totals).toEqual({ expected: 87, passed: 87, failed: 0, skipped: 0, missing: 0, pure: 13, purePassed: 13, added: 0 });
    const added = results('db'); added.testResults?.[0]?.assertionResults?.push({ fullName: 'a brand new case', status: 'passed' }); expect(ev(results('offline'), added)).toMatchObject({ ok: true, totals: { added: 1, passed: 87 } });
  });
  it('fails for a failed, skipped, uncollected or missing expected case, for an uncollected suite, for a changed case count, and for a missing result', () => {
    const bad = (tweak: Parameters<typeof results>[1]) => ev(results('offline'), results('db', tweak));
    const failed = bad((s, n, st) => (s.includes('family') && n.endsWith('case 3') ? 'failed' : st)); expect(failed.ok).toBe(false); expect(failed.totals).toMatchObject({ passed: 86, failed: 1 }); expect(failed.suites.find(s => s.suite.includes('family'))?.firstFailure).toBe('next-touch-family.test.ts database case 3');
    expect(bad((s, n, st) => (s.includes('strength') && n.includes('database') ? 'skipped' : st))).toMatchObject({ ok: false, totals: { skipped: 3, passed: 84 } });
    expect(bad((s, n, st) => (s.includes('owner') && n.endsWith('case 1') ? null : st))).toMatchObject({ ok: false, totals: { missing: 1 } });
    expect(bad((s, _n, st) => (s.includes('media') ? null : st)).problems.join()).toMatch(/media.*not collected/);
    const fewer = results('offline'); fewer.testResults?.[1]?.assertionResults?.shift(); expect(ev(fewer, results('db')).problems.join()).toMatch(/catalog.*5 database cases classified, 6 expected/);
    const noSuite = results('db'); noSuite.testResults?.pop(); expect(ev(results('offline'), noSuite).problems.join()).toMatch(/team-security.*not collected in the database run/);
    expect(ev(results('offline'), null)).toMatchObject({ ok: false, totals: { passed: 0, missing: 87 } }); expect(ev(null, results('db')).ok).toBe(false);
    expect(bad((_s, n, st) => (n.endsWith('pure rule') ? 'failed' : st)).ok).toBe(false);
  });
  it('the summary carries names and counts only, with ids, addresses and long tokens masked', () => {
    expect(sanitize('reads 00000000-0000-4000-8000-000000000003 at http://127.0.0.1:54421/rest with key abcdefghijklmnopqrstuvwxyz0123456789ABCD | `x`')).toBe('reads <id> at <address> with key <redacted>    x ');
    const r = ev(results('offline'), results('db', (s, n, st) => (s.includes('court.') && n.endsWith('case 2') ? 'failed' : st))); const md = baselineSummary(r, { migrations: 27, revision: 'abc1234' });
    expect(md).toContain('## NEXT TOUCH database baseline — FAIL'); expect(md).toContain('| **Total** | **87** | **86** | **1** | **0** | **0** | **13/13** | **0** |'); expect(md).toContain('27 repository migrations applied to a disposable local stack, plus one test-only sentinel that is not a migration');
    expect(md).toContain('- next-touch-court.test.ts: next-touch-court.test.ts database case 2'); expect(md.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| ---') && !l.startsWith('| Suite') && !l.startsWith('| **'))).toHaveLength(13);
  });
  it('the baseline command verifies first, classifies without a target, runs the unchanged database command with only the test variables, writes the summary and fails on any gap', async () => {
    const w = world(); await setup(w.d); w.calls.length = 0; const o = await baseline(w.d);
    expect(o).toMatchObject({ ok: true, note: 'Baseline PASS: all 87 expected database cases passed.' });
    const [classify, db] = w.calls.filter(c => c.cmd === 'bun'); expect(classify?.args.slice(0, 2)).toEqual(['run', 'test']); expect(classify?.env).toBeUndefined(); expect(classify?.args.filter(a => a.startsWith('src/test/'))).toHaveLength(13);
    expect(db?.args.slice(0, 2)).toEqual(['run', 'test:db']); expect(Object.keys(db?.env ?? {}).sort()).toEqual(['NEXT_TOUCH_DB_TESTS', 'NEXT_TOUCH_TEST_DB_PUBLISHABLE_KEY', 'NEXT_TOUCH_TEST_DB_SECRET_KEY', 'NEXT_TOUCH_TEST_DB_URL']);
    for (const c of [classify, db]) expect(c?.args.find(a => a.startsWith('--outputFile='))).toMatch(/^--outputFile=\/tmp\/next-touch-test-stacks\/nt-disposable-/);
    const summary = w.files.get('/gh/summary.md') ?? ''; expect(summary).toContain('database baseline — PASS'); expect(summary).toContain(`${sqlFiles.length} repository migrations`); for (const secret of [ANON, SERVICE, 'localpw', '127.0.0.1']) expect(summary + w.said(o)).not.toContain(secret);
    const gap = world({ dbJson: results('db', (s, n, st) => (s.includes('habits') && n.endsWith('case 1') ? 'skipped' : st)) }); await setup(gap.d); expect(await baseline(gap.d)).toMatchObject({ ok: false, code: 1 });
    const crashed = world({ dbJson: null }); await setup(crashed.d); expect(await baseline(crashed.d)).toMatchObject({ ok: false }); expect(crashed.files.get('/gh/summary.md')).toContain('FAIL');
    const unset = world(); const refused = await baseline(unset.d); expect(refused).toMatchObject({ ok: false }); expect(unset.ran('bun', 'test:db')).toEqual([]);
  });
});

describe('manual workflow file (text checks only; it has never run)', () => {
  const y = readFileSync('.github/workflows/next-touch-db-baseline.yml', 'utf8'); const code = y.split('\n').filter(l => !l.trim().startsWith('#')).join('\n');
  it('can only be started by hand on the default branch, with read-only contents, a time limit and no inputs, secrets, deploys or uploads', () => {
    expect(code).toMatch(/^on:\n {2}workflow_dispatch:\n\npermissions:\n {2}contents: read\n/m);
    expect(code).not.toMatch(/\b(push|pull_request|pull_request_target|schedule|workflow_run|repository_dispatch|workflow_call|inputs):/);
    expect(code).not.toMatch(/secrets\.|GITHUB_TOKEN|id-token|upload-artifact|deploy|publish|supabase (link|db push|db reset)|curl |wget /i);
    expect(code).toContain("if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)");
    expect(code).toMatch(/runs-on: ubuntu-24\.04\n {4}timeout-minutes: 30/); expect(code.match(/^ {2}[a-z_-]+:$/gm)).toEqual(['  workflow_dispatch:', '  baseline:']);
  });
  it('pins every action to a full commit, pins Bun and the CLI, keeps no checkout credentials, installs from the frozen lockfile and always tears down', () => {
    const uses = [...code.matchAll(/uses: (\S+)/g)].map(m => m[1] as string);
    expect(uses).toHaveLength(3); for (const u of uses) expect(u).toMatch(/^[a-z-]+\/[a-z-]+@[0-9a-f]{40}$/);
    expect(code).toContain('persist-credentials: false'); expect(code).toContain('bun-version: "1.4.5"'); expect(code).toContain('version: "2.121.0"'); expect(code).toContain('bun install --frozen-lockfile');
    const runs = [...code.matchAll(/run: (bun run \S+)/g)].map(m => m[1]);
    expect(runs).toEqual(['bun run test:db:check', 'bun run test:db:setup', 'bun run test:db:verify', 'bun run test:db:isolated', 'bun run test:db:teardown']);
    expect(code).toMatch(/if: always\(\)\n {8}run: bun run test:db:teardown/); expect(code).toContain('NEXT_TOUCH_QUIET: "1"'); expect(code).toContain('{"ip":"127.0.0.1"}');
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }; for (const r of runs) expect(pkg.scripts[(r as string).slice(8)]).toBeTruthy();
    expect(pkg.scripts['test:db']).toBe('vitest run --config vitest.integration.config.ts');
  });
});

// SPRINT 11A: the baseline fails closed. Every fixture here is synthetic and contradicts itself on purpose.
describe('baseline fails closed when a process or report is unsuccessful, whatever the assertion rows say', () => {
  const allPassed = (r: ReturnType<typeof ev>) => r.totals.passed === 87 && r.totals.failed === 0 && r.totals.skipped === 0 && r.totals.missing === 0;
  it('87 passed rows with success:false is FAIL in both runs, and the summary says FAIL', () => {
    const dbBad = ev(results('offline'), { ...results('db'), success: false }); expect(allPassed(dbBad)).toBe(true); expect(dbBad.ok).toBe(false); expect(dbBad.problems).toContain('database run reported failure');
    const md = baselineSummary(dbBad, { migrations: 27, revision: 'abc1234' }); expect(md).toContain('database baseline — FAIL'); expect(md).not.toContain('— PASS'); expect(md).toContain('| **Total** | **87** | **87** | **0** | **0** | **0** | **13/13** | **0** |'); expect(md).toContain('database exit 0, report failed');
    const offBad = ev({ ...results('offline'), success: false }, results('db')); expect(allPassed(offBad)).toBe(true); expect(offBad.ok).toBe(false); expect(offBad.problems).toContain('classification run reported failure');
  });
  it('a non-zero or missing exit status of either process is FAIL even with a perfect report', () => {
    for (const exits of [{ offline: 0, db: 1 }, { offline: 1, db: 0 }, { offline: 0, db: null }, { offline: null, db: 0 }]) { const r = ev(results('offline'), results('db'), exits); expect(allPassed(r), JSON.stringify(exits)).toBe(true); expect(r.ok, JSON.stringify(exits)).toBe(false); }
    expect(evaluateBaseline(results('offline'), results('db')).ok).toBe(false);
    expect(ev(results('offline'), results('db'), { offline: 0, db: 1 }).problems).toEqual(['database run process exited unsuccessfully']);
    expect(ev(results('offline'), results('db'), { offline: null, db: 0 }).problems).toEqual(['classification run process did not complete']);
  });
  it('a failed suite or a runtime error is FAIL even when all its assertions passed', () => {
    const suiteFailed = results('db'); suiteFailed.testResults![3]!.status = 'failed'; const a = ev(results('offline'), suiteFailed); expect(allPassed(a)).toBe(true); expect(a.ok).toBe(false); expect(a.problems.join()).toMatch(/database run has 1 failed suite/);
    expect(ev(results('offline'), { ...results('db'), numFailedTestSuites: 2 }).problems.join()).toMatch(/2 failed suite/);
    const rt = ev(results('offline'), { ...results('db'), numRuntimeErrorTestSuites: 1 }); expect(allPassed(rt)).toBe(true); expect(rt.ok).toBe(false); expect(rt.problems).toContain('database run had runtime errors');
  });
  it('a malformed or missing report is FAIL and is never counted', () => {
    const noSuccess: Record<string, unknown> = { ...results('db') }; delete noSuccess['success'];
    for (const broken of [noSuccess, { success: true, testResults: 'none' }, { success: true }, 'text', 7, [], { success: true, testResults: [{ name: 'x', assertionResults: [{ fullName: 'only a title' }] }] }, { success: 'true', testResults: [] }]) { const r = ev(results('offline'), broken); expect(r.ok).toBe(false); expect(r.process.db.report).toBe('malformed'); expect(r.totals.passed).toBe(0); }
    expect(ev(results('offline'), null).process.db.report).toBe('missing'); expect(ev(undefined, results('db')).process.offline.report).toBe('missing');
  });
  it('a duplicated case or suite is FAIL; a duplicate cannot stand in for a missing case', () => {
    const dup = results('db'); const first = dup.testResults![0]!.assertionResults!; first.push({ ...first[0]! }); const r = ev(results('offline'), dup); expect(r.ok).toBe(false); expect(r.problems.join()).toMatch(/account-security.*duplicate case title in the database run/);
    const twice = results('db'); twice.testResults!.push({ ...twice.testResults![0]! }); expect(ev(results('offline'), twice).problems).toContain('database run lists a suite more than once');
    const offDup = results('offline'); const o = offDup.testResults![2]!.assertionResults!; o.push({ ...o[0]! }); expect(ev(offDup, results('db')).ok).toBe(false);
  });
  it('ordinary classification skips and a healthy database run still pass, with pure and added tests counted apart', () => {
    const r = ev(results('offline'), results('db')); expect(r.ok).toBe(true); expect(r.problems).toEqual([]); expect(r.process).toEqual({ offline: { exit: 0, report: 'ok' }, db: { exit: 0, report: 'ok' } });
    expect(Object.keys(DB_BASELINE)).toHaveLength(13); expect(DB_BASELINE_TOTAL).toBe(87); expect(r.totals).toMatchObject({ expected: 87, passed: 87, pure: 13, purePassed: 13, added: 0 });
    expect(baselineSummary(r, { migrations: 27, revision: 'abc1234' })).toContain('database baseline — PASS');
  });
  it('the baseline command reports FAIL, with a complete summary, when either process fails although all 87 rows passed', async () => {
    for (const over of [{ dbExit: 1 }, { dbExit: null }, { offlineExit: 1 }, { dbJson: { ...results('db'), success: false } }, { offlineJson: { ...results('offline'), success: false } }]) {
      const w = world(over); await setup(w.d); const o = await baseline(w.d); expect(o.ok, JSON.stringify(Object.keys(over))).toBe(false); expect(o.note).toMatch(/^Baseline FAIL/);
      const summary = w.files.get('/gh/summary.md') ?? ''; expect(summary).toContain('database baseline — FAIL'); expect(summary).not.toContain('— PASS'); expect(summary).toContain('| **Total** | **87** | **87** |');
      for (const secret of [ANON, SERVICE, 'localpw', '127.0.0.1']) expect(summary + w.said(o)).not.toContain(secret);
    }
  });
});

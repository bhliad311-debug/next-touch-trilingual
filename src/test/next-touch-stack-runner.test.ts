import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DB_ADDITIONS, DB_ADDITIONS_TOTAL, DB_BASELINE, DB_BASELINE_TOTAL, baselineSummary, evaluateBaseline, sanitize, type VitestJson } from './support/db-baseline';
import { baseline, installedJourney, preflight, setup, teardown, verify, type ExecResult, type RunnerDeps } from './support/stack-runner';

// OFFLINE ORCHESTRATION TESTS: fake processes, fake files, fake loopback read. No container, database or network is used.
const REPO = '/repo'; const TMP = '/tmp/next-touch-test-stacks'; const ANON = 'fake-local-anon-key-000000000000000000000000'; const SERVICE = 'fake-local-service-key-11111111111111111111111';
const journalText = readFileSync('drizzle/migrations/meta/_journal.json', 'utf8'); const sqlFiles = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql'));
const suites = Object.entries(DB_BASELINE);
const results = (mode: 'offline' | 'db', tweak: (suite: string, name: string, status: string) => string | null = (_s, _n, st) => st): VitestJson => ({ success: true, numFailedTestSuites: 0, testResults: [...suites, ...Object.entries(DB_ADDITIONS)].map(([suite, n]) => ({ name: `/somewhere/src/test/${suite}`, status: 'passed', assertionResults: [...Array.from({ length: n }, (_, i) => ({ fullName: `${suite} database case ${i + 1}`, status: mode === 'offline' ? 'skipped' : 'passed' })), { fullName: `${suite} pure rule`, status: 'passed' }].flatMap(a => { const st = mode === 'db' ? tweak(suite, a.fullName, a.status) : a.status; return st === null ? [] : [{ ...a, status: st }]; }) })) });
const RAN = { offline: 0, db: 0 }; const ev = (o: unknown, d: unknown, exits: { offline: number | null; db: number | null } = RAN) => evaluateBaseline(o, d, exits);
type Box = { name: string; project?: string; workdir?: string; running?: boolean; ports?: Record<string, { HostIp: string; HostPort: string }[] | null> | null };
const lo = (port: number) => [{ HostIp: '127.0.0.1', HostPort: String(port) }];
/** What the pinned CLI is expected to leave on the daemon for a run: five services, the gateway and database published on loopback. */
const stackOf = (id: string, workdir: string, patch: (svc: string, b: Box) => Box | null = (_s, b) => b): Box[] => ['db', 'kong', 'auth', 'rest', 'storage', 'pg_meta'].flatMap(svc => { const b = patch(svc, { name: `/supabase_${svc}_${id}`, project: id, workdir, running: true, ports: svc === 'db' ? { '5432/tcp': lo(54422) } : svc === 'kong' ? { '8000/tcp': lo(54421), '8443/tcp': null } : { '3000/tcp': null } }); return b ? [b] : []; });
const line = (b: Box) => JSON.stringify({ name: b.name, project: b.project ?? '', workdir: b.workdir ?? '', running: b.running ?? true, ports: b.ports ?? {} });
type Step = (cmd: string, args: string[], input?: string) => ExecResult | undefined;
function world(over: { step?: Step; dockerHost?: string; cli?: string | null; markerFromDb?: (written: string) => string; dbJson?: unknown; offlineJson?: unknown; dbExit?: number | null; offlineExit?: number | null; containers?: (id: string, workdir: string) => Box[]; stopLeaves?: () => boolean; extra?: Box[]; files?: Record<string, string>; listed?: string[] } = {}) {
  const files = new Map<string, string>([[`${REPO}/drizzle/migrations/meta/_journal.json`, journalText], [`${REPO}/supabase/config.toml`, 'project_id = "appprojectref"'], ...sqlFiles.map(f => [`${REPO}/drizzle/migrations/${f}`, 'SELECT 1;'] as [string, string]), ...sqlFiles.filter(f => Number(f.slice(0,4)) >= 32).map(f => [`${REPO}/docs/install/stage-16b/${f}`, 'SELECT 1;'] as [string,string]), [`${REPO}/docs/install/stage-16b/MANIFEST.json`, readFileSync('docs/install/stage-16b/MANIFEST.json','utf8')], ...Object.entries(over.files ?? {})]);
  const calls: { cmd: string; args: string[]; cwd?: string; env?: Record<string, string> }[] = []; const logs: string[] = []; const modes = new Map<string, number>(); let written = ''; let port = 54420; let seed = 7; let up: { id: string; workdir: string } | null = null;
  const boxes = (): Box[] => [...(over.extra ?? []), ...(up ? (over.containers ?? stackOf)(up.id, up.workdir) : [])];
  const d: RunnerDeps = {
    repo: REPO, tmpRoot: TMP, cli: over.cli === undefined ? 'supabase' : over.cli, dockerHostEnv: over.dockerHost, summaryPath: '/gh/summary.md', log: l => logs.push(l), freePort: () => ++port,
    random: n => Uint8Array.from({ length: n }, () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff),
    fetch: async () => ({ ok: true, json: async () => [{ run_marker: (over.markerFromDb ?? (x => x))(written) }] }),
    fs: { exists: p => files.has(p) || [...files.keys()].some(k => k.startsWith(`${p}/`)), read: p => files.get(p) ?? null, write: (p, t, mode) => { files.set(p, t); if (mode) modes.set(p, mode); }, append: (p, t) => files.set(p, (files.get(p) ?? '') + t), mkdir: () => {}, copy: (a, b) => files.set(b, files.get(a) ?? ''), remove: p => { for (const k of [...files.keys()]) if (k === p || k.startsWith(`${p}/`)) files.delete(k); }, list: () => over.listed ?? [...sqlFiles, 'meta'] },
    exec: (cmd, args, opts) => {
      calls.push({ cmd, args, ...(opts?.cwd ? { cwd: opts.cwd } : {}), ...(opts?.env ? { env: opts.env } : {}) });
      const custom = over.step?.(cmd, args, opts?.input); if (custom) return custom;
      const ok = (stdout = ''): ExecResult => ({ status: 0, stdout });
      if (cmd === 'docker' && args[0] === 'context') return ok('unix:///var/run/docker.sock\n');
      if (cmd === 'supabase' && args[0] === 'start') { const workdir = args[2] as string; up = { id: workdir.split('/').pop() as string, workdir }; return ok(); }
      if (cmd === 'supabase' && args[0] === 'stop') { if (!over.stopLeaves?.()) up = null; return ok(); }
      if (cmd === 'docker' && args[0] === 'ps') return ok(boxes().map((_b, i) => `${String(i).padStart(2, '0')}${'ab'.repeat(31)}`).join('\n'));
      if (cmd === 'docker' && args[0] === 'inspect') return ok(boxes().map(line).join('\n'));
      if (cmd === 'docker' && (args[0] === 'network' || args[0] === 'volume')) return ok(up && over.stopLeaves?.() === undefined ? '' : up ? `supabase_network_${up.id}` : 'bridge\nhost');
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
  const stackFiles = () => [...files.keys()].filter(k => (k.startsWith(TMP) || k.endsWith('.local')) && !k.endsWith('next-touch-last-cleanup.json')).sort();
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
    expect(o).toMatchObject({ ok: true }); expect(o.note).toContain(`${Math.min(32, sqlFiles.length)} baseline migrations applied (${sqlFiles.length} repository migrations verified), test sentinel written (not a migration), 6 services identified, 2 published ports all bound to loopback, planned API and database ports confirmed`);
    expect(w.files.has(marker) && w.files.has(envFile)).toBe(true); expect(w.modes.get(envFile)).toBe(0o600);
    const order = w.calls.map(c => `${c.cmd} ${c.args[0]}`); const sql = w.calls.findIndex(c => c.cmd === 'psql' && c.args[0] !== '--version');
    expect(order.indexOf('supabase start')).toBeLessThan(order.indexOf('supabase status')); expect(order.indexOf('supabase status')).toBeLessThan(sql); expect(w.calls.findIndex(c => c.cmd === 'docker' && c.args[0] === 'ps')).toBeLessThan(sql);
    expect(w.calls[sql]?.args[0]).toBe('postgresql://postgres:localpw@127.0.0.1:54422/postgres');
    expect(w.ran('supabase', 'start')[0]?.args).toEqual(['start', '--workdir', expect.stringMatching(/^\/tmp\/next-touch-test-stacks\/ntd-[0-9a-f]{32}$/)]);
    const text = w.said(o); const run = JSON.parse(w.files.get(marker) as string) as { runMarker: string; runId: string };
    for (const secret of [ANON, SERVICE, 'localpw', run.runMarker, run.runId, '54421', '54422']) expect(text).not.toContain(secret);
    expect(w.calls.filter(c => c.cmd !== 'supabase').every(c => !c.env && !c.cwd)).toBe(true); expect((await verify(w.d)).ok).toBe(true);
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
  it('pins start, status and stop to the same disposable cwd and generated project ID', async () => {
    const w = world();
    expect((await setup(w.d)).ok).toBe(true);
    expect(teardown(w.d).ok).toBe(true);
    const workdir = w.ran('supabase', 'start')[0]?.args[2] as string;
    const project = workdir.split('/').pop();
    expect(project).toMatch(/^ntd-[a-f0-9]{32}$/);
    for (const action of ['start', 'status', 'stop']) {
      const calls = w.ran('supabase', action);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.cwd).toBe(workdir);
      expect(calls[0]?.env).toEqual({ SUPABASE_PROJECT_ID: project });
    }
    expect(w.calls.filter(c => c.cmd !== 'supabase').every(c => !c.cwd && !c.env)).toBe(true);
  });
  it('the observed failure: an identity the CLI would cut to 40 characters is refused by the plan, and containers under any other identity are never taken as this run', async () => {
    // Run 49900876989: the label filter returned nothing because the daemon held the services under a shortened identity.
    const w = world({ containers: (id, workdir) => stackOf(id.slice(0, 30), workdir) }); const o = await setup(w.d);
    expect(o).toMatchObject({ ok: false }); expect(o.note).toMatch(/services of this run were not confirmed \(a container claims this run without its exact identity .*name different project, project label shortened, ports not evaluated/);
    expect(w.calls.filter(c => c.cmd === 'psql' && c.args[0] !== '--version')).toEqual([]);
    expect(w.logs.join('\n')).toMatch(/Stack check \(before SQL\): matched services 6, published bindings 0, planned API port confirmed no, planned database port confirmed no/);
    expect(w.ran('docker', 'ps').every(c => !c.args.includes('--filter'))).toBe(true);
    const id = (w.ran('supabase', 'start')[0]?.args[2] as string).split('/').pop() as string; expect(id.length).toBeLessThanOrEqual(40);
  });
  it.each<[string, Parameters<typeof world>[0], RegExp]>([
    ['a missing project label', { containers: (id, wd) => stackOf(id, wd, (s, b) => s === 'db' ? { ...b, project: '' } : b) }, /service db, name exact, project label missing, ports not evaluated/],
    ['a different label on a valid service name', { containers: (id, wd) => stackOf(id, wd, (s, b) => s === 'kong' ? { ...b, project: 'another-project' } : b) }, /service kong, name exact, project label different/],
    ['a malformed service name with a valid label', { containers: (id, wd) => stackOf(id, wd, (s, b) => s === 'auth' ? { ...b, name: b.name + '-extra' } : b) }, /service auth, name unexpected suffix, project label exact/],
    ['no container at all', { containers: () => [] }, /no container of this run was found/],
    ['only foreign containers', { containers: () => [{ name: '/supabase_db_someone-else', project: 'someone-else', ports: { '5432/tcp': lo(54422) } }] }, /no container of this run was found/],
    ['a wildcard binding', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'kong' ? { ...b, ports: { '8000/tcp': [{ HostIp: '0.0.0.0', HostPort: '54421' }] } } : b)) }, /published on every interface/],
    ['an empty host address', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'auth' ? { ...b, ports: { '9999/tcp': [{ HostIp: '', HostPort: '9999' }] } } : b)) }, /published on every interface/],
    ['a LAN binding', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'db' ? { ...b, ports: { '5432/tcp': [{ HostIp: '192.168.1.5', HostPort: '54422' }] } } : b)) }, /beyond loopback/],
    ['the database on another host port', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'db' ? { ...b, ports: { '5432/tcp': lo(54322) } } : b)) }, /planned database port is not published/],
    ['the API port published by another service', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'kong' ? { ...b, ports: {} } : s === 'rest' ? { ...b, ports: { '3000/tcp': lo(54421) } } : b)) }, /planned API port is not published by the gateway/],
    ['no published binding', { containers: (id, wd) => stackOf(id, wd, (_s, b) => ({ ...b, ports: null })) }, /no published port binding/],
    ['a missing required service', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'storage' ? null : b)) }, /1 required service\(s\) are missing/],
    ['a stopped service', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'auth' ? { ...b, running: false } : b)) }, /not running/],
    ['two containers for one service', { containers: (id, wd) => [...stackOf(id, wd), ...stackOf(id, wd).slice(0, 1)] }, /same service/],
    ['a container recording another folder', { containers: (id, wd) => stackOf(id, wd, (s, b) => (s === 'rest' ? { ...b, workdir: '/home/someone/project' } : b)) }, /another work folder/],
    ['a foreign container wearing this identity in its name', { containers: (id, wd) => [...stackOf(id, wd), { name: `/other_${id}`, project: 'x' }] }, /without its exact identity/],
    ['an unreadable report', { step: (c, a) => (c === 'docker' && a[0] === 'inspect' ? { status: 0, stdout: 'not json' } : undefined) }, /report was unreadable/],
    ['a failed inspection', { step: (c, a) => (c === 'docker' && a[0] === 'inspect' ? { status: 1, stdout: '' } : undefined) }, /could not be inspected/],
  ])('setup aborts before any SQL on %s', async (_name, over, why) => {
    const w = world(over); const o = await setup(w.d);
    expect(o.ok).toBe(false); expect(o.note).toMatch(why); expect(w.calls.filter(c => c.cmd === 'psql' && c.args[0] !== '--version')).toEqual([]);
    const text = w.said(o); for (const secret of [ANON, SERVICE, 'localpw', '54421', '54422', '/tmp/next-touch-test-stacks/ntd-']) expect(text).not.toContain(secret);
  });
  it('foreign containers on the same daemon are ignored for a valid run and never removed', async () => {
    const w = world({ extra: [{ name: '/someone_else_db', project: 'other', ports: { '5432/tcp': [{ HostIp: '0.0.0.0', HostPort: '5432' }] } }] }); expect(await setup(w.d)).toMatchObject({ ok: true });
    expect(teardown(w.d)).toMatchObject({ ok: true }); expect(w.calls.some(c => c.cmd === 'docker' && ['rm', 'stop', 'kill', 'prune', 'system'].includes(c.args[0] as string))).toBe(false);
  });
  it('started but never identified: an empty match is not proof of removal, so recovery files are kept', async () => {
    const w = world({ containers: () => [{ name: '/unrelated', project: 'x' }], stopLeaves: () => true }); const o = await setup(w.d);
    expect(o).toMatchObject({ ok: false, code: 3 }); expect(o.note).toMatch(/Recovery files were kept/); expect(w.files.has(marker)).toBe(true); expect(w.logs.join('\n')).toMatch(/never identified after start/);
  });
  it('a second cleanup succeeds only on this run\'s own receipt and a daemon that holds nothing of it', async () => {
    const w = world(); await setup(w.d); expect(teardown(w.d)).toMatchObject({ ok: true }); const stops = w.ran('supabase', 'stop').length;
    const again = teardown(w.d); expect(again).toMatchObject({ ok: true }); expect(again.note).toMatch(/Already cleaned up/); expect(w.ran('supabase', 'stop')).toHaveLength(stops); expect(w.stackFiles().filter(f => !f.endsWith('next-touch-last-cleanup.json'))).toEqual([]);
    // After a setup that failed and removed its partial stack (the observed step 8 then step 11).
    const f = world({ containers: () => [] }); expect((await setup(f.d)).ok).toBe(false); expect(teardown(f.d)).toMatchObject({ ok: true });
    // A receipt is not enough when the daemon cannot be read, or when it was not written by this tooling.
    const blind = world({ step: (c, a) => (c === 'docker' && a[0] === 'ps' ? { status: 1, stdout: '' } : undefined), files: { [`${TMP}/next-touch-last-cleanup.json`]: JSON.stringify({ createdBy: 'next-touch-disposable-test-db', runId: 'a'.repeat(32), projectId: `ntd-${'a'.repeat(32)}`, cleaned: true }) } });
    expect(teardown(blind.d).ok).toBe(false);
    const forged = world({ files: { [`${TMP}/next-touch-last-cleanup.json`]: JSON.stringify({ createdBy: 'someone-else', runId: 'a'.repeat(32), projectId: `ntd-${'a'.repeat(32)}`, cleaned: true }) } }); const o = teardown(forged.d);
    expect(o.ok).toBe(false); expect(o.note).toMatch(/Teardown refused/); expect(forged.calls).toEqual([]);
    // A new setup discards the old receipt.
    const next = world({ stopLeaves: () => false }); await setup(next.d); teardown(next.d); const old = next.files.get(`${TMP}/next-touch-last-cleanup.json`); expect(old).toBeTruthy(); await setup(next.d); expect(next.files.get(`${TMP}/next-touch-last-cleanup.json`)).not.toBe(old);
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
    let stuck = true; const w = world({ stopLeaves: () => stuck }); await setup(w.d); const before = w.stackFiles();
    const first = teardown(w.d); expect(first).toMatchObject({ ok: false, code: 1 }); expect(first.note).toMatch(/could not be confirmed/); expect(w.stackFiles()).toEqual(before);
    stuck = false; expect(teardown(w.d)).toMatchObject({ ok: true }); expect(w.stackFiles().filter(f => !f.endsWith('next-touch-last-cleanup.json'))).toEqual([]);
    const stop = w.ran('supabase', 'stop').at(-1)?.args; expect(stop?.slice(0, 3)).toEqual(['stop', '--no-backup', '--workdir']);
    const foreign = world({ files: { [marker]: JSON.stringify({ createdBy: 'someone-else', runId: 'a'.repeat(32) }), [`${TMP}/ntd-${'a'.repeat(32)}/next-touch-stack.json`]: '{}' } }); const o = teardown(foreign.d);
    expect(o.note).toMatch(/Teardown refused.*Nothing was stopped or removed/); expect(foreign.calls).toEqual([]); expect(foreign.files.has(marker)).toBe(true);
    const none = world(); expect(teardown(none.d).ok).toBe(false); expect(none.calls).toEqual([]);
  });
});

describe('database baseline judgement (offline, fake results)', () => {
  it('the pinned baseline is 13 suites and 87 database cases, the same files the database command lists', () => {
    expect(suites).toHaveLength(13); expect(suites.reduce((n, [, c]) => n + c, 0)).toBe(DB_BASELINE_TOTAL); expect(DB_BASELINE_TOTAL).toBe(87);
    const config = readFileSync('vitest.integration.config.ts', 'utf8'); for (const [suite] of suites) expect(config).toContain(`src/test/${suite}`); for (const suite of Object.keys(DB_ADDITIONS)) { expect(config).toContain(`src/test/${suite}`); expect(DB_BASELINE[suite]).toBeUndefined(); }
    expect(config.match(/src\/test\/next-touch-[a-z-]+\.test\.ts/g)).toHaveLength(13 + Object.keys(DB_ADDITIONS).length);
  });
  it('database cases added later are required and reported apart, and never count toward or repair the pinned 87', () => {
    expect(Object.values(DB_ADDITIONS).reduce((n, c) => n + c, 0)).toBe(DB_ADDITIONS_TOTAL);
    const ok = ev(results('offline'), results('db')); expect(ok.ok).toBe(true); expect(ok.totals.expected).toBe(87); expect(ok.totals.passed).toBe(87); expect(ok.additions.map(a => [a.suite, a.expected, a.passed])).toEqual([['next-touch-match.test.ts', 10, 10]]);
    const md = baselineSummary(ok, { migrations: 29, revision: 'abc1234' }); expect(md).toContain('| **Total** | **87** | **87** |'); expect(md).toContain('added after the pinned baseline'); expect(md).toContain('| match | 10 | 10 | 0 | 0 | 0 | 1/1 |');
    for (const status of ['failed', 'skipped', null]) { const bad = ev(results('offline'), results('db', (s, n, st) => (s.includes('match') && n.endsWith('case 4') ? status : st))); expect(bad.ok, String(status)).toBe(false); expect(bad.totals.passed).toBe(87); expect(bad.additions[0]?.passed).toBe(9); }
    const gone = results('db'); gone.testResults = (gone.testResults ?? []).filter(r => !r.name.includes('match')); expect(ev(results('offline'), gone).ok).toBe(false);
    const short = ev(results('offline'), results('db', (s, n, st) => (s.includes('court.') && n.endsWith('case 1') ? 'failed' : st))); expect(short).toMatchObject({ ok: false, totals: { passed: 86 } }); expect(short.additions[0]?.passed).toBe(10);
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
    const noSuite = results('db'); noSuite.testResults = (noSuite.testResults ?? []).filter(r => !r.name.includes('team-security')); expect(ev(results('offline'), noSuite).problems.join()).toMatch(/team-security.*not collected in the database run/);
    expect(ev(results('offline'), null)).toMatchObject({ ok: false, totals: { passed: 0, missing: 87 } }); expect(ev(null, results('db')).ok).toBe(false);
    expect(bad((_s, n, st) => (n.endsWith('pure rule') ? 'failed' : st)).ok).toBe(false);
  });
  it('the summary carries names and counts only, with ids, addresses and long tokens masked', () => {
    expect(sanitize('reads 00000000-0000-4000-8000-000000000003 at http://127.0.0.1:54421/rest with key abcdefghijklmnopqrstuvwxyz0123456789ABCD | `x`')).toBe('reads <id> at <address> with key <redacted>    x ');
    const r = ev(results('offline'), results('db', (s, n, st) => (s.includes('court.') && n.endsWith('case 2') ? 'failed' : st))); const md = baselineSummary(r, { migrations: 27, revision: 'abc1234' });
    expect(md).toContain('## NEXT TOUCH database baseline — FAIL'); expect(md).toContain('| **Total** | **87** | **86** | **1** | **0** | **0** | **13/13** | **0** |'); expect(md).toContain('27 repository migrations applied to a disposable local stack, plus one test-only sentinel that is not a migration');
    expect(md).toContain('- next-touch-court.test.ts: next-touch-court.test.ts database case 2'); expect(md.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| ---') && !l.startsWith('| Suite') && !l.startsWith('| **'))).toHaveLength(13 + Object.keys(DB_ADDITIONS).length);
  });
  it('the baseline command verifies first, classifies without a target, runs the unchanged database command with only the test variables, writes the summary and fails on any gap', async () => {
    const w = world(); await setup(w.d); w.calls.length = 0; const o = await baseline(w.d);
    expect(o).toMatchObject({ ok: true, note: 'Baseline PASS: all 87 expected database cases passed.' });
    const [classify, db] = w.calls.filter(c => c.cmd === 'bun'); expect(classify?.args.slice(0, 2)).toEqual(['run', 'test']); expect(classify?.env).toBeUndefined(); expect(classify?.args.filter(a => a.startsWith('src/test/'))).toHaveLength(13 + Object.keys(DB_ADDITIONS).length);
    expect(db?.args.slice(0, 2)).toEqual(['run', 'test:db']); expect(Object.keys(db?.env ?? {}).sort()).toEqual(['NEXT_TOUCH_DB_TESTS', 'NEXT_TOUCH_TEST_DB_PUBLISHABLE_KEY', 'NEXT_TOUCH_TEST_DB_SECRET_KEY', 'NEXT_TOUCH_TEST_DB_URL']);
    for (const c of [classify, db]) expect(c?.args.find(a => a.startsWith('--outputFile='))).toMatch(/^--outputFile=\/tmp\/next-touch-test-stacks\/ntd-/);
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
    expect(code).toMatch(/if: always\(\)\n {8}run: bun run test:db:teardown/); expect(code).toContain('NEXT_TOUCH_QUIET: "1"'); expect(code).toContain('.ip = "127.0.0.1"');
    expect(code).toContain('."default-network-opts".bridge."com.docker.network.bridge.host_binding_ipv4" = "127.0.0.1"');
    expect(code).toContain('sudo dockerd --validate');
    expect(code).toContain('sudo systemctl restart docker');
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


describe('installed bundle target isolation (offline fakes)', () => {
  it('refuses a missing marker before starting any child', async () => {
    const w=world(); expect((await installedJourney(w.d)).ok).toBe(false);
    expect(w.calls.some(c=>c.args.includes('scripts/next-touch-integration/full-stack.mjs'))).toBe(false);
  });
  it('requires positive sanitized child evidence, not merely exit zero', async () => {
    const w=world(); expect((await setup(w.d)).ok).toBe(true);
    expect((await installedJourney(w.d)).ok).toBe(false);
  });
  it('runs only after container identity is confirmed and never puts local keys in command arguments or summary', async () => {
    const w=world({step:(cmd,args,input)=>cmd==='bun'&&args[0]==='scripts/next-touch-integration/full-stack.mjs'?{status:0,stdout:'FULL STACK: PASS checks=1; synthetic-only'}:undefined});
    expect((await setup(w.d)).ok).toBe(true);expect((await installedJourney(w.d)).ok).toBe(true);
    expect(JSON.stringify(w.calls.map(c=>c.args))).not.toContain(SERVICE);
    expect(w.logs.join(' ')).not.toContain(SERVICE);
  });
});

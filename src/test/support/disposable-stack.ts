/**
 * Planning rules for the disposable local test stack. Pure: every input is injected, so the
 * rules are proven offline. The runner in scripts/next-touch-test-db.ts only executes a plan
 * these functions accepted, and tears down only what a manifest proves this tooling created.
 */
import { DB_TEST_MARKER_CREATOR, DB_TEST_MARKER_FILE } from './db-target';

export const STACK_PREFIX = 'nt-disposable-';
export const STACK_ENV_FILE = '.next-touch-test-db.env.local';
export const STACK_MANIFEST = 'next-touch-stack.json';
const RUN_ID = /^[0-9a-f]{32}$/;
const hex = (bytes: Uint8Array) => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
export const newRunId = (random: (n: number) => Uint8Array) => hex(random(16));
export const newRunMarker = (random: (n: number) => Uint8Array) => hex(random(32));

export type Ports = { api: number; db: number; shadow: number };
export type Journal = { entries: { idx: number; tag: string }[] };
export type StackPlan = { runId: string; projectId: string; workdir: string; origin: string; dbPort: number; configToml: string; migrations: { from: string; to: string }[]; manifestPath: string; markerPath: string; envPath: string };
export type Decision<T> = { ok: true; value: T } | { ok: false; reason: string };
const no = (reason: string): Decision<never> => ({ ok: false, reason });

export type Runtime = { bun: boolean; psql: boolean; cli: boolean; dockerHostEnv: string | undefined; contextHost: string | null; daemon: boolean };
const localSocket = (v: string) => /^unix:\/\/\/[^\s]+$/.test(v);
/**
 * Everything setup needs, checked before anything is created. The API suites need Auth, the REST layer and
 * Storage, which the CLI runs in containers on a Docker daemon reached through a local socket only:
 * a remote context or a network DOCKER_HOST is refused.
 */
export function runtimeDecision(r: Runtime): Decision<true> {
  if (!r.bun) return no('Bun not found');
  if (!r.psql) return no('psql not found');
  if (!r.cli) return no('local stack CLI not found');
  if (r.dockerHostEnv !== undefined && !localSocket(r.dockerHostEnv)) return no('DOCKER_HOST is not a local socket');
  if (r.contextHost === null) return no('Docker CLI not found or its context is unreadable');
  if (!localSocket(r.contextHost.trim())) return no('the Docker context is remote');
  if (!r.daemon) return no('no local Docker daemon is reachable');
  return { ok: true, value: true };
}

/** What the checkout really contains: journal entries, SQL files on disk and SQL files tracked by git must be the same set. */
export function migrationInventory(input: { journal: Journal; files: string[]; tracked: string[] }): Decision<{ count: number }> {
  const want = input.journal.entries.map(e => `${e.tag}.sql`).sort(); const have = input.files.filter(f => f.endsWith('.sql')).sort(); const tracked = new Set(input.tracked.map(t => t.split('/').pop() as string));
  if (new Set(want).size !== want.length) return no('migration journal lists a file twice');
  const missing = want.filter(f => !have.includes(f)); const extra = have.filter(f => !want.includes(f)); const untracked = have.filter(f => !tracked.has(f));
  if (missing.length) return no(`${missing.length} journal migration(s) have no SQL file`);
  if (extra.length) return no(`${extra.length} SQL file(s) are not in the migration journal`);
  if (untracked.length) return no(`${untracked.length} migration file(s) are not tracked by git`);
  return { ok: true, value: { count: want.length } };
}

/** Statements that would reach outside the stack. Links stored as lesson data are not calls and are not flagged. */
const EXTERNAL = [/\bpg_net\b/i, /\bnet\.http_/i, /\bcron\.schedule\b/i, /\bdblink\b/i, /\bpostgres_fdw\b/i, /\bCREATE\s+SERVER\b/i, /\bCOPY\b[^;]*\bPROGRAM\b/i, /\bCREATE\s+SUBSCRIPTION\b/i];
export function scanMigration(sql: string): string[] { return EXTERNAL.filter(r => r.test(sql)).map(r => r.source); }

export function planStack(input: { runId: string; repoRoot: string; tmpRoot: string; appProjectId: string | null; ports: Ports; journal: Journal; exists: (path: string) => boolean }): Decision<StackPlan> {
  const { runId, repoRoot, tmpRoot, ports, journal } = input;
  if (!RUN_ID.test(runId)) return no('run identity is not a fresh random value');
  const root = tmpRoot.replace(/\/+$/, ''); const repo = repoRoot.replace(/\/+$/, '');
  if (!root.startsWith('/') || root === repo || root.startsWith(`${repo}/`) || repo.startsWith(`${root}/`) && root === '') return no('work folder must be an absolute path outside the repository');
  const projectId = `${STACK_PREFIX}${runId}`;
  if (input.appProjectId && (projectId === input.appProjectId || projectId.includes(input.appProjectId))) return no('stack identity matches the app project');
  const list = [ports.api, ports.db, ports.shadow];
  if (list.some(p => !Number.isInteger(p) || p < 1024 || p > 65535) || new Set(list).size !== 3) return no('ports are invalid');
  const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);
  if (!entries.length || entries.some(e => !/^[0-9]{4}_[a-z0-9_]+$/.test(e.tag))) return no('migration journal is empty or unreadable');
  const workdir = `${root}/${projectId}`;
  const markerPath = `${repo}/${DB_TEST_MARKER_FILE}`; const envPath = `${repo}/${STACK_ENV_FILE}`;
  if (input.exists(workdir)) return no('work folder already exists');
  if (input.exists(markerPath) || input.exists(envPath)) return no('a disposable stack marker already exists; tear that stack down first');
  const origin = `http://127.0.0.1:${ports.api}`;
  const configToml = [
    `project_id = "${projectId}"`, '',
    '[api]', 'enabled = true', `port = ${ports.api}`, 'schemas = ["public", "graphql_public"]', '',
    '[db]', `port = ${ports.db}`, `shadow_port = ${ports.shadow}`, '',
    '[db.pooler]', 'enabled = false', '',
    '[auth]', 'enabled = true', `site_url = "${origin}"`, 'enable_signup = true', '',
    '[auth.email]', 'enable_signup = true', 'enable_confirmations = false', '',
    '[auth.sms]', 'enable_signup = false', '',
    '[storage]', 'enabled = true', '',
    ...['realtime', 'studio', 'inbucket', 'analytics', 'edge_runtime'].flatMap(s => [`[${s}]`, 'enabled = false', '']),
  ].join('\n');
  // Journal order decides application order; the timestamp prefix only has to sort the same way.
  const migrations = entries.map((e, i) => ({ from: `${repo}/drizzle/migrations/${e.tag}.sql`, to: `${workdir}/supabase/migrations/${String(20000101000000 + i)}_${e.tag.replace(/^[0-9]{4}_/, '')}.sql` }));
  return { ok: true, value: { runId, projectId, workdir, origin, dbPort: ports.db, configToml, migrations, manifestPath: `${workdir}/${STACK_MANIFEST}`, markerPath, envPath } };
}

/** The address the stack reports must be exactly the planned loopback origin. */
export function acceptReportedApi(plan: Pick<StackPlan, 'origin'>, reported: unknown): Decision<true> {
  if (typeof reported !== 'string') return no('stack did not report an address');
  let url: URL; try { url = new URL(reported); } catch { return no('stack reported an unreadable address'); }
  return url.origin === plan.origin ? { ok: true, value: true } : no('stack reported an address other than the planned loopback one');
}

/** The database the stack reports must be exactly the planned one: loopback host, planned port, default database. Checked before any SQL is sent. */
export function acceptReportedDb(plan: Pick<StackPlan, 'dbPort'>, reported: unknown): Decision<true> {
  if (typeof reported !== 'string') return no('stack did not report a database address');
  let url: URL; try { url = new URL(reported); } catch { return no('stack reported an unreadable database address'); }
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || url.hostname !== '127.0.0.1' || url.port !== String(plan.dbPort) || url.pathname !== '/postgres' || url.search || url.hash) return no('stack reported a database other than the planned loopback one');
  return { ok: true, value: true };
}
/** `docker ps --format {{.Ports}}` output for this run's containers: every published port must be bound to loopback, and there must be some. */
export function bindingsAreLoopback(portsOutput: string): Decision<{ published: number }> {
  const bindings = portsOutput.split(/[\n,]/).map(x => x.trim()).filter(x => x.includes('->')).map(x => x.slice(0, x.indexOf('->')));
  if (!bindings.length) return no('could not confirm the port bindings of the disposable services');
  const bad = bindings.filter(b => !/^(127\.0\.0\.1|\[::1\]):\d+(-\d+)?$/.test(b));
  return bad.length ? no(`${bad.length} service port(s) are published beyond loopback`) : { ok: true, value: { published: bindings.length } };
}

const SQL_MARKER = /^[0-9a-f]{64}$/;
/** Test-only sentinel, applied to the disposable stack after its migrations and never part of them. Readable by the privileged test key only. */
export function sentinelSql(runMarker: string): Decision<string> {
  if (!SQL_MARKER.test(runMarker)) return no('run marker is not a fresh random value');
  return { ok: true, value: [
    'CREATE TABLE public.next_touch_test_sentinel(run_marker text PRIMARY KEY);',
    'ALTER TABLE public.next_touch_test_sentinel ENABLE ROW LEVEL SECURITY;',
    'REVOKE ALL ON public.next_touch_test_sentinel FROM PUBLIC, anon, authenticated;',
    'GRANT SELECT ON public.next_touch_test_sentinel TO service_role;',
    `INSERT INTO public.next_touch_test_sentinel(run_marker) VALUES ('${runMarker}');`,
    "NOTIFY pgrst, 'reload schema';",
  ].join('\n') };
}
export const markerFile = (plan: Pick<StackPlan, 'origin' | 'runId'>, runMarker: string) => JSON.stringify({ createdBy: DB_TEST_MARKER_CREATOR, origin: plan.origin, runMarker, runId: plan.runId });
export const manifestFile = (plan: Pick<StackPlan, 'origin' | 'runId' | 'projectId' | 'workdir'>, runMarker: string) => JSON.stringify({ createdBy: DB_TEST_MARKER_CREATOR, origin: plan.origin, runMarker, runId: plan.runId, projectId: plan.projectId, workdir: plan.workdir });

const parse = (text: string | null): Record<string, unknown> | null => { if (text === null) return null; try { const v: unknown = JSON.parse(text); return v && typeof v === 'object' ? (v as Record<string, unknown>) : null; } catch { return null; } };
/**
 * Scoped teardown. Allowed only when the repository marker and the manifest inside the work folder
 * agree on run identity, marker and project, and the folder is the one this tooling names for that run.
 * Anything else is refused and nothing is stopped or removed.
 */
export function teardownDecision(input: { tmpRoot: string; marker: string | null; readManifest: (path: string) => string | null }): Decision<{ projectId: string; workdir: string }> {
  const m = parse(input.marker); if (!m) return no('no readable disposable stack marker');
  const runId = m['runId'];
  if (m['createdBy'] !== DB_TEST_MARKER_CREATOR || typeof runId !== 'string' || !RUN_ID.test(runId)) return no('marker was not written by this tooling');
  const projectId = `${STACK_PREFIX}${runId}`; const workdir = `${input.tmpRoot.replace(/\/+$/, '')}/${projectId}`;
  const f = parse(input.readManifest(`${workdir}/${STACK_MANIFEST}`)); if (!f) return no('work folder has no manifest for this run');
  if (f['createdBy'] !== DB_TEST_MARKER_CREATOR || f['runId'] !== runId || f['projectId'] !== projectId || f['workdir'] !== workdir || f['runMarker'] !== m['runMarker'] || f['origin'] !== m['origin']) return no('manifest does not prove this run created the stack');
  return { ok: true, value: { projectId, workdir } };
}

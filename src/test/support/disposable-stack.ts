/**
 * Planning rules for the disposable local test stack. Pure: every input is injected, so the
 * rules are proven offline. The runner in scripts/next-touch-test-db.ts only executes a plan
 * these functions accepted, and tears down only what a manifest proves this tooling created.
 */
import catalog from '../../lib/next-touch/catalog-seed.json';
import wellness from '../../lib/next-touch/wellness-seed.json';
import { Buffer } from 'node:buffer';
import { DB_TEST_MARKER_CREATOR, DB_TEST_MARKER_FILE } from './db-target';

/**
 * The pinned stack CLI cuts a project identity to 40 characters before it names and labels its containers
 * (confirmed against the installed CLI). A longer identity therefore never matches what Docker holds, so the
 * identity is kept short and a plan that would be cut is refused.
 */
export const STACK_PREFIX = 'ntd-';
export const MAX_PROJECT_ID = 40;
export const STACK_CLEANUP_RECEIPT = 'next-touch-last-cleanup.json';
export const STACK_STAGE = 'next-touch-stage';
export const STACK_ENV_FILE = '.next-touch-test-db.env.local';
export const STACK_MANIFEST = 'next-touch-stack.json';
const RUN_ID = /^[0-9a-f]{32}$/;
const hex = (bytes: Uint8Array) => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
export const newRunId = (random: (n: number) => Uint8Array) => hex(random(16));
export const newRunMarker = (random: (n: number) => Uint8Array) => hex(random(32));

export type Ports = { api: number; db: number; shadow: number };
export type Journal = { entries: { idx: number; tag: string }[] };
export type StackPlan = { runId: string; projectId: string; workdir: string; origin: string; apiPort: number; dbPort: number; configToml: string; migrations: { from: string; to: string }[]; manifestPath: string; markerPath: string; envPath: string };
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
  if (projectId.length > MAX_PROJECT_ID || !/^[a-z0-9][a-z0-9-]*$/.test(projectId)) return no('stack identity would be rewritten by the stack CLI');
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
  return { ok: true, value: { runId, projectId, workdir, origin, apiPort: ports.api, dbPort: ports.db, configToml, migrations, manifestPath: `${workdir}/${STACK_MANIFEST}`, markerPath, envPath } };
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
const parse = (text: string | null): Record<string, unknown> | null => { if (text === null) return null; try { const v: unknown = JSON.parse(text); return v && typeof v === 'object' ? (v as Record<string, unknown>) : null; } catch { return null; } };
/**
 * One line of JSON per container, limited to the fields the checks need. Environment, mounts and commands
 * are never requested, so no local key can reach this process through it.
 */
export const INSPECT_FORMAT = '{"name":{{json .Name}},"project":{{json (index .Config.Labels "com.supabase.cli.project")}},"workdir":{{json (index .Config.Labels "com.supabase.cli.workdir")}},"running":{{json .State.Running}},"ports":{{json .NetworkSettings.Ports}}}';
export const REQUIRED_SERVICES = ['db', 'kong', 'auth', 'rest', 'storage'] as const;
export type StackEvidence = { matched: number; published: number; api: boolean; db: boolean };
export type Inspection = { ok: boolean; reason: string; evidence: StackEvidence };
type Seen = { name: string; project: string; workdir: string; running: boolean; ports: Record<string, { ip: string; port: string }[]> };
const str = (v: unknown) => (typeof v === 'string' ? v : '');
function readInspect(output: string): Seen[] | null {
  const out: Seen[] = [];
  for (const line of output.split('\n').map(l => l.trim()).filter(Boolean)) {
    const o = parse(line); if (!o || typeof o['name'] !== 'string' || typeof o['running'] !== 'boolean') return null;
    const raw = o['ports']; const ports: Seen['ports'] = {};
    if (raw !== null && raw !== undefined) {
      if (typeof raw !== 'object' || Array.isArray(raw)) return null;
      for (const [key, list] of Object.entries(raw as Record<string, unknown>)) {
        if (list === null) continue; if (!Array.isArray(list)) return null;
        const bindings: { ip: string; port: string }[] = [];
        for (const b of list) { if (!b || typeof b !== 'object') return null; const r = b as Record<string, unknown>; if (typeof r['HostIp'] !== 'string' || typeof r['HostPort'] !== 'string') return null; bindings.push({ ip: r['HostIp'], port: r['HostPort'] }); }
        ports[key] = bindings;
      }
    }
    out.push({ name: o['name'].replace(/^\//, ''), project: str(o['project']), workdir: str(o['workdir']), running: o['running'], ports });
  }
  return out;
}
const inFolder = (value: string, folder: string) => value === folder || value.startsWith(`${folder}/`);
/** A container belongs to the run if its label, its name or its recorded folder points at this run's identity. */
const claims = (c: Seen, projectId: string, workdir: string) => c.project === projectId || c.name.includes(projectId) || (c.workdir !== '' && inFolder(c.workdir, workdir));
const LOOPBACK = new Set(['127.0.0.1', '::1']);
/**
 * Positive evidence, from structured local inspection, that the containers of exactly this run are the
 * planned ones: each carries the run's exact identity in its label and name (and its folder, when recorded),
 * every required service is present and running, the database and API are published on exactly the planned
 * host ports, and every published binding is loopback. Anything unknown, empty, foreign, wildcard, missing
 * or ambiguous fails. The result carries counts only.
 */
export function inspectStack(output: string, want: { projectId: string; workdir: string; apiPort: number; dbPort: number }): Inspection {
  const evidence: StackEvidence = { matched: 0, published: 0, api: false, db: false }; const bad = (reason: string): Inspection => ({ ok: false, reason, evidence });
  const all = readInspect(output); if (all === null) return bad('the container report was unreadable');
  const mine = all.filter(c => claims(c, want.projectId, want.workdir)); evidence.matched = mine.length;
  if (!mine.length) return bad('no container of this run was found');
  const services = new Map<string, Seen>();
  for (const c of mine) {
    const svc = new RegExp(`^supabase_([a-z][a-z_]*)_${want.projectId}$`).exec(c.name)?.[1];
    // Never print names, labels or host paths. These categories distinguish
    // a CLI naming change from a missing or mismatched project label.
    if (c.project !== want.projectId || !svc) {
      const label = c.project === want.projectId ? 'exact' : !c.project ? 'missing'
        : want.projectId.startsWith(c.project) ? 'shortened' : 'different';
      const name = svc ? 'exact' : c.name.endsWith('_' + want.projectId) ? 'unexpected service format'
        : c.name.includes(want.projectId) ? 'unexpected suffix' : 'different project';
      const service = REQUIRED_SERVICES.find(key => c.name.startsWith('supabase_' + key + '_')) ?? 'other';
      return bad(`a container claims this run without its exact identity (service ${service}, name ${name}, project label ${label}, ports not evaluated)`);
    }
    if (c.workdir !== '' && !inFolder(c.workdir, want.workdir)) return bad('a container of this run records another work folder');
    if (services.has(svc)) return bad('two containers claim the same service');
    services.set(svc, c);
  }
  const missing = REQUIRED_SERVICES.filter(s => !services.has(s)); if (missing.length) return bad(`${missing.length} required service(s) are missing`);
  if (mine.some(c => !c.running)) return bad('a service of this run is not running');
  const bindings = mine.flatMap(c => Object.values(c.ports).flat()); evidence.published = bindings.length;
  const has = (svc: string, port: number) => Object.values(services.get(svc)?.ports ?? {}).flat().some(b => LOOPBACK.has(b.ip) && b.port === String(port));
  evidence.api = has('kong', want.apiPort); evidence.db = has('db', want.dbPort);
  if (!bindings.length) return bad('no published port binding was reported');
  if (bindings.some(b => b.ip === '' || b.ip === '0.0.0.0' || b.ip === '::')) return bad('a service port is published on every interface');
  if (bindings.some(b => !LOOPBACK.has(b.ip))) return bad('a service port is published beyond loopback');
  if (bindings.some(b => !/^[0-9]{1,5}$/.test(b.port))) return bad('a published port was unreadable');
  if (!evidence.api) return bad('the planned API port is not published by the gateway of this run');
  if (!evidence.db) return bad('the planned database port is not published by the database of this run');
  return { ok: true, reason: 'confirmed', evidence };
}
/** How many containers still point at this run, and how many exist at all. Null when the report cannot be read. */
export function remainingOfRun(output: string, projectId: string, workdir: string): { mine: number; total: number } | null {
  const all = readInspect(output); return all === null ? null : { mine: all.filter(c => claims(c, projectId, workdir)).length, total: all.length };
}
export const evidenceLine = (stage: string, i: Inspection) => `Stack check (${stage}): matched services ${i.evidence.matched}, published bindings ${i.evidence.published}, planned API port confirmed ${i.evidence.api ? 'yes' : 'no'}, planned database port confirmed ${i.evidence.db ? 'yes' : 'no'}, result: ${i.reason}.`;
export const cleanupReceipt = (runId: string) => JSON.stringify({ createdBy: DB_TEST_MARKER_CREATOR, runId, projectId: `${STACK_PREFIX}${runId}`, cleaned: true });
/** A second cleanup is accepted only on this tooling's own receipt for a finished cleanup; a missing marker alone never is. */
export function receiptDecision(text: string | null): Decision<{ projectId: string }> {
  const r = parse(text); const runId = r?.['runId'];
  if (!r || r['createdBy'] !== DB_TEST_MARKER_CREATOR || r['cleaned'] !== true || typeof runId !== 'string' || !RUN_ID.test(runId) || r['projectId'] !== `${STACK_PREFIX}${runId}`) return no('no proof that this tooling already cleaned up');
  return { ok: true, value: { projectId: `${STACK_PREFIX}${runId}` } };
}

// Only hex reaches the SQL literal, including when a draft contains quotes or psql syntax.
const fixtureJson = (rows: unknown[]) =>
  "convert_from(decode('" + Buffer.from(JSON.stringify(rows), 'utf8').toString('hex') + "', 'hex'), 'UTF8')::jsonb";

const SQL_MARKER = /^[0-9a-f]{64}$/;
/** Test-only sentinel, applied to the disposable stack after its migrations and never part of them. Readable by the privileged test key only. */
export function sentinelSql(runMarker: string): Decision<string> {
  if (!SQL_MARKER.test(runMarker)) return no('run marker is not a fresh random value');
  return { ok: true, value: [
    'BEGIN;',
    'CREATE TABLE public.next_touch_test_sentinel(run_marker text PRIMARY KEY);',
    'ALTER TABLE public.next_touch_test_sentinel ENABLE ROW LEVEL SECURITY;',
    'REVOKE ALL ON public.next_touch_test_sentinel FROM PUBLIC, anon, authenticated;',
    'GRANT SELECT ON public.next_touch_test_sentinel TO service_role;',
    `INSERT INTO public.next_touch_test_sentinel(run_marker) VALUES ('${runMarker}');`,
    // owner_create_team expects a singleton provisioned outside migrations.
    // A pre-existing organization is unexpected here: let its unique constraint abort setup.
    "INSERT INTO public.organizations(name) VALUES ('NEXT TOUCH disposable fixture');",
    // Disposable prerequisites only. Leave all reviews, grants and object policies untouched.
    `DO $fixtures$
    DECLARE item jsonb; org uuid; ref uuid;
    BEGIN
      SELECT id INTO STRICT org FROM public.organizations WHERE singleton;
      FOR item IN SELECT value FROM jsonb_array_elements(${fixtureJson(catalog)}) LOOP
        INSERT INTO public.exercises(organization_id, domain)
          VALUES (org, item->>'domain') RETURNING id INTO ref;
        INSERT INTO public.exercise_versions(exercise_id, version, attributes, diagram, texts, sources, rights)
          VALUES (ref, 1, item->'attributes', NULLIF(item->'diagram','null'::jsonb),
                  item->'texts', item->>'sources', item->>'rights');
      END LOOP;
      FOR item IN SELECT value FROM jsonb_array_elements(${fixtureJson(wellness)}) LOOP
        INSERT INTO public.wellness_cards(slug, topic, audience, sort)
          VALUES (item->>'slug', item->>'topic', item->>'audience', (item->>'sort')::integer)
          RETURNING id INTO ref;
        INSERT INTO public.wellness_versions(card_id, version, texts, sources)
          VALUES (ref, 1, item->'texts', 'NEXT TOUCH disposable draft');
      END LOOP;
    END;
    $fixtures$;`,
    "INSERT INTO storage.buckets(id, name, public) VALUES ('private-clips', 'private-clips', false);",
    "NOTIFY pgrst, 'reload schema';",
    'COMMIT;',
  ].join('\n') };
}
export const markerFile = (plan: Pick<StackPlan, 'origin' | 'runId'>, runMarker: string) => JSON.stringify({ createdBy: DB_TEST_MARKER_CREATOR, origin: plan.origin, runMarker, runId: plan.runId });
export const manifestFile = (plan: Pick<StackPlan, 'origin' | 'runId' | 'projectId' | 'workdir'>, runMarker: string) => JSON.stringify({ createdBy: DB_TEST_MARKER_CREATOR, origin: plan.origin, runMarker, runId: plan.runId, projectId: plan.projectId, workdir: plan.workdir });

/**
 * Scoped teardown. Allowed only when the repository marker and the manifest inside the work folder
 * agree on run identity, marker and project, and the folder is the one this tooling names for that run.
 * Anything else is refused and nothing is stopped or removed.
 */
export function teardownDecision(input: { tmpRoot: string; marker: string | null; readManifest: (path: string) => string | null }): Decision<{ projectId: string; workdir: string; runId: string }> {
  const m = parse(input.marker); if (!m) return no('no readable disposable stack marker');
  const runId = m['runId'];
  if (m['createdBy'] !== DB_TEST_MARKER_CREATOR || typeof runId !== 'string' || !RUN_ID.test(runId)) return no('marker was not written by this tooling');
  const projectId = `${STACK_PREFIX}${runId}`; const workdir = `${input.tmpRoot.replace(/\/+$/, '')}/${projectId}`;
  const f = parse(input.readManifest(`${workdir}/${STACK_MANIFEST}`)); if (!f) return no('work folder has no manifest for this run');
  if (f['createdBy'] !== DB_TEST_MARKER_CREATOR || f['runId'] !== runId || f['projectId'] !== projectId || f['workdir'] !== workdir || f['runMarker'] !== m['runMarker'] || f['origin'] !== m['origin']) return no('manifest does not prove this run created the stack');
  return { ok: true, value: { projectId, workdir, runId } };
}

/**
 * Single isolation gate for database tests. Pure: every input is injected, so it can be
 * proven offline. Nothing here reads the app's credentials as a usable target; they are
 * read only to refuse a target that matches them.
 */
export const DB_TEST_ENV = {
  optIn: 'NEXT_TOUCH_DB_TESTS',
  url: 'NEXT_TOUCH_TEST_DB_URL',
  publishableKey: 'NEXT_TOUCH_TEST_DB_PUBLISHABLE_KEY',
  secretKey: 'NEXT_TOUCH_TEST_DB_SECRET_KEY',
} as const;
export const DB_TEST_OPT_IN_VALUE = 'disposable-local';
export const DB_TEST_MARKER_FILE = '.next-touch-test-db.local';
export const DB_TEST_MARKER_CREATOR = 'next-touch-disposable-test-db';
export const DB_TEST_SENTINEL_PATH = '/rest/v1/next_touch_test_sentinel?select=run_marker';
const APP_ENV_NAMES = ['SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PROJECT_ID', 'VITE_SUPABASE_PROJECT_ID', 'SUPABASE_DB_URL', 'DATABASE_URL'] as const;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', '[::1]']);

export type DbTestEnv = Record<string, string | undefined>;
export interface DbTarget { base: string; key: string; admin: string; runMarker: string }
export type DbTargetDecision = { ok: true; target: DbTarget } | { ok: false; reason: string };
export interface DbTargetDeps {
  env: DbTestEnv;
  /** Returns the marker file text, or null when the file does not exist. */
  readMarker: () => string | null;
  fetch: (url: string, init: { headers: Record<string, string>; redirect: 'error' }) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
}
export class DbTargetRefused extends Error {
  constructor(reason: string) { super(`Database tests blocked: ${reason}`); this.name = 'DbTargetRefused'; }
}
const refuse = (reason: string): DbTargetDecision => ({ ok: false, reason });

/** Offline part of the gate: no network, no client. */
export function checkDbTargetOffline(deps: Pick<DbTargetDeps, 'env' | 'readMarker'>): DbTargetDecision {
  const { env } = deps;
  if (env[DB_TEST_ENV.optIn] !== DB_TEST_OPT_IN_VALUE) return refuse(`explicit opt-in missing (${DB_TEST_ENV.optIn})`);
  const rawUrl = env[DB_TEST_ENV.url]; const key = env[DB_TEST_ENV.publishableKey]; const admin = env[DB_TEST_ENV.secretKey];
  if (!rawUrl || !key || !admin) return refuse('test-only configuration incomplete');
  let url: URL;
  try { url = new URL(rawUrl); } catch { return refuse('test target is not a valid address'); }
  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname)) return refuse('test target is not a literal loopback address');
  if (url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) return refuse('test target address is ambiguous');
  if (!url.port) return refuse('test target address is ambiguous');
  const appValues = APP_ENV_NAMES.map(name => env[name]).filter((v): v is string => Boolean(v));
  for (const value of [rawUrl, key, admin]) {
    if (appValues.some(app => app === value || value.includes(app) || app.includes(value))) return refuse('test configuration matches the app configuration');
  }
  const text = deps.readMarker();
  if (text === null) return refuse(`disposable database marker not found (${DB_TEST_MARKER_FILE})`);
  let marker: unknown;
  try { marker = JSON.parse(text); } catch { return refuse('disposable database marker unreadable'); }
  const m = (marker && typeof marker === 'object' ? marker : {}) as Record<string, unknown>;
  const runMarker = m['runMarker'];
  if (m['createdBy'] !== DB_TEST_MARKER_CREATOR || m['origin'] !== url.origin || typeof runMarker !== 'string' || !/^[A-Za-z0-9-]{32,}$/.test(runMarker)) return refuse('disposable database marker does not match the test target');
  return { ok: true, target: { base: url.origin, key, admin, runMarker } };
}

/** Full gate: offline checks first, then one loopback-only read proving the database carries the same marker. */
export async function resolveDbTarget(deps: DbTargetDeps): Promise<DbTargetDecision> {
  const offline = checkDbTargetOffline(deps);
  if (!offline.ok) return offline;
  const { target } = offline;
  try {
    const response = await deps.fetch(target.base + DB_TEST_SENTINEL_PATH, { headers: { apikey: target.admin, Authorization: `Bearer ${target.admin}` }, redirect: 'error' });
    const rows: unknown = response.ok ? await response.json() : null;
    const first = Array.isArray(rows) && rows.length === 1 ? (rows[0] as Record<string, unknown>) : null;
    if (!first || first['run_marker'] !== target.runMarker) return refuse('database did not prove it is the disposable test database');
  } catch { return refuse('disposable test database not reachable'); }
  return offline;
}

/** The only way to build a database test client: the factory runs after the gate passes, never before. */
export async function openDbTarget<T>(deps: DbTargetDeps, factory: (target: DbTarget) => T): Promise<T> {
  const decision = await resolveDbTarget(deps);
  if (!decision.ok) throw new DbTargetRefused(decision.reason);
  return factory(decision.target);
}

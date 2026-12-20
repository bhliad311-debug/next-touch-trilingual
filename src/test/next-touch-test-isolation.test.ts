import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { checkDbTargetOffline, DB_TEST_ENV, DB_TEST_MARKER_CREATOR, DB_TEST_OPT_IN_VALUE, DbTargetRefused, openDbTarget, type DbTargetDeps, type DbTestEnv } from './support/db-target';
import { dbTarget } from './support/db-target-runtime';

// Dummy values only: nothing here names a real project, key or address.
const origin = 'http://127.0.0.1:54999';
const runMarker = 'synthetic-run-marker-0000000000000001';
const goodEnv: DbTestEnv = { [DB_TEST_ENV.optIn]: DB_TEST_OPT_IN_VALUE, [DB_TEST_ENV.url]: origin, [DB_TEST_ENV.publishableKey]: 'dummy-test-publishable', [DB_TEST_ENV.secretKey]: 'dummy-test-secret' };
const goodMarker = JSON.stringify({ createdBy: DB_TEST_MARKER_CREATOR, origin, runMarker });
const appEnv: DbTestEnv = { SUPABASE_URL: 'https://app-project.example.test', SUPABASE_PUBLISHABLE_KEY: 'dummy-app-publishable', SUPABASE_SERVICE_ROLE_KEY: 'dummy-app-secret', SUPABASE_PROJECT_ID: 'app-project' };

function harness(env: DbTestEnv, marker: string | null = goodMarker, sentinel: unknown = [{ run_marker: runMarker }]) {
  const fetch = vi.fn<DbTargetDeps['fetch']>(async () => ({ ok: true, json: async () => sentinel }));
  const readMarker = vi.fn(() => marker);
  const factory = vi.fn((target: { base: string }) => ({ client: target.base }));
  return { fetch, factory, run: () => openDbTarget({ env, readMarker, fetch }, factory) };
}

describe('database test isolation gate', () => {
  it('the default command provides no database target, so database suites cannot start', () => {
    expect(dbTarget()).toEqual({});
  });
  it('blocks network access in the default command', () => {
    expect(() => fetch('http://127.0.0.1:1/')).toThrow(/blocked in offline tests/);
  });

  const refusals: [string, DbTestEnv, string | null][] = [
    ['no configuration at all', {}, goodMarker],
    ['app credentials only, never used as a fallback', appEnv, goodMarker],
    ['configuration without explicit opt-in', { ...goodEnv, [DB_TEST_ENV.optIn]: undefined }, goodMarker],
    ['opt-in with a loose value', { ...goodEnv, [DB_TEST_ENV.optIn]: '1' }, goodMarker],
    ['opt-in without a secret key', { ...goodEnv, [DB_TEST_ENV.secretKey]: undefined }, goodMarker],
    ['remote target', { ...goodEnv, [DB_TEST_ENV.url]: 'https://remote-project.example.test' }, goodMarker],
    ['remote target that only looks local', { ...goodEnv, [DB_TEST_ENV.url]: 'http://127.0.0.1.example.test:54999' }, goodMarker],
    ['named host instead of a literal loopback address', { ...goodEnv, [DB_TEST_ENV.url]: 'http://localhost:54999' }, goodMarker],
    ['address with embedded credentials', { ...goodEnv, [DB_TEST_ENV.url]: 'http://user:pass@127.0.0.1:54999' }, goodMarker],
    ['address with a path', { ...goodEnv, [DB_TEST_ENV.url]: origin + '/rest/v1' }, goodMarker],
    ['address without a port', { ...goodEnv, [DB_TEST_ENV.url]: 'http://127.0.0.1' }, goodMarker],
    ['unparseable address', { ...goodEnv, [DB_TEST_ENV.url]: 'not a url' }, goodMarker],
    ['test address equal to the app address', { ...goodEnv, SUPABASE_URL: origin }, goodMarker],
    ['test secret equal to the app secret', { ...goodEnv, ...appEnv, [DB_TEST_ENV.secretKey]: 'dummy-app-secret' }, goodMarker],
    ['local-looking target with no project-created marker', goodEnv, null],
    ['unreadable marker', goodEnv, '{'],
    ['marker created for a different target', goodEnv, JSON.stringify({ createdBy: DB_TEST_MARKER_CREATOR, origin: 'http://127.0.0.1:54000', runMarker })],
    ['marker not created by the project', goodEnv, JSON.stringify({ createdBy: 'someone-else', origin, runMarker })],
  ];
  it.each(refusals)('refuses %s with zero client creations and zero network requests', async (_name, env, marker) => {
    const h = harness(env, marker);
    await expect(h.run()).rejects.toBeInstanceOf(DbTargetRefused);
    expect(h.factory).toHaveBeenCalledTimes(0);
    expect(h.fetch).toHaveBeenCalledTimes(0);
  });

  it('refuses a local database that cannot prove the marker; the only request stays on loopback and no client is created', async () => {
    for (const sentinel of [[], [{ run_marker: 'other' }], [{ run_marker: runMarker }, { run_marker: runMarker }], null]) {
      const h = harness(goodEnv, goodMarker, sentinel);
      await expect(h.run()).rejects.toThrow(/did not prove/);
      expect(h.factory).toHaveBeenCalledTimes(0);
      expect(h.fetch).toHaveBeenCalledTimes(1);
      expect(String(h.fetch.mock.calls[0]?.[0]).startsWith(origin + '/')).toBe(true);
    }
    const failing = harness(goodEnv);
    failing.fetch.mockRejectedValueOnce(new Error('offline'));
    await expect(failing.run()).rejects.toThrow(/not reachable/);
    expect(failing.factory).toHaveBeenCalledTimes(0);
  });

  it('accepts a verified disposable local configuration and creates exactly one client from test-only values', async () => {
    const h = harness({ ...appEnv, ...goodEnv });
    await expect(h.run()).resolves.toEqual({ client: origin });
    expect(h.factory).toHaveBeenCalledTimes(1);
    expect(h.factory).toHaveBeenCalledWith({ base: origin, key: 'dummy-test-publishable', admin: 'dummy-test-secret', runMarker });
    expect(h.fetch).toHaveBeenCalledTimes(1);
    expect(h.fetch.mock.calls[0]?.[1]).toMatchObject({ redirect: 'error' });
  });

  it('refusal reasons never echo configured values', () => {
    const decision = checkDbTargetOffline({ env: { ...goodEnv, [DB_TEST_ENV.url]: 'https://remote-project.example.test' }, readMarker: () => goodMarker });
    expect(decision).toEqual({ ok: false, reason: 'test target is not a literal loopback address' });
  });
});

describe('test entry points', () => {
  const dir = 'src/test';
  const files = readdirSync(dir).filter(name => /\.test\.tsx?$/.test(name));
  const source = (name: string) => readFileSync(`${dir}/${name}`, 'utf8');
  const self = 'next-touch-test-isolation.test.ts';
  const dbFiles = files.filter(name => name !== self && source(name).includes('dbTarget()'));

  it('no test file reads app credentials or builds its own target', () => {
    for (const name of files.filter(n => n !== self)) {
      const text = source(name);
      const checked = name === 'next-touch-stack-runner.test.ts'
        ? text.replace('expect(calls[0]?.env).toEqual({ SUPABASE_PROJECT_ID: project });', '')
        : text;
      expect(checked, name).not.toMatch(/SUPABASE_|DATABASE_URL|import\.meta\.env|createClient\(/);
      if (!dbFiles.includes(name)) expect(text, name).not.toMatch(/fetch\(|\/rest\/v1|\/auth\/v1/);
    }
  });
  it('every database suite is gated on the provided target and listed for the separate command only', () => {
    expect(dbFiles.length).toBe(13 + 1); // the pinned 13 suites plus the match suite added later (DB_ADDITIONS)
    const integrationConfig = readFileSync('vitest.integration.config.ts', 'utf8');
    for (const name of dbFiles) {
      const text = source(name);
      expect(text.match(/describe\.skipIf\(!base\s*\|\|\s*!admin\s*\|\|\s*!(key|publishable)\)/g)?.length, name).toBe(1);
      expect(text.indexOf('dbTarget()'), name).toBeLessThan(text.indexOf('describe.skipIf'));
      expect(integrationConfig, name).toContain(`${dir}/${name}`);
    }
    expect(readFileSync('vitest.config.ts', 'utf8')).not.toMatch(/globalSetup|db-global-setup/);
    const scripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;
    expect(scripts['test']).toBe('vitest run');
    expect(scripts['test:db']).toBe('vitest run --config vitest.integration.config.ts');
  });
  it('cleanup deletes only rows named by the current fixture run', () => {
    for (const name of dbFiles) {
      const parts = source(name).split("'DELETE'");
      for (const part of parts.slice(0, -1)) {
        const call = part.slice(Math.max(part.lastIndexOf('request('), part.lastIndexOf('req('), part.lastIndexOf('fetch(')));
        const scoped = /\?[^,]*(=eq\.|=in\.\(|_id='?\s*\+|id='\s*\+)|'\?'\s*\+\s*filter|\/auth\/v1\/admin\/users\/('\s*\+|\$\{)|\/storage\/v1\/object\/private-clips`,\{method:$/.test(call);
        expect(scoped, `${name}: ${call.slice(0, 120)}`).toBe(true);
      }
    }
  });
});

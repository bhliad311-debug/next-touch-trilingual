#!/usr/bin/env bun
/**
 * Disposable local test stack for the database suites. Thin wiring only: every rule lives in
 * src/test/support/disposable-stack.ts, stack-runner.ts and db-baseline.ts, which are tested offline.
 * Child processes receive PATH, HOME, a local DOCKER_HOST if set, a generated project ID for stack lifecycle commands, and (for the database run only) the four
 * test-only variables. No app variable and no repository env file is read.
 *
 *   bun scripts/next-touch-test-db.ts check | setup | verify | test | teardown
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { baseline, installedJourney, preflight, setup, teardown, verify, type Outcome, type RunnerDeps } from '../src/test/support/stack-runner';

const repo = path.resolve(import.meta.dirname, '..');
const dockerHost = process.env['DOCKER_HOST'];
const minimal = () => ({ PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '', ...(dockerHost ? { DOCKER_HOST: dockerHost } : {}) });
const exec: RunnerDeps['exec'] = (cmd, args, opts = {}) => {
  // The stack CLI prints local keys and addresses, so its output is always captured and never forwarded.
  // Only the test runner's own output is shown, and not at all when NEXT_TOUCH_QUIET is set (CI).
  const show = cmd === 'bun' && args[0] === 'run' && !process.env['NEXT_TOUCH_QUIET'];
  const r = spawnSync(cmd, args, { cwd: opts.cwd ?? repo, env: { ...minimal(), ...(opts.env ?? {}) }, input: opts.input, encoding: 'utf8', stdio: show ? ['pipe', 'inherit', 'inherit'] : ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  return { status: r.error ? null : r.status, stdout: typeof r.stdout === 'string' ? r.stdout : '' };
};
const onPath = spawnSync('supabase', ['--version'], { env: minimal(), stdio: 'ignore' });
const local = path.join(repo, 'node_modules/.bin/supabase');
const deps: RunnerDeps = {
  repo, tmpRoot: path.join(tmpdir(), 'next-touch-test-stacks'), cli: !onPath.error && onPath.status === 0 ? 'supabase' : existsSync(local) ? local : null, dockerHostEnv: dockerHost, summaryPath: process.env['GITHUB_STEP_SUMMARY'],
  exec, random: n => randomBytes(n), fetch: (url, init) => fetch(url, init), log: line => console.log(line),
  freePort: () => { const s = Bun.listen({ hostname: '127.0.0.1', port: 0, socket: { data() {} } }); const p = s.port; s.stop(true); return p; },
  fs: { exists: existsSync, read: p => (existsSync(p) ? readFileSync(p, 'utf8') : null), write: (p, text, mode) => { writeFileSync(p, text); if (mode) chmodSync(p, mode); }, append: (p, text) => appendFileSync(p, text), mkdir: p => mkdirSync(p, { recursive: true }), copy: copyFileSync, remove: p => rmSync(p, { recursive: true, force: true }), list: dir => readdirSync(dir) },
};
const commands: Record<string, () => Outcome | Promise<Outcome>> = { check: () => preflight(deps), setup: () => setup(deps), verify: () => verify(deps), test: () => baseline(deps), journey: () => installedJourney(deps), teardown: () => teardown(deps) };
const run = commands[process.argv[2] ?? ''];
if (!run) { console.error('Usage: bun scripts/next-touch-test-db.ts check | setup | verify | test | teardown'); process.exit(64); }
const outcome = await run();
(outcome.ok ? console.log : console.error)(outcome.note);
process.exit(outcome.ok ? 0 : outcome.code);

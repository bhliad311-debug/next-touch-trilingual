import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { TestProject } from 'vitest/node';
import { DB_TEST_MARKER_FILE, openDbTarget } from './db-target';

/** Runs before any database test module loads. A refusal throws, so the command exits nonzero. */
export default async function setup(project: TestProject) {
  const file = path.resolve(process.cwd(), DB_TEST_MARKER_FILE);
  const target = await openDbTarget(
    { env: process.env, readMarker: () => (existsSync(file) ? readFileSync(file, 'utf8') : null), fetch: (url, init) => fetch(url, init) },
    verified => verified,
  );
  project.provide('nextTouchDbTarget', target);
}

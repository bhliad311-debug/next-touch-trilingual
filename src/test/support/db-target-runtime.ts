import { inject } from 'vitest';
import type { DbTarget } from './db-target';

declare module 'vitest' {
  export interface ProvidedContext { nextTouchDbTarget: DbTarget | null }
}
/**
 * Database test files read their target only here. It is provided solely by the
 * `test:db` global setup after the isolation gate passes; app credentials are never used.
 */
export function dbTarget(): Partial<DbTarget> {
  return inject('nextTouchDbTarget') ?? {};
}

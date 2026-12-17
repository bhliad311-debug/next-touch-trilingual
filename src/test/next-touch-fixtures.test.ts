import { it, expect } from 'vitest';
import { sentinelSql } from './support/disposable-stack';
import { Buffer } from 'node:buffer';

it('stages the two draft sets and a private bucket inside the verified fixture transaction', () => {
  const result = sentinelSql('a'.repeat(64));
  if (!result.ok) throw new Error(result.reason);
  const sql = result.value;
  expect(sql.startsWith('BEGIN;')).toBe(true);
  expect(sql.endsWith('COMMIT;')).toBe(true);
  const sets = [...sql.matchAll(/decode\('([a-f0-9]+)', 'hex'\)/g)]
    .map(m => JSON.parse(Buffer.from(m[1]!, 'hex').toString('utf8')));
  expect(sets).toHaveLength(2);
  expect(sets[0].length).toBeGreaterThanOrEqual(24);
  expect(sets[1].length).toBeGreaterThanOrEqual(8);
  expect(sets[1]).toContainEqual(expect.objectContaining({slug:'hydration_during_practice'}));
  expect(sets[1]).toContainEqual(expect.objectContaining({audience:'adult'}));
  expect(sql).toContain("VALUES ('private-clips', 'private-clips', false)");
  expect(sql).not.toMatch(/INSERT INTO public\.(wellness_reviews|exercise_reviews)|CREATE POLICY/i);
});

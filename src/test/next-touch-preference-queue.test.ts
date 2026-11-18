import { expect, it } from 'vitest';
import { preferenceQueue } from '@/lib/next-touch/preference-queue';

it('the final Hebrew selection wins over a delayed older write', async () => {
  const enqueue = preferenceQueue();
  let stored = 'en';
  let release: () => void = () => undefined;
  const slow = new Promise<void>(resolve => { release = resolve; });
  const first = enqueue(async () => { await slow; stored = 'ru'; });
  const last = enqueue(async () => { stored = 'he'; });
  release();
  await Promise.all([first, last]);
  expect(stored).toBe('he');
});

it('a failed older save does not prevent saving Hebrew', async () => {
  const enqueue = preferenceQueue();
  let stored = 'en';
  const first = enqueue(async () => { throw new Error('isolated failure'); });
  const last = enqueue(async () => { stored = 'he'; });
  await first.catch(() => undefined);
  await last;
  expect(stored).toBe('he');
});
import { expect, test } from 'vitest';
import { entryView } from './entry-view';

test.each(['/', '/owner', '/team', '/guide', '/training', '/progress', '/clips', '/more', '/habits', '/training/', '/unknown'])('gate %s', path => {
  expect(entryView(path, false, true, 'approved')).toBe('loading');
  expect(entryView(path, true, false, 'approved')).toBe('preview');
  expect(entryView(path, true, true, 'approved')).toBe('app');
  expect(entryView(path, true, true, 'pending')).toBe('waiting');
  expect(entryView(path, true, true)).toBe('loading');
  expect(entryView(path, true, true, 'suspended')).toBe('blocked');
  expect(entryView(path, true, true, 'rejected')).toBe('blocked');
  expect(entryView(path, true, true, 'other')).toBe('loading');
});

test('public pages and pending auth callback', () => {
  for (const path of ['/legal', '/reset-password', '/auth']) {
    expect(entryView(path, true, false)).toBe('public');
  }
  expect(entryView('/auth', true, true, 'pending')).toBe('waiting');
});

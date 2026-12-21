import { describe, expect, it } from 'vitest';
import { filmScene } from '@/components/next-touch/film-demo';
describe('film demo route isolation', () => {
  it('opens only each explicit synthetic scene on its matching existing route', () => {
    expect(filmScene('/team', 'schedule')).toBe('schedule');
    expect(filmScene('/training', 'tactics')).toBe('tactics');
    expect(filmScene('/progress', 'progress')).toBe('progress');
  });
  it('never substitutes a demo for ordinary or mismatched account routes', () => {
    for (const path of ['/', '/team', '/training', '/progress', '/owner', '/auth']) {
      expect(filmScene(path, undefined)).toBeNull();
      expect(filmScene(path, true)).toBeNull();
      expect(filmScene(path, 'unknown')).toBeNull();
    }
    expect(filmScene('/team', 'progress')).toBeNull();
    expect(filmScene('/progress', 'schedule')).toBeNull();
    expect(filmScene('/owner', 'tactics')).toBeNull();
  });
});

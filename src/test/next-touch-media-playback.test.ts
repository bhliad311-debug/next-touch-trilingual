import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { serveClip, type ClipAccess } from '@/lib/next-touch/media-playback.server';

const CLIP = '11111111-2222-4333-8444-555555555555';
const TOKEN = 'synthetic.session.token';
const ask = (auth?: string, id = CLIP, access?: ClipAccess) => serveClip(new Request(`http://local.test/api/media/${id}`, auth ? { headers: { Authorization: auth } } : {}), id, access ?? world().access);
/** A synthetic grant table: `granted` is what the database says right now. */
function world() {
  const state = { granted: true };
  const open = vi.fn(async () => ({ body: new Response(new Uint8Array([1, 2, 3])).body, length: '3' }));
  const permitted = vi.fn(async (token: string, id: string) => (token === TOKEN && id === CLIP && state.granted ? { key: 'adult/x/clip', mime: 'video/mp4' } : null));
  return { state, open, permitted, access: { permitted, open } satisfies ClipAccess };
}

describe('private clip delivery checks permission on every request', () => {
  it('a permitted viewer receives the clip, uncached', async () => {
    const w = world(); const r = await ask(`Bearer ${TOKEN}`, CLIP, w.access);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('video/mp4');
    expect(r.headers.get('cache-control')).toBe('private, no-store');
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });
  it('removing access stops the very next request, and storage is never opened', async () => {
    const w = world();
    expect((await ask(`Bearer ${TOKEN}`, CLIP, w.access)).status).toBe(200);
    w.state.granted = false;
    const after = await ask(`Bearer ${TOKEN}`, CLIP, w.access);
    expect(after.status).toBe(404);
    expect(after.body).toBeNull();
    expect(w.open).toHaveBeenCalledTimes(1);
    expect(w.permitted).toHaveBeenCalledTimes(2);
  });
  it('no session, a malformed session or another session gets nothing', async () => {
    const w = world();
    for (const auth of [undefined, 'Bearer ', 'Bearer not-a-session', `Basic ${TOKEN}`]) expect((await ask(auth, CLIP, w.access)).status).toBe(401);
    expect(w.permitted).not.toHaveBeenCalled();
    expect((await ask('Bearer someone.elses.session', CLIP, w.access)).status).toBe(404);
    expect(w.open).not.toHaveBeenCalled();
  });
  it('an invalid clip id, a failing permission check or missing storage never yields bytes', async () => {
    const w = world();
    expect((await ask(`Bearer ${TOKEN}`, 'not-an-id', w.access)).status).toBe(404);
    expect(w.permitted).not.toHaveBeenCalled();
    const broken: ClipAccess = { permitted: async () => { throw new Error('db down'); }, open: w.open };
    expect((await ask(`Bearer ${TOKEN}`, CLIP, broken)).status).toBe(404);
    expect(w.open).not.toHaveBeenCalled();
    expect((await ask(`Bearer ${TOKEN}`, CLIP, { permitted: w.permitted, open: async () => null })).status).toBe(502);
  });
  it('an unexpected stored type is served as plain video, never as a page', async () => {
    const w = world(); const r = await ask(`Bearer ${TOKEN}`, CLIP, { permitted: async () => ({ key: 'k', mime: 'text/html' }), open: w.open });
    expect(r.headers.get('content-type')).toBe('video/mp4');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
  });
  it('the app no longer creates any standalone playback link', () => {
    for (const f of ['src/lib/next-touch/media.functions.ts', 'src/lib/next-touch/media-playback.server.ts', 'src/lib/next-touch/media-playback.ts', 'src/components/next-touch/media-workspace.tsx'])
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/createSignedUrl\(|getClipPlayback|\/object\/sign\//);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { receiveClip, type ClipIntake } from '@/lib/next-touch/media-upload.server';
import { MEDIA_POLICY } from '@/lib/next-touch/media-model';

const CLIP = '11111111-2222-4333-8444-555555555555';
const TOKEN = 'synthetic.session.token';
/** A synthetic account: `approved` is what the database says right now. */
function world() {
  const state = { approved: true };
  const store = vi.fn(async () => true);
  const pendingKey = vi.fn(async (token: string, id: string) => (token === TOKEN && id === CLIP && state.approved ? 'adult/x/clip' : null));
  return { state, store, pendingKey, intake: { pendingKey, store } satisfies ClipIntake };
}
/** The opening bytes of an MP4 container: a 4-byte size, then `ftyp` and a brand. */
const VIDEO = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);
const put = (intake: ClipIntake, auth: string | null = `Bearer ${TOKEN}`, body: Uint8Array = VIDEO, id = CLIP, extra: Record<string, string> = {}) =>
  receiveClip(new Request(`http://local.test/api/media/${id}`, { method: 'PUT', headers: { ...(auth ? { Authorization: auth } : {}), 'content-type': 'video/mp4', ...extra }, body: body as Uint8Array<ArrayBuffer> }), id, intake);

describe('private clip intake checks the right to upload on every request', () => {
  it('an approved owner of a pending clip can upload it', async () => {
    const w = world(); const r = await put(w.intake);
    expect(r.status).toBe(204);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(w.store).toHaveBeenCalledWith('adult/x/clip', VIDEO, 'video/mp4');
  });
  it('withdrawing approval after the upload was started stops the very next upload, and nothing is stored', async () => {
    const w = world();
    expect((await put(w.intake)).status).toBe(204);
    w.state.approved = false;
    expect((await put(w.intake)).status).toBe(404);
    expect(w.store).toHaveBeenCalledTimes(1);
    expect(w.pendingKey).toHaveBeenCalledTimes(2);
  });
  it('no session, a malformed session, another session or an unknown clip stores nothing', async () => {
    const w = world();
    for (const auth of [null, 'Bearer ', 'Bearer not-a-session', `Basic ${TOKEN}`]) expect((await put(w.intake, auth)).status).toBe(401);
    expect(w.pendingKey).not.toHaveBeenCalled();
    expect((await put(w.intake, 'Bearer someone.elses.session')).status).toBe(404);
    expect((await put(w.intake, `Bearer ${TOKEN}`, new Uint8Array([1]), 'not-a-clip')).status).toBe(404);
    expect((await put({ pendingKey: async () => { throw new Error('db down'); }, store: w.store })).status).toBe(404);
    expect(w.store).not.toHaveBeenCalled();
  });
  it('an oversized or empty body is refused before storage', async () => {
    const w = world();
    expect((await put(w.intake, `Bearer ${TOKEN}`, new Uint8Array(MEDIA_POLICY.maxBytes + 1))).status).toBe(413);
    expect((await put(w.intake, `Bearer ${TOKEN}`, new Uint8Array(0))).status).toBe(413);
    expect(w.store).not.toHaveBeenCalled();
  });
  it('a storage failure is reported and the stored type is never taken from the browser', async () => {
    const w = world();
    expect((await put({ pendingKey: w.pendingKey, store: async () => false })).status).toBe(502);
    await put(w.intake, `Bearer ${TOKEN}`, VIDEO, CLIP, { 'content-type': 'text/html' });
    expect(w.store).toHaveBeenLastCalledWith('adult/x/clip', VIDEO, 'video/mp4');
  });
  it('bytes that do not open like a video file are refused and never stored', async () => {
    const w = world();
    const page = new TextEncoder().encode('<!doctype html><html><body>not a video</body></html>');
    for (const body of [page, new Uint8Array([1, 2, 3]), new Uint8Array(64)]) expect((await put(w.intake, `Bearer ${TOKEN}`, body)).status).toBe(415);
    expect(w.store).not.toHaveBeenCalled();
  });
  it('the app no longer issues any standalone upload link', () => {
    for (const f of ['src/lib/next-touch/media.functions.ts', 'src/lib/next-touch/media-upload.server.ts', 'src/lib/next-touch/media-playback.ts', 'src/components/next-touch/media-workspace.tsx'])
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/createSignedUploadUrl|uploadUrl|\/object\/upload\/sign\//);
  });
});

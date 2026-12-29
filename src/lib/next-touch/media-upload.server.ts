import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { MEDIA_POLICY } from './media-model';

/**
 * Private clip intake. No upload link that works on its own ever leaves the server: the bytes arrive with the caller's
 * own session, and the right to upload this pending clip is re-read from the database before anything is stored.
 * Suspending an account therefore stops its uploads on the very next request.
 */
const BUCKET = 'private-clips';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type ClipIntake = {
  /** The storage key of the caller's own pending clip, only if this session may upload it right now; otherwise null. */
  pendingKey(token: string, clipId: string): Promise<string | null>;
  store(key: string, bytes: Uint8Array, mime: string): Promise<boolean>;
};
const answer = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

/** Reads at most `max` bytes; null when the body is missing, empty or larger. */
async function readCapped(body: ReadableStream<Uint8Array> | null, max: number): Promise<Uint8Array | null> {
  if (!body) return null;
  const reader = body.getReader(); const parts: Uint8Array[] = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel(); return null; }
    parts.push(value);
  }
  if (!size) return null;
  const out = new Uint8Array(size); let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** MP4 and MOV files open with an `ftyp` box: a 4-byte size followed by the letters f-t-y-p. */
export function opensAsClip(b: Uint8Array): boolean {
  return b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;
}

export async function receiveClip(request: Request, clipId: string, intake: ClipIntake): Promise<Response> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || token.split('.').length !== 3) return answer(401);
  if (!UUID.test(clipId)) return answer(404);
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MEDIA_POLICY.maxBytes) return answer(413);
  let key: string | null;
  try { key = await intake.pendingKey(token, clipId); } catch { return answer(404); }
  // Unknown, finished, someone else's and no-longer-permitted clips answer identically.
  if (!key) return answer(404);
  let bytes: Uint8Array | null;
  try { bytes = await readCapped(request.body, MEDIA_POLICY.maxBytes); } catch { bytes = null; }
  if (!bytes) return answer(413);
  // Only bytes that open like an MP4/MOV container are stored; the full check still runs before a clip becomes available.
  if (!opensAsClip(bytes)) return answer(415);
  const mime = request.headers.get('content-type') === 'video/quicktime' ? 'video/quicktime' : 'video/mp4';
  let stored = false;
  try { stored = await intake.store(key, bytes, mime); } catch { stored = false; }
  return answer(stored ? 204 : 502);
}

const opaque = (key: string) => key.startsWith('sb_publishable_') || key.startsWith('sb_secret_');
/** Real intake: the permission check runs as the caller; storage is written with the server's own credentials. */
export function cloudClipIntake(): ClipIntake {
  const url = process.env['SUPABASE_URL']; const publishable = process.env['SUPABASE_PUBLISHABLE_KEY']; const secret = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!url || !publishable || !secret) throw new Error('Media intake is not configured');
  return {
    async pendingKey(token, clipId) {
      const db = createClient<Database>(url, publishable, {
        auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` }, fetch: (input, init) => { const h = new Headers(init?.headers); h.set('apikey', publishable); return fetch(input, { ...init, headers: h }); } },
      });
      const claims = await db.auth.getClaims(token);
      if (claims.error || !claims.data?.claims.sub) return null;
      const k = await db.rpc('media_clip_pending_key', { _clip: clipId });
      return k.error || typeof k.data !== 'string' || !k.data ? null : k.data;
    },
    async store(key, bytes, mime) {
      const headers = new Headers({ apikey: secret, 'Content-Type': mime, 'x-upsert': 'true' });
      if (!opaque(secret)) headers.set('Authorization', `Bearer ${secret}`);
      const r = await fetch(`${url}/storage/v1/object/${BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', headers, body: bytes as Uint8Array<ArrayBuffer> });
      await r.body?.cancel();
      return r.ok;
    },
  };
}

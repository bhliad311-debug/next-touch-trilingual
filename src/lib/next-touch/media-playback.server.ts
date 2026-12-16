import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

/**
 * Private clip delivery. No link that works on its own ever leaves the server: every request for clip bytes carries the
 * caller's own session, and playback permission is re-read from the database before a single byte is sent.
 * Removing a viewer therefore takes effect on the very next request.
 */
const BUCKET = 'private-clips';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIMES = ['video/mp4', 'video/quicktime'];
export type ClipObject = { key: string; mime: string | null };
export type ClipBytes = { body: ReadableStream<Uint8Array> | null; length: string | null };
export type ClipAccess = {
  /** The object behind the clip, only if this session may play it right now; otherwise null. */
  permitted(token: string, clipId: string): Promise<ClipObject | null>;
  open(key: string): Promise<ClipBytes | null>;
};
const refuse = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function serveClip(request: Request, clipId: string, access: ClipAccess): Promise<Response> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || token.split('.').length !== 3) return refuse(401);
  if (!UUID.test(clipId)) return refuse(404);
  let object: ClipObject | null;
  try { object = await access.permitted(token, clipId); } catch { return refuse(404); }
  // Unknown, removed and not-permitted clips answer identically, so the response never confirms that a clip exists.
  if (!object) return refuse(404);
  let bytes: ClipBytes | null;
  try { bytes = await access.open(object.key); } catch { bytes = null; }
  if (!bytes?.body) return refuse(502);
  const headers = new Headers({ 'Content-Type': object.mime && MIMES.includes(object.mime) ? object.mime : 'video/mp4', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' });
  if (bytes.length) headers.set('Content-Length', bytes.length);
  return new Response(bytes.body, { status: 200, headers });
}

const opaque = (key: string) => key.startsWith('sb_publishable_') || key.startsWith('sb_secret_');
/** Real access: the permission check runs as the caller; storage is read with the server's own credentials. */
export function cloudClipAccess(): ClipAccess {
  const url = process.env['SUPABASE_URL']; const publishable = process.env['SUPABASE_PUBLISHABLE_KEY']; const secret = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!url || !publishable || !secret) throw new Error('Media delivery is not configured');
  return {
    async permitted(token, clipId) {
      const db = createClient<Database>(url, publishable, {
        auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` }, fetch: (input, init) => { const h = new Headers(init?.headers); h.set('apikey', publishable); return fetch(input, { ...init, headers: h }); } },
      });
      const claims = await db.auth.getClaims(token);
      if (claims.error || !claims.data?.claims.sub) return null;
      const ok = await db.rpc('can_play_media_clip', { _clip: clipId });
      if (ok.error || ok.data !== true) return null;
      const row = await db.from('media_clips').select('object_key,mime').eq('id', clipId).maybeSingle();
      if (row.error || !row.data?.object_key) return null;
      return { key: row.data.object_key, mime: row.data.mime };
    },
    async open(key) {
      const headers = new Headers({ apikey: secret });
      if (!opaque(secret)) headers.set('Authorization', `Bearer ${secret}`);
      const r = await fetch(`${url}/storage/v1/object/${BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`, { headers });
      if (!r.ok) { await r.body?.cancel(); return null; }
      return { body: r.body, length: r.headers.get('content-length') };
    },
  };
}

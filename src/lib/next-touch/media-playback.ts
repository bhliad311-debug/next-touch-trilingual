import { supabase } from '@/integrations/supabase/client';

/**
 * Loads a private clip for the signed-in person and returns a player address that exists only inside this page.
 * Nothing shareable is produced: the request carries the session, and the server checks permission each time.
 */
export async function loadClip(clipId: string): Promise<string> {
  const session = (await supabase.auth.getSession()).data.session;
  if (!session) throw new Error('denied');
  const r = await fetch(`/api/media/${encodeURIComponent(clipId)}`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
  if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('video/')) throw new Error('denied');
  return URL.createObjectURL(await r.blob());
}

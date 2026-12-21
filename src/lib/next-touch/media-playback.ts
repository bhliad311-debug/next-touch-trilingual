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

/** Sends a clip's bytes with the session attached; the server re-checks the right to upload when they arrive. */
export async function sendClip(clipId: string, file: File, onProgress: (pct: number) => void, hold: (x: XMLHttpRequest) => void): Promise<void> {
  const session = (await supabase.auth.getSession()).data.session;
  if (!session) throw new Error('upload');
  await new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest(); hold(x);
    x.open('PUT', `/api/media/${encodeURIComponent(clipId)}`);
    x.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    x.setRequestHeader('content-type', file.type === 'video/quicktime' ? 'video/quicktime' : 'video/mp4');
    x.upload.onprogress = e => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error('upload')));
    x.onerror = () => reject(new Error('upload')); x.onabort = () => reject(new Error('cancelled'));
    x.send(file);
  });
}

/** Conservative clip policy, enforced on the server after upload (bucket also caps size). */
export const MEDIA_POLICY = { maxBytes: 30 * 1024 * 1024, maxDurationMs: 60_000, minDurationMs: 300, playbackSeconds: 120 } as const;
export type Mp4Info = { mime: 'video/mp4' | 'video/quicktime'; durationMs: number };
const at = (b: Uint8Array, o: number) => b[o] ?? 0;
const u32 = (b: Uint8Array, o: number) => ((at(b, o) << 24) >>> 0) + (at(b, o + 1) << 16) + (at(b, o + 2) << 8) + at(b, o + 3);
function boxes(b: Uint8Array, start: number, end: number) {
  const out: { type: string; body: number; end: number }[] = [];
  let o = start;
  while (o + 8 <= end) {
    let size = u32(b, o); const type = String.fromCharCode(at(b, o + 4), at(b, o + 5), at(b, o + 6), at(b, o + 7)); let header = 8;
    if (size === 1) { if (o + 16 > end) break; const hi = u32(b, o + 8); if (hi > 0) return null; size = u32(b, o + 12); header = 16; }
    else if (size === 0) size = end - o;
    if (size < header || o + size > end) return null;
    out.push({ type, body: o + header, end: o + size }); o += size;
  }
  return out;
}
/** Reads the real container bytes: ftyp brand + moov/mvhd duration. Returns null when not a valid MP4/MOV. */
export function parseMp4(b: Uint8Array): Mp4Info | null {
  const top = boxes(b, 0, b.length); if (!top || top[0]?.type !== 'ftyp') return null;
  const brand = String.fromCharCode(...b.slice(top[0].body, top[0].body + 4));
  const moov = top.find(x => x.type === 'moov'); if (!moov) return null;
  const inner = boxes(b, moov.body, moov.end); const mvhd = inner?.find(x => x.type === 'mvhd'); if (!mvhd) return null;
  const v = at(b, mvhd.body); let scale: number, dur: number;
  if (v === 0) { scale = u32(b, mvhd.body + 12); dur = u32(b, mvhd.body + 16); }
  else if (v === 1) { scale = u32(b, mvhd.body + 20); if (u32(b, mvhd.body + 24) > 0) return null; dur = u32(b, mvhd.body + 28); }
  else return null;
  if (!scale) return null;
  return { mime: brand === 'qt  ' ? 'video/quicktime' : 'video/mp4', durationMs: Math.round((dur / scale) * 1000) };
}
export type Verdict = { ok: true; info: Mp4Info } | { ok: false; reason: 'too_large' | 'not_video' | 'too_long' | 'too_short' };
export function judgeClip(b: Uint8Array): Verdict {
  if (b.length > MEDIA_POLICY.maxBytes) return { ok: false, reason: 'too_large' };
  const info = parseMp4(b); if (!info) return { ok: false, reason: 'not_video' };
  if (info.durationMs > MEDIA_POLICY.maxDurationMs) return { ok: false, reason: 'too_long' };
  if (info.durationMs < MEDIA_POLICY.minDurationMs) return { ok: false, reason: 'too_short' };
  return { ok: true, info };
}
export const formatClipTime = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { judgeClip, MEDIA_POLICY, parseMp4 } from '@/lib/next-touch/media-model';
const clip = new Uint8Array(readFileSync('src/test/fixtures/synthetic-test-pattern-3s.mp4'));
function withDurationSeconds(b: Uint8Array, seconds: number) { const c = b.slice(); for (let i = 0; i < c.length - 4; i++) if (c[i] === 0x6d && c[i + 1] === 0x76 && c[i + 2] === 0x68 && c[i + 3] === 0x64) { const v = new DataView(c.buffer); const scale = v.getUint32(i + 4 + 12); v.setUint32(i + 4 + 16, scale * seconds); return c; } throw new Error('no mvhd'); }
describe('server clip policy', () => {
  it('reads real MP4 duration from the container, not the filename/header', () => { expect(parseMp4(clip)).toEqual({ mime: 'video/mp4', durationMs: 3000 }); expect(judgeClip(clip).ok).toBe(true); });
  it('limits: 30MB, 60 seconds; random bytes are not video', () => {
    expect(MEDIA_POLICY.maxBytes).toBe(30 * 1024 * 1024); expect(MEDIA_POLICY.maxDurationMs).toBe(60000);
    expect(judgeClip(withDurationSeconds(clip, 61))).toEqual({ ok: false, reason: 'too_long' });
    expect(judgeClip(withDurationSeconds(clip, 60)).ok).toBe(true);
    expect(judgeClip(new Uint8Array(5000).map((_, i) => (i * 37) % 251))).toEqual({ ok: false, reason: 'not_video' });
    expect(judgeClip(clip.slice(0, 200))).toEqual({ ok: false, reason: 'not_video' });
  });
});

import { z } from "zod";
import { positions } from "./athlete-card";
import { weeklyReads, zonesFor, type Read, type Track } from "./development-hub";
const day = z
  .string()
  .date()
  .refine((d) => new Date(d).getUTCDay() === 0);
const answer = z.number().int().min(1).max(6);
const track = z.enum(positions);
const revision = z.number().int().positive();
export const historyInput = z.object({ athlete: z.string().uuid() }).strict();
export const saveInput = historyInput.extend({
  track,
  week: day,
  answers: z.tuple([answer, answer, answer]),
});
export const shareInput = historyInput.extend({ track, week: day, revision, shared: z.boolean() });
const row = z
  .object({
    week: day,
    track,
    revision,
    shared: z.boolean(),
    hits: z.tuple([z.boolean(), z.boolean(), z.boolean()]),
  })
  .strict();
export const historySchema = z
  .object({ week: day, self: z.boolean(), rows: z.array(row).max(48) })
  .strict()
  .refine((s) => {
    const seen = new Set<string>();
    return s.rows.every((r) => {
      const since = (Date.parse(s.week) - Date.parse(r.week)) / 86400000;
      const key = r.week + "-" + r.track;
      if (since < 0 || since > 49 || seen.has(key) || (!s.self && !r.shared)) return false;
      seen.add(key);
      return true;
    });
  });
export type WeeklyRead = z.infer<typeof row>;
export type HistoryData = z.infer<typeof historySchema>;
export type Attempt = [number, number, number];
// Identify the actual direction of the miss, always from our own baseline.
export function correction(read: Read, chosen: number) {
  const zones: readonly number[] = zonesFor(read.side);
  const want = zones.indexOf(read.target),
    got = zones.indexOf(chosen);
  if (got < 0 || want === got) return null;
  const cross = want % 3 !== got % 3;
  const depth = Math.floor(want / 3) !== Math.floor(got / 3);
  return cross && depth ? "both" : cross ? "lane" : "depth";
}
export function historyReport(rows: WeeklyRead[], position: Track) {
  const entries = rows
    .filter((r) => r.track === position)
    .sort((a, b) => b.week.localeCompare(a.week));
  const items = Array.from({ length: 5 }, (_, index) => ({
    index,
    missed: 0,
    tries: 0,
    lastMiss: false,
  }));
  let correct = 0;
  for (const record of entries) {
    weeklyReads(position, record.week).forEach(({ index }, i) => {
      const item = items[index]!;
      if (!item.tries) item.lastMiss = !record.hits[i];
      item.tries++;
      if (record.hits[i]) correct++;
      else item.missed++;
    });
  }
  // Never infer improvement from different weekly sets, or flag a corrected read.
  const repeat = items
    .filter((i) => i.lastMiss && i.missed >= 2)
    .sort(
      (a, b) => b.missed / b.tries - a.missed / a.tries || b.missed - a.missed || a.index - b.index,
    )[0];
  return { entries, correct, total: entries.length * 3, repeat };
}

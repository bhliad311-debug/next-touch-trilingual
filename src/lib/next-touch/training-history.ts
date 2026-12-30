import { z } from "zod";
import { skills, type Skill } from "./player-attempts";
import { steps, type Week } from "./smart-training";
import { addDays, weekday } from "./session-flow";
const sunday = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => weekday(v) === 0 && addDays(v, 0) === v);
const n = z.number().int().min(0).max(10).nullable();
const revision = z.number().int().max(2147483647);
export const scoreRow = z
  .object({
    week: sunday,
    skill: z.enum(skills),
    revision: revision.nonnegative(),
    scores: z.tuple([n, n, n]),
  })
  .strict();
export type ScoreRow = z.infer<typeof scoreRow>;
export type Scores = ScoreRow["scores"];
export const historySchema = z
  .object({ week: sunday, rows: z.array(scoreRow).max(40) })
  .strict()
  .refine(({ week, rows }) => {
    const seen = new Set<string>();
    return rows.every((row) => {
      const key = row.week + row.skill;
      if (!row.revision || row.week > week || row.week < addDays(week, -49) || seen.has(key))
        return false;
      seen.add(key);
      return true;
    });
  });
export type HistoryData = z.infer<typeof historySchema>;
export type HistoryPort = {
  load: () => Promise<HistoryData | null>;
  save: (row: ScoreRow) => Promise<HistoryData>;
};
export function storedWeek(row: ScoreRow | undefined): Week {
  const w: Week = {};
  if (row)
    for (const i of steps) {
      const value = row.scores[i];
      if (value !== null) w[i] = value;
    }
  return w;
}
export function timeline(history: HistoryData, skill: Skill) {
  return Array.from({ length: 8 }, (_, i) => {
    const week = addDays(history.week, (i - 7) * 7);
    const scores = history.rows.find((r) => r.week === week && r.skill === skill)?.scores;
    return {
      week,
      base: scores?.[0] ?? null,
      practice: scores?.[1] ?? null,
      retest: scores?.[2] ?? null,
    };
  });
}
export function confirms(history: HistoryData, row: ScoreRow) {
  return (
    history.week === row.week &&
    history.rows.some(
      (r) =>
        r.week === row.week &&
        r.skill === row.skill &&
        r.revision > row.revision &&
        steps.every((i) => r.scores[i] === row.scores[i]),
    )
  );
}
// Isolated sample only. No activity from the interactive counter enters these weeks.
export function demoHistory(skill: Skill): HistoryData {
  const week = "2026-12-27";
  // Distinct fictional endings for the same public profile in both views.
  const endings: Record<Skill, Scores> = {
    serve: [7, 5, 9],
    receive: [6, 4, 8],
    attack: [7, 4, 6],
    dig: [5, 3, 7],
    block: [6, 4, null],
  };
  const samples: Scores[] = [
    [3, 2, 4],
    [4, 2, 6],
    [4, 4, 5],
    [null, null, null],
    [6, 3, 6],
    [5, 5, 7],
    [6, 4, 8],
    endings[skill],
  ];
  return {
    week,
    rows: samples.map((scores, i) => ({
      skill,
      week: addDays(week, (i - 7) * 7),
      scores,
      revision: 1,
    })),
  };
}

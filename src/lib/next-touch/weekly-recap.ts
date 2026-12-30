import { attempts } from "./smart-training";
import { timeline, type HistoryData } from "./training-history";
import type { Skill } from "./player-attempts";

// Do not skip gaps or compare the middle drill with the baseline.
function difference(end: number | null, start: number | null) {
  return end === null || start === null ? null : end - start;
}
export function weeklyRecap(data: HistoryData, skill: Skill) {
  const weeks = timeline(data, skill);
  return weeks.map((entry, i) => {
    const { base, practice, retest } = entry;
    const previous = weeks[i - 1]?.retest ?? null;
    const completed = [base, practice, retest].filter((score) => score !== null).length;
    const target = base === null ? null : Math.min(attempts, base + 1);
    return {
      ...entry,
      completed,
      volume: completed * attempts,
      previous,
      within: difference(retest, base),
      between: difference(retest, previous),
      target,
      met: target === null || retest === null ? null : retest >= target,
    };
  });
}

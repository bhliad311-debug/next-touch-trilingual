import type { AthleteCardData } from "./athlete-card";

type Marks = { personal: boolean; together: boolean; prior: boolean };

// A reversible projection of two confirmed snapshots, with no XP balance to mutate.
export function weeklyXp(
  week: string,
  marks: { week: string; own: Marks | null },
  card: Pick<AthleteCardData, "self" | "week"> | undefined,
) {
  if (!card?.self || !marks.own || marks.week !== week || card.week.from !== week) return null;
  const { personal, together, prior } = marks.own;
  const badges = [personal, together, card.week.attended > 0, card.week.workouts > 0];
  const count = badges.filter(Boolean).length;
  return { badges, xp: count * 25, level: count + 1, streak: personal && prior, count };
}

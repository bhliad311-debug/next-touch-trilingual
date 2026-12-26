import { weeklyMilestones, type AthleteCardData } from "./athlete-card";
import { addDays, weekStart } from "./session-flow";

type Learning = { week: string; count: number; target: number };
export function playerWeek(data: AthleteCardData, learning: Learning | null) {
  const { week, goal } = data;
  const facts = weeklyMilestones(data);
  // The server's "to" is today, not Saturday. Never mix two weeks during rollover.
  const knowledge =
    data.self && learning?.week === week.from && learning.target > 0 ? learning : null;
  const earned = {
    practice: facts.practice,
    workout: facts.workout,
    test: facts.measurement,
    regular: week.attended >= 2,
    knowledge: !!knowledge && knowledge.count >= knowledge.target,
    combined: !!knowledge && knowledge.count > 0 && facts.practice,
  };
  // A best can predate this week. Keep all-time results out of weekly awards.
  const gain =
    goal?.active && goal.best !== null && goal.baseline !== null ? goal.best - goal.baseline : null;
  return {
    weekEnd: addDays(weekStart(week.from), 6),
    knowledge,
    attendance: week.marked ? { attended: week.attended, marked: week.marked } : null,
    badges: (Object.keys(earned) as Array<keyof typeof earned>).filter((key) => earned[key]),
    gain,
    reached: facts.target,
  };
}

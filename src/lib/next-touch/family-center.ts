import type { ChildDocs } from "./family-access-model";
import { goalProgress, type AthleteCardData } from "./athlete-card";
import type { TodayContext } from "./today-model";

export function guardianScope(c: TodayContext) {
  if (c.kind !== "guardian" || !c.athleteId || !c.teamId || c.key !== "guardian:" + c.athleteId)
    return null;
  return { team: c.teamId, athlete: c.athleteId, anchor: "family-" + c.athleteId };
}
// Only the child's document record is authoritative for these steps. Consent counts
// can include optional purposes and are never proof of complete access.
export function familyStep(docs: ChildDocs | { state: "unavailable" } | undefined) {
  if (!docs || docs.state === "unavailable") return "unknown";
  if (docs.state === "conflict") return "conflict";
  if (docs.state !== "current") return "documents";
  if (!docs.acknowledged) return "child";
  return "permissions";
}
export function familyWeek(data: AthleteCardData) {
  const { week, goal } = data;
  return {
    attendance: week.marked ? ([week.attended, week.marked] as const) : null,
    workouts: week.workouts,
    tests: week.tests,
    goal: goal?.active ? goal : null,
    progress: goalProgress(goal),
    unread: data.updates.filter((x) => !x.read).length,
  };
}

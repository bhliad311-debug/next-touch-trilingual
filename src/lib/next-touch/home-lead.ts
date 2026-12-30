import { venue } from "./session-flow";
import { inProgress } from "./calendar-model";
import { staffStage, type TodayDetail } from "./today-model";

// Prioritize only facts already returned for this context. Plans and calendar
// events are independent, and an absent calendar is not an empty calendar.
export function homeLead(detail: TodayDetail, now: Date) {
  if (detail.kind === "adult") return "personal";
  if (detail.kind === "guardian")
    return detail.consent.available && detail.consent.pending > 0 ? "personal" : "event";
  if (detail.kind === "staff") {
    if (staffStage(detail, now).stage === "running") return "personal";
    return detail.session ? "event" : "personal";
  }
  const s = detail.session;
  if (
    s &&
    (inProgress({ starts_at: s.startsAt, minutes: s.minutes }, now.getTime()) ||
      (Date.parse(s.startsAt) > now.getTime() && venue(s.startsAt).date === venue(now).date))
  )
    return "event";
  if (detail.task || detail.focus) return "personal";
  return "round";
}

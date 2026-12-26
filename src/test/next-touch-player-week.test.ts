import { expect, it } from "vitest";
import {
  type AthleteCardData,
  athleteNextStep,
  goalProgress,
  targetReminder,
} from "@/lib/next-touch/athlete-card";
import { playerWeek } from "@/lib/next-touch/player-week";

const goal = {
  metric: "approach_jump",
  method: "wall",
  shoes: "shoes",
  active: true,
  baseline: 50,
  best: 56,
  target: 60,
  dueOn: "2027-01-01",
  revision: 1,
} as const;
const data: AthleteCardData = {
  name: "Sample",
  staff: false,
  self: true,
  profile: {
    position: null,
    jersey: null,
    dominantHand: null,
    hittingArm: null,
    accent: "cobalt",
    revision: 1,
  },
  goal,
  week: { from: "2026-12-27", to: "2026-12-28", attended: 0, marked: 0, workouts: 0, tests: 0 },
  history: [],
  updates: [],
};
const quiz = { week: data.week.from, count: 2, target: 2 };
const active = { ...data, week: { ...data.week, attended: 2, marked: 3, workouts: 1, tests: 1 } };
it("keeps a missing attendance sheet distinct from marked absences", () => {
  expect(playerWeek(data, null)).toMatchObject({ attendance: null, knowledge: null, badges: [] });
  expect(playerWeek({ ...data, week: { ...data.week, marked: 1 } }, null)).toMatchObject({
    attendance: { attended: 0, marked: 1 },
    badges: [],
  });
});
it("uses only this week's signed-in learner and recorded sports data", () => {
  expect(playerWeek(active, quiz).badges).toEqual([
    "practice",
    "workout",
    "test",
    "regular",
    "knowledge",
    "combined",
  ]);
  expect(playerWeek(data, quiz).badges).toEqual(["knowledge"]);
  expect(playerWeek(active, { ...quiz, count: 1 }).badges).toEqual([
    "practice",
    "workout",
    "test",
    "regular",
    "combined",
  ]);
});
it.each([false, true])("never credits the viewer's learning to a child (staff=%s)", (staff) => {
  expect(playerWeek({ ...active, staff, self: false }, quiz)).toMatchObject({
    knowledge: null,
    badges: ["practice", "workout", "test", "regular"],
  });
});
it("drops stale learning at rollover and ignores unavailable quizzes", () => {
  expect(playerWeek(data, { ...quiz, week: "2027-01-03" }).knowledge).toBeNull();
  expect(playerWeek(data, { ...quiz, count: 0, target: 0 }).badges).toEqual([]);
});
it("recalculates achievements after corrected attendance", () => {
  const corrected = { ...active, week: { ...active.week, attended: 1 } };
  expect(playerWeek(corrected, null).badges).toEqual(["practice", "workout", "test"]);
  expect(
    playerWeek({ ...corrected, week: { ...corrected.week, attended: 0 } }, quiz).badges,
  ).toEqual(["workout", "test", "knowledge"]);
});
it("keeps lifetime targets separate from activity in the current week", () => {
  const hit = { ...data, goal: { ...goal, best: 60 } };
  expect(playerWeek(hit, null)).toMatchObject({ badges: [], gain: 10, reached: true });
  expect(athleteNextStep(hit)).toBe("renew");
  expect(playerWeek({ ...data, goal: { ...goal, best: null } }, null).gain).toBeNull();
  expect(playerWeek({ ...data, goal: { ...goal, baseline: null } }, null).gain).toBeNull();
  expect(playerWeek({ ...data, goal: { ...goal, active: false } }, null).gain).toBeNull();
});
it("does not display a completed bar before the actual target", () => {
  expect(
    goalProgress({ ...goal, metric: "approach_touch", target: 320, baseline: 100, best: 319 }),
  ).toEqual({ percent: 99, remaining: 1, reached: false });
});
it("uses Saturday even when the server returns week-to-date across New Year", () => {
  const end = playerWeek(data, null).weekEnd;
  expect(end).toBe("2027-01-02");
  expect(targetReminder(goal.dueOn, data.week.to, end)).toBe("near");
  expect(targetReminder("2027-01-03", data.week.to, end)).toBeNull();
});

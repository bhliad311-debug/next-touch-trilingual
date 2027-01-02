import { describe, expect, it } from "vitest";
import { familyStep, familyWeek, guardianScope } from "@/lib/next-touch/family-center";
import { families } from "@/lib/next-touch/family-center-copy";
import type { TodayContext } from "@/lib/next-touch/today-model";
import type { AthleteCardData } from "@/lib/next-touch/athlete-card";

const parent: TodayContext = {
  kind: "guardian",
  key: "guardian:a",
  athleteId: "a",
  teamId: "t",
  label: "A",
  teamName: "T",
};
const card = {
  week: { attended: 2, marked: 3, workouts: 0, tests: 1 },
  goal: { active: true, baseline: 275, best: 280, target: 285 },
  updates: [{ read: false }, { read: true }],
} as unknown as AthleteCardData;
describe("Parent center", () => {
  it("only follows a selected guardian context and its exact athlete", () => {
    expect(guardianScope(parent)).toEqual({ team: "t", athlete: "a", anchor: "family-a" });
    expect(guardianScope({ ...parent, key: "guardian:b", athleteId: "b", teamId: "z" })).toEqual({
      team: "z",
      athlete: "b",
      anchor: "family-b",
    });
    for (const c of [
      { athleteId: "b" },
      { teamId: null },
      { athleteId: null },
      { key: "staff:a" },
      { kind: "trainee" as const },
      { kind: "staff" as const },
      { kind: "adult" as const },
    ])
      expect(guardianScope({ ...parent, ...c })).toBeNull();
  });
  it("distinguishes unknown, conflicting and missing decisions from child acknowledgement", () => {
    expect(familyStep(undefined)).toBe("unknown");
    expect(familyStep({ state: "unavailable" })).toBe("unknown");
    expect(familyStep({ state: "conflict", acknowledged: true })).toBe("conflict");
    expect(familyStep({ state: "none", acknowledged: true })).toBe("documents");
    expect(familyStep({ state: "current", acknowledged: false })).toBe("child");
    expect(familyStep({ state: "current", acknowledged: true })).toBe("permissions");
  });
  it("uses marked attendance and relative progress, counting only unread updates", () => {
    expect(familyWeek(card)).toMatchObject({
      attendance: [2, 3],
      workouts: 0,
      tests: 1,
      unread: 1,
      progress: { remaining: 5, percent: 50, reached: false },
    });
    expect(familyWeek({ ...card, week: { ...card.week, attended: 0 } }).attendance).toEqual([0, 3]);
    expect(
      familyWeek({ ...card, week: { ...card.week, attended: 0, marked: 0 }, goal: null }),
    ).toMatchObject({ attendance: null, goal: null, progress: null });
  });
  it("avoids invented progress when a goal or its measurements are missing", () => {
    const goal = card.goal!;
    expect(familyWeek({ ...card, goal: { ...goal, active: false } })).toMatchObject({
      goal: null,
      progress: null,
    });
    expect(familyWeek({ ...card, goal: { ...goal, best: null } }).progress).toBeNull();
    expect(familyWeek({ ...card, goal: { ...goal, baseline: null } }).progress).toEqual({
      remaining: 5,
      percent: null,
      reached: false,
    });
    expect(familyWeek({ ...card, goal: { ...goal, best: 290 } }).progress).toEqual({
      remaining: 0,
      percent: 100,
      reached: true,
    });
  });
  it("provides standalone invitation instructions with no email, link or code in the handoff", () => {
    for (const f of Object.values(families)) {
      expect(f.parents).toHaveLength(3);
      expect(f.players).toHaveLength(3);
      expect(f.handoff).toContain("NEXT TOUCH");
      expect(f.handoff).not.toMatch(/@|https?:|\d{5,}|\{.*\}/);
    }
  });
});

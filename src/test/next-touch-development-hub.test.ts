import { it, expect } from "vitest";
import { positions, type AthleteCardData } from "@/lib/next-touch/athlete-card";
import { type JumpTest } from "@/lib/next-touch/jump-tests";
import {
  weeklyReads,
  reads,
  zonesFor,
  comparableHistory,
  weeklyChallenge,
} from "@/lib/next-touch/development-hub";
import { situations } from "@/lib/next-touch/role-reads";
import { guideAccess, GUEST } from "@/lib/next-touch/guide-model";
import { notesFor } from "@/lib/next-touch/releases";
const goal = {
  metric: "approach_jump",
  target: 60,
  method: "wall",
  shoes: "shoes",
  revision: 1,
  dueOn: null,
  active: true,
  baseline: null,
  best: null,
} as const;
const sample: JumpTest = {
  id: "base",
  observed_on: "2026-12-01",
  created_at: "2026-12-01T10:00:00Z",
  published: true,
  method: "wall",
  shoes: "shoes",
  revision: 1,
  approach: [270, 275],
  block: [260],
  reach: 220,
};
it("keeps the court physical on each side of the net", () => {
  expect(zonesFor("own")).toEqual([4, 3, 2, 5, 6, 1]);
  expect(zonesFor("far")).toEqual([1, 6, 5, 2, 3, 4]);
});
it("covers both wings and the opposing block with the right perspective", () => {
  const sorted = (p: (typeof positions)[number]) => reads[p].slice(0, 3).map((x) => x.target);
  expect(sorted("outside")).toEqual([4, 1, 5]);
  expect(sorted("opposite")).toEqual([2, 5, 1]);
  expect(sorted("middle")).toEqual([3, 2, 4]);
  expect(sorted("learning")).toEqual([1, 6, 5]);
});
it("rotates the opening situation weekly without losing any read or locale", () => {
  for (const role of positions) {
    const round = weeklyReads(role, "2026-12-27");
    expect(round).toEqual(weeklyReads(role, "2026-12-27"));
    const following = weeklyReads(role, "2027-01-03");
    expect(following.filter((r) => round.some((v) => r.index === v.index))).toHaveLength(1);
    expect(reads[role]).toHaveLength(5);
    expect(new Set(round.map((r) => r.index)).size).toBe(3);
    for (const locale of ["he", "ru", "en"] as const)
      for (const r of round) expect(situations[locale][role][r.index]?.length).toBeGreaterThan(12);
  }
});
it("uses matching published tests only and never fills in missing attempts", () => {
  expect(
    comparableHistory(goal, [
      sample,
      { ...sample, published: false },
      { ...sample, method: "tape" },
      { ...sample, shoes: "barefoot" },
      { ...sample, approach: [] },
    ]),
  ).toEqual([{ date: sample.observed_on, value: 55 }]);
  expect(comparableHistory(null, [sample])).toEqual([]);
  expect(comparableHistory({ ...goal, active: false }, [sample])).toEqual([]);
});
it("separates approach, block, absolute touch, and jump with varying reach", () => {
  const later = {
    ...sample,
    observed_on: "2026-12-24",
    reach: 225,
    approach: [275, 280],
    block: [225],
  };
  const values = (metric: NonNullable<AthleteCardData["goal"]>["metric"]) =>
    comparableHistory({ ...goal, metric }, [later, sample]).map((v) => v.value);
  expect(values("approach_jump")).toEqual([55, 55]);
  expect(values("approach_touch")).toEqual([275, 280]);
  expect(values("block_jump")).toEqual([40, 0]);
  expect(values("block_touch")).toEqual([260, 225]);
});
it("ignores another week, denied roles and missing quiz data", () => {
  const card = {
    self: true,
    week: { from: "2026-12-27", attended: 1, workouts: 0 },
  } as AthleteCardData;
  expect(weeklyChallenge(card, card.week.from, null)).toEqual({
    court: true,
    workout: false,
    quiz: null,
  });
  expect(weeklyChallenge(card, card.week.from, 1)?.quiz).toBe(true);
  expect(weeklyChallenge(card, "2027-01-03", 1)).toBeNull();
  expect(weeklyChallenge({ ...card, self: false }, card.week.from, 1)).toBeNull();
});
it("offers the personal destination only to trainees and the court only to approved users", () => {
  for (const l of ["he", "en", "ru"] as const) {
    for (const kind of ["trainee", "guardian", "staff"] as const) {
      const note = notesFor(
        guideAccess(true, { state: "approved", owner: false, contexts: [{ kind }] }),
        l,
      ).find((n) => n.version === "2.0");
      expect(note?.items.map((i) => i.id)).toEqual(
        kind === "trainee" ? ["development", "roleTrack"] : ["roleTrack"],
      );
    }
    for (const access of [
      GUEST,
      guideAccess(true, null),
      guideAccess(true, { state: "suspended", owner: false, contexts: [{ kind: "trainee" }] }),
    ])
      expect(notesFor(access, l).some((n) => n.version === "2.0")).toBe(false);
  }
});

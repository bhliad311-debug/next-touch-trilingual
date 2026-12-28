import { expect, it } from "vitest";
import { weeklyXp } from "@/lib/next-touch/player-xp";
import { challenge, skillResult } from "@/lib/next-touch/decision-levels";
import { decisionScenes, decide, initialRound } from "@/lib/next-touch/decision-game";
import { courtZones } from "@/lib/next-touch/court-round";
const week = "2026-12-27";
const card = {
  self: true,
  week: { from: week, to: week, attended: 2, marked: 3, tests: 30, workouts: 3 },
};
const own = { personal: false, together: true, prior: true };
it("rejects mismatched weeks, missing snapshots and non-self profiles", () => {
  for (const c of [
    undefined,
    { ...card, self: false },
    { ...card, week: { ...card.week, from: "2026-12-20" } },
  ])
    expect(weeklyXp(week, { week, own }, c)).toBeNull();
  expect(weeklyXp(week, { week, own: null }, card)).toBeNull();
  expect(weeklyXp("2027-01-03", { week, own }, card)).toBeNull();
});
it("unlocks one level per distinct milestone and rolls back without repeat credit", () => {
  const baseline = weeklyXp(week, { week, own }, card);
  expect(baseline).toMatchObject({ xp: 75, streak: false, level: 4 });
  const both = { week, own: { ...own, personal: true } };
  for (let i = 0; i < 4; i++)
    expect(weeklyXp(week, both, card)).toMatchObject({ xp: 100, level: 5, streak: true });
  expect(weeklyXp(week, { week, own }, card)).toEqual(baseline);
  expect(weeklyXp(week, { week, own: { ...both.own, prior: false } }, card)?.streak).toBe(false);
});
it("a jump test alone grants no XP", () => {
  expect(
    weeklyXp(
      week,
      { week, own: { ...own, together: false } },
      { ...card, week: { ...card.week, attended: 0, workouts: 0 } },
    ),
  ).toMatchObject({ xp: 0, level: 1, streak: false });
});
it("keeps the advanced tactics consistent in three locales across a year", () => {
  const answers = Array.from({ length: 5 }, () => new Set<number>());
  for (let day = 20000; day < 20366; day++) {
    const scenes = challenge(day, "he", "advanced");
    expect(challenge(day, "he", "guided")).toEqual(decisionScenes(day, "he"));
    const facts = (lang: "he" | "ru" | "en") =>
      challenge(day, lang, "advanced").map(({ question, why, ...s }) => s);
    for (const l of ["en", "ru"] as const) expect(facts(l)).toEqual(facts("he"));
    for (const [i, scene] of scenes.entries()) {
      answers[i]!.add(scene.answer);
      expect(scene.question + scene.why).not.toMatch(/undefined|NaN/);
      expect(courtZones).toContain(scene.answer);
    }
    expect(scenes[1]!.marks[scenes[1]!.answer]).not.toBe("first");
    expect(scenes[2]!.blocked).toContain(scenes[2]!.answer);
    const start = Number(Object.keys(scenes[4]!.marks)[0]);
    expect(scenes[4]!.answer).toBe(((start + 3) % 6) + 1);
  }
  expect(answers.map((x) => x.size)).toEqual([3, 2, 3, 2, 6]);
});
it("separates corrections from first attempts even across multiple retries", () => {
  const scenes = challenge(20001, "en", "advanced");
  let s = initialRound();
  const submit = (i: number, correct: boolean) => {
    const zone = scenes[i]!.answer;
    s = decide(decide(s, correct ? zone : zone === 1 ? 2 : 1, scenes), "next", scenes);
  };
  expect(skillResult(s, 0)).toBe("pending");
  for (let i = 0; i < 5; i++) submit(i, i > 1);
  expect(skillResult(s, 0)).toBe("retry");
  s = decide(s, "retry", scenes);
  submit(0, true);
  submit(1, false);
  expect(skillResult(s, 0)).toBe("corrected");
  expect(skillResult(s, 1)).toBe("retry");
  s = decide(s, "retry", scenes);
  submit(1, true);
  expect(s.firstScore).toBe(3);
  expect([0, 1, 2, 3, 4].map((i) => skillResult(s, i))).toEqual([
    "corrected",
    "corrected",
    "first",
    "first",
    "first",
  ]);
});

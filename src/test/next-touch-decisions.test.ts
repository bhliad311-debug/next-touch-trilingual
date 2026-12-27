import { test, expect } from "vitest";
import {
  decisionScenes,
  initialRound,
  decide,
  missionAwards,
} from "@/lib/next-touch/decision-game";
import { courtZones, practiceDay } from "@/lib/next-touch/court-round";

test("a year of daily situations has consistent positions and language-independent scoring", () => {
  const seen = Array.from({ length: 5 }, () => new Set<number>());
  for (let day = 20000; day < 20366; day++) {
    const scenes = decisionScenes(day, "he");
    expect(scenes).toHaveLength(5);
    const facts = scenes.map(({ question, why, ...facts }) => facts);
    for (const lang of ["en", "ru"] as const)
      expect(decisionScenes(day, lang).map(({ question, why, ...facts }) => facts)).toEqual(facts);
    for (const [i, scene] of scenes.entries()) {
      seen[i]!.add(scene.answer);
      expect(courtZones).toContain(scene.answer);
      expect(scene.question + scene.why).not.toMatch(/undefined|NaN/);
    }
    expect(scenes[1]!.marks[scenes[1]!.answer]).not.toBe("first");
    expect([4, 3, 2].filter((z) => !scenes[2]!.blocked.some((b) => b === z))).toEqual([
      scenes[2]!.answer,
    ]);
    const origin = Number(Object.keys(scenes[4]!.marks)[0]);
    expect(scenes[4]!.answer).toBe(origin === 1 ? 6 : origin - 1);
  }
  expect(seen.map((s) => s.size)).toEqual([3, 3, 3, 2, 6]);
});
test("midnight in Jerusalem changes the daily set in winter and summer", () => {
  for (const iso of ["2026-12-26T22:00:00Z", "2026-07-20T21:00:00Z"]) {
    const t = Date.parse(iso);
    expect(practiceDay(t)).toBe(practiceDay(t - 1) + 1);
    expect(decisionScenes(practiceDay(t), "he")).not.toEqual(
      decisionScenes(practiceDay(t - 1), "he"),
    );
  }
});
test("only the first choice counts and retries preserve the first score", () => {
  const scenes = decisionScenes(20001, "he");
  let s = initialRound();
  expect(decide(s, "next", scenes)).toBe(s);
  for (const [i, scene] of scenes.entries()) {
    const pick = i % 2 === 0 ? scene.answer : courtZones.find((z) => z !== scene.answer)!;
    s = decide(s, pick, scenes);
    expect(decide(s, scene.answer, scenes)).toBe(s);
    s = decide(s, "next", scenes);
  }
  expect(s.firstScore).toBe(3);
  s = decide(s, "retry", scenes);
  expect(s.queue).toEqual([1, 3]);
  for (const i of [1, 3]) s = decide(decide(s, scenes[i]!.answer, scenes), "next", scenes);
  expect(s).toMatchObject({ misses: [], finished: true, firstScore: 3 });
  expect(decide(s, "retry", scenes)).toBe(s);
});
test("no points for tapping next or for a corrected answer in the original round", () => {
  const scenes = decisionScenes(20400, "ru");
  let s = initialRound();
  for (const q of scenes)
    s = decide(
      decide(
        s,
        courtZones.find((z) => z !== q.answer)!,
        scenes,
      ),
      "next",
      scenes,
    );
  expect(s.firstScore).toBe(0);
  s = decide(s, "retry", scenes);
  for (const q of scenes) s = decide(decide(s, q.answer, scenes), "next", scenes);
  expect(s.firstScore).toBe(0);
  expect(s.misses).toHaveLength(0);
});
test("weekly awards require matching marks and reflect undo", () => {
  for (const prior of [true, false])
    for (const together of [true, false]) {
      expect(missionAwards({ personal: false, together, prior })).toEqual({
        solo: false,
        pair: false,
        repeat: false,
      });
      expect(missionAwards({ personal: true, together, prior })).toEqual({
        solo: true,
        pair: together,
        repeat: prior,
      });
    }
});

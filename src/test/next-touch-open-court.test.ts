import { it, expect } from "vitest";
import {
  dailyOpenings,
  destination,
  missed,
  opening,
  play,
  newRound,
  shots,
} from "@/lib/next-touch/open-court";
import { addDays, venue } from "@/lib/next-touch/session-flow";
const day = "2026-12-29";
it("uses the far court viewed from behind the attacker, from either wing", () => {
  expect(shots.map((s) => destination(4, s).zone)).toEqual([1, 5, 3]);
  expect(shots.map((s) => destination(2, s).zone)).toEqual([5, 1, 3]);
  expect(destination(4, "line")).toEqual(destination(2, "cross"));
  expect(destination(4, "line").x).toBeLessThan(destination(4, "tip").x);
  expect(destination(4, "cross").x).toBeGreaterThan(destination(4, "tip").x);
});
it("covers all eight diagrams across four days, with exactly one open option", () => {
  for (let n = 0; n < 24; n++) {
    const all = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const date = addDays(day, n + i);
      const q = dailyOpenings(date);
      expect(q).toHaveLength(3);
      expect(q).toEqual(dailyOpenings(date));
      expect(q).not.toEqual(dailyOpenings(addDays(date, 1)));
      expect(new Set(q.map((x) => x.wing)).size).toBe(2);
      expect(new Set(q.map(opening)).size).toBeGreaterThanOrEqual(2);
      for (const s of q) {
        all.add(JSON.stringify(s));
        expect(shots.filter((t) => t !== s.block && t !== s.cover)).toEqual([opening(s)]);
      }
    }
    expect(all.size).toBe(8);
  }
});
it("uses local venue dates at midnight", () => {
  const pair = ["2026-12-29T21:59:59Z", "2026-12-29T22:00:00Z"].map((t) => venue(t).date);
  expect(pair).toEqual([day, "2026-12-30"]);
});
it("locks each initial read, cannot skip and preserves the first score through practice", () => {
  let r = newRound(day);
  expect(play(r, "next")).toBe(r);
  expect(play(r, "review")).toBe(r);
  for (const [i, s] of r.scenes.entries()) {
    r = play(r, i === 1 ? opening(s) : s.block);
    expect(play(r, opening(s))).toBe(r);
    r = play(r, "next");
  }
  expect(missed(r)).toEqual([0, 2]);
  const first = r.first;
  r = play(r, "review");
  expect(r.queue).toEqual([0, 2]);
  for (const i of [0, 2]) {
    const s = r.scenes[i]!;
    r = play(r, s.cover);
    expect(play(r, "next")).toBe(r);
    r = play(play(r, opening(s)), "next");
  }
  expect(r.first).toEqual(first);
  expect(missed(r)).toEqual([0, 2]);
  expect(r.queue).toEqual([]);
  expect(play(r, "restart")).toEqual(newRound(day));
});
it("offers no missed plays after a perfect run", () => {
  let r = newRound(day);
  for (const s of r.scenes) r = play(play(r, opening(s)), "next");
  expect(missed(r)).toEqual([]);
  expect(play(r, "review")).toBe(r);
});

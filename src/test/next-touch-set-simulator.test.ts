import { describe, it, expect } from "vitest";
import {
  PLAYERS,
  ROTATIONS,
  nextRotation,
  activeSix,
  benchInfo,
} from "@/lib/next-touch/tactics-model";
import {
  scene,
  challenge,
  play,
  score,
  exchange,
  finished,
  startSet,
  initial,
  reduceDrill,
  servingPlayer,
  reverseMode,
  type Phase,
} from "@/lib/next-touch/set-simulator";
import { reads } from "@/lib/next-touch/set-words";
describe("5–1 training set", () => {
  it("covers every rotation, side, role and decision, preserving court orientation", () => {
    const covered = new Set<string>();
    for (const r of ROTATIONS)
      for (const mode of ["serve", "receive"] as const)
        for (const opponent of ROTATIONS)
          for (let us = 0; us < 6; us++) {
            const s = { ...startSet(r, mode, 25), opponent, us };
            const contact = scene(s, 0);
            expect(contact.own.map((v) => v.player)).toEqual(Object.values(activeSix(r, mode)));
            expect(contact.other.map((v) => v.player)).toEqual(
              Object.values(activeSix(opponent, reverseMode(mode))),
            );
            expect(servingPlayer(s)).not.toBe("L");
            expect(contact.ball.y > 1).toBe(mode === "serve");
            const { frontOH, passer, left, lineClosed } = play(s);
            if (mode === "receive")
              expect(challenge(s, frontOH)).toBe(lineClosed ? "cross" : "line");
            for (const p of PLAYERS) covered.add(challenge(s, p));
            for (const i of [0, 1, 2, 3, 4] as Phase[]) {
              const sc = scene(s, i);
              if (i === 1 || i === 3) {
                const point = (mode === "serve" ? sc.other : sc.own).find(
                  (v) => v.player === (i === 1 ? passer : frontOH),
                )!.point;
                expect(sc.ball.x).toBe(mode === "serve" ? 1 - point.x : point.x);
              }
              if (i === 3) expect(sc.ball.x < 0.5).toBe(mode === "serve" ? !left : left);
            }
          }
    expect([...covered].sort()).toEqual(Object.keys(reads).sort());
    for (const q of Object.values(reads))
      for (const l of ["he", "ru", "en"] as const) {
        expect(q[1][l]).not.toBe(q[2][l]);
        expect(q.every((item) => item[l].length > 0)).toBe(true);
      }
  });
  it("only rotates the receiving side on a side-out and cycles both teams back to R1", () => {
    let set = startSet(1, "receive", 25);
    for (const r of ROTATIONS) {
      expect(set.rotation).toBe(r);
      expect(score(set, false)).toMatchObject({ rotation: r, opponent: r, mode: "receive" });
      set = score(set, true);
      expect(set).toMatchObject({ rotation: nextRotation(r), opponent: r, mode: "serve" });
      expect(score(set, true)).toMatchObject({
        rotation: nextRotation(r),
        opponent: r,
        mode: "serve",
      });
      set = score(set, false);
      expect(set.opponent).toBe(nextRotation(r));
    }
    expect(set).toEqual({ ...startSet(1, "receive", 25), us: 6, them: 6 });
  });
  it("rotates the middle in before service and puts L into the vacated slot after losing service", () => {
    for (const r of [2, 5] as const) {
      const before = startSet(r, "receive", 7),
        serving = score(before, true),
        receiving = score(serving, false);
      expect(exchange(before, serving)).toEqual({ into: benchInfo(r, "receive").off, out: "L" });
      expect(exchange(serving, receiving)).toEqual({ into: "L", out: servingPlayer(serving) });
      expect(scene(receiving, 0).own[0]?.player).toBe("L");
    }
  });
  it("requires two points clear and stops without a phantom rotation or extra point", () => {
    for (const target of [7, 25] as const) {
      const tie = { ...startSet(6, "receive", target), us: target - 1, them: target - 1 };
      expect(finished(score(tie, true))).toBe(false);
      const last = score(score(tie, false), false);
      expect(finished(last)).toBe(true);
      expect(score(last, true)).toBe(last);
    }
  });
  it("replay, fast double taps and premature answers cannot add points", () => {
    const d = initial(startSet(1, "receive", 7));
    expect(reduceDrill(d, { won: true })).toBe(d);
    let focus = reduceDrill(d, "run");
    for (let i = 0; i < 3; i++) focus = reduceDrill(focus, "next");
    expect(focus.running).toBe(false);
    const answer = reduceDrill(focus, { won: true });
    expect(reduceDrill(answer, { won: false })).toBe(answer);
    let review = reduceDrill(answer, "replay");
    for (let i = 0; i < 4; i++) review = reduceDrill(review, "next");
    expect(review).toEqual(answer);
    const next = reduceDrill(review, "advance");
    expect(next.set.us).toBe(1);
    expect(reduceDrill(next, "advance")).toBe(next);
  });
});

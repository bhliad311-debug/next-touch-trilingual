import { it, expect } from "vitest";
import {
  dailyServes,
  receivers,
  landing,
  receiverX,
  targets,
  targetPoint,
  newReceiveRound,
  receivePlay,
  receiveScore,
  missedReceive,
} from "@/lib/next-touch/receive-court";
import { addDays } from "@/lib/next-touch/session-flow";
const date = "2026-12-29";
it("shows three distinct lanes with both depths each day, changes daily and covers each lane/depth pair", () => {
  const pairs = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const d = addDays(date, i),
      s = dailyServes(d);
    expect(new Set(s.map((x) => x.receiver))).toEqual(new Set(receivers));
    expect(new Set(s.map((x) => x.short)).size).toBe(2);
    expect(s).not.toEqual(dailyServes(addDays(d, 1)));
    for (const scene of s) {
      expect(landing(scene).x).toBe(receiverX(scene.receiver));
      pairs.add(scene.receiver + ":" + scene.short);
    }
  }
  expect(pairs.size).toBe(6);
  expect(targetPoint("setter").y).toBeGreaterThan(targetPoint("net").y);
  expect(targetPoint("setter").y).toBeLessThan(targetPoint("back").y);
});
it("requires both decisions, rejects replacement and counts first choices independently", () => {
  let r = newReceiveRound(date);
  expect(receivePlay(r, "next")).toBe(r);
  expect(receivePlay(r, { target: "setter" })).toBe(r);
  for (const [i, s] of r.scenes.entries()) {
    const wrong = receivers.find((z) => z !== s.receiver)!;
    r = receivePlay(r, { receiver: i === 0 ? wrong : s.receiver });
    expect(receivePlay(r, { receiver: s.receiver })).toBe(r);
    expect(receivePlay(r, "next")).toBe(r);
    r = receivePlay(r, { target: i === 1 ? "net" : "setter" });
    expect(receivePlay(r, { target: "setter" })).toBe(r);
    r = receivePlay(r, "next");
  }
  expect(receiveScore(r)).toBe(4);
  expect(missedReceive(r)).toEqual([0, 1]);
  const first = r.first;
  r = receivePlay(r, "review");
  for (const i of [0, 1]) {
    const s = r.scenes[i]!;
    r = receivePlay(r, { receiver: receivers.find((z) => z !== s.receiver)! });
    expect(receivePlay(r, { target: "setter" })).toBe(r);
    r = receivePlay(r, { receiver: s.receiver });
    r = receivePlay(r, { target: "back" });
    expect(receivePlay(r, "next")).toBe(r);
    r = receivePlay(receivePlay(r, { target: "setter" }), "next");
  }
  expect(r.first).toEqual(first);
  expect(receiveScore(r)).toBe(4);
  expect(r.queue).toEqual([]);
  expect(receivePlay(r, "review")).toBe(r);
  expect(receivePlay(r, "restart")).toEqual(newReceiveRound(date));
});
it("perfect round has no retry", () => {
  let r = newReceiveRound(date);
  for (const s of r.scenes)
    r = receivePlay(
      receivePlay(receivePlay(r, { receiver: s.receiver }), { target: targets[0] }),
      "next",
    );
  expect(receiveScore(r)).toBe(6);
  expect(receivePlay(r, "review")).toBe(r);
});

import { it, expect } from "vitest";
import {
  summarizeGames,
  readGame,
  fictionalGames,
  type GameLog,
} from "@/lib/next-touch/coach-reports";
import type { MatchDetail } from "@/lib/next-touch/match-center-model";
const game = (id: string, hits: number, n: number): GameLog => ({
  id,
  players: [{ id: "a", label: "#7" }],
  contacts: Array.from({ length: n }, (_, i) => ({
    athleteId: "a",
    skill: "receive",
    result: i < hits ? "positive" : "error",
  })),
});
it("weights contacts, not match percentages, and compares only like skills", () => {
  const s = summarizeGames([game("a", 3, 10), game("b", 10, 10), game("c", 5, 20)], null);
  expect(s.focus).toMatchObject({
    skill: "receive",
    rate: 18 / 40,
    n: 40,
    change: -20,
    prior: { rate: 0.5, n: 30 },
  });
  expect(s.recorded).toBe(3);
});
it("treats absent entries as missing, never as mistakes", () => {
  const s = summarizeGames([game("a", 0, 0), game("b", 10, 10)], "a");
  expect(s.recorded).toBe(1);
  expect(s.focus.series[0]?.rate).toBeNull();
  expect(s.focus.change).toBeNull();
  expect(summarizeGames([game("a", 2, 10)], "unknown").n).toBe(0);
  expect(summarizeGames([], null).focus.rate).toBeNull();
});
it("suppresses changes for a small recent or reference sample and rejects repeated games", () => {
  const a = game("a", 10, 10),
    b = game("b", 0, 9);
  for (const logs of [
    [a, b],
    [b, a],
  ])
    expect(summarizeGames(logs, null).focus.change).toBeNull();
  expect(() => summarizeGames([a, a], null)).toThrow();
});
it("counts in-bounds serves including aces and allows negative attack efficiency", () => {
  const g = game("a", 0, 0);
  for (const result of ["ace", "error", "inPlay"] as const)
    g.contacts.push({ athleteId: "a", skill: "serve", result });
  for (const result of ["error", "error", "defended", "kill"] as const)
    g.contacts.push({ athleteId: "a", skill: "attack", result });
  const s = summarizeGames([g], "a");
  expect(s.focus).toMatchObject({ skill: "attack", rate: -0.25, counts: [1, 1, 2] });
  expect(s.metrics[2]?.rate).toBe(2 / 3);
});
it("filters each roster independently even with identical shirt numbers", () => {
  const a = game("a", 2, 10),
    b = game("b", 4, 10);
  b.players = [{ id: "b", label: "#7" }];
  b.contacts.push({ athleteId: "b", skill: "block", result: "stuff" });
  expect(summarizeGames([a, b], "a").n).toBe(10);
  expect(summarizeGames([a, b], null).n).toBe(11);
  expect(summarizeGames([a, b], "b").focus.skill).toBe("block");
});
it("checks match, team, completion, side and log consistency before creating a report", () => {
  const d = {
    match: { team_id: "t", id: "m", status: "completed", kind: "internal" },
    sets: [{ id: "s", home_points: 0, away_points: 0 }],
    participants: [
      { athlete_id: "a", name: "A", side: 0 },
      { athlete_id: "b", name: "B", side: 1 },
    ],
    events: [],
    samples: [
      {
        teamId: "t",
        matchId: "m",
        athleteId: "b",
        skill: "dig",
        result: "saved",
        setId: "s",
        side: 1,
        id: "x",
      },
    ],
  } as unknown as MatchDetail;
  expect(readGame(d, "t", "m", 1).contacts).toHaveLength(1);
  expect(readGame(d, "t", "m", 0).contacts).toHaveLength(0);
  expect(() => readGame(d, "u", "m", 0)).toThrow();
  expect(() => readGame(d, "t", "x", 0)).toThrow();
  for (const change of [{ status: "live" }, { kind: "external" }])
    expect(() =>
      readGame({ ...d, match: { ...d.match, ...change } } as MatchDetail, "t", "m", 1),
    ).toThrow();
  expect(() => readGame({ ...d, events: Array(2000).fill({}) }, "t", "m", 0)).toThrow();
});
it("keeps fictional team and player results separate and reproducible", () => {
  const logs = fictionalGames().slice(0, 3);
  const s = summarizeGames(logs, null);
  expect(s.focus.change).toBe(-6.4);
  expect(s.metrics.map((m) => m.n)).toEqual([126, 117, 117, 99, 81]);
  expect(summarizeGames(logs, "demo7").focus.n).toBe(39);
});

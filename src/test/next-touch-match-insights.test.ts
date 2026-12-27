import { describe, expect, it } from "vitest";
import { countsFromLog, insights, metricsFor, orderedGames } from "@/lib/next-touch/match-insights";
import { parseFamilyCounts, type FamilyCounts } from "@/lib/next-touch/family-stat-counts";
import { exampleLog, exampleIds } from "@/lib/next-touch/performance-profile";

const attack = (
  game: number,
  attempts: number,
  result: "kill" | "defended" | "error" = "kill",
): FamilyCounts[number] => ({
  game,
  skill: "attack",
  result,
  area: result === "kill" ? 4 : result === "error" ? "unknown" : 2,
  attempts,
});
const serve = (game: number): FamilyCounts[number] => ({
  game,
  skill: "serve",
  result: "ace",
  area: "service",
  attempts: 1,
});
const six = [1, 2, 3, 4, 5, 6].flatMap((i) =>
  i === 4 ? [serve(i)] : [attack(i, i), attack(i, 2, "defended"), attack(i, 1, "error")],
);

describe("personal match insights", () => {
  it("pools attempts rather than averaging per-game rates", () => {
    const report = insights(
      [attack(1, 1), attack(2, 1), attack(2, 8, "defended")],
      "attack",
      "kill",
      0,
      null,
    );
    expect(report.rate).toEqual({ hits: 2, total: 10, pct: 20 });
    expect(report.compare.change).toBe(-88.9);
  });
  it("keeps missing, zero, and empty history distinct", () => {
    const rows = [attack(1, 3, "error"), serve(2)];
    const r = insights(rows, "attack", "kill", 0, null);
    expect(r.points.map((p) => p.value?.pct ?? null)).toEqual([0, null]);
    expect(r.compare.change).toBeNull();
    expect(insights(rows, "attack", "kill", 0, 2).rate).toBeNull();
    expect(insights([], "attack", "kill", 3, null)).toMatchObject({
      rate: null,
      pages: 0,
      points: [],
    });
  });
  it("compares full, disjoint windows using unrounded counts and respects skill gaps", () => {
    const r = insights(six, "attack", "kill", 3, null);
    expect(r.rate).toEqual({ hits: 11, total: 17, pct: 65 });
    expect(r.compare).toMatchObject({
      prior: { hits: 6, total: 15 },
      change: 24.7,
      first: 4,
      end: 6,
    });
    expect(insights(six, "attack", "kill", 5, null).compare.change).toBeNull();
    expect(insights(six, "attack", "kill", 3, 1).focus).toBeNull();
    expect(insights(six, "attack", "kill", 0, 5).compare.change).toBeNull();
  });
  it("compares five vs five and pages across the full history", () => {
    const ten = Array.from({ length: 10 }, (_, i) => attack(i + 1, 1, i < 5 ? "error" : "kill"));
    expect(insights(ten, "attack", "kill", 5, null).compare.change).toBe(100);
    expect(insights(ten, "attack", "kill", 0, null, 99).points.map((p) => p.id)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(insights(ten, "attack", "kill", 0, null).points.map((p) => p.id)).toEqual([
      6, 7, 8, 9, 10,
    ]);
  });
  it("keeps unknown areas out of the six court zones and in overall efficiency", () => {
    const r = insights(six, "attack", "kill", 0, null);
    expect(r.rate).toEqual({ hits: 17, total: 32, pct: 53 });
    expect(r.view.efficiency).toBe(38);
    expect(r.view.zones.map((z) => z.area)).toEqual([4, 3, 2, 5, 6, 1, "unknown"]);
    expect(r.view.zones.map((z) => z.n)).toEqual([17, 0, 10, 0, 0, 0, 5]);
  });
  it("counts aces as serves in without equating these metrics", () => {
    const rows: FamilyCounts = [
      serve(1),
      { ...serve(1), result: "inPlay", attempts: 2 },
      { ...serve(1), result: "error" },
    ];
    expect(metricsFor("serve")).toEqual(["servesIn", "ace", "inPlay", "error"]);
    expect(insights(rows, "serve", "servesIn", 0, null).rate?.pct).toBe(75);
    expect(insights(rows, "serve", "ace", 0, null).rate?.pct).toBe(25);
  });
  it("projects only the chosen athlete, team and matches without original identifiers", () => {
    const log = exampleLog();
    const other = [
      { ...log[0]!, teamId: "other" },
      { ...log[0]!, athleteId: "other" },
    ];
    const rows = countsFromLog([...log, ...other], "demo", "demo-7", ["none", ...exampleIds, "01"]);
    expect(parseFamilyCounts(rows)).toEqual(rows);
    expect(insights(rows, "attack", "kill", 0, null)).toMatchObject({
      total: 6,
      rate: { hits: 34, total: 70 },
    });
    expect(countsFromLog(log, "demo", "demo-7", ["07"])).toEqual([]);
    expect(
      insights(countsFromLog(log, "demo", "demo-7", ["06", "01"]), "attack", "kill", 0, 1).rate
        ?.hits,
    ).toBe(9);
  });
  it("rejects incomplete sequences and unexpected identifying fields", () => {
    expect(() => parseFamilyCounts([attack(1, 1), attack(3, 2)])).toThrow(
      "Incomplete match sequence",
    );
    expect(() => parseFamilyCounts([{ ...attack(1, 1), name: "test" }])).toThrow();
  });
  it("ranks played matches by actual start with a deterministic tie break", () => {
    const g = { status: "completed", started_at: "2026-10-01T13:00:00Z" };
    expect(
      orderedGames([
        { ...g, id: "b" },
        { ...g, id: "a", status: "live" },
        { ...g, id: "c", started_at: "2026-10-01T14:00:00+03:00" },
        { ...g, id: "d", status: "draft" },
        { ...g, id: "e", started_at: "invalid" },
        { ...g, id: "f", started_at: null },
      ]),
    ).toEqual(["c", "a", "b"]);
  });
});

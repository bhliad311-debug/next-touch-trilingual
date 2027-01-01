import { it, expect } from "vitest";
import {
  analyze,
  report,
  finished,
  percent,
  delta,
  sampleReport,
} from "@/lib/next-touch/match-compare";
import type { MatchDetail, MatchSummary } from "@/lib/next-touch/match-center-model";

function fixture() {
  return {
    match: { team_id: "t", id: "m", status: "completed", kind: "internal" },
    sets: [{ id: "s", home_points: 1, away_points: 0 }],
    participants: [{ id: "p", athlete_id: "a", side: 0 }],
    events: [
      {
        id: "r",
        kind: "rally",
        set_id: "s",
        acting_side: 0,
        winner_side: 0,
        serving_side: 1,
        participant_id: "p",
        action: "attack_kill",
        contact_zone: 4,
        revision: 1,
        home_rotation: 2,
        away_rotation: 6,
      },
    ],
    observations: {
      r: {
        id: "r",
        revision: 1,
        finish: "attack_kill",
        receive: { player: "p", zone: 5, result: "positive" },
      },
    },
    samples: [],
  } as unknown as MatchDetail;
}
it("starts with dated completed games, latest first, leaving the source intact", () => {
  const games = ["2026-12-01", "2026-12-02", "bad", "2026-12-03", null].map((started_at, i) => ({
    started_at,
    status: i === 3 ? "live" : "completed",
    id: String(i),
  })) as MatchSummary[];
  expect(finished(games).map((g) => g.id)).toEqual(["1", "0"]);
  expect(games[0]?.id).toBe("0");
});
it("keeps unzoned contacts in totals, with the net at the top", () => {
  const r = analyze(
    [
      { area: "unknown", skill: "receive", result: "positive" },
      { area: 1, skill: "receive", result: "playable" },
      { area: 1, skill: "receive", result: "error" },
    ],
    [],
  ).receive;
  expect(r).toMatchObject({ n: 3, unknown: 1, hits: 1, errors: 1, other: 1, rate: 1 / 3 });
  expect(r.zones.map((z) => z.zone)).toEqual([4, 3, 2, 5, 6, 1]);
  expect(r.zones.map((z) => z.rate)).toEqual([null, null, null, null, null, 0]);
});
it("allows negative efficiency, counting defended attempts in volume", () => {
  const r = analyze(
    [
      { skill: "attack", result: "defended", area: 2 },
      { skill: "attack", result: "error", area: 2 },
    ],
    [],
  ).attack;
  expect(r.rate).toBe(-0.5);
  expect(percent(r.rate)).toBe("-50%");
  expect(percent(null)).toBe("—");
  expect(percent(0)).toBe("0%");
  expect(delta(null, 0)).toBeNull();
  expect(delta(0, 0)).toBe(0);
  expect(delta(1 / 3, 2 / 3)).toBe(-33.3);
});
it("counts the rotation before the side-out, from both teams' perspectives", () => {
  const d = fixture(),
    a = report(d, "t", "m", 0),
    b = report(d, "t", "m", 1);
  expect(a.rotations[1]?.receive).toEqual({ wins: 1, n: 1, rate: 1 });
  expect(a.rotations[1]?.serve.rate).toBeNull();
  expect(b.rotations[5]?.serve).toEqual({ wins: 0, n: 1, rate: 0 });
  expect(b.attack.n + b.receive.n).toBe(0);
  expect(a.receive.hits).toBe(1);
  expect(a.attack.hits).toBe(1);
  delete d.events[0]!.home_rotation;
  expect(report(d, "t", "m", 0).unmapped).toBe(1);
});
it("filters contacts outside the selected team, game, set, side and roster and deduplicates IDs", () => {
  const d = fixture();
  const valid = {
    id: "one",
    teamId: "t",
    matchId: "m",
    setId: "s",
    athleteId: "a",
    side: 0,
    skill: "attack",
    area: 4,
    result: "defended",
  } as const;
  d.samples = [
    valid,
    valid,
    ...[
      { teamId: "u" },
      { matchId: "m2" },
      { setId: "s2" },
      { athleteId: "x" },
      { side: 1 as const },
    ].map((patch, i) => ({ ...valid, id: "x" + i, ...patch })),
  ];
  expect(report(d, "t", "m", 0).attack).toMatchObject({ n: 2, hits: 1, other: 1, rate: 0.5 });
});
it("ignores outdated annotations and voided rallies", () => {
  const d = fixture();
  d.events[0]!.revision = 2;
  expect(report(d, "t", "m", 0).receive.n).toBe(0);
  d.events[0]!.voided_at = "2026-12-02";
  d.sets[0]!.home_points = 0;
  const r = report(d, "t", "m", 0);
  expect(r.attack.n + r.receive.n + r.rotations[1]!.receive.n).toBe(0);
});
it("refuses an unrelated match, cancelled game or an external opponent's perspective", () => {
  const d = fixture();
  expect(() => report(d, "x", "m", 0)).toThrow();
  expect(() => report(d, "t", "x", 0)).toThrow();
  d.match!.kind = "external";
  expect(() => report(d, "t", "m", 1)).toThrow();
  d.match!.status = "cancelled";
  expect(() => report(d, "t", "m", 0)).toThrow();
});
it("rejects incomplete, duplicated, unlinked or capped logs", () => {
  const d = fixture(),
    view = () => report(d, "t", "m", 0);
  d.sets[0]!.away_points = 1;
  expect(view).toThrow("Incomplete set");
  d.events.push({ ...d.events[0]! });
  expect(view).toThrow("Invalid rally");
  d.events[1]!.id = "u";
  d.events[1]!.set_id = "unknown";
  expect(view).toThrow("Invalid rally");
  d.events = Array(2000).fill(d.events[0]);
  expect(view).toThrow("Unavailable match");
});
it("reproduces the public sample from fictional contacts without mixing games", () => {
  const a = sampleReport(0),
    b = sampleReport(1);
  expect(a.receive).toMatchObject({ n: 27, hits: 18 });
  expect(b.receive).toMatchObject({ n: 25, hits: 11 });
  expect(a.attack).toMatchObject({ n: 41, hits: 20, errors: 5, rate: 15 / 41 });
  expect(delta(a.receive.rate, b.receive.rate)).toBe(22.7);
  expect(a.rotations.reduce((n, r) => n + r.serve.n + r.receive.n, 0)).toBe(96);
});

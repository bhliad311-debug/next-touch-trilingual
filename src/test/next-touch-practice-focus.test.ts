import { describe, it, expect } from "vitest";
import { practiceFocus } from "@/lib/next-touch/practice-focus";
import { aggregate, type Skill, type Area, type Outcome } from "@/lib/next-touch/player-attempts";
import { insights } from "@/lib/next-touch/match-insights";

function focus(skill: Skill, ...items: [Area, Outcome, number][]) {
  const rows = items.map(([area, result, n]) => ({ area, result, n }));
  return practiceFocus(
    skill,
    aggregate(rows, skill, (r) => r.n),
  );
}
describe("next practice", () => {
  it("does not invent performance when no contacts are recorded", () => {
    expect(focus("serve")).toBeNull();
  });
  it("compares pooled contact rates and ignores unknown and undersampled zones for ranking", () => {
    const f = focus(
      "attack",
      [4, "kill", 3],
      [4, "kill", 1],
      [4, "defended", 1],
      [2, "kill", 5],
      [2, "error", 5],
      [3, "kill", 4],
      ["unknown", "error", 7],
    );
    expect(f?.compare).toMatchObject({
      first: { area: 4, pct: 80, hits: 4, total: 5 },
      last: { area: 2, pct: 50 },
    });
    expect(f?.rate.total).toBe(26);
  });
  it("never breaks ties by court order, even after rounding", () => {
    expect(focus("attack", [2, "kill", 5], [4, "kill", 5], [3, "error", 6])?.compare).toBeNull();
    expect(
      focus("dig", [2, "saved", 500], [2, "missed", 501], [4, "saved", 5], [4, "missed", 5])
        ?.compare,
    ).toBeNull();
  });
  it("keeps serves on the service line and includes aces", () => {
    expect(
      focus("serve", ["service", "ace", 2], ["service", "inPlay", 4], ["service", "error", 4]),
    ).toMatchObject({
      metric: "servesIn",
      rate: { hits: 6, total: 10 },
      compare: null,
      control: false,
    });
  });
  it("uses the control exercise only with enough observations", () => {
    expect(focus("receive", [5, "error", 4])).toMatchObject({ small: true, control: false });
    expect(focus("receive", [5, "error", 4], [6, "playable", 1])).toMatchObject({
      small: false,
      control: true,
      errors: { hits: 4 },
    });
  });
  it("does not count a block touch or a defended attack as an error", () => {
    expect(focus("block", [3, "touch", 10])).toMatchObject({
      errors: { hits: 0 },
      control: false,
      rate: { hits: 0 },
    });
    expect(focus("attack", [4, "defended", 6])?.errors?.hits).toBe(0);
  });
  it("respects match and period filters while keeping a positive indicator", () => {
    const rows = [1, 2, 3, 4].map((game) => ({
      game,
      skill: "dig" as const,
      area: 6 as const,
      result: game === 1 ? ("saved" as const) : ("missed" as const),
      attempts: 5,
    }));
    const report = (game: number | null, period: 0 | 3) =>
      practiceFocus("dig", insights(rows, "dig", "missed", period, game).view);
    expect(report(1, 0)?.rate.hits).toBe(5);
    expect(report(null, 3)).toMatchObject({
      metric: "saved",
      control: true,
      rate: { hits: 0, total: 15 },
    });
  });
});

import { it, expect, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { MatchInsights } from "@/components/next-touch/match-insights";
import { playerDNA } from "@/lib/next-touch/player-dna";
import { countsFromLog } from "@/lib/next-touch/match-insights";
import { exampleLog, exampleIds } from "@/lib/next-touch/performance-profile";
import type { FamilyCounts } from "@/lib/next-touch/family-stat-counts";

afterEach(cleanup);
const rows = countsFromLog(exampleLog(), "demo", "demo-7", exampleIds);
it("pools contacts, not game percentages, with stable target metrics and distinct windows", () => {
  const d = playerDNA(rows);
  expect(d.axes.map((a) => [a.metric, a.now?.hits, a.now?.total])).toEqual([
    ["kill", 22, 37],
    ["servesIn", 25, 30],
    ["positive", 24, 33],
    ["saved", 18, 27],
    ["stuff", 3, 15],
  ]);
  expect(d.axes[0]?.prior).toMatchObject({ hits: 12, total: 33 });
  expect(d.rising).toMatchObject({ skill: "dig", delta: 33.3 });
  expect(d.falling).toMatchObject({ skill: "serve", delta: -3.3 });
  expect(playerDNA(rows.filter((r) => r.game <= 5)).axes.every((a) => a.prior === null)).toBe(true);
});
it("does not highlight a change below five attempts in either period", () => {
  const sample: FamilyCounts = [1, 2, 3, 4, 5, 6].map((game) => ({
    skill: "attack",
    area: 4,
    game,
    attempts: game <= 3 ? 1 : 2,
    result: game <= 3 ? "kill" : "error",
  }));
  expect(playerDNA(sample).falling).toBeUndefined();
  expect(playerDNA(sample.map((r) => ({ ...r, game: 7 - r.game }))).rising).toBeUndefined();
  expect(playerDNA(sample.map((r) => ({ ...r, attempts: 2 }))).falling?.delta).toBe(-100);
});
it("never substitutes demo data, distinguishes zero from missing and skips incomplete polygons", () => {
  const view = render(<MatchInsights locale="en" rows={[]} />);
  expect(view.container.querySelector("[data-dna-skill]")).toBeNull();
  view.rerender(
    <MatchInsights
      locale="en"
      rows={[{ game: 1, skill: "attack", area: 4, attempts: 1, result: "error" }]}
    />,
  );
  expect(view.container.querySelector("[data-dna-shape]")).toBeNull();
  expect(view.container.querySelector('[data-dna-skill="attack"]')).toHaveTextContent("0 / 1");
  expect(view.container.querySelector('[data-dna-skill="block"]')).toBeDisabled();
});
for (const locale of ["he", "en", "ru"] as const) {
  it(locale + " opens the correct report and drill after a game or metric filter", () => {
    const { container } = render(<MatchInsights locale={locale} rows={rows} />);
    const click = (s: string) => fireEvent.click(container.querySelector(s)!);
    expect(container.querySelectorAll("[data-dna-shape]")).toHaveLength(2);
    click('[data-metric="error"]');
    click('[data-game="5"]');
    click('[data-dna-skill="receive"]');
    expect(container.querySelector('[data-period="3"]')).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector('[data-metric="positive"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(container.querySelector('[data-testid="match-fraction"]')).toHaveTextContent("24 / 33");
    click('[data-dna-drill="serve"]');
    expect(container.querySelector('[data-skill="serve"]')).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector('[data-testid="match-fraction"]')).toHaveTextContent("25 / 30");
    expect(container.querySelector("[data-round-start]")).toBeEnabled();
  });
}

import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { PlayerHome } from "@/components/next-touch/player-home";
import type { AthleteCardData } from "@/lib/next-touch/athlete-card";
vi.mock("@/components/next-touch/locale-provider", () => ({ useLocale: () => ({ locale: "en" }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/progress">{children}</a>,
}));
afterEach(cleanup);
const goal = {
  metric: "approach_touch",
  method: "wall",
  shoes: "shoes",
  active: true,
  baseline: 275,
  best: 280,
  target: 285,
  dueOn: null,
  revision: 1,
} as const;
function mount(target: AthleteCardData["goal"], marked = 0) {
  const data: AthleteCardData = {
    name: "Test",
    staff: false,
    self: true,
    profile: {
      position: null,
      jersey: null,
      dominantHand: null,
      hittingArm: null,
      accent: "cobalt",
      revision: 1,
    },
    goal: target,
    week: { from: "2026-12-27", to: "2026-12-28", attended: 0, marked, workouts: 0, tests: 0 },
    updates: [],
    history: [],
  };
  render(
    <PlayerHome
      data={data}
      athlete="test"
      accent="blue"
      number="T"
      position=""
      period="Dec"
      metric="Touch"
      method="Wall"
      due=""
      step="Ask the coach"
      labels={{
        cm: "cm",
        baseline: "Baseline",
        current: "Best",
        target: "Target",
        achieved: "Reached",
        remaining: "Left",
        noGoal: "No goal",
        noData: "No test",
        week: "Week",
        open: "My progress",
        updates: "Updates",
      }}
    />,
  );
}
it("distinguishes an empty first day from missed practice and offers a next step", () => {
  mount(null);
  expect(screen.getByText("No goal")).toBeTruthy();
  expect(screen.getByText("—")).toBeTruthy();
  expect(screen.getByText("Ask the coach")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});
it("does not manufacture a percentage without a published best or baseline", () => {
  mount({ ...goal, best: null });
  expect(screen.getByText("No test")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
  cleanup();
  mount({ ...goal, baseline: null });
  expect(screen.getByText("Left 5 cm")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});
it("shows only progress from baseline and keeps marked absences visible", () => {
  mount(goal, 2);
  expect(screen.getByText("0/2")).toBeTruthy();
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
});
it("caps progress at the target while preserving a higher best", () => {
  mount({ ...goal, best: 286 });
  expect(screen.getByText("286 cm")).toBeTruthy();
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
});

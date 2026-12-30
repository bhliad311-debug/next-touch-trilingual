import { it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PlayerDNA } from "@/components/next-touch/player-dna";
import { TodayHub } from "@/components/next-touch/today-hub";
import { PerformanceProfile } from "@/components/next-touch/performance-profile";
import { exampleIds, exampleLog } from "@/lib/next-touch/performance-profile";
import { countsFromLog } from "@/lib/next-touch/match-insights";
import { playerDNA } from "@/lib/next-touch/player-dna";
import type { FamilyCounts } from "@/lib/next-touch/family-stat-counts";

const api = vi.hoisted(() => ({ match: vi.fn(), load: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/components/next-touch/locale-provider", () => ({ useLocale: () => ({ locale: "en" }) }));
vi.mock("@/lib/next-touch/youth-match.functions", () => ({ readPersonalMatchStats: api.match }));
vi.mock("@/lib/next-touch/training-history.functions", () => ({
  loadHistory: api.load,
  saveHistory: api.save,
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const rows = countsFromLog(exampleLog(), "demo", "demo-7", exampleIds);
const get = (s: string) => document.querySelector<HTMLElement>("[data-" + s + "]")!;
const click = (s: string) => fireEvent.click(get(s));
it("keeps the latest three games, separates unrecorded skills from a real zero and pools attempts", () => {
  const sample: FamilyCounts = [
    { game: 1, skill: "attack", result: "kill", area: 4, attempts: 30 },
    { game: 2, skill: "attack", result: "error", area: 4, attempts: 1 },
    { game: 3, skill: "serve", result: "ace", area: "service", attempts: 2 },
    { game: 4, skill: "attack", result: "kill", area: 4, attempts: 9 },
  ];
  const a = playerDNA(sample).axes.find((x) => x.skill === "attack")!;
  expect(a.recent.map((p) => p.id)).toEqual([2, 3, 4]);
  expect(a.now?.pct).toBe(90);
  render(<PlayerDNA locale="en" rows={sample} open={() => {}} />);
  click('hub-skill="attack"');
  click('hub-game="2"');
  expect(get("hub-match")).toHaveTextContent("0 / 1");
  click('hub-game="3"');
  expect(get("hub-match")).toHaveTextContent("No attempts recorded for this skill");
  click('hub-game="all"');
  expect(get("hub-match")).toHaveTextContent("9 / 10");
  expect(get("hub-missions")).toBeNull();
  expect(api.load).not.toHaveBeenCalled();
});
for (const locale of ["he", "en", "ru"] as const)
  it(
    locale + " uses isolated examples, restores local drills and opens the next unfinished stage",
    () => {
      render(<PerformanceProfile locale={locale} close={() => {}} />);
      expect(get("hub-match")).toHaveTextContent("25 / 30");
      click('hub-skill="receive"');
      expect(get("hub-match")).toHaveTextContent("24 / 33");
      click("hub-next");
      expect(get("smart-training")).toHaveAttribute("open");
      fireEvent.change(get("training-manual"), { target: { value: "0" } });
      click('hub-skill="dig"');
      expect(get('hub-stage="0"')).toHaveTextContent("—");
      click('hub-skill="receive"');
      expect(get('hub-stage="0"')).toHaveTextContent("0 / 10");
      click("hub-next");
      expect(get('training-stage="1"')).toHaveAttribute("aria-pressed", "true");
      expect(api.save).not.toHaveBeenCalled();
      expect(api.load).not.toHaveBeenCalled();
    },
  );
it("reads the current week, jumps to missions without writing and drops the private panel on denial", async () => {
  const week = "2026-12-27",
    go = vi.fn();
  api.match.mockResolvedValue({ counts: rows, landings: [] });
  api.load.mockResolvedValue({
    week,
    rows: [{ skill: "serve", week, revision: 1, scores: [6, 7, null] }],
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <TodayHub user="u" athlete="a" missions={{ personal: true, together: null, go }} />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(get('hub-stage="1"')).toHaveTextContent("7 / 10"));
  click("hub-next");
  expect(get('training-stage="2"')).toHaveAttribute("aria-pressed", "true");
  expect(api.load).toHaveBeenCalledWith({ data: { athlete: "a" } });
  click("hub-missions");
  expect(go).toHaveBeenCalledOnce();
  expect(api.save).not.toHaveBeenCalled();
  api.match.mockRejectedValue(new Error("scope revoked"));
  await act(() => client.refetchQueries({ queryKey: ["personal-match-stats", "u", "a"] }));
  await waitFor(() => expect(get("player-hub")).toBeNull());
  expect(get("smart-training")).toBeNull();
  client.clear();
});

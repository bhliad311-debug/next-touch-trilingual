import { afterEach, it, expect, vi } from "vitest";
import { cleanup, render, fireEvent, waitFor } from "@testing-library/react";
import { weeklyRecap } from "@/lib/next-touch/weekly-recap";
import { TrainingScope } from "@/components/next-touch/use-training-history";
import { PlayerDNA } from "@/components/next-touch/player-dna";
import { PerformanceProfile } from "@/components/next-touch/performance-profile";
import { exampleIds, exampleLog } from "@/lib/next-touch/performance-profile";
import { countsFromLog } from "@/lib/next-touch/match-insights";
import type { HistoryData, ScoreRow } from "@/lib/next-touch/training-history";

afterEach(cleanup);
const week = "2027-01-03";
const data: HistoryData = {
  week,
  rows: [
    { week, skill: "serve", scores: [10, 0, 10], revision: 2 },
    { week: "2026-12-27", skill: "serve", scores: [0, 10, 0], revision: 1 },
    { week: "2026-12-13", skill: "serve", scores: [7, null, 6], revision: 1 },
    { week, skill: "dig", scores: [null, 2, null], revision: 1 },
  ],
};
it("uses same-skill calendar weeks across years, counts middle volume only and never bridges a gap", () => {
  const series = weeklyRecap(data, "serve");
  expect(series[7]).toMatchObject({ target: 10, met: true, within: 0, between: 10, volume: 30 });
  expect(series[6]).toMatchObject({ target: 1, met: false, within: 0, between: null, volume: 30 });
  expect(series[5]).toMatchObject({ within: null, between: null, volume: 0, met: null });
  expect(series[4]).toMatchObject({ volume: 20, within: -1, met: false });
  expect(weeklyRecap(data, "dig")[7]).toMatchObject({
    volume: 10,
    within: null,
    between: null,
    met: null,
  });
});
const find = (key: string) => document.querySelector<HTMLElement>("[data-" + key + "]");
const click = (key: string) => fireEvent.click(find(key)!);
for (const locale of ["he", "en", "ru"] as const)
  it(
    locale +
      " navigates all eight demo weeks independently of practice and distinguishes missing from a decline",
    () => {
      const load = vi.fn(),
        save = vi.fn();
      render(
        <TrainingScope.Provider value={{ load, save }}>
          <PerformanceProfile locale={locale} close={() => {}} />
        </TrainingScope.Provider>,
      );
      expect(find("hub-trend")).toHaveTextContent("26 / 30");
      click("recap-toggle");
      expect(find("recap-pair")).toHaveTextContent("8/10 → 9/10 (+1)");
      click('hub-skill="attack"');
      expect(find("recap-change")).toHaveTextContent("-1 / 10");
      click('hub-game="5"');
      expect(find("hub-trend")).toBeNull();
      click('hub-skill="block"');
      expect(find("recap-change")).toBeNull();
      expect(find("recap-volume")).toHaveTextContent("20");
      for (let i = 0; i < 4; i++) click("recap-earlier");
      expect(find("recap-pair")).toBeNull();
      expect(find('recap-score="0"')).toBeNull();
      for (let i = 0; i < 3; i++) click("recap-earlier");
      expect(find("recap-earlier")).toBeDisabled();
      expect(find("recap-later")).toBeEnabled();
      click("hub-next");
      expect(find("training-skill")).toHaveValue("block");
      expect(load).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
    },
  );
const rows = countsFromLog(exampleLog(), "demo", "demo-7", exampleIds);
it("uses acknowledged totals only, updates on save and hides the recap after a conflict", async () => {
  const save = vi.fn(async (row: ScoreRow) => ({
    week,
    rows: [{ ...row, revision: row.revision + 1 }],
  }));
  render(
    <TrainingScope.Provider value={{ load: async () => data, save }}>
      <PlayerDNA locale="en" rows={rows} open={() => {}} />
    </TrainingScope.Provider>,
  );
  await waitFor(() => expect(find("recap-toggle")).toBeEnabled());
  click("recap-toggle");
  click('hub-stage="2"');
  click("training-reset");
  fireEvent.change(find("training-manual")!, { target: { value: "6" } });
  expect(find("recap-change")).toHaveTextContent("0 / 10");
  expect(find("weekly-recap")).toHaveTextContent("Unsaved edits");
  click("history-save");
  await waitFor(() => expect(find("recap-change")).toHaveTextContent("-4 / 10"));
  save.mockRejectedValueOnce(Error("conflict"));
  click("training-reset");
  click("history-save");
  await waitFor(() => expect(find("weekly-recap")).toBeNull());
});
it("never adds a weekly report to the non-self match-only view", () => {
  render(<PlayerDNA locale="en" rows={rows} open={() => {}} />);
  expect(find("hub-trend")).toBeTruthy();
  expect(find("weekly-recap")).toBeNull();
});

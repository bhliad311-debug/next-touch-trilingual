import { it, expect, afterEach, vi } from "vitest";
import { render, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { PlayerDNA } from "@/components/next-touch/player-dna";
import { TrainingScope } from "@/components/next-touch/use-training-history";
import { PerformanceProfile } from "@/components/next-touch/performance-profile";
import {
  confirms,
  historySchema,
  storedWeek,
  timeline,
  type HistoryPort,
  type HistoryData,
  type ScoreRow,
} from "@/lib/next-touch/training-history";
afterEach(cleanup);
const week = "2026-12-27";
const item: ScoreRow = { week, skill: "receive", scores: [0, null, 6], revision: 1 };
it("validates totals, keys, Sunday boundaries and revision acknowledgements", () => {
  const data = historySchema.parse({ week, rows: [item] });
  expect(storedWeek(item)).toEqual({ 0: 0, 2: 6 });
  const points = timeline(data, "receive");
  expect(points).toHaveLength(8);
  expect(points[0]).toMatchObject({ week: "2026-11-08", base: null });
  expect(points[7]).toMatchObject({ base: 0, retest: 6 });
  expect(timeline(data, "serve")[7]?.base).toBeNull();
  for (const changes of [
    { week: "2026-11-01" },
    { week: "2027-01-03" },
    { week: "2026-12-28" },
    { scores: [4, 5] },
    { scores: [0, 11, null] },
    { revision: 0 },
    { who: "user" },
  ]) {
    expect(historySchema.safeParse({ week, rows: [{ ...item, ...changes }] }).success).toBe(false);
  }
  expect(historySchema.safeParse({ week, rows: [item, item] }).success).toBe(false);
  expect(confirms(data, item)).toBe(false);
  expect(confirms(data, { ...item, revision: 0 })).toBe(true);
});
function mount(port: HistoryPort | null) {
  const view = render(
    <TrainingScope.Provider value={port}>
      <PlayerDNA locale="en" rows={[]} open={() => {}} />
    </TrainingScope.Provider>,
  );
  const get = (key: string) => view.container.querySelector<HTMLElement>("[data-" + key + "]")!;
  fireEvent.click(view.container.querySelector("summary")!);
  return {
    ...view,
    get,
    enter: (value: string) => fireEvent.change(get("training-manual"), { target: { value } }),
  };
}
it("saves only completed totals and restores them on reopening", async () => {
  let snapshot: HistoryData = { week, rows: [] };
  const port = {
    load: async () => snapshot,
    save: vi.fn(
      async (row: ScoreRow) =>
        (snapshot = { week, rows: [{ ...row, revision: row.revision + 1 }] }),
    ),
  };
  const a = mount(port);
  await waitFor(() => expect(a.get("training-manual")).toBeEnabled());
  a.enter("6");
  fireEvent.click(a.get('training-stage="1"'));
  fireEvent.click(a.get("training-hit"));
  expect(a.get("history-save")).toBeDisabled();
  fireEvent.click(a.get("training-reset"));
  expect(port.save).not.toHaveBeenCalled();
  fireEvent.click(a.get("history-save"));
  await waitFor(() => expect(a.get("history-selection")).toHaveTextContent("6 / 10"));
  expect(port.save).toHaveBeenCalledWith({
    week,
    skill: "receive",
    revision: 0,
    scores: [6, null, null],
  });
  a.unmount();
  const b = mount(port);
  await waitFor(() => expect(b.get("training-manual")).toHaveValue("6"));
  fireEvent.click(b.get("training-reset"));
  fireEvent.click(b.get("history-save"));
  await waitFor(() => expect(b.get("history-selection")).toBeNull());
  expect(port.save).toHaveBeenLastCalledWith({
    week,
    skill: "receive",
    revision: 1,
    scores: [null, null, null],
  });
});
it("retains an unconfirmed edit without claiming it was saved and reloads on request", async () => {
  const a = mount({
    load: async () => ({ week, rows: [item] }),
    save: async () => ({ week, rows: [item] }),
  });
  await waitFor(() => expect(a.get("training-manual")).toHaveValue("0"));
  a.enter("5");
  fireEvent.click(a.get("history-save"));
  await waitFor(() => expect(a.get("history-reload")).toBeEnabled());
  expect(a.get("training-manual")).toHaveValue("5");
  expect(a.get("history-selection")).toBeNull();
  fireEvent.click(a.get("history-reload"));
  await waitFor(() => expect(a.get("training-manual")).toHaveValue("0"));
});
it("keeps the temporary counter when the RPC is absent", async () => {
  const a = mount({ load: async () => null, save: vi.fn() });
  await a.findByText(/Cloud saving unavailable/);
  a.enter("2");
  expect(a.get("history-save")).toBeNull();
  expect(a.get("training-history")).toBeNull();
});
it("does not query a parent account or show sample weeks in a regular profile", () => {
  const a = mount(null);
  expect(a.get("training-history")).toBeNull();
  a.enter("4");
  expect(a.get("history-save")).toBeNull();
});
for (const locale of ["he", "en", "ru"] as const)
  it(locale + " isolates fictional history from the counter", () => {
    const load = vi.fn();
    const { container } = render(
      <TrainingScope.Provider value={{ load, save: vi.fn() }}>
        <PerformanceProfile locale={locale} close={() => {}} />
      </TrainingScope.Provider>,
    );
    expect(load).not.toHaveBeenCalled();
    const weeks = container.querySelectorAll("[data-history-week]");
    expect(weeks).toHaveLength(8);
    fireEvent.click(weeks[3]!);
    expect(container.querySelector("[data-history-selection]")).not.toHaveTextContent("/ 10");
    fireEvent.click(weeks[7]!);
    expect(container.querySelector("[data-history-selection]")).toHaveTextContent("9 / 10");
    expect(container.querySelector("[data-history-save]")).toBeNull();
  });

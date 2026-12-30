import { it, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { change, recommend, summarize, type Week } from "@/lib/next-touch/smart-training";
import { playerDNA } from "@/lib/next-touch/player-dna";
import { countsFromLog } from "@/lib/next-touch/match-insights";
import { exampleLog, exampleIds } from "@/lib/next-touch/performance-profile";
import { PlayerDNA } from "@/components/next-touch/player-dna";

afterEach(cleanup);
const rows = countsFromLog(exampleLog(), "demo", "demo-7", exampleIds);
it("uses same-skill trends before volume and labels sparse starting points", () => {
  expect(recommend(playerDNA(rows))).toEqual({ skill: "serve", reason: "trend" });
  expect(recommend(playerDNA(rows.filter((r) => r.game <= 3)))).toEqual({
    skill: "attack",
    reason: "volume",
  });
  expect(recommend(playerDNA([]))).toEqual({ skill: "receive", reason: "starter" });
  expect(
    recommend(playerDNA([{ skill: "dig", game: 1, result: "missed", area: 4, attempts: 4 }]))
      .reason,
  ).toBe("starter");
});
it("caps live rounds, gives a reachable goal and removes stale results after undo", () => {
  let w: Week = {};
  for (let i = 0; i < 11; i++) w = change(w, 0, true);
  expect(summarize(w)).toMatchObject({ base: 10, target: 10, delta: null });
  expect(change(w, 0, 2)).toBe(w);
  w = change(w, 2, 0);
  expect(summarize(w)).toMatchObject({ repeat: 0, delta: -10, done: 2 });
  expect(summarize(change(w, 0, "undo"))).toMatchObject({
    base: null,
    target: null,
    delta: null,
    done: 1,
  });
  expect(summarize(change(w, 2, "clear")).repeat).toBeNull();
});
it("rejects invalid totals, invents no sequence and excludes the middle drill from progress", () => {
  let w: Week = {};
  for (const input of [11, -1, 4.5, NaN, Infinity]) expect(change(w, 0, input)).toBe(w);
  w = change(w, 0, 0);
  expect(change(w, 0, "undo")).toBe(w);
  expect(change(w, 0, true)).toBe(w);
  expect(summarize({ ...w, 1: 10, 2: 1 })).toMatchObject({
    target: 1,
    base: 0,
    repeat: 1,
    delta: 1,
    done: 3,
  });
});
for (const locale of ["he", "en", "ru"] as const) {
  it(locale + " keeps the same test conditions, isolates skills and supports manual return", () => {
    const show = () => render(<PlayerDNA locale={locale} rows={rows} open={() => {}} />);
    let view = show();
    const get = (s: string) =>
      view.container.querySelector<HTMLElement>("[data-training-" + s + "]")!;
    const click = (s: string) => fireEvent.click(get(s));
    const set = (s: string, value: string) => fireEvent.change(get(s), { target: { value } });
    fireEvent.click(view.container.querySelector("summary")!);
    expect(get("skill")).toHaveValue("serve");
    const initial = get("drill").textContent;
    for (let i = 0; i < 10; i++) click(i < 6 ? "hit" : "miss");
    expect(get("target")).toHaveTextContent("7 / 10");
    click("next");
    expect(get("drill").textContent).not.toBe(initial);
    set("manual", "1");
    click("next");
    expect(get("drill").textContent).toBe(initial);
    set("manual", "8");
    expect(get("recap")).toHaveTextContent("+2");
    set("skill", "block");
    expect(get("recap")).toBeNull();
    click("hit");
    click("undo");
    expect(get("score")).toHaveTextContent("0 / 0");
    set("skill", "serve");
    expect(get("recap")).toHaveTextContent("+2");
    click("reset");
    expect(get("recap")).toBeNull();
    view.unmount();
    view = show();
    expect(get("score")).toHaveTextContent("0 / 0");
    expect(get("recap")).toBeNull();
  });
}
it("offers a manual starting drill even without records and never manufactures trends", () => {
  const { container } = render(<PlayerDNA locale="he" rows={[]} open={() => {}} />);
  expect(container.querySelector('[data-training-reason="starter"]')).toBeTruthy();
  expect(container.querySelector("[data-training-drill]")?.textContent).toContain("הגשה");
  expect(container.querySelector("[data-training-recap]")).toBeNull();
});

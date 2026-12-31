import { it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { goals, balances, coachWords } from "@/lib/next-touch/session-focus";
import { quickCourt, editableBlocks, type QuickInput } from "@/lib/next-touch/quick-court";
import { planSchema, totalMinutes } from "@/lib/next-touch/court-model";
import { QuickCourt } from "@/components/next-touch/quick-court";
vi.mock("@/components/next-touch/locale-provider", () => ({
  useLocale: () => ({ locale: "he", t: (k: string) => k }),
}));
vi.mock("@/components/next-touch/court-advanced", () => ({ LogisticsFields: () => null }));
afterEach(cleanup);
const base: QuickInput = {
  minutes: 60,
  participants: 12,
  logistics: { staff: 1, balls: 14, courts: 1, openArea: false },
  net: true,
  level: "mixed",
  locale: "he",
  goal: "receive",
};
for (const locale of ["he", "en", "ru"] as const) {
  it("keeps each goal in the preview, editable blocks and real plan schema · " + locale, () => {
    for (const net of [false, true]) {
      const names = new Set();
      for (const goal of goals) {
        const plan = quickCourt({ ...base, locale, goal, net });
        const blocks = editableBlocks(plan);
        expect(
          planSchema.safeParse({
            ...base,
            blocks,
            title: "demo",
            equipment: "",
            startsAt: "2026-12-31T10:00:00.000Z",
          }).success,
        ).toBe(true);
        names.add(blocks[7]!.name);
        expect(blocks[4]!.cue).toContain(plan.observation);
        expect(blocks[4]!.setup).toContain(coachWords.coach[locale]);
        expect(blocks.every((b) => !b.exerciseVersionId && !b.catalogRef)).toBe(true);
        expect(totalMinutes(blocks)).toBe(60);
        expect(blocks[7]!.groups).toEqual(net ? [6, 6] : [3, 3, 3, 3]);
      }
      expect(names.size).toBe(4);
    }
  });
}
it("keeps every observation inside the link drill and assigns every group exactly once", () => {
  for (const balance of balances)
    for (const minutes of [30, 31, 44, 45, 59, 60, 75, 90])
      for (const staff of [1, 2, 3, 6])
        for (let participants = 4; participants <= 16; participants++) {
          const balls = Math.ceil(participants / 4);
          const r = quickCourt({
            ...base,
            balance,
            minutes,
            participants,
            logistics: { ...base.logistics, balls, staff },
          });
          expect(r.groups!.length).toBeLessThanOrEqual(balls);
          expect(r.groups!.reduce((a, b) => a + b, 0)).toBe(participants);
          expect(r.windows!.flatMap((w) => w.assignments.map((a) => a.group))).toEqual(
            r.groups!.map((_, i) => i + 1),
          );
          let cursor = r.timeline![4]!.from;
          for (const wave of r.windows!) {
            expect(wave.from).toBe(cursor);
            expect(wave.to).toBeGreaterThan(cursor);
            expect(wave.assignments.every((a) => a.coach <= staff)).toBe(true);
            cursor = wave.to;
          }
          expect(cursor).toBe(r.timeline![4]!.to);
          expect(r.timeline!.at(-1)!.to).toBe(minutes);
        }
});
it("shifts technical and game time without losing transition or water breaks", () => {
  const [technique, balanced, game] = balances.map((balance) => quickCourt({ ...base, balance }));
  expect(technique!.control!).toBeGreaterThan(balanced!.control!);
  expect(game!.play!).toBeGreaterThan(balanced!.play!);
  for (const plan of [technique, game])
    expect(plan!.blocks!.filter((b) => b.kind !== "exercise")).toEqual(
      balanced!.blocks!.filter((b) => b.kind !== "exercise"),
    );
});
it("highlights groups, invalidates stale approval and only replaces after confirmation", () => {
  const apply = vi.fn();
  const { container, getByTestId } = render(
    <QuickCourt {...base} apply={apply} setLogistics={vi.fn()} />,
  );
  const click = (s: string) => fireEvent.click(container.querySelector(s)!);
  click("summary");
  click('[data-goal="receive"]');
  fireEvent.click(getByTestId("quick-net"));
  expect(container.querySelectorAll("[data-player]")).toHaveLength(12);
  click(".nt-plan-waves button:nth-child(3)");
  expect(container.querySelector("[data-observed=true]")?.getAttribute("data-group")).toBe("3");
  fireEvent.click(getByTestId("quick-apply"));
  click('[data-balance="play"]');
  expect(container.querySelector("[data-testid=quick-confirm]")).toBeNull();
  fireEvent.click(getByTestId("quick-apply"));
  fireEvent.click(getByTestId("quick-cancel"));
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(getByTestId("quick-apply"));
  fireEvent.click(getByTestId("quick-confirm"));
  expect(apply).toHaveBeenCalledTimes(1);
  expect(apply.mock.calls[0]![0][7].name).toBe("קבלה שמייצרת התקפה");
  expect(totalMinutes(apply.mock.calls[0]![0])).toBe(60);
});

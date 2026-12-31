import { it, afterEach, expect, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { DraftLibrary } from "@/components/next-touch/drill-shelf";
import { DrillArt } from "@/components/next-touch/exercise-diagram";
import {
  buildEntries,
  diagramSchema,
  type VersionRow,
  type ReviewRow,
} from "@/lib/next-touch/exercise-model";
import type { CatalogData } from "@/lib/next-touch/catalog.functions";
import seed from "@/lib/next-touch/catalog-seed.json";
import { newBlock, planSchema, totalMinutes, type CourtBlock } from "@/lib/next-touch/court-model";
import {
  clearFacets,
  choices,
  copy,
  focuses,
  insertDrill,
  matches,
  preview,
} from "@/lib/next-touch/drill-shelf";
const options = vi.hoisted(() => ({ locale: "he" }));
vi.mock("@/components/next-touch/locale-provider", () => ({
  useLocale: () => ({ locale: options.locale, t: (key: string) => key }),
}));
vi.mock("@/components/next-touch/catalog-workspace", () => ({ useCatalog: () => ({}) }));
afterEach(cleanup);
const court = seed
  .filter((s) => s.domain === "court")
  .map((d) => ({
    ...d,
    id: crypto.randomUUID(),
    version: 1,
    exercise_id: crypto.randomUUID(),
    created_at: "",
    created_by: null,
  })) as unknown as VersionRow[];
const v = court[2]!;
const data: CatalogData = {
  access: true,
  accountState: "approved",
  owner: false,
  canAuthor: false,
  userId: "staff",
  favorites: [],
  reviews: [],
  scopes: [],
  exercises: court.map((d) => ({ id: d.exercise_id, domain: "court", created_at: "" })),
  versions: court,
};
const ctx = {
  participants: 12,
  minutes: 60,
  blocks: [
    newBlock(),
    { ...newBlock("water"), name: "water" },
    { ...newBlock("transition"), name: "transition" },
    { ...newBlock("closing"), name: "closing" },
  ],
  logistics: { balls: 14, staff: 1, courts: 1, openArea: false },
};
it("classifies the original court drills, combines all facets and renders every available diagram", () => {
  expect(court.length).toBeGreaterThanOrEqual(12);
  for (const row of court) {
    expect(focuses.some((goal) => matches(row, { ...clearFacets, goal }))).toBe(true);
    const diagram = diagramSchema.parse(row.diagram);
    const screen = render(<DrillArt diagram={diagram} title="test" />);
    expect(screen.container.querySelectorAll("[data-step]").length).toBe(diagram.arrows.length);
    screen.unmount();
  }
  expect(matches(v, { goal: "receive", kit: "targets", group: "triads" })).toBe(true);
  expect(matches(v, { goal: "receive", kit: "net", group: "triads" })).toBe(false);
  expect(matches(v, { goal: "receive", kit: "targets", group: "pairs" })).toBe(false);
});
it("uses an approved version in its own locale, never silently substitutes it for a chosen draft", () => {
  const draft = { ...v, id: crypto.randomUUID(), version: 2, texts: { en: v.texts.en! } };
  const entries = buildEntries(data.exercises, [draft, v]);
  const approved: ReviewRow = {
    id: "r",
    version_id: v.id,
    decision: "approved",
    locale: "en",
    note: "",
    reviewer_id: "test",
    created_at: "",
  };
  expect(choices(entries, "en", [approved])[0]?.v.id).toBe(v.id);
  expect(choices(entries, "en", [approved], draft.id)[0]?.state).toBe("draft");
  expect(choices(entries, "he", [approved])[0]?.state).toBe("draft");
  expect(choices(entries, "en", [{ ...approved, decision: "rejected" }], v.id)).toEqual([]);
  expect(
    choices(entries, "he", [{ ...approved, locale: "he", decision: "changes_requested" }]),
  ).toEqual([]);
});
it("preserves edits, closing blocks, duration, capacity limits and 13 players", () => {
  const b = { ...newBlock(), name: "mine" };
  const blocks = [b, ...ctx.blocks.slice(1)];
  const next = insertDrill(blocks, { ...newBlock(), name: "new" });
  expect(next[0]).toBe(b);
  expect(next.slice(2)).toEqual(blocks.slice(1));
  expect(next[1]?.name).toBe("new");
  expect(blocks).toHaveLength(4);
  const full = Array.from({ length: 40 }, () => ({ ...newBlock(), name: "old" }));
  expect(insertDrill(full, newBlock())).toBe(full);
  expect(preview(v, { ...ctx, blocks: full })).toEqual({ error: "full" });
  const p = preview(v, { ...ctx, participants: 13, blocks });
  if (p.error) throw new Error(p.error);
  expect(p.groups).toEqual([4, 3, 3, 3]);
  expect(p.total).toBe(totalMinutes(blocks) + v.attributes.minutes);
  expect(preview(v, { ...ctx, participants: 0 }).error).toBe("invalid");
});
for (const l of ["he", "en", "ru"] as const)
  it(
    "shows exact preview, steps and draft state and pins the selected version on click in " + l,
    () => {
      options.locale = l;
      const apply = vi.fn();
      const ui = render(<DraftLibrary data={data} {...ctx} preferred={v.id} apply={apply} />);
      fireEvent.click(ui.getByLabelText(copy.next[l] + " 2"));
      expect(ui.container.querySelector(".nt33-tabs [aria-pressed=true]")?.textContent).toBe("2");
      expect(apply).not.toHaveBeenCalled();
      fireEvent.click(ui.getByText(copy.add[l]));
      expect(apply).toHaveBeenCalledTimes(1);
      const result = apply.mock.calls[0]![0] as CourtBlock[];
      expect(result).toHaveLength(4);
      expect(result[0]).toMatchObject({
        id: ctx.blocks[0]!.id,
        name: v.texts[l]!.title,
        diagram: v.diagram,
        catalogRef: { versionId: v.id, locale: l, reviewed: false },
        groups: [3, 3, 3, 3],
      });
      expect(
        planSchema.safeParse({
          ...ctx,
          blocks: result,
          title: "Training",
          equipment: "",
          startsAt: "2026-12-31T14:00:00.000Z",
        }).success,
      ).toBe(true);
    },
  );
it("disables insertion on shortage and never selects a different version for an unavailable link", () => {
  const apply = vi.fn();
  const props = { ...ctx, apply, data, logistics: { ...ctx.logistics, balls: 1 } };
  const ui = render(<DraftLibrary {...props} preferred={v.id} />);
  fireEvent.click(ui.container.querySelector(".nt33-add")!);
  expect(apply).not.toHaveBeenCalled();
  ui.rerender(<DraftLibrary key="change" {...props} preferred="missing" />);
  expect(ui.container.querySelector(".nt33-add")).toBeNull();
});

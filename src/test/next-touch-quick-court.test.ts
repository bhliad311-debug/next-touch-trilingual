import { describe, it, expect } from "vitest";
import { quickCourt, editableBlocks, type QuickInput } from "@/lib/next-touch/quick-court";
import { planSchema, totalMinutes } from "@/lib/next-touch/court-model";
const standard: QuickInput = {
  participants: 12,
  minutes: 60,
  net: true,
  level: "mixed",
  locale: "he",
  logistics: { staff: 1, balls: 14, courts: 1, openArea: false },
};
describe("quick court plan", () => {
  for (const locale of ["he", "ru", "en"] as const)
    it("creates complete editable manual drafts in " + locale, () => {
      for (const level of ["start", "mixed", "challenge"] as const) {
        const r = quickCourt({ ...standard, locale, level });
        const blocks = editableBlocks(r);
        expect(
          planSchema.safeParse({
            ...standard,
            title: "Practice",
            equipment: "14 balls, one net",
            startsAt: new Date().toISOString(),
            blocks,
          }).success,
        ).toBe(true);
        expect(blocks.every((b) => !b.catalogRef && !b.exerciseVersionId)).toBe(true);
        expect(blocks.filter((b) => b.kind === "exercise")).toHaveLength(4);
        expect(editableBlocks(r)[0]?.id).not.toBe(blocks[0]?.id);
      }
    });
  it("includes everyone and allocates the exact minutes including overhead", () => {
    for (let participants = 4; participants <= 16; participants++)
      for (let minutes = 30; minutes <= 90; minutes++) {
        const result = quickCourt({
          ...standard,
          participants,
          minutes,
          logistics: { ...standard.logistics, balls: Math.ceil(participants / 4) },
        });
        expect(result.timeline?.at(-1)?.to).toBe(minutes);
        expect(totalMinutes(editableBlocks(result))).toBe(minutes);
        expect(result.groups?.every((n) => n >= 2 && n <= 4)).toBe(true);
        expect(result.groups?.reduce((a, b) => a + b, 0)).toBe(participants);
        expect(result.timeline?.every((b) => b.minutes > 0)).toBe(true);
      }
  });
  it("shows rotation for odd teams, accommodates scarce balls and avoids a net when absent", () => {
    const x = { ...standard, participants: 11, logistics: { ...standard.logistics, balls: 3 } };
    const play = editableBlocks(quickCourt(x))[7]!;
    expect(play.groups).toEqual([6, 5]);
    expect(play.instructions).toContain("מחליפים");
    const alt = editableBlocks(quickCourt({ ...x, net: false }))[7]!;
    expect(alt.groups).toEqual([4, 4, 3]);
    expect(alt.name).toContain("רצף");
  });
  it("blocks invalid resources and invalid sizes", () => {
    for (const change of [
      { minutes: 29 },
      { minutes: 91 },
      { minutes: Infinity },
      { participants: 3 },
      { participants: 4.5 },
      { participants: 17 },
      ...[{ balls: 2 }, { staff: 0 }, { courts: 0 }, { balls: 101 }].map((p) => ({
        logistics: { ...standard.logistics, ...p },
      })),
    ]) {
      const result = quickCourt({ ...standard, ...change });
      expect(result.error).toBeTruthy();
      expect(editableBlocks(result)).toEqual([]);
    }
  });
});

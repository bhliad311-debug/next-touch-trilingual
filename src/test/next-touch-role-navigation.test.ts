import { describe, it, expect } from "vitest";
import {
  activeItem,
  destination,
  navContext,
  navItems,
  navText,
} from "@/lib/next-touch/role-navigation";
import type { TodayContext, TodayResult } from "@/lib/next-touch/today-model";
import { GUIDE } from "@/lib/next-touch/guide-model";
import { examples } from "@/lib/next-touch/examples";
import { readFileSync } from "node:fs";

const staff: TodayContext = {
  key: "staff:A",
  kind: "staff",
  teamId: "A",
  athleteId: null,
  label: "",
  teamName: "",
};
const family: TodayContext = {
  ...staff,
  key: "guardian:B",
  kind: "guardian",
  teamId: "C",
  athleteId: "B",
};
const data: TodayResult = {
  state: "approved",
  owner: true,
  denied: false,
  requested: null,
  selectedKey: staff.key,
  contexts: [staff, family],
  detail: null,
};
describe("role navigation", () => {
  it("uses only a verified selection, never owner or query text alone", () => {
    expect(navContext(undefined, "staff:A", true)).toBeNull();
    expect(navContext(data, undefined, false)).toBeNull();
    expect(navContext(data, undefined, true)).toEqual(staff);
    expect(navContext(data, staff.key, true)).toBeNull();
    expect(navContext({ ...data, requested: family.key }, family.key, true)).toBeNull();
    expect(
      navContext({ ...data, requested: family.key, selectedKey: family.key }, family.key, false),
    ).toEqual(family);
    for (const patch of [
      { state: "suspended" as const },
      { state: "pending" as const },
      { denied: true },
      { contexts: [family] },
      { contexts: [] },
    ]) {
      expect(navContext({ ...data, ...patch }, undefined, true)).toBeNull();
    }
  });
  it("keeps the right team and child on links", () => {
    expect(destination("games", staff)).toEqual({
      to: "/training",
      search: { mode: "match", team: "A" },
    });
    expect(destination("family", family).search).toEqual({ tab: "guardians", team: "C" });
    expect(destination("progress", family).search).toEqual({ goal: false, profile: "B" });
    expect(destination("today", family).search).toEqual({ ctx: "guardian:B" });
    expect(destination("today", null).search).toEqual({});
  });
  it("resolves exactly five primary destinations per role in each language", () => {
    for (const role of ["staff", "trainee", "guardian", "adult", undefined] as const) {
      const items = navItems(role);
      expect(new Set(items).size).toBe(5);
      for (const locale of ["he", "ru", "en"] as const) {
        const words = items.map((i) => navText(i, locale));
        expect(words.every(Boolean)).toBe(true);
        expect(new Set(words).size).toBe(5);
      }
      for (const item of items) {
        const { to, search } = destination(item, null);
        expect(
          activeItem(
            role,
            to,
            "mode" in search ? search.mode : null,
            "tab" in search ? search.tab : null,
          ),
        ).toBe(item);
      }
    }
    expect(activeItem("trainee", "/training", "tactics", null)).toBe("academy");
    expect(activeItem("staff", "/training", "match", null)).toBe("games");
    expect(activeItem("guardian", "/training", "match", null)).toBeUndefined();
  });
  it("tracks every registered feature and sample in the roadmap", () => {
    const audit = readFileSync("docs/next-touch-roadmap.md", "utf8");
    const lines = audit.split("\n").filter((l) => l.startsWith("| `"));
    expect(lines).toHaveLength(GUIDE.length);
    expect(audit).toContain(`${GUIDE.length} פריטים · ${new Set(GUIDE.map(e=>e.target)).size} יעדים שונים · ${examples.length} צילומי מסך · ${GUIDE.length-examples.length} איורים`);
    for (const entry of GUIDE) {
      const line = lines.find((l) => l.startsWith("| `" + entry.id + "` |"));
      expect(line).toContain("| " + entry.target + " |");
      expect(line).toContain(examples.some((id) => id === entry.id) ? "| ✓ |" : "| איור |");
    }
  });
});

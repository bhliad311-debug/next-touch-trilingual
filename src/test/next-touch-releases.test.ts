import { describe, it, expect } from "vitest";
import { currentVersion, hasSeen, markSeen, notesFor, releases } from "@/lib/next-touch/releases";
import { guideFor, guideAccess, GUEST, GUIDE, type GuideId } from "@/lib/next-touch/guide-model";

const player = guideAccess(true, {
  state: "approved",
  owner: false,
  contexts: [{ kind: "trainee" }],
});
const parent = guideAccess(true, {
  state: "approved",
  owner: false,
  contexts: [{ kind: "guardian" }],
});
const coach = guideAccess(true, { state: "approved", owner: false, contexts: [{ kind: "staff" }] });
describe("release notes", () => {
  it("uses unique, ordered versions and keeps all published features in the guide", () => {
    const ids = new Set(GUIDE.map((i) => i.id));
    const versions = releases.map((r) => r.version);
    expect(versions[0]).toBe(currentVersion);
    expect(new Set(versions).size).toBe(versions.length);
    expect(versions).toEqual(
      [...versions].sort((a, b) => b.localeCompare(a, "en", { numeric: true })),
    );
    for (const release of releases) {
      expect(release.version).toMatch(/^\d+\.\d+(\.\d+)?$/);
      expect(new Set<GuideId>(release.features).size).toBe(release.features.length);
      for (const id of release.features) expect(ids.has(id)).toBe(true);
    }
  });
  it("reuses only localized authorized guide targets including instructions", () => {
    for (const locale of ["he", "en", "ru"] as const)
      for (const access of [player, parent, coach]) {
        const visible = guideFor(access, locale).flatMap((s) => s.items);
        const all = notesFor(access, locale);
        expect(all[0]?.version).toBe(currentVersion);
        expect(all[0]?.items.map(i=>i.id)).toEqual(["studyAssistant"]);
        expect(all[1]?.items.map(i=>i.id)).toEqual(["tactics"]);
        if(access!==parent) expect(all[2]?.version).toBe("4.0");
        const notes = all.slice(access===parent ? 2 : 3);
        expect(notes[0]?.version).toBe("3.9");
        expect(notes[1]?.version).toBe("3.8");
        expect(notes[2]?.version).toBe(access === parent ? "3.7" : access === coach ? "3.6" : "3.4.1");
        for (const r of all) {
          expect(r.title.trim()).toBeTruthy();
          for (const item of r.items) expect(visible).toContainEqual(item);
        }
      }
  });
  it("opens the rally diagram only through approved Learn access in all locales", () => {
    for (const locale of ["he", "en", "ru"] as const) {
      for (const scope of [player, parent, coach]) {
        const release = notesFor(scope, locale).find((r) => r.version === "1.7");
        expect(release?.items).toMatchObject([{id: "rallyLab", target: "rallyLab"}]);
      }
      for (const scope of [GUEST, guideAccess(true, null)]) {
        expect(guideFor(scope, locale).flatMap((s) => s.items).map((i) => i.id)).not.toContain("rallyLab");
      }
    }
  });
  it("keeps other roles and unapproved accounts out", () => {
    const ids = (a: typeof player) => notesFor(a, "he").flatMap((r) => r.items.map((i) => i.id));
    expect(ids(player)).toContain("attackSide");
    expect(ids(player)).not.toContain("quickPlan");
    expect(ids(parent)).not.toContain("quickPlan");
    expect(ids(coach)).toContain("quickPlan");
    expect(ids(player)).toContain("playerXp");
    expect(ids(parent)).not.toContain("playerXp");
    expect(ids(coach)).not.toContain("playerXp");
    expect(ids(parent)).toContain("skillMap");
    expect(ids(player)).toContain("playerHome");
    expect(ids(parent)).not.toContain("playerHome");
    expect(ids(coach)).not.toContain("playerHome");
    expect(ids(player)).toContain("playerWeek");
    expect(ids(player)).toContain("missionAwards");
    expect(ids(parent)).not.toContain("missionAwards");
    expect(ids(coach)).not.toContain("missionAwards");
    expect(ids(parent)).toContain("decisions");
    expect(ids(player)).not.toContain("academyImport");
    expect(ids(parent)).not.toContain("academyImport");
    expect(ids(coach)).toContain("academyImport");
    expect(ids(parent)).toContain("academyPractice");
    expect(ids(parent)).toContain("analytics");
    for (const id of ["week", "playerWeek", "courtIQ", "dailyRound", "games"])
      expect(ids(parent)).not.toContain(id);
    expect(ids(coach)).toContain("games");
    expect(ids(coach)).not.toContain("playerWeek");
    expect(ids(guideAccess(true, null))).toEqual([]);
    expect(ids(GUEST)).toEqual([]);
    expect(
      ids(guideAccess(true, { state: "suspended", owner: true, contexts: [{ kind: "staff" }] })),
    ).toEqual([]);
  });
  it("acknowledges just one account and one version even without browser storage", () => {
    markSeen("synthetic-a");
    expect(hasSeen("synthetic-a")).toBe(true);
    expect(hasSeen("synthetic-b")).toBe(false);
    expect(hasSeen("synthetic-a", "9999.1")).toBe(false);
  });
});

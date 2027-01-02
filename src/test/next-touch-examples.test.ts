import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { guideFor, guideAccess, type GuideAccess } from "@/lib/next-touch/guide-model";
import { examples, captions, exampleSrc, previewsFor } from "@/lib/next-touch/examples";
import { currentVersion, notesFor } from "@/lib/next-touch/releases";

const role = (kind: GuideAccess["kinds"][number]) =>
  guideAccess(true, { state: "approved", owner: false, contexts: [{ kind }] });
const available = (access: GuideAccess, q = "") =>
  previewsFor(guideFor(access, "en", q).flatMap((s) => s.items)).map((x) => x.id);
it("keeps previews on the same filtered destinations as the guide", () => {
  const learn = ["studyAssistant", "academyPractice", "openCourt", "receiveCourt", "rallyLab"];
  expect(available(role("trainee"))).toEqual([...examples.slice(0, 8), ...learn, "calendar", "connection", "clips"]);
  expect(available(role("guardian"))).toEqual([
    "analytics",
    "tactics",
    "decisions",
    "skillMap",
    ...learn,
    "calendar",
    "familyCenter",
    "connection",
  ]);
  expect(available(role("staff"))).toEqual([
    "analytics",
    "tactics",
    "decisions",
    "skillMap",
    ...learn,
    "quickPlan",
    "library",
    "courtPlan",
    "attendance",
    "livePractice",
    "calendar",
    "addSession",
    "matchLab",
    "coachReports",
    "connection",
    "clips",
  ]);
  expect(available(role("adult"))).toEqual(["tactics", "decisions", "skillMap", ...learn, "connection", "clips"]);
  expect(available(role("trainee"), "heatmaps")).toEqual(["analytics"]);
  expect(available(role("trainee"), "zzzzzzzzzz")).toEqual([]);
  expect(
    guideFor(guideAccess(true, null), "he")
      .flatMap((s) => s.items)
      .some((x) => x.id === "gallery"),
  ).toBe(false);
});
it("uses locally packaged screenshots with localized descriptions, questions and answers", () => {
  for (const locale of ["he", "ru", "en"] as const) {
    for (const id of examples) {
      const image = readFileSync("public" + exampleSrc(id, locale));
      expect(image.toString("ascii", 8, 12)).toBe("WEBP");
      expect(image.length).toBeLessThan(90000);
      expect(captions[locale][id].every((s) => s.trim().length > 0)).toBe(true);
    }
    const guardian = notesFor(role("guardian"), locale);
    expect(guardian[0]?.version).toBe(currentVersion);
    expect(guardian[1]?.version).toBe("4.1");
    const history = guardian.slice(2);
    expect(notesFor(role("staff"), locale)[0]?.version).toBe(currentVersion);
    expect(notesFor(role("staff"), locale)[2]?.version).toBe("4.0");
    expect(notesFor(role("staff"), locale)[3]?.version).toBe("3.9");
    expect(notesFor(role("staff"), locale)[4]?.version).toBe("3.8");
    expect(notesFor(role("staff"), locale)[5]?.version).toBe("3.6");
    expect(history[0]?.version).toBe("3.9");
    expect(history[1]?.version).toBe("3.8");
    expect(history[2]?.version).toBe("3.7");
    expect(history[3]?.version).toBe("3.4.1");
    expect(history[4]?.version).toBe("3.1.6");
    expect(history.find((r) => r.version === "1.4")?.items[0]?.target).toBe("gallery");
  }
});

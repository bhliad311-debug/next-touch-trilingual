import { it, expect } from "vitest";
import {
  historyReport,
  historySchema,
  saveInput,
  correction,
  type WeeklyRead,
} from "@/lib/next-touch/court-history";
import { positions } from "@/lib/next-touch/athlete-card";
import { weeklyReads } from "@/lib/next-touch/development-hub";
import { notesFor } from "@/lib/next-touch/releases";
import { guideAccess, GUEST } from "@/lib/next-touch/guide-model";
const dates = ["2026-12-27", "2026-12-20", "2026-12-13", "2026-12-06", "2026-11-29"];
const record = (i: number): WeeklyRead => ({
  track: "outside",
  week: dates[i]!,
  shared: false,
  revision: 1,
  hits: [true, true, true],
});
it("explains the real axis of a miss on both physical courts", () => {
  for (const side of ["own", "far"] as const) {
    const read = { side, target: 4 as const };
    expect(correction(read, 4)).toBeNull();
    expect(correction(read, 5)).toBe("depth");
    expect(correction(read, 2)).toBe("lane");
    expect(correction(read, 6)).toBe("both");
    expect(correction(read, 0)).toBeNull();
  }
});
it("rejects malformed results, unscheduled dates and score injection", () => {
  const entry = {
    athlete: "00000000-0000-4000-8000-0000000000b1",
    week: dates[0],
    track: "setter",
    answers: [1, 3, 6],
  };
  expect(saveInput.safeParse(entry).success).toBe(true);
  for (const patch of [
    { answers: [1, 2, 7] },
    { answers: [1, 2] },
    { week: "2026-12-28" },
    { track: "owner" },
    { hits: [true, true, true] },
  ])
    expect(saveInput.safeParse({ ...entry, ...patch }).success).toBe(false);
});
it("rejects private staff rows, duplicates, future or expired entries", () => {
  const check = (rows: WeeklyRead[], self = true) =>
    historySchema.safeParse({ week: dates[0], rows, self }).success;
  expect(check([record(0)], false)).toBe(false);
  expect(check([{ ...record(0), shared: true }], false)).toBe(true);
  expect(check([record(0), record(0)])).toBe(false);
  for (const week of ["2026-11-01", "2027-01-03"])
    expect(check([{ ...record(0), week }])).toBe(false);
  expect(check([{ ...record(0), week: "2026-11-08" }])).toBe(true);
});
it("identifies repeated prompts across rotations only until the next successful read", () => {
  const attempts = [0, 1, 2, 3, 4].map(record);
  for (const row of attempts)
    row.hits = weeklyReads("outside", row.week).map((q) => q.index !== 1) as WeeklyRead["hits"];
  expect(historyReport(attempts, "setter").total).toBe(0);
  const report = historyReport(attempts, "outside");
  expect(report.total).toBe(15);
  expect(report.correct).toBe(12);
  expect(report.repeat).toMatchObject({ index: 1, missed: 3, tries: 3 });
  const last = attempts.find((a) => a.hits.includes(false))!;
  expect(historyReport([last], "outside").repeat).toBeUndefined();
  last.hits = [true, true, true];
  expect(historyReport(attempts.reverse(), "outside").repeat).toBeUndefined();
});
it("uses the first attempt independently of locale for every track in all five weeks", () => {
  for (const track of positions)
    for (const row of dates) {
      const ordered = weeklyReads(track, row);
      const submissions = ordered.map((q) => q.target);
      const input = {
        athlete: "00000000-0000-4000-8000-0000000000b1",
        week: row,
        track,
        answers: submissions,
      };
      expect(saveInput.parse(input).answers).toEqual(submissions);
    }
});
it("includes the new review in the guide and update history with role boundaries", () => {
  for (const l of ["he", "ru", "en"] as const) {
    expect(notesFor(GUEST, l)).toEqual([]);
    for (const kind of ["trainee", "guardian", "staff"] as const) {
      const allReleases = notesFor(
        guideAccess(true, { state: "approved", owner: false, contexts: [{ kind }] }),
        l,
      );
      expect(allReleases[0]?.version).toBe("4.2");
      expect(allReleases[0]?.items.map(i=>i.id)).toEqual(["studyAssistant"]);
      expect(allReleases[1]?.version).toBe("4.1");
      expect(allReleases[1]?.items.map(i=>i.id)).toEqual(["tactics"]);
      const versions = allReleases.slice(2);
      expect(versions[0]?.version).toBe(kind === "guardian" ? "3.9" : "4.0");
      if (kind !== "guardian") expect(versions[0]?.items.map(i=>i.id)).toEqual(["clips"]);
      const withChecks = kind === "guardian" ? versions : versions.slice(1);
      expect(withChecks[0]?.version).toBe("3.9");
      expect(withChecks[0]?.items.map(i => i.id)).toEqual(kind === "staff" ? ["connection", "livePractice"] : ["connection"]);
      expect(withChecks[0]?.items[0]?.target).toBe("connection");
      const allVersions = withChecks.slice(1);
      expect(allVersions[0]?.version).toBe("3.8");
      expect(allVersions[0]?.items.map(i => i.id)).toEqual(kind === "staff" ? ["connection", "attendance"] : ["connection"]);
      const historyForRole = allVersions.slice(1);
      if (kind === "staff") {
        expect(historyForRole.slice(0, 2).map((r) => r.version)).toEqual(["3.6", "3.5"]);
      }
      for (const [version, id] of [
        ["3.6", "coachReports"],
        ["3.5", "matchLab"],
      ] as const) {
        const items = historyForRole.filter((r) => r.version === version).flatMap((r) => r.items);
        expect(items.map((item) => item.id)).toEqual(kind === "staff" ? [id] : []);
      }
      const family = historyForRole.filter((r) => r.version === "3.7");
      expect(family.flatMap((r) => r.items.map((item) => item.id))).toEqual(
        kind === "guardian" ? ["familyCenter"] : [],
      );
      const [patch, ...visible] = historyForRole.slice(kind === "staff" ? 2 : kind === "guardian" ? 1 : 0);
      expect(patch?.version).toBe("3.4.1");
      expect(patch?.items.map(item=>item.id)).toEqual(kind==="staff"?["academyPractice","courtPlan","livePractice","gallery"]:["academyPractice","gallery"]);
      if (kind === "staff") {
        expect(visible[0]?.version).toBe("3.4");
        expect(visible[0]?.items.map(i=>i.id)).toEqual(["livePractice","attendance","runSession"]);
        expect(visible[1]?.version).toBe("3.3");
        expect(visible[1]?.items.map(i=>i.id)).toEqual(["library"]);
        expect(visible[2]?.version).toBe("3.2");
        expect(visible[2]?.items.map(i=>i.id)).toEqual(["quickPlan"]);
      } else expect(visible.some(r => r.version==="3.2"||r.version==="3.3"||r.version==="3.4")).toBe(false);
      const [academy,home,welcome,explore,navigation,fix,recap,hub,history,plan,dna,role,play,sketch,latest,current,...list] = visible.slice(kind==="staff"?3:0);
      expect(academy?.version).toBe("3.1.6");
      expect(academy?.items.map(i=>i.id)).toEqual(["academyPractice"]);
      expect(home?.version).toBe("3.1.5");
      expect(home?.items.map(i=>i.id)).toEqual(["today"]);
      expect(welcome?.version).toBe("3.1.4");
      expect(welcome?.items.map(i=>i.id)).toEqual(["tour","gallery"]);
      expect(explore?.version).toBe("3.1.3");
      expect(explore?.items.map(i=>i.id)).toEqual(["gallery"]);
      expect(navigation?.version).toBe("3.1.2");
      expect(navigation?.items.map(i=>i.id)).toEqual(["today"]);
      expect(fix?.version).toBe("3.1.1");
      expect(fix?.items.map(i=>i.id)).toEqual(kind==="staff"?["news","games"]:["news"]);
      expect(recap?.version).toBe("3.1");
      expect(recap?.items.map(i=>i.id)).toEqual(kind==="trainee"?["playerHub","analytics"]:["analytics"]);
      expect(hub?.version).toBe("3.0");
      expect(hub?.items.map(i=>i.id)).toEqual(kind==="trainee"?["playerHub","analytics"]:["analytics"]);
      expect(history?.version).toBe("2.9");
      expect(history?.items.map(i=>i.id)).toEqual(["practiceFocus"]);
      expect(plan?.version).toBe("2.8");
      expect(plan?.items.map(i=>i.id)).toEqual(["practiceFocus"]);
      expect(dna?.version).toBe("2.7");
      expect(dna?.items.map(i=>i.id)).toEqual(["analytics"]);
      expect(role?.version).toBe("2.6");
      expect(role?.items.map(i=>i.id)).toEqual(["roleTrack"]);
      expect(play?.version).toBe("2.5");
      expect(play?.items.map(i=>i.id)).toEqual(["tactics"]);
      expect(sketch?.version).toBe("2.4");
      expect(sketch?.items.map(i=>i.id)).toEqual(["tactics"]);
      expect(latest?.version).toBe("2.3");
      expect(latest?.items.map(i=>i.id)).toEqual(["receiveCourt"]);
      expect(current?.version).toBe("2.2");
      expect(current?.items.map(i=>i.id)).toEqual(["openCourt"]);
      expect(list[0]!.version).toBe("2.1.4");
      expect(list[0]!.items.map(i => i.id)).toEqual([
        ...(kind==="staff"?["games","library"]:[]), "lessons","feedback","account",
      ]);
      expect(list[1]!.version).toBe("2.1.3");
      expect(list[1]!.items.map((i) => i.id)).toEqual(
        kind === "staff" ? ["roster", "guardians", "account"] :
        kind === "guardian" ? ["guardians", "account"] : ["account"],
      );
      const previous = list.slice(2);
      expect(previous.slice(0, 4).map((n) => n.version)).toEqual(["2.1.2", "2.1.1", "2.1", "2.0"]);
      expect(previous[0]!.items.map((i) => i.id)).toEqual(["today", "calendar", "tactics", "progress"]);
      expect(previous[1]!.items.map((i) => i.id)).toEqual(
        kind === "trainee" ? ["habits", "appearance"] : ["appearance"],
      );
      expect(previous[2]!.items.map((i) => i.id)).toEqual(
        kind === "trainee" ? ["roleTrack", "development"] : ["roleTrack"],
      );
    }
  }
});

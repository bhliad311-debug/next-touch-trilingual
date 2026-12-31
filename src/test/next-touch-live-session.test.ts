import { describe, it, expect } from "vitest";
import {
  coverage,
  eligibleRoster,
  remaining,
  rounds,
  seasonWeeks,
  type Attempt,
  type Player,
} from "@/lib/next-touch/live-session";
import { guideAccess } from "@/lib/next-touch/guide-model";
import { notesFor } from "@/lib/next-touch/releases";

const player = (id: string, state: Player["state"] = "attended"): Player => ({
  id,
  name: "Same name",
  state,
});
const attempt = (athlete: string, hit: boolean, goal: Attempt["goal"] = "receive"): Attempt => ({
  athlete,
  at: 100,
  round: 1,
  goal,
  hit,
  source: "coach",
});
describe("live coaching", () => {
  it("includes every present player once with balanced rounds for every roster size", () => {
    for (let n = 0; n <= 32; n++)
      for (const size of [3, 4, 5]) {
        const ids = Array.from({ length: n }, (_, i) => i);
        const groups = rounds(ids, size);
        expect(groups.flat()).toEqual(ids);
        expect(groups.every((g) => g.length >= Math.min(n, 3) && g.length <= 5)).toBe(true);
      }
    expect(rounds(Array(13).fill(1), 4).map((g) => g.length)).toEqual([4, 4, 5]);
  });
  it("intersects consent scope with active roster and exact session, never RSVP", () => {
    const rows = ["a", "b", "c", "d", "a"].map((athlete) => ({
      athlete,
      name: "Player",
      response: "yes" as const,
      editable: false,
      revision: 1,
    }));
    const marks = [
      { session_id: "other", athlete_id: "a", state: "attended" },
      { session_id: "this", athlete_id: "b", state: "absent" },
      { session_id: "this", athlete_id: "c", state: "attended" },
    ];
    const active = ["a", "b", "c", "x"].map((id) => ({ id }));
    expect(eligibleRoster("this", { staff: false, rows }, active, marks)).toEqual([]);
    expect(
      eligibleRoster("this", { staff: true, rows }, active, marks).map((p) => [p.id, p.state]),
    ).toEqual([
      ["a", "not_marked"],
      ["b", "absent"],
      ["c", "attended"],
    ]);
  });
  it("counts misses as watched but never treats missing as zero or exposes revoked attempts", () => {
    const roster = [player("a"), player("b"), player("c"), player("d", "absent")];
    const log = [
      attempt("a", false),
      attempt("a", true),
      attempt("b", false, "set"),
      attempt("d", true),
      attempt("gone", true),
    ];
    const all = coverage(roster, log);
    expect(all.seen).toBe(2);
    expect(all.unseen).toEqual([player("c")]);
    expect(all.log).toEqual(log.slice(0, 3));
    const set = coverage(roster, log, "set");
    expect(set.hits).toBe(0);
    expect(set.log).toHaveLength(1);
    expect(set.unseen).toEqual([player("a"), player("c")]);
    expect(coverage(roster, all.log.slice(0, -1)).seen).toBe(1);
  });
  it("uses the actual deadline across backgrounding and keeps pauses frozen", () => {
    expect(remaining({ left: 1000, deadline: 2000 }, 1500)).toBe(500);
    expect(remaining({ left: 1000, deadline: 2000 }, 70000)).toBe(0);
    expect(remaining({ left: 500, deadline: null }, 70000)).toBe(500);
  });
  it("counts only planned minutes in venue weeks for this team", () => {
    const event = {
      id: "s",
      team_id: "t",
      starts_at: "2027-01-02T22:15:00Z",
      title: "t",
      minutes: 60,
    };
    const weeks = seasonWeeks(
      [
        event,
        { ...event, team_id: "other" },
        { ...event, cancelled_at: "now" },
        { ...event, starts_at: "2027-01-02T21:59:00Z" },
      ],
      "t",
    );
    expect(weeks.map((x) => [x.date, x.minutes])).toEqual([
      ["2026-12-27", 60],
      ["2027-01-03", 60],
    ]);
  });
  it("shows live help only to staff in all three languages", () => {
    for (const l of ["he", "ru", "en"] as const)
      for (const kind of ["staff", "guardian", "trainee", "adult"] as const) {
        const entry = notesFor(
          guideAccess(true, { state: "approved", owner: false, contexts: [{ kind }] }),
          l,
        ).find((x) => x.version === "3.4");
        if (kind === "staff")
          expect(entry?.items[0]).toMatchObject({ id: "livePractice", target: "teamCalendar" });
        else expect(entry).toBeUndefined();
      }
  });
});

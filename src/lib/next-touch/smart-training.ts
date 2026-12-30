import type { playerDNA } from "./player-dna";
import type { Skill } from "./player-attempts";
import { minContacts } from "./practice-focus";

type Profile = ReturnType<typeof playerDNA>;
export type Step = 0 | 1 | 2;
export const steps = [0, 1, 2] as const;
export const attempts = 10;

// Same-skill decline first. Without a comparison use volume only to select
// a familiar skill. Never infer a deficit from a sparse sample or an absolute rate.
export function recommend(profile: Profile) {
  if (profile.falling) return { skill: profile.falling.skill, reason: "trend" as const };
  const frequent = profile.axes
    .filter((a) => a.now && a.now.total >= minContacts)
    .sort((a, b) => b.now!.total - a.now!.total)[0];
  if (frequent) return { skill: frequent.skill, reason: "volume" as const };
  return { skill: "receive" as Skill, reason: "starter" as const };
}

// A manually entered total carries no invented sequence of attempts.
type Round = readonly boolean[] | number;
export type Week = Partial<Record<Step, Round>>;
export type Event = "undo" | "clear" | boolean | number;
export function change(week: Week, step: Step, event: Event): Week {
  const round = week[step] ?? [];
  if (event === "clear") {
    const copy = { ...week };
    delete copy[step];
    return copy;
  }
  if (typeof event === "number") {
    if (
      !Number.isInteger(event) ||
      event < 0 ||
      event > attempts ||
      (typeof round !== "number" && round.length)
    )
      return week;
    return { ...week, [step]: event };
  }
  if (typeof round === "number") return week;
  if (event === "undo") return { ...week, [step]: round.slice(0, -1) };
  if (round.length >= attempts) return week;
  return { ...week, [step]: [...round, event] };
}
export function summarize(week: Week) {
  const rounds = steps.map((step) => {
    const value = week[step] ?? [];
    const manual = typeof value === "number";
    const count = manual ? attempts : value.length;
    const hits = manual ? value : value.filter(Boolean).length;
    return { step, count, hits, score: count === attempts ? hits : null, manual };
  });
  const base = rounds[0]!.score;
  const repeat = rounds[2]!.score;
  const target = base === null ? null : Math.min(base + 1, attempts);
  const delta = base === null || repeat === null ? null : repeat - base;
  const done = rounds.filter((r) => r.score !== null).length;
  return { rounds, base, repeat, target, delta, done };
}

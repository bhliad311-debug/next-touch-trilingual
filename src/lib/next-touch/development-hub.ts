import { type AthleteCardData, positions } from "./athlete-card";
import { jumpHeight, type JumpTest } from "./jump-tests";
import { court } from "./player-attempts";
import { farCourt } from "./guided-rally";

export type Track = (typeof positions)[number];
type Zone = (typeof court)[number];
export type Read = { side: "own" | "far"; target: Zone };
export const zonesFor = (side: Read["side"]) => (side === "own" ? court : farCourt);

// The perspective is always from behind our own baseline, even in RTL.
export const reads = {
  outside: [
    { side: "own", target: 4 },
    { side: "far", target: 1 },
    { side: "far", target: 5 },
    { side: "far", target: 3 },
    { side: "far", target: 6 },
  ],
  opposite: [
    { side: "own", target: 2 },
    { side: "far", target: 5 },
    { side: "far", target: 1 },
    { side: "far", target: 6 },
    { side: "far", target: 2 },
  ],
  setter: [
    { side: "own", target: 4 },
    { side: "own", target: 2 },
    { side: "own", target: 3 },
    { side: "own", target: 6 },
    { side: "own", target: 1 },
  ],
  middle: [
    { side: "own", target: 3 },
    { side: "own", target: 2 },
    { side: "own", target: 4 },
    { side: "own", target: 2 },
    { side: "own", target: 4 },
  ],
  libero: [
    { side: "own", target: 5 },
    { side: "own", target: 6 },
    { side: "own", target: 1 },
    { side: "own", target: 5 },
    { side: "own", target: 5 },
  ],
  learning: [
    { side: "own", target: 1 },
    { side: "own", target: 6 },
    { side: "own", target: 5 },
    { side: "own", target: 2 },
    { side: "own", target: 4 },
  ],
} as const satisfies Record<Track, readonly [Read, Read, Read, Read, Read]>;

// Two fresh reads per venue week in a five-week cycle. Replays stay deterministic.
export function weeklyReads(position: Track, week: string) {
  const offset = (Math.floor(Date.parse(week + "T00:00:00Z") / 604800000) * 2) % 5;
  return [0, 1, 2].map((i) => {
    const index = (i + offset + 5) % 5;
    return { ...reads[position][index]!, index };
  });
}

export function comparableHistory(goal: AthleteCardData["goal"], tests: JumpTest[]) {
  if (!goal?.active) return [];
  const kind = goal.metric.startsWith("block") ? "block" : "approach";
  return tests
    .filter((r) => r.published && r.method === goal.method && r.shoes === goal.shoes)
    .sort(
      (a, b) =>
        a.observed_on.localeCompare(b.observed_on) ||
        Date.parse(a.created_at) - Date.parse(b.created_at) ||
        a.id.localeCompare(b.id),
    )
    .flatMap((r) => {
      const height = jumpHeight(r, kind);
      if (height === null) return [];
      return [
        { date: r.observed_on, value: goal.metric.endsWith("_touch") ? r.reach + height : height },
      ];
    });
}

export function weeklyChallenge(data: AthleteCardData, week: string, quizCount: number | null) {
  if (!data.self || week !== data.week.from) return null;
  return {
    court: data.week.attended > 0,
    workout: data.week.workouts > 0,
    quiz: quizCount === null ? null : quizCount > 0,
  };
}

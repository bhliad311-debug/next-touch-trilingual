import type { FamilyCounts } from "./family-stat-counts";
import { insights, metricsFor } from "./match-insights";
import { skills } from "./player-attempts";
import { minContacts } from "./practice-focus";

// Always use the default positive outcome. Never compare one skill's rate to another's.
export function playerDNA(rows: FamilyCounts) {
  const axes = skills.map((skill) => {
    const metric = metricsFor(skill)[0]!;
    const {
      compare: { now, prior, change },
      points,
    } = insights(rows, skill, metric, 3, null);
    const delta =
      now && prior && now.total >= minContacts && prior.total >= minContacts ? change : null;
    return { skill, metric, now, prior, delta, recent: points.slice(-3) };
  });
  const games = rows.reduce((n, row) => Math.max(n, row.game), 0);
  const rising = axes
    .filter((a) => a.delta !== null && a.delta > 0)
    .sort((a, b) => b.delta! - a.delta!);
  const falling = axes
    .filter((a) => a.delta !== null && a.delta < 0)
    .sort((a, b) => a.delta! - b.delta!);
  return { games, axes, rising: rising[0], falling: falling[0] };
}

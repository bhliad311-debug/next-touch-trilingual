import { aggregate, outcomes, type Skill, type Attempt, type Outcome } from "./player-attempts";
import type { FamilyCounts } from "./family-stat-counts";

export type Period = 0 | 3 | 5;
export type Metric = Outcome | "servesIn";
export type Landing = { area: number; attempts: number };

// Coach histories arrive in creation order. Rank only played games by actual start.
export function orderedGames(games: { id: string; started_at: string | null; status: string }[]) {
  return games
    .filter(
      (g) =>
        (g.status === "completed" || g.status === "live") &&
        g.started_at &&
        Number.isFinite(Date.parse(g.started_at)),
    )
    .sort(
      (a, b) => Date.parse(a.started_at!) - Date.parse(b.started_at!) || a.id.localeCompare(b.id),
    )
    .map((g) => g.id);
}

// Project an already authorized staff log (or isolated demo) to the same anonymous buckets.
export function countsFromLog(
  log: readonly Attempt[],
  team: string,
  athlete: string,
  ids: readonly string[],
): FamilyCounts {
  const allowed = new Set(ids);
  const own = log.filter(
    (a) => a.teamId === team && a.athleteId === athlete && allowed.has(a.matchId),
  );
  const withData = new Set(own.map((a) => a.matchId));
  const order = new Map([...allowed].filter((id) => withData.has(id)).map((id, i) => [id, i + 1]));
  const buckets = new Map<string, FamilyCounts[number]>();
  for (const { matchId, skill, result, area } of own) {
    const game = order.get(matchId)!;
    const key = [game, skill, result, area].join(":");
    const prev = buckets.get(key);
    if (prev) prev.attempts++;
    else buckets.set(key, { game, skill, result, area, attempts: 1 });
  }
  return [...buckets.values()];
}

export const metricsFor = (skill: Skill): Metric[] =>
  skill === "serve" ? ["servesIn", ...outcomes.serve] : [...outcomes[skill]];
type Tally = Pick<ReturnType<typeof aggregate>, "n" | "servesIn" | "breakdown">;
export function measure(t: Tally, metric: Metric) {
  const m = metric === "servesIn" ? t.servesIn : t.breakdown.find((x) => x.result === metric);
  if (!t.n || !m) return null;
  return { hits: m.value, total: t.n, pct: m.percent! };
}
type Rate = ReturnType<typeof measure>;
// Difference in percentage points, rounded only after pooling attempts in each group.
export function difference(now: Rate, prior: Rate) {
  if (!now || !prior) return null;
  return Math.round(1000 * (now.hits / now.total - prior.hits / prior.total)) / 10 || 0;
}
export const pageSize = 5;
export function insights(
  rows: FamilyCounts,
  skill: Skill,
  metric: Metric,
  period: Period,
  game: number | null,
  olderPages = 0,
) {
  const total = rows.reduce((max, r) => Math.max(max, r.game), 0);
  const start = period ? Math.max(1, total - period + 1) : 1;
  const focus = game !== null && game >= start && game <= total ? game : null;
  const selected = rows.filter((r) => r.skill === skill);
  const sum = (from: number, to: number) =>
    aggregate(
      selected.filter((r) => r.game >= from && r.game <= to),
      skill,
      (r) => r.attempts,
    );
  const view = sum(focus ?? start, focus ?? total);
  const rate = measure(view, metric);
  // All history: compare the most recent recorded game with its immediate predecessor.
  // A range is compared only to a full, disjoint window of the same length.
  const length = focus ? 1 : period || 1;
  const end = focus ?? total;
  const first = end - length + 1;
  const now = focus || period ? rate : measure(sum(end, end), metric);
  const prior = first > length ? measure(sum(first - length, first - 1), metric) : null;
  const change = difference(now, prior);
  const pages = Math.ceil(Math.max(0, total - start + 1) / pageSize);
  const page = Math.max(0, Math.min(olderPages, pages - 1));
  const last = total - pageSize * page;
  const begin = Math.max(start, last - pageSize + 1);
  const points = Array.from({ length: Math.max(0, last - begin + 1) }, (_, i) => {
    const id = begin + i;
    return { id, value: measure(sum(id, id), metric) };
  });
  return {
    total,
    view,
    rate,
    focus,
    points,
    page,
    pages,
    compare: { now, prior, change, first, end, length },
  };
}

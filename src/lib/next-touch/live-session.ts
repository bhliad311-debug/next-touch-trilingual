import { venue, weekStart, type SessionLike } from "./session-flow";
import type { Goal } from "./session-focus";
import type { SessionTools } from "./session-tools";

export type Attempt = {
  athlete: string;
  at: number;
  goal: Goal;
  hit: boolean;
  source: "coach";
  round: number;
};
export type Player = { id: string; name: string; state: "attended" | "not_marked" | "absent" };
export type MarkRow = { session_id: string; athlete_id: string; state: string };
export function eligibleRoster(
  session: string,
  tools: Pick<SessionTools, "rows" | "staff">,
  active: readonly { id: string }[],
  marks: readonly MarkRow[],
): Player[] {
  if (!tools.staff) return [];
  const valid = new Set(active.map((a) => a.id));
  return tools.rows.flatMap(({ athlete: id, name }) => {
    if (!valid.delete(id)) return [];
    const state =
      marks.find((m) => m.session_id === session && m.athlete_id === id)?.state ?? "not_marked";
    return state === "attended" || state === "not_marked" || state === "absent"
      ? [{ id, name, state }]
      : [];
  });
}
// Prefer balanced rounds. A group smaller than three is only necessary when the whole roster is smaller.
export function rounds<T>(present: T[], preferred: number): T[][] {
  const n = present.length;
  if (!n) return [];
  const k = Math.max(
    Math.ceil(n / 5),
    Math.min(Math.max(1, Math.floor(n / 3)), Math.round(n / Math.min(5, Math.max(3, preferred)))),
  );
  return Array.from({ length: k }, (_, i) =>
    present.slice(Math.floor((i * n) / k), Math.floor(((i + 1) * n) / k)),
  );
}
export function coverage(players: Player[], events: Attempt[], goal?: Goal) {
  const present = players.filter((p) => p.state === "attended");
  const valid = new Set(present.map((p) => p.id));
  const log = events.filter((e) => valid.has(e.athlete) && (!goal || e.goal === goal));
  const seen = new Set(log.map((e) => e.athlete));
  const unseen = present.filter((p) => !seen.has(p.id));
  return { present, unseen, seen: seen.size, log, hits: log.filter((e) => e.hit).length };
}
export type Timer = { left: number; deadline: number | null };
export function remaining(timer: Timer, now: number) {
  return timer.deadline === null
    ? timer.left
    : Math.max(0, Math.min(timer.left, timer.deadline - now));
}
export function seasonWeeks(events: SessionLike[], teamId: string) {
  const groups = new Map<string, SessionLike[]>();
  for (const s of events
    .filter((s) => s.team_id === teamId && !s.cancelled_at)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))) {
    const w = weekStart(venue(s.starts_at).date);
    const row = groups.get(w) ?? [];
    row.push(s);
    groups.set(w, row);
  }
  return Array.from(groups, ([date, items]) => ({
    date,
    items,
    minutes: items.reduce((sum, s) => sum + s.minutes, 0),
  }));
}

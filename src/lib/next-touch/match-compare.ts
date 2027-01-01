import { rallySamples } from "./guided-rally";
import type { MatchDetail, MatchSummary } from "./match-center-model";
import type { Side } from "./match-model";
import { court, type Attempt } from "./player-attempts";

export type Mode = "receive" | "attack";
type Contact = Pick<Attempt, "skill" | "area" | "result">;
type Rally = { rotation: number | undefined; serve: boolean; won: boolean };
export function finished(games: MatchSummary[]) {
  return games
    .filter(
      (g) => g.status === "completed" && g.started_at && Number.isFinite(Date.parse(g.started_at)),
    )
    .sort(
      (a, b) => Date.parse(b.started_at!) - Date.parse(a.started_at!) || a.id.localeCompare(b.id),
    );
}
function metric(rows: Contact[], skill: Mode) {
  const attempts = rows.filter((x) => x.skill === skill);
  const hits = attempts.filter(
    (x) => x.result === (skill === "attack" ? "kill" : "positive"),
  ).length;
  const errors = attempts.filter((x) => x.result === "error").length;
  const n = attempts.length;
  return {
    n,
    hits,
    errors,
    other: n - hits - errors,
    rate: n ? (hits - (skill === "attack" ? errors : 0)) / n : null,
  };
}
export function analyze(log: Contact[], rallies: Rally[]) {
  const map = (mode: Mode) => ({
    ...metric(log, mode),
    unknown: log.filter((x) => x.skill === mode && x.area === "unknown").length,
    zones: court.map((zone) => ({
      zone,
      ...metric(
        log.filter((x) => x.area === zone),
        mode,
      ),
    })),
  });
  const rotations = Array.from({ length: 6 }, (_, i) => {
    const count = (serve: boolean) => {
      const rows = rallies.filter((r) => r.rotation === i + 1 && r.serve === serve);
      const wins = rows.filter((r) => r.won).length;
      return { wins, n: rows.length, rate: rows.length ? wins / rows.length : null };
    };
    return { serve: count(true), receive: count(false) };
  });
  return {
    receive: map("receive"),
    attack: map("attack"),
    rotations,
    unmapped: rallies.length - rotations.reduce((n, r) => n + r.serve.n + r.receive.n, 0),
  };
}
export type Report = ReturnType<typeof analyze>;
export function matchEvidence(d: MatchDetail, team: string, id: string, side: Side) {
  const m = d.match;
  if (
    !m ||
    m.team_id !== team ||
    m.id !== id ||
    m.status !== "completed" ||
    (side === 1 && m.kind !== "internal") ||
    d.events.length >= 2000
  )
    throw Error("Unavailable match");
  const active = d.events.filter((e) => e.kind === "rally" && !e.voided_at);
  const sets = new Set(d.sets.map((s) => s.id));
  if (
    active.some(
      (e) =>
        !sets.has(e.set_id) ||
        !(e.winner_side === 0 || e.winner_side === 1) ||
        !(e.serving_side === 0 || e.serving_side === 1),
    ) ||
    new Set(active.map((e) => e.id)).size !== active.length
  )
    throw Error("Invalid rally");
  // A capped or partially returned log must not turn into an apparently complete comparison.
  for (const s of d.sets) {
    const rows = active.filter((e) => e.set_id === s.id);
    if (
      rows.filter((e) => e.winner_side === 0).length !== s.home_points ||
      rows.filter((e) => e.winner_side === 1).length !== s.away_points
    )
      throw Error("Incomplete set");
  }
  const athletes = new Set(d.participants.filter((p) => p.side === side).map((p) => p.athlete_id));
  const samples = [...rallySamples(d, d.observations ?? {}), ...(d.samples ?? [])];
  const rows = samples.filter(
    (a) =>
      a.side === side &&
      a.teamId === team &&
      a.matchId === id &&
      sets.has(a.setId) &&
      athletes.has(a.athleteId),
  );
  // The stored rotation is the team's order before the rally. Separate samples do not have a rally ID.
  return {
    contacts: [...new Map(rows.map((a) => [a.id, a])).values()],
    rallies: active.map((e) => ({
      rotation: side === 0 ? e.home_rotation : e.away_rotation,
      serve: e.serving_side === side,
      won: e.winner_side === side,
    })),
  };
}
export function report(d: MatchDetail, team: string, id: string, side: Side) {
  const { contacts, rallies } = matchEvidence(d, team, id, side);
  return analyze(contacts, rallies);
}
export const percent = (n: number | null) =>
  n === null ? "—" : Number((n * 100).toFixed(1)) + "%";
export const delta = (a: number | null, b: number | null) =>
  a === null || b === null ? null : Math.round((a - b) * 1000) / 10 || 0;

// Fixed fictional contacts for the public walkthrough. Never merged with staff reports.
export function sampleReport(index: number) {
  const samples: Contact[] = [];
  const records: [number, number, number, number][] =
    index === 0
      ? [
          [1, 5, 2, 1],
          [5, 6, 2, 2],
          [6, 5, 1, 0],
          [4, 2, 1, 0],
        ]
      : index === 1
        ? [
            [1, 3, 2, 2],
            [5, 3, 4, 2],
            [6, 4, 2, 1],
            [4, 1, 1, 0],
          ]
        : [
            [5, 2, 1, 2],
            [6, 5, 1, 1],
            [1, 3, 0, 0],
          ];
  function add(skill: Mode, table: [number, number, number, number][]) {
    for (const [z, h, m, e] of table) {
      for (let i = 0; i < h + m + e; i++)
        samples.push({
          skill,
          area: z as Attempt["area"],
          result:
            i < h
              ? skill === "attack"
                ? "kill"
                : "positive"
              : i < h + m
                ? skill === "attack"
                  ? "defended"
                  : "playable"
                : "error",
        });
    }
  }
  add("receive", records);
  add(
    "attack",
    index === 0
      ? [
          [4, 9, 6, 2],
          [3, 5, 3, 1],
          [2, 4, 5, 2],
          [6, 2, 2, 0],
        ]
      : index === 1
        ? [
            [4, 6, 7, 4],
            [3, 4, 3, 1],
            [2, 4, 3, 2],
            [6, 1, 2, 0],
          ]
        : [
            [4, 2, 6, 4],
            [2, 5, 2, 1],
          ],
  );
  const rallies: Rally[] = [];
  for (let r = 1; r <= 6; r++)
    for (const serve of [true, false])
      for (let n = 0; n < 8; n++)
        rallies.push({
          rotation: r,
          serve,
          won: n < (serve ? 2 : 3) + ((r * 3 + index * 2 + (serve ? 1 : 0)) % 5),
        });
  return analyze(samples, rallies);
}

import { delta, matchEvidence } from "./match-compare";
import type { MatchDetail } from "./match-center-model";
import type { Side } from "./match-model";
import { outcomes, type Attempt, type Skill } from "./player-attempts";

export const reportSkills = ["receive", "attack", "serve", "dig", "block"] as const;
type Contact = Pick<Attempt, "athleteId" | "skill" | "result">;
export type GameLog = { id: string; players: { id: string; label: string }[]; contacts: Contact[] };
export function readGame(d: MatchDetail, team: string, id: string, side: Side): GameLog {
  const { contacts } = matchEvidence(d, team, id, side);
  return {
    id,
    players: d.participants
      .filter((p) => p.side === side)
      .map((p) => ({
        id: p.athlete_id,
        label: (p.jersey_number === null ? "" : "#" + p.jersey_number + " · ") + p.name,
      })),
    contacts: contacts.map(({ athleteId, skill, result }) => ({ athleteId, skill, result })),
  };
}
function metric(items: Contact[], skill: Skill) {
  const rows = items.filter((x) => x.skill === skill);
  const n = rows.length;
  const counts = outcomes[skill].map((result) => rows.filter((x) => x.result === result).length);
  const value =
    counts[0]! + (skill === "serve" ? counts[1]! : 0) - (skill === "attack" ? counts[2]! : 0);
  return { n, counts, value, rate: n ? value / n : null };
}
// Heuristic for prompting a drill, not a statistical confidence threshold.
export const minimum = 10;
export function summarizeGames(games: GameLog[], athlete: string | null) {
  if (new Set(games.map((g) => g.id)).size !== games.length) throw Error("Duplicate game");
  const selected = games.map((g) => {
    const eligible = new Set(g.players.map((p) => p.id));
    return g.contacts.filter(
      (c) => eligible.has(c.athleteId) && (athlete === null || c.athleteId === athlete),
    );
  });
  const all = selected.flat();
  const metrics = reportSkills.map((skill) => {
    const pooled = metric(all, skill);
    const series = selected.map((log) => metric(log, skill));
    const latest = series[0],
      prior = metric(selected.slice(1).flat(), skill);
    const change =
      latest && latest.n >= minimum && prior.n >= minimum ? delta(latest.rate, prior.rate) : null;
    return { skill, ...pooled, series, prior, change };
  });
  // Never rank disparate percentages. Highlight a drop within the same skill, otherwise the best documented skill.
  const drops = metrics
    .filter((m) => m.change !== null && m.change < 0)
    .sort((a, b) => a.change! - b.change!);
  const focus = drops[0] ?? [...metrics].sort((a, b) => b.n - a.n)[0]!;
  return {
    metrics,
    focus,
    recorded: selected.filter((rows) => rows.length > 0).length,
    n: all.length,
  };
}
// Fixed anonymous exercise data, isolated from the authorized workspace.
export function fictionalGames(): GameLog[] {
  const players = [7, 12, 18].map((n) => ({ id: "demo" + n, label: "#" + n }));
  return [0, 1, 2, 3, 4].map((i) => {
    const contacts: Contact[] = [];
    const goals: Record<Skill, number[]> = {
      receive: [4 + i, 5, 3],
      attack: [6, 5, 1],
      serve: [1, 10, 1],
      dig: [7, 3],
      block: [2, 4, 2],
    };
    for (const skill of reportSkills)
      players.forEach((p, j) => {
        outcomes[skill].forEach((result, k) => {
          const count = goals[skill][k]! + (k === 0 ? j : 0);
          for (let t = 0; t < count; t++) contacts.push({ skill, result, athleteId: p.id });
        });
      });
    return { id: "sample" + i, players, contacts };
  });
}

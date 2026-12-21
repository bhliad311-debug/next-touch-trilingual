import { z } from 'zod';

// Observational samples, separate from the score. A rally may contain many attempts.
export const skills = ['attack', 'serve', 'receive', 'dig', 'block'] as const;
export type Skill = typeof skills[number];
export const outcomes = {
  attack: ['kill', 'defended', 'error'],
  serve: ['ace', 'inPlay', 'error'],
  receive: ['positive', 'playable', 'error'],
  dig: ['saved', 'missed'],
  block: ['stuff', 'touch', 'missed'],
} as const;
export type Outcome = typeof outcomes[Skill][number];
export const court = [4, 3, 2, 5, 6, 1] as const;
export type Area = typeof court[number] | 'service' | 'unknown';
export const attemptSchema = z.object({
  id: z.string().min(1), teamId: z.string().min(1), matchId: z.string().min(1), setId: z.string().min(1),
  athleteId: z.string().min(1), side: z.union([z.literal(0), z.literal(1)]),
  skill: z.enum(skills), result: z.enum(['kill','defended','error','ace','inPlay','positive','playable','saved','missed','stuff','touch']),
  area: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal('service'), z.literal('unknown')]),
}).strict().refine(x => (outcomes[x.skill] as readonly string[]).includes(x.result)
  && (x.skill === 'serve' ? x.area === 'service' : x.area !== 'service'), 'Invalid attempt');
export type Attempt = z.infer<typeof attemptSchema>;
export function addAttempt(log: Attempt[], raw: unknown): Attempt[] {
  const item = attemptSchema.parse(raw);
  return log.some(x => x.id === item.id) ? log : [...log, item];
}
export type Filter = { teamId: string; matchId: string; skill: Skill; side: number; athleteId?: string | undefined; setId?: string | undefined };
export function summarize(log: readonly Attempt[], filter: Filter) {
  const rows = log.filter(x => x.teamId === filter.teamId && x.matchId === filter.matchId && x.side === filter.side && x.skill === filter.skill
    && (filter.setId === undefined || filter.setId === x.setId)
    && (filter.athleteId === undefined || filter.athleteId === x.athleteId));
  return aggregate(rows, filter.skill);
}

// Scope is supplied by the synthetic workspace. This is not an authorization boundary.
export function personalTotals(log: readonly Attempt[], teamId: string, athleteId: string, skill: Skill, eligible: ReadonlySet<string>) {
  const rows = log.filter(x => x.teamId === teamId && x.athleteId === athleteId && x.skill === skill && eligible.has(x.matchId));
  const groups = new Map<string, Attempt[]>();
  for (const row of rows) {
    const batch = groups.get(row.matchId) ?? [];
    batch.push(row);
    groups.set(row.matchId, batch);
  }
  return { ...aggregate(rows, skill), games: Array.from(groups, ([matchId, items]) => ({ matchId, ...aggregate(items, skill) })) };
}

type Bucket = Pick<Attempt,'area'|'result'>;
export function aggregate<T extends Bucket>(rows: T[], skill: Skill, weight: (row:T)=>number = ()=>1) {
  function tally(items: T[]) {
    const count = (result: Outcome) => items.reduce((n,x)=>n+(x.result===result?weight(x):0),0);
    const n = items.reduce((sum,row)=>sum+weight(row),0);
    const percent = (v: number) => n ? Math.round(100 * v / n) : null;
    const made = (result: Outcome) => ({ result, value: count(result), percent: percent(count(result)) });
    return {
      n, servesIn: skill === 'serve' ? { value: count('inPlay') + count('ace'), percent: percent(count('inPlay') + count('ace')) } : null, primary: made(outcomes[skill][0]), breakdown: outcomes[skill].map(made),
      efficiency: skill === 'attack' ? percent(count('kill') - count('error')) : null,
    };
  }
  const areas: Area[] = skill === 'serve' ? ['service'] : [...court, 'unknown'];
  return { ...tally(rows), zones: areas.map(area => ({ area, ...tally(rows.filter(x => x.area === area)) })) };
}

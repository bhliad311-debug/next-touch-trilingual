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
  id: z.string().min(1), matchId: z.string().min(1), setId: z.string().min(1),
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
export type Filter = { matchId: string; skill: Skill; side: number; athleteId?: string | undefined; setId?: string | undefined };
export function summarize(log: readonly Attempt[], filter: Filter) {
  const rows = log.filter(x => x.matchId === filter.matchId && x.side === filter.side && x.skill === filter.skill
    && (filter.setId === undefined || filter.setId === x.setId)
    && (filter.athleteId === undefined || filter.athleteId === x.athleteId));
  function tally(items: Attempt[]) {
    const count = (result: Outcome) => items.filter(x => x.result === result).length;
    const n = items.length;
    const percent = (v: number) => n ? Math.round(100 * v / n) : null;
    const made = (result: Outcome) => ({ result, value: count(result), percent: percent(count(result)) });
    return {
      n, primary: made(outcomes[filter.skill][0]), breakdown: outcomes[filter.skill].map(made),
      efficiency: filter.skill === 'attack' ? percent(count('kill') - count('error')) : null,
    };
  }
  const areas: Area[] = filter.skill === 'serve' ? ['service'] : [...court, 'unknown'];
  return { ...tally(rows), zones: areas.map(area => ({ area, ...tally(rows.filter(x => x.area === area)) })) };
}

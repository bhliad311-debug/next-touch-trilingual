import { z } from 'zod';

/** Contracts for the persistent match center. Pure: no storage, no network. The database enforces the same rules. */
export const POSITIONS = ['S', 'OH', 'MB', 'OPP', 'L'] as const;
export const SCORING_ACTIONS = ['attack_kill', 'block', 'ace', 'tip'] as const;
export const ERROR_ACTIONS = ['serve_error', 'other_error'] as const;
export const ACTIONS = ['point', ...SCORING_ACTIONS, ...ERROR_ACTIONS] as const;
export type Position = (typeof POSITIONS)[number];
export type Action = (typeof ACTIONS)[number];
export type Side = 0 | 1;

/** The side that made the play or the error. A point recorded without detail has none. */
export function actingSide(action: Action, winner: Side): Side | null {
  if (action === 'point') return null;
  return (ERROR_ACTIONS as readonly string[]).includes(action) ? (winner === 0 ? 1 : 0) : winner;
}

const id = z.string().uuid();
const side = z.union([z.literal(0), z.literal(1)]);
const position = z.enum(POSITIONS);

export const profileSchema = z.object({
  athleteId: id, jerseyNumber: z.number().int().min(1).max(99).nullable(), primaryPosition: position.nullable(), secondaryPosition: position.nullable(), reason: z.string().max(500).default(''),
}).refine(p => p.secondaryPosition === null || (p.primaryPosition !== null && p.primaryPosition !== p.secondaryPosition), { message: 'Secondary position needs a different primary position' });

export const matchSchema = z.object({
  kind: z.enum(['external', 'internal']), homeLabel: z.string().trim().max(80).default(''), awayLabel: z.string().trim().max(80).default(''),
  scheduledAt: z.string().datetime({ offset: true }).nullable().default(null), participants: z.array(z.object({ athleteId: id, side })).max(40),
}).superRefine((m, ctx) => {
  if (m.kind === 'external' && !m.awayLabel) ctx.addIssue({ code: 'custom', message: 'An external match names the opponent' });
  if (m.kind === 'external' && m.participants.some(p => p.side !== 0)) ctx.addIssue({ code: 'custom', message: 'An external opponent has no roster' });
  if (new Set(m.participants.map(p => p.athleteId)).size !== m.participants.length) ctx.addIssue({ code: 'custom', message: 'A player is listed once' });
});

/** Six starting court positions in serving order (position 1 serves first), plus an optional libero. */
export const lineupSchema = z.object({ slots: z.array(id).length(6), libero: id.nullable().default(null) })
  .refine(l => new Set([...l.slots, ...(l.libero ? [l.libero] : [])]).size === 6 + (l.libero ? 1 : 0), { message: 'A player holds one place' });

export const commandSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start') }),
  z.object({ action: z.literal('open_set'), firstServingSide: side, lineups: z.object({ home: lineupSchema.optional(), away: lineupSchema.optional() }).default({}) }),
  z.object({ action: z.literal('finish_set') }),
  z.object({ action: z.literal('complete') }),
  z.object({ action: z.literal('cancel'), reason: z.string().trim().min(3).max(500) }),
]);

const attribution = { action: z.enum(ACTIONS), participantId: id.nullable().default(null), contactArea: z.enum(['zone', 'service', 'unknown']).default('unknown'), contactZone: z.number().int().min(1).max(6).nullable().default(null) };
type Attribution = { action: Action; participantId: string | null; contactArea: 'zone' | 'service' | 'unknown'; contactZone: number | null };
const attributionIssue = (a: Attribution): string | null => {
  const serve = a.action === 'ace' || a.action === 'serve_error';
  if (a.action === 'point' && (a.participantId || a.contactArea !== 'unknown')) return 'A point without detail has no player or contact';
  if ((a.contactArea === 'zone') !== (a.contactZone !== null)) return 'A court zone is 1 to 6';
  if (serve ? a.contactArea === 'zone' : a.contactArea === 'service') return 'Only a serve comes from the service area';
  return null;
};
const checked = <T extends Attribution>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) => schema.superRefine((a, ctx) => { const issue = attributionIssue(a); if (issue) ctx.addIssue({ code: 'custom', message: issue }); });

export const correctionSchema = checked(z.object(attribution));
export const eventSchema = z.union([
  checked(z.object({ kind: z.literal('rally'), winnerSide: side, ...attribution })),
  z.object({ kind: z.literal('timeout'), side }),
  z.object({ kind: z.enum(['substitution', 'libero_in', 'libero_out']), side, participantId: id, participantOutId: id }).refine(e => e.participantId !== e.participantOutId, { message: 'Two different players' }),
]);
export type MatchInput = z.infer<typeof matchSchema>;
export type MatchCommand = z.infer<typeof commandSchema>;
export type MatchEventInput = z.infer<typeof eventSchema>;
export type MatchCorrection = z.infer<typeof correctionSchema>;

/** Wire shapes the database functions accept. */
export const toDbMatch = (m: MatchInput) => ({ kind: m.kind, home_label: m.homeLabel, away_label: m.awayLabel, scheduled_at: m.scheduledAt, participants: m.participants.map(p => ({ athlete_id: p.athleteId, side: p.side })) });
export const toDbCommand = (c: MatchCommand): Record<string, unknown> =>
  c.action === 'open_set' ? { first_serving_side: c.firstServingSide, lineups: { ...(c.lineups.home ? { '0': c.lineups.home } : {}), ...(c.lineups.away ? { '1': c.lineups.away } : {}) } } : c.action === 'cancel' ? { reason: c.reason } : {};
const dbAttribution = (a: Attribution) => ({ action: a.action, participant_id: a.participantId, contact_area: a.contactArea, contact_zone: a.contactZone });
export const toDbCorrection = (c: MatchCorrection) => dbAttribution(c);
export const toDbEvent = (e: MatchEventInput): Record<string, unknown> =>
  e.kind === 'rally' ? { kind: e.kind, winner_side: e.winnerSide, ...dbAttribution(e) } : e.kind === 'timeout' ? { kind: e.kind, acting_side: e.side } : { kind: e.kind, acting_side: e.side, participant_id: e.participantId, participant_out_id: e.participantOutId };

/** Derived state of a set, rebuilt by the database from the starting lineup and the live event log. */
export const stateSchema = z.object({
  points: z.tuple([z.number(), z.number()]), serving_side: side, rotations: z.tuple([z.number(), z.number()]), server: id.nullable(),
  court: z.tuple([z.array(z.object({ position: z.number(), participant_id: id })), z.array(z.object({ position: z.number(), participant_id: id }))]),
  libero: z.tuple([z.object({ participant_id: id, replaced: id.nullable() }).nullable(), z.object({ participant_id: id, replaced: id.nullable() }).nullable()]),
  timeouts: z.tuple([z.number(), z.number()]), substitutions: z.tuple([z.number(), z.number()]),
});
export type MatchSetState = z.infer<typeof stateSchema>;

const counts = { attack_kills: z.number(), blocks: z.number(), aces: z.number(), tips: z.number(), serve_errors: z.number(), other_errors: z.number(), zones: z.record(z.string(), z.number()) };
/** Counts only. There is no efficiency percentage: attempts that did not end a rally are not recorded. */
export const statisticsSchema = z.object({
  matches: z.number(), sets: z.number(),
  sides: z.array(z.object({ match_kind: z.enum(['external', 'internal']), side, points: z.number(), unattributed_points: z.number(), opponent_error_points: z.number(), ...counts })),
  players: z.array(z.object({ athlete_id: id, name: z.string(), jersey_number: z.number().nullable(), points: z.number(), ...counts })),
});
export type MatchStatistics = z.infer<typeof statisticsSchema>;

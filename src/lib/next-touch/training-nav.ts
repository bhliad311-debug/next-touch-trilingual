/**
 * Training navigation. Every existing `mode` keeps its address; this only groups them for the screen:
 * three practice areas in one control, and the match experience apart from them as a screen of its own.
 */
export type TrainingMode = 'court' | 'strength' | 'library' | 'learn' | 'ai' | 'tactics' | 'match';
export type TrainingArea = 'court' | 'fitness' | 'learn';
export const TRAINING_AREAS: Record<TrainingArea, readonly [Exclude<TrainingMode, 'match'>, ...Exclude<TrainingMode, 'match'>[]]> = { court: ['court', 'library', 'ai'], fitness: ['strength'], learn: ['learn', 'tactics'] };
/** The area a mode belongs to; the match mode belongs to none. */
export function trainingArea(mode: TrainingMode): TrainingArea | null {
  return (Object.keys(TRAINING_AREAS) as TrainingArea[]).find(a => (TRAINING_AREAS[a] as readonly TrainingMode[]).includes(mode)) ?? null;
}

/** First-use tour: three short steps per context kind. Pure. Completion is one non-sensitive flag per account and context on this device. */
import type { ContextKind } from './today-model';
export const TOUR_VERSION = 1;
export type TourStep = 'tourPractice' | 'tourFocus' | 'tourStaffSession' | 'tourGuardianConsent' | 'tourAdultWorkout' | 'tourAdultGoal' | 'tourGuide';
/** Always three steps, ending with the Guide button. Each step describes something already on Today for that context. */
export function tourSteps(kind: ContextKind): [TourStep, TourStep, TourStep] {
  return kind === 'staff' ? ['tourPractice', 'tourStaffSession', 'tourGuide'] : kind === 'guardian' ? ['tourPractice', 'tourGuardianConsent', 'tourGuide'] : kind === 'adult' ? ['tourAdultWorkout', 'tourAdultGoal', 'tourGuide'] : ['tourPractice', 'tourFocus', 'tourGuide'];
}
/** The flag carries no name or team: an account id and a context key that are already this device's own. A new version asks once more. */
export const tourKey = (accountId: string, contextKey: string) => `next-touch-tour:v${TOUR_VERSION}:${accountId}:${contextKey}`;
export function tourStep(index: number, dir: 1 | -1): number { return Math.min(2, Math.max(0, index + dir)); }

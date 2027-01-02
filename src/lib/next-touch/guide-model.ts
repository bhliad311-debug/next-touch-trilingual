/**
 * The guide: one registry of features that exist and work today, filtered by what the signed-in account can open.
 * Pure. It only decides what the guide lists; every destination still checks access on the server.
 * An entry is added here only when its route and action are usable; unfinished or disabled actions are not listed.
 */
import type { Locale } from './locales';
import type { AccountState, ContextKind, TodayResult, TodayContext } from './today-model';
import { ATHLETE_CARD_READY } from './athlete-card';
import { YOUTH_MATCH_READY } from './youth-match';
import { GUIDE_TEXT } from './guide-locales';
import { ASSIGNMENTS_BACKEND_READY } from './assignment-readiness';

export type GuideSection = 'gsStart' | 'gsToday' | 'gsCalendar' | 'gsTraining' | 'gsProgress' | 'gsLearn' | 'gsTeam' | 'gsStaff' | 'gsOwner' | 'gsSettings';
export const GUIDE_SECTIONS: GuideSection[] = ['gsStart', 'gsToday', 'gsCalendar', 'gsTraining', 'gsProgress', 'gsLearn', 'gsTeam', 'gsStaff', 'gsOwner', 'gsSettings'];
/** Where an entry leads. Each target is one existing route with its exact tab or mode. */
export type GuideTarget = 'studyAssistant' | 'connection' | 'playerHub' | 'receiveCourt' | 'openCourt' | 'roleTrack' | 'development' | 'quickPlan' | 'rallyLab' | 'playerXp' | 'playerHome' | 'gallery' | 'decisions' | 'missionAwards' | 'academyPractice' | 'academyImport' | 'analytics' | 'playerWeek' | 'dailyRound' | 'courtIQ' | 'week' | 'news' | 'feedback' | 'auth' | 'more' | 'today' | 'teamCalendar' | 'teamRoster' | 'teamAnnouncements' | 'teamGuardians' | 'court' | 'courtCreate' | 'library' | 'strength' | 'ai' | 'tactics' | 'learn' | 'progress' | 'goal' | 'habits' | 'clips' | 'owner' | 'legal' | 'tour' | 'assignments' | 'games';
export const GUIDE_ROUTES: Record<GuideTarget, '/' | '/auth' | '/more' | '/team' | '/training' | '/progress' | '/habits' | '/clips' | '/owner' | '/legal' | '/assignments' | '/guide'> = {
  studyAssistant: '/training', playerHub: '/', receiveCourt: '/training', openCourt: '/training', roleTrack: '/training', development: '/progress', quickPlan: '/training', rallyLab: '/training', playerXp: '/', playerHome: '/', gallery: '/guide', decisions: '/training', missionAwards: '/', academyPractice: '/training', academyImport: '/training', analytics: '/progress', playerWeek: '/progress', dailyRound: '/', courtIQ: '/', week: '/', news: '/guide', feedback: '/guide',
  auth: '/auth', connection: '/more', more: '/more', today: '/', teamCalendar: '/team', teamRoster: '/team', teamAnnouncements: '/team', teamGuardians: '/team', court: '/training', courtCreate: '/training', library: '/training',
  strength: '/training', ai: '/training', tactics: '/training', learn: '/training', progress: '/progress', goal: '/progress', habits: '/habits', clips: '/clips', owner: '/owner', legal: '/legal', tour: '/', assignments: '/assignments', games: '/training',
};
/** `guest` only signed out; `signed` any account; `approved` an approved account; a context kind needs that authorized context; `owner` an approved owner. */
export type Audience = 'everyone' | 'guest' | 'signed' | 'approved' | 'owner' | ContextKind;
export type GuideId = 'studyAssistant' | 'connection' | 'familyCenter' | 'coachReports' | 'matchLab' | 'livePractice' | 'playerHub' | 'receiveCourt' | 'openCourt' | 'roleTrack' | 'development' | 'practiceFocus' | 'quickPlan' | 'attackSide' | 'rallyLab' | 'skillMap' | 'playerXp' | 'playerHome' | 'gallery' | 'decisions' | 'missionAwards' | 'academyPractice' | 'academyImport' | 'analytics' | 'playerWeek' | 'dailyRound' | 'courtIQ' | 'week' | 'news' | 'feedback' | 'signIn' | 'account' | 'appearance' | 'today' | 'calendar' | 'attendance' | 'addSession' | 'courtPlan' | 'runSession' | 'library' | 'strength' | 'coachAi' | 'progress' | 'goal' | 'tactics' | 'lessons' | 'roster' | 'announcements' | 'guardians' | 'habits' | 'clips' | 'ownerCenter' | 'notifications' | 'tour' | 'legal' | 'install' | 'assignments' | 'games';
export type GuideEntry = { id: GuideId; section: GuideSection; target: GuideTarget; for: Audience[] };
const e = (id: GuideId, section: GuideSection, target: GuideTarget, ...audience: Audience[]): GuideEntry => ({ id, section, target, for: audience });
export const GUIDE: GuideEntry[] = [
  e('gallery','gsStart','gallery','approved'),
  e('signIn', 'gsStart', 'auth', 'guest'), e('account', 'gsStart', 'auth', 'signed'), e('tour', 'gsStart', 'tour', 'staff', 'trainee', 'guardian', 'adult'), e('appearance', 'gsStart', 'more', 'everyone'), e('install', 'gsStart', 'more', 'everyone'),
  e('connection', 'gsStart', 'connection', 'approved'),
  e('dailyRound','gsToday','dailyRound','trainee','adult'), e('courtIQ','gsToday','courtIQ','trainee','adult'),
  e('playerHub','gsToday','playerHub','trainee'),
  e('playerHome','gsToday','playerHome','trainee'),
  e('playerXp','gsToday','playerXp','trainee'), e('skillMap','gsLearn','decisions','approved'),
  e('missionAwards','gsToday','missionAwards','trainee'), e('decisions','gsLearn','decisions','approved'),
  e('week','gsToday','week','trainee','staff'),
  e('studyAssistant','gsLearn','studyAssistant','approved'),
  e('development','gsProgress','development','trainee'), e('roleTrack','gsLearn','roleTrack','approved'),
  e('playerWeek','gsProgress','playerWeek','trainee'), e('analytics','gsProgress','analytics','guardian','trainee','staff'),
  e('practiceFocus','gsProgress','analytics','guardian','trainee','staff'),
  e('news','gsSettings','news','approved'), e('feedback','gsSettings','feedback','approved'),
  e('familyCenter', 'gsToday', 'today', 'guardian'),
  e('today', 'gsToday', 'today', 'approved'),
  e('calendar', 'gsCalendar', 'teamCalendar', 'staff', 'trainee', 'guardian'), e('livePractice', 'gsCalendar', 'teamCalendar', 'staff'), e('attendance', 'gsCalendar', 'teamCalendar', 'staff'), e('addSession', 'gsCalendar', 'teamCalendar', 'staff'),
  e('quickPlan','gsTraining','quickPlan','staff'), e('attackSide','gsLearn','rallyLab','approved'),
  e('courtPlan', 'gsTraining', 'courtCreate', 'staff'), e('runSession', 'gsTraining', 'court', 'staff'), e('assignments', 'gsTraining', 'assignments', 'staff', 'trainee', 'guardian'), e('library', 'gsTraining', 'library', 'staff', 'owner'), e('strength', 'gsTraining', 'strength', 'adult'),
  e('progress', 'gsProgress', 'progress', 'staff', 'trainee', 'guardian', 'adult'), e('goal', 'gsProgress', 'goal', 'adult'), e('habits', 'gsProgress', 'habits', 'adult', 'trainee'),
  e('receiveCourt','gsLearn','receiveCourt','approved'),
  e('openCourt','gsLearn','openCourt','approved'),
  e('rallyLab','gsLearn','rallyLab','approved'),
  e('academyPractice','gsLearn','academyPractice','approved'), e('academyImport','gsStaff','academyImport','staff','owner'),
  e('tactics', 'gsLearn', 'tactics', 'everyone'), e('lessons', 'gsLearn', 'learn', 'approved'),
  e('announcements', 'gsTeam', 'teamAnnouncements', 'staff', 'trainee', 'guardian'), e('guardians', 'gsTeam', 'teamGuardians', 'staff', 'guardian'), e('clips', 'gsTeam', 'clips', 'staff', 'adult', 'trainee'),
  e("coachReports", "gsStaff", "games", "staff"),
  e('matchLab', 'gsStaff', 'games', 'staff'),
  e('games', 'gsStaff', 'games', 'staff'), e('roster', 'gsStaff', 'teamRoster', 'staff'), e('coachAi', 'gsStaff', 'ai', 'staff'),
  e('ownerCenter', 'gsOwner', 'owner', 'owner'),
  e('notifications', 'gsSettings', 'more', 'signed'), e('legal', 'gsSettings', 'legal', 'everyone'),
];
export type GuideAccess = { signedIn: boolean; state: AccountState | null; owner: boolean; kinds: ContextKind[] };
export const GUEST: GuideAccess = { signedIn: false, state: null, owner: false, kinds: [] };
/** Access as far as it is known. Unknown (still loading or failed) is treated as a signed-in account with nothing approved. */
export function guideAccess(signedIn: boolean, today: { state: AccountState; owner: boolean; contexts: { kind: ContextKind }[] } | null): GuideAccess {
  if (!signedIn) return GUEST;
  if (!today || today.state !== 'approved') return { signedIn: true, state: today?.state ?? null, owner: false, kinds: [] };
  return { signedIn: true, state: 'approved', owner: today.owner, kinds: [...new Set(today.contexts.map(c => c.kind))] };
}
const allowed = (a: Audience, x: GuideAccess): boolean => a === 'everyone' ? true : a === 'guest' ? !x.signedIn : a === 'signed' ? x.signedIn : a === 'approved' ? x.state === 'approved' : a === 'owner' ? x.state === 'approved' && x.owner : x.state === 'approved' && x.kinds.includes(a);
export const usable = (id: GuideId, assignmentsReady: boolean = ASSIGNMENTS_BACKEND_READY) => (id !== 'playerHub' || (ATHLETE_CARD_READY && YOUTH_MATCH_READY)) && (id !== 'assignments' || assignmentsReady) && ((id !== 'analytics' && id !== 'practiceFocus') || YOUTH_MATCH_READY) && ((id !== 'development' && id !== 'playerWeek' && id !== 'playerHome' && id !== 'playerXp') || ATHLETE_CARD_READY);
export type GuideItem = GuideEntry & { title: string; purpose: string; steps: string[] };
/** Entries this account can use, in section order, optionally narrowed by a search over title, purpose and steps. */
export function guideFor(access: GuideAccess, locale: Locale, query = ''): { section: GuideSection; items: GuideItem[] }[] {
  const q = query.trim().toLocaleLowerCase(locale);
  // Listed only once the feature can actually be used: assigned workouts stay out while their storage is not installed.
  const items = GUIDE.filter(x => usable(x.id) && x.for.some(a => allowed(a, access))).map(x => ({ ...x, ...GUIDE_TEXT[locale][x.id] }))
    .filter(x => !q || [x.title, x.purpose, ...x.steps].some(t => t.toLocaleLowerCase(locale).includes(q)));
  return GUIDE_SECTIONS.map(section => ({ section, items: items.filter(i => i.section === section) })).filter(s => s.items.length > 0);
}

/** An explicit context is only used after the server confirms that exact request.
 * Without a selection, show all authorized contexts but avoid assuming a team or child. */
export function guideScope(signedIn:boolean,today:TodayResult|null,requested?:string):{access:GuideAccess;context:TodayContext|null;denied:boolean}{
 const access=guideAccess(signedIn,today);
 if(requested){
   const context=signedIn&&today?.state==='approved'&&!today.denied&&today.requested===requested&&today.selectedKey===requested?today.contexts.find(c=>c.key===requested)??null:null;
   return {access:{...access,kinds:context?[context.kind]:[]},context,denied:!context};
 }
 return {access,context:signedIn&&today?.state==='approved'&&today.contexts.length===1?today.contexts[0]??null:null,denied:false};
}

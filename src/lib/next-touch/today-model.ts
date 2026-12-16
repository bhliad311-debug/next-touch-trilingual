/**
 * Pure rules for the Today screen: which contexts a person may switch between,
 * which state the screen is in and what the single next action is.
 * No network, no clock of its own: callers pass `now`.
 */
export type ContextKind = 'staff' | 'adult' | 'trainee' | 'guardian';
export type TodayContext = { key: string; kind: ContextKind; teamId: string | null; athleteId: string | null; label: string; teamName: string };
export type AccountState = 'pending' | 'approved' | 'rejected' | 'suspended';
export type Capabilities = {
  state: AccountState;
  /** Kept for the no-team hint only. Being an owner never creates a team context. */
  owner: boolean;
  teams: { id: string; name: string }[];
  coachTeamIds: string[];
  adult: boolean;
  ownAthletes: { id: string; name: string; teamId: string }[];
  children: { id: string; name: string; teamId: string }[];
};
export const contextKey = (kind: ContextKind, id?: string) => (id ? `${kind}:${id}` : kind);

/** Contexts come only from explicit scope: a coach membership, the private adult role, an own roster row, or an active guardian link. */
export function deriveContexts(c: Capabilities): TodayContext[] {
  if (c.state !== 'approved') return [];
  const team = new Map(c.teams.map(t => [t.id, t.name]));
  const out: TodayContext[] = [];
  for (const id of [...new Set(c.coachTeamIds)]) { const name = team.get(id); if (name !== undefined) out.push({ key: contextKey('staff', id), kind: 'staff', teamId: id, athleteId: null, label: name, teamName: name }); }
  if (c.adult) out.push({ key: contextKey('adult'), kind: 'adult', teamId: null, athleteId: null, label: '', teamName: '' });
  for (const a of c.ownAthletes) { const name = team.get(a.teamId); if (name !== undefined) out.push({ key: contextKey('trainee', a.id), kind: 'trainee', teamId: a.teamId, athleteId: a.id, label: a.name, teamName: name }); }
  for (const a of c.children) { const name = team.get(a.teamId); if (name !== undefined) out.push({ key: contextKey('guardian', a.id), kind: 'guardian', teamId: a.teamId, athleteId: a.id, label: a.name, teamName: name }); }
  return out;
}
/** An explicitly requested context that is not authorized is denied; it is never replaced by another one. */
export function selectContext(contexts: TodayContext[], requested: string | undefined): { selected: TodayContext | null; denied: boolean } {
  if (requested !== undefined) { const found = contexts.find(c => c.key === requested) ?? null; return { selected: found, denied: !found }; }
  return { selected: contexts[0] ?? null, denied: false };
}

export type StaffPlan = { id: string; title: string; startsAt: string; minutes: number };
export type StaffRun = { planId: string; title: string; minutes: number; state: 'running' | 'paused' | 'completed'; startedAt: string; finishedAt: string | null; nextFocus: string };
/** `id` is present when the session can be opened in the team calendar. */
export type SessionInfo = { id?: string; title: string; startsAt: string; minutes: number; location: string };
/** The newest team announcement the caller is allowed to read: its title and time only. */
export type TeamUpdate = { title: string; at: string };
export type StaffDetail = { kind: 'staff'; plans: StaffPlan[]; runs: StaffRun[]; session?: SessionInfo | null; update?: TeamUpdate | null };
export type AdultDetail = { kind: 'adult'; workout: { title: string; startedAt: string } | null; programs: number; goal: string | null };
export type TraineeDetail = { kind: 'trainee'; focus: { title: string; dueOn: string | null } | null; task: { title: string; dueOn: string | null } | null; reviewed: string | null; session: SessionInfo | null; update?: TeamUpdate | null };
export type ConsentSummary = { available: boolean; pending: number; granted: number };
export type GuardianDetail = { kind: 'guardian'; session: SessionInfo | null; consent: ConsentSummary; update?: TeamUpdate | null };
export type TodayDetail = StaffDetail | AdultDetail | TraineeDetail | GuardianDetail;
export type TodayResult = { requested: string | null; state: AccountState; owner: boolean; contexts: TodayContext[]; selectedKey: string | null; denied: boolean; detail: TodayDetail | null };

export type TodayStatus = 'pending' | 'suspended' | 'rejected' | 'noTeam' | 'denied' | 'ready';
export function todayStatus(r: Pick<TodayResult, 'state' | 'contexts' | 'denied' | 'selectedKey' | 'detail'>): TodayStatus {
  if (r.state !== 'approved') return r.state;
  if (r.denied) return 'denied';
  if (!r.contexts.length) return 'noTeam';
  // A selected context without its own detail is treated as unavailable rather than rendered empty.
  if (!r.selectedKey || !r.detail || !r.contexts.some(c => c.key === r.selectedKey && c.kind === r.detail?.kind)) return 'denied';
  return 'ready';
}
/** A response is shown only under the header it was requested for. */
export function resultFor<T extends { requested: string | null }>(requested: string | undefined, result: T | undefined): T | null {
  return result && result.requested === (requested ?? null) ? result : null;
}

const HOUR = 3600000;
export type StaffStage = { stage: 'none' } | { stage: 'scheduled' | 'running' | 'finished'; planId: string; title: string; startsAt: string | null; minutes: number };
/** One session at a time: a session in progress, then one scheduled around now, then one just finished, then the next scheduled. */
export function staffStage(d: Pick<StaffDetail, 'plans' | 'runs'>, now: Date): StaffStage {
  const t = now.getTime(); const plan = (id: string) => d.plans.find(p => p.id === id);
  const active = d.runs.filter(r => r.state !== 'completed').sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  if (active) return { stage: 'running', planId: active.planId, title: active.title || plan(active.planId)?.title || '', startsAt: plan(active.planId)?.startsAt ?? null, minutes: active.minutes || plan(active.planId)?.minutes || 0 };
  const started = new Set(d.runs.map(r => r.planId));
  const open = d.plans.filter(p => !started.has(p.id) && Date.parse(p.startsAt) >= t - 12 * HOUR).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const scheduled = (p: StaffPlan): StaffStage => ({ stage: 'scheduled', planId: p.id, title: p.title, startsAt: p.startsAt, minutes: p.minutes });
  const soon = open.find(p => Date.parse(p.startsAt) <= t + 18 * HOUR);
  if (soon) return scheduled(soon);
  const done = d.runs.filter(r => r.state === 'completed' && r.finishedAt && Date.parse(r.finishedAt) >= t - 18 * HOUR && Date.parse(r.finishedAt) <= t).sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))[0];
  if (done) return { stage: 'finished', planId: done.planId, title: done.title || plan(done.planId)?.title || '', startsAt: plan(done.planId)?.startsAt ?? null, minutes: done.minutes || plan(done.planId)?.minutes || 0 };
  const next = open[0];
  return next ? scheduled(next) : { stage: 'none' };
}
/** The focus the staff wrote at the end of the most recent finished session, if any. */
export function lastFocus(d: Pick<StaffDetail, 'runs'>): string {
  return d.runs.filter(r => r.state === 'completed' && r.finishedAt && r.nextFocus.trim()).sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))[0]?.nextFocus.trim() ?? '';
}

export type ConsentText = { purpose: string; version: number };
export type ConsentRecord = { purpose: string; version: number; granted: boolean; signedAt: string };
/** A signing action exists only for a purpose with approved wording and no answer yet for its current version. */
export function consentSummary(texts: ConsentText[], history: ConsentRecord[]): ConsentSummary {
  const current = new Map<string, number>();
  for (const x of texts) current.set(x.purpose, Math.max(current.get(x.purpose) ?? 0, x.version));
  let pending = 0; let granted = 0;
  for (const [purpose, version] of current) {
    const latest = history.filter(h => h.purpose === purpose).sort((a, b) => b.signedAt.localeCompare(a.signedAt))[0];
    if (!latest || latest.version < version) pending += 1; else if (latest.granted) granted += 1;
  }
  return { available: current.size > 0, pending, granted };
}

export type TodayTarget = 'plan' | 'session' | 'court' | 'team' | 'library' | 'learn' | 'strength' | 'goal' | 'progress' | 'habits' | 'account' | 'ownerSetup';
export type TodayAction = { label: TodayActionLabel; target: TodayTarget; sessionId?: string };
export type TodayActionLabel = 'todayPlan' | 'todayOpenSession' | 'todayResume' | 'todayReview' | 'todayAttendance' | 'todayLibrary' | 'todaySessions' | 'todayResumeWorkout' | 'todayStartWorkout' | 'todayGoals' | 'todayHabits' | 'todayLessons' | 'todayMyProgress' | 'todayConsent' | 'todayCalendar';
/** Exactly one primary action and at most three secondary shortcuts per context. */
export function todayActions(detail: TodayDetail, now: Date): { primary: TodayAction | null; secondary: TodayAction[] } {
  if (detail.kind === 'staff') {
    const s = staffStage(detail, now);
    const primary: TodayAction = s.stage === 'none' ? { label: 'todayPlan', target: 'plan' } : { label: s.stage === 'scheduled' ? 'todayOpenSession' : s.stage === 'running' ? 'todayResume' : 'todayReview', target: 'session', sessionId: s.planId };
    const secondary: TodayAction[] = [{ label: 'todayAttendance', target: 'team' }, { label: 'todayLibrary', target: 'library' }];
    if (s.stage !== 'none') secondary.unshift({ label: 'todayPlan', target: 'plan' });
    return { primary, secondary };
  }
  if (detail.kind === 'adult') return { primary: { label: detail.workout ? 'todayResumeWorkout' : 'todayStartWorkout', target: 'strength' }, secondary: [{ label: 'todayGoals', target: 'goal' }, { label: 'todayHabits', target: 'habits' }, { label: 'todayLessons', target: 'learn' }] };
  if (detail.kind === 'trainee') return { primary: detail.focus || detail.task || detail.reviewed ? { label: 'todayMyProgress', target: 'progress' } : null, secondary: [{ label: 'todayLessons', target: 'learn' }, { label: 'todayHabits', target: 'habits' }, { label: 'todayCalendar', target: 'team' }] };
  return { primary: detail.consent.available && detail.consent.pending > 0 ? { label: 'todayConsent', target: 'team' } : detail.session ? { label: 'todayCalendar', target: 'team' } : null, secondary: [] };
}

/** Times are always produced as plain 24-hour text and rendered left-to-right, so RTL never reverses a range. */
export function timeRange(startsAt: string, minutes: number): string {
  const f = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const start = new Date(startsAt);
  return minutes > 0 ? `${f(start)}–${f(new Date(start.getTime() + minutes * 60000))}` : f(start);
}

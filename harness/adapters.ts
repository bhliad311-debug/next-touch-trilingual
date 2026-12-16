/** Synthetic data for the harness. Every name, team and date here is invented. Nothing is read from or sent to a backend. */
export type AccountKey = 'player' | 'coach' | 'guardian';
export const state: { account: AccountKey | null; writes: number; failNext: boolean; calls: string[] } = { account: 'player', writes: 0, failNext: false, calls: [] };
const TEAM = '00000000-0000-4000-8000-0000000000a1'; const KID = '00000000-0000-4000-8000-0000000000b1';
const S = (n: number) => `00000000-0000-4000-8000-0000000000c${n}`;
const sessions = [
  { id: S(1), team_id: TEAM, organization_id: 'org', title: 'אימון יום ראשון', starts_at: '2027-01-03T15:30:00.000Z', minutes: 60, location: 'אולם הספורט (דוגמה)', cancelled_at: null as string | null, cancel_reason: null },
  { id: S(2), team_id: TEAM, organization_id: 'org', title: 'אימון יום שלישי', starts_at: '2027-01-05T16:00:00.000Z', minutes: 90, location: 'אולם הספורט (דוגמה)', cancelled_at: null, cancel_reason: null },
  { id: S(3), team_id: TEAM, organization_id: 'org', title: 'אימון נוסף', starts_at: '2027-01-07T16:00:00.000Z', minutes: 60, location: '', cancelled_at: '2027-01-02T08:00:00.000Z', cancel_reason: 'דוגמה' },
];
const athletes = Array.from({ length: 12 }, (_, i) => ({ id: `athlete-${i + 1}`, team_id: TEAM, organization_id: 'org', name: `שחקנית ${String(i + 1).padStart(2, '0')}`, grade: null, age_group: 'minor', active: true, user_id: null }));
const attendance: { session_id: string; athlete_id: string; state: string }[] = [...athletes.slice(0, 7).map(a => ({ session_id: S(1), athlete_id: a.id, state: 'attended' })), { session_id: S(1), athlete_id: 'athlete-9', state: 'absent' }];
const practice = { id: S(1), title: 'אימון יום ראשון', startsAt: '2027-01-03T15:30:00.000Z', minutes: 60, location: 'אולם הספורט (דוגמה)' };
const update = { title: 'להביא בקבוק מים וברכיות', at: '2027-01-02T10:00:00.000Z' };
const contexts = {
  player: { key: `trainee:${KID}`, kind: 'trainee', teamId: TEAM, athleteId: KID, label: 'שחקנית לדוגמה', teamName: 'קבוצת הדגמה' },
  coach: { key: `staff:${TEAM}`, kind: 'staff', teamId: TEAM, athleteId: null, label: 'קבוצת הדגמה', teamName: 'קבוצת הדגמה' },
  guardian: { key: `guardian:${KID}`, kind: 'guardian', teamId: TEAM, athleteId: KID, label: 'ילדה לדוגמה', teamName: 'קבוצת הדגמה' },
} as const;
const details = {
  player: { kind: 'trainee', focus: { title: 'קבלה נמוכה ויציבה', dueOn: null }, task: { title: '10 הגשות לאזור 1', dueOn: '2027-01-10' }, reviewed: null, session: practice, update },
  coach: { kind: 'staff', plans: [], runs: [], session: practice, update },
  guardian: { kind: 'guardian', session: practice, update, consent: { available: false, pending: 0, granted: 0 } },
} as const;
const wait = (ms = 120) => new Promise(r => setTimeout(r, ms));
const me = () => { if (!state.account) throw new Error('harness: signed out'); return state.account; };
const handlers: Record<string, (input: { data?: Record<string, unknown> }) => unknown> = {
  getToday: ({ data }) => { const who = me(); const c = contexts[who]; const requested = (data?.['context'] as string | undefined) ?? null; const denied = requested !== null && requested !== c.key;
    return { requested, state: 'approved', owner: false, contexts: [c], selectedKey: denied ? null : c.key, denied, detail: denied ? null : details[who] }; },
  getTeamCalendar: ({ data }) => { const who = me(); const teamId = String(data?.['teamId']); const from = String(data?.['from']); const to = String(data?.['to']); const staff = who === 'coach';
    if (teamId !== TEAM) return { teamId, from, to, denied: true, staff: false, sessions: [], athletes: [], attendance: [] };
    const inRange = sessions.filter(s => { const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(s.starts_at)); return d >= from && d <= to; });
    return { teamId, from, to, denied: false, staff, sessions: inRange, athletes: staff ? athletes : [], attendance: staff ? attendance.map(a => ({ ...a })) : [] }; },
  getTeamWorkspace: ({ data }) => { const who = me(); const staff = who === 'coach'; const wanted = data?.['teamId'] as string | undefined; const none = wanted !== undefined && wanted !== TEAM; const team = { id: TEAM, name: 'קבוצת הדגמה', organization_id: 'org' };
    return { requestedUnavailable: none, history: [], attendanceHistory: [], settings: null, teams: [team], owner: false, selected: none ? null : team, staff: none ? false : staff, athletes: none || !staff ? [] : athletes, sessions: none ? [] : sessions, attendance: [], announcements: [], handoffs: [], memberships: [], sessionStaff: [], links: [], invitations: [], texts: [], consents: [] }; },
  saveTeamAction: ({ data }) => { if (me() !== 'coach' || data?.['kind'] !== 'attendance') throw new Error('Save denied'); if (state.failNext) { state.failNext = false; throw new Error('Save denied'); }
    state.writes += 1; const i = attendance.findIndex(a => a.session_id === data['sessionId'] && a.athlete_id === data['athleteId']); const row = { session_id: String(data['sessionId']), athlete_id: String(data['athleteId']), state: String(data['state']) }; if (i >= 0) attendance[i] = row; else attendance.push(row); return { ok: true }; },
  getProgress: () => ({ userId: `synthetic-${me()}`, accountState: 'approved', staffTeams: [], athletes: [], viewable: [], protocols: [], assessments: [], corrections: [], goals: [], assignments: [], notes: [], journal: [], grants: [], runs: [], workouts: [] }),
};
/** Every server function goes through here. One that has no synthetic answer fails, exactly like an unavailable backend. */
export async function call(name: string, input: { data?: Record<string, unknown> } = {}): Promise<unknown> {
  state.calls.push(name); await wait(); const h = handlers[name]; if (!h) throw new Error(`harness: ${name} has no synthetic adapter`); return h(input);
}

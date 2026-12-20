/** Synthetic data for the harness. Every name, team and date here is invented. Nothing is read from or sent to a backend. */
export type AccountKey = 'player' | 'coach' | 'guardian' | 'owner' | 'pending' | 'pending2' | 'blocked';
/** What the entry gate reads for each synthetic account. */
export const accountState: Record<AccountKey, string> = { player: 'approved', coach: 'approved', guardian: 'approved', owner: 'approved', pending: 'pending', pending2: 'pending', blocked: 'suspended' };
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
// ---- invitations: a synthetic in-memory stand-in for the drafted database functions. Same rules, invented rows. ----
const UID: Partial<Record<AccountKey, string>> = { owner: '00000000-0000-4000-8000-0000000000e1', pending: 'aaaaaaaa-0000-4000-8000-0000000000e2', pending2: 'bbbbbbbb-0000-4000-8000-0000000000e3', blocked: 'cccccccc-0000-4000-8000-0000000000e4' };
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const random = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ALPHABET[b % 31]).join('');
type Invite = { id: string; team_id: string; role: string; ref: string; code: string; expires_at: string; created_at: string; revoked_at: string | null; claimed_by: string | null; claimed_at: string | null; resolved_at: string | null; resolution: string | null };
export const invites: { rows: Invite[]; attempts: Record<string, number>; claims: number } = { rows: [], attempts: {}, claims: 0 };
const listed = ({ code: _code, ...row }: Invite) => row; const nowIso = () => new Date().toISOString();
const owner = () => { if (me() !== 'owner') throw new Error('Forbidden'); };
const open = (r: Invite) => !r.revoked_at && !r.resolved_at;
Object.assign(contexts, { owner: contexts.coach }); Object.assign(details, { owner: details.coach });
const wait = (ms = 120) => new Promise(r => setTimeout(r, ms));
const me = () => { if (!state.account) throw new Error('harness: signed out'); return state.account; };
const handlers: Record<string, (input: { data?: Record<string, unknown> }) => unknown> = {
  getToday: ({ data }) => { const who = me() as 'player' | 'coach' | 'guardian'; const c = contexts[who]; const requested = (data?.['context'] as string | undefined) ?? null; const denied = requested !== null && requested !== c.key;
    return { requested, state: 'approved', owner: false, contexts: [c], selectedKey: denied ? null : c.key, denied, detail: denied ? null : details[who] }; },
  getTeamCalendar: ({ data }) => { const who = me(); const teamId = String(data?.['teamId']); const from = String(data?.['from']); const to = String(data?.['to']); const staff = who === 'coach';
    if (teamId !== TEAM) return { teamId, from, to, denied: true, staff: false, sessions: [], athletes: [], attendance: [] };
    const inRange = sessions.filter(s => { const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(s.starts_at)); return d >= from && d <= to; });
    return { teamId, from, to, denied: false, staff, sessions: inRange, athletes: staff ? athletes : [], attendance: staff ? attendance.map(a => ({ ...a })) : [] }; },
  getTeamWorkspace: ({ data }) => { const who = me(); const staff = who === 'coach'; const wanted = data?.['teamId'] as string | undefined; const none = wanted !== undefined && wanted !== TEAM; const team = { id: TEAM, name: 'קבוצת הדגמה', organization_id: 'org' };
    return { requestedUnavailable: none, history: [], attendanceHistory: [], settings: null, teams: [team], owner: false, selected: none ? null : team, staff: none ? false : staff, athletes: none || !staff ? [] : athletes, sessions: none ? [] : sessions, attendance: [], announcements: [], handoffs: [], memberships: [], sessionStaff: [], links: [], invitations: [], texts: [], consents: [] }; },
  saveTeamAction: ({ data }) => { if (me() !== 'coach' || data?.['kind'] !== 'attendance') throw new Error('Save denied'); if (state.failNext) { state.failNext = false; throw new Error('Save denied'); }
    state.writes += 1; const i = attendance.findIndex(a => a.session_id === data['sessionId'] && a.athlete_id === data['athleteId']); const row = { session_id: String(data['sessionId']), athlete_id: String(data['athleteId']), state: String(data['state']) }; if (i >= 0) attendance[i] = row; else attendance.push(row); return { ok: true }; },
  getOwnerAccess: () => me() === 'owner',
  getOwnerPending: () => (me() === 'owner' ? { owner: true, pending: 2 } : { owner: false }),
  getAdministration: () => { owner(); return { accounts: (['owner', 'pending', 'pending2', 'blocked'] as const).map((k, i) => ({ user_id: UID[k], state: accountState[k], created_at: `2027-01-0${i + 1}T08:00:00.000Z` })), teams: [{ id: TEAM, name: 'קבוצת הדגמה' }], memberships: [], roles: [{ id: 'r1', user_id: UID.owner, role: 'owner' }], events: [] }; },
  getInvitations: () => { owner(); return { ready: true, invitations: invites.rows.map(listed), serverNow: nowIso() }; },
  issueInvitation: ({ data }) => { owner(); if (data?.['teamId'] !== TEAM || !['trainee', 'parent'].includes(String(data['role'])) || ![24, 48, 72, 168].includes(Number(data['hours']))) throw new Error('Invalid invitation');
    const code = random(12); const row: Invite = { id: crypto.randomUUID(), team_id: TEAM, role: String(data['role']), ref: random(6), code, expires_at: new Date(Date.now() + Number(data['hours']) * 3600000).toISOString(), created_at: nowIso(), revoked_at: null, claimed_by: null, claimed_at: null, resolved_at: null, resolution: null };
    invites.rows.unshift(row); return { ok: true, id: row.id, ref: row.ref, code: code.replace(/(.{4})(?=.)/g, '$1-'), expiresAt: row.expires_at }; },
  revokeInvitation: ({ data }) => { owner(); const r = invites.rows.find(x => x.id === data?.['invitationId']); if (!r) return { ok: false, reason: 'failed' }; if (r.resolved_at) return { ok: false, reason: 'stale' }; r.revoked_at ??= nowIso(); return { ok: true }; },
  claimInvitation: ({ data }) => { const who = me(); const id = UID[who]; if (!id || accountState[who] !== 'pending') return { ok: false, reason: 'unavailable' };
    if ((invites.attempts[id] ?? 0) >= 5) return { ok: false, reason: 'tooMany' }; const canonical = String(data?.['code'] ?? '').toUpperCase().replace(/[\s-]/g, ''); const r = invites.rows.find(x => x.code === canonical);
    if (r && r.claimed_by === id && open(r)) return { ok: true };
    if (!r || !open(r) || r.claimed_by || Date.parse(r.expires_at) <= Date.now() || invites.rows.some(x => x.claimed_by === id && open(x))) { invites.attempts[id] = (invites.attempts[id] ?? 0) + 1; return { ok: false, reason: 'invalid' }; }
    r.claimed_by = id; r.claimed_at = nowIso(); invites.claims += 1; return { ok: true }; },
  getMyInvitation: () => { const id = UID[me()]; return { status: invites.rows.some(x => x.claimed_by === id && open(x) && Date.parse(x.expires_at) > Date.now()) ? 'waiting' : 'none' }; },
  // Approval through an invitation is locked in the product (legal prerequisites are false), and here as well.
  decideInvitation: ({ data }) => { owner(); const r = invites.rows.find(x => x.id === data?.['invitationId']); if (!r || !open(r) || r.claimed_by !== data?.['expectedUser'] || r.team_id !== data['expectedTeam'] || r.role !== data['expectedRole']) return { ok: false, reason: 'stale' };
    if (data['decision'] !== 'decline') return { ok: false, reason: 'locked' }; r.resolved_at = nowIso(); r.resolution = 'declined'; return { ok: true }; },
  getProgress: () => ({ userId: `synthetic-${me()}`, accountState: 'approved', staffTeams: [], athletes: [], viewable: [], protocols: [], assessments: [], corrections: [], goals: [], assignments: [], notes: [], journal: [], grants: [], runs: [], workouts: [] }),
};
/** Every server function goes through here. One that has no synthetic answer fails, exactly like an unavailable backend. */
export async function call(name: string, input: { data?: Record<string, unknown> } = {}): Promise<unknown> {
  state.calls.push(name); await wait(); const h = handlers[name]; if (!h) throw new Error(`harness: ${name} has no synthetic adapter`); return h(input);
}

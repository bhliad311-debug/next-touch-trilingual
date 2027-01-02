import demoExercises from "../src/lib/next-touch/catalog-seed.json";
import {sampleArena} from './fakes/arena';
import {sample as habitFixture} from './fakes/habits';
import {weeklyReads,type Track} from '../src/lib/next-touch/development-hub';
import type {WeeklyRead} from '../src/lib/next-touch/court-history';
import {venue,weekStart} from '../src/lib/next-touch/session-flow';
import lessonFirst from '../docs/academy/first_rally.json';
import lessonRotation from '../docs/academy/rotation_basics.json';
import lessonReceive from '../docs/academy/serve_receive.json';
import lessonRoles from '../docs/academy/roles.json';
import lessonAttack from '../docs/academy/attack_foundations.json';
import { stripAnswers } from '../src/lib/next-touch/learn-model';
/** Synthetic data for the harness. Every name, team and date here is invented. Nothing is read from or sent to a backend. */
import { createMatchEngine, demoMatchData, type DemoData } from '../src/lib/next-touch/match-demo';
import type { MatchPort } from '../src/lib/next-touch/match-center-model';
import { scheduleProblem, wallToInstant, type MyWorkout, type WorkoutItem } from '../src/lib/next-touch/assignment-model';
export type AccountKey = 'player' | 'coach' | 'guardian' | 'guardian2' | 'owner' | 'pending' | 'pending2' | 'blocked';
/** What the entry gate reads for each synthetic account. */
export const accountState: Record<AccountKey, string> = { player: 'approved', coach: 'approved', guardian: 'approved', guardian2: 'approved', owner: 'approved', pending: 'pending', pending2: 'pending', blocked: 'suspended' };
export const state: { account: AccountKey | null; writes: number; failNext: boolean; statsMode?: 'empty'|'denied'; weeklyOffline?: boolean; learnOffline?:boolean; calls: string[] } = { account: 'player', writes: 0, failNext: false, calls: [] };
const TEAM = '00000000-0000-4000-8000-0000000000a1'; const KID = '00000000-0000-4000-8000-0000000000b1';
const S = (n: number) => `00000000-0000-4000-8000-0000000000c${n}`;
const sessions = [
  { id: S(1), team_id: TEAM, organization_id: 'org', title: 'אימון יום ראשון', starts_at: '2027-01-03T15:30:00.000Z', minutes: 60, location: 'אולם הספורט (דוגמה)', cancelled_at: null as string | null, cancel_reason: null },
  { id: S(2), team_id: TEAM, organization_id: 'org', title: 'אימון יום שלישי', starts_at: '2027-01-05T16:00:00.000Z', minutes: 90, location: 'אולם הספורט (דוגמה)', cancelled_at: null, cancel_reason: null },
  { id: S(3), team_id: TEAM, organization_id: 'org', title: 'אימון נוסף', starts_at: '2027-01-07T16:00:00.000Z', minutes: 60, location: '', cancelled_at: '2027-01-02T08:00:00.000Z', cancel_reason: 'דוגמה' },
];
const athletes = Array.from({ length: 12 }, (_, i) => ({ id: `athlete-${i + 1}`, team_id: TEAM, organization_id: 'org', name: `שחקנית ${String(i + 1).padStart(2, '0')}`, grade: null, age_group: 'minor', active: true, user_id: null }));
const staffLog:{id:string;session_id:string;body:string;author_id:string;locale:string}[]=[];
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
type Invite = { id: string; team_id: string; athlete_id: string | null; role: string; ref: string; code: string; expires_at: string; created_at: string; revoked_at: string | null; claimed_by: string | null; claimed_at: string | null; resolved_at: string | null; resolution: string | null };
export const invites: { rows: Invite[]; attempts: Record<string, number>; claims: number } = { rows: [], attempts: {}, claims: 0 };
const listed = ({ code: _code, ...row }: Invite) => row; const nowIso = () => new Date().toISOString();
const owner = () => { if (me() !== 'owner') throw new Error('Forbidden'); };
const open = (r: Invite) => !r.revoked_at && !r.resolved_at;
// ---- family access: the drafted decision rule, in memory. Receipts, links and consent rows are invented and reset on reload. ----
type Consent = { id: string; athlete_id: string; team_id: string; purpose: string; version: number; granted: boolean; signed_at: string; signer_id: string; locale: string; text_snapshot: string };
type Link = { id: string; athlete_id: string; team_id: string; guardian_id: string; verified_at: string; revoked_at: string | null; account: AccountKey };
export const family: { legalOpen: boolean; receipts: AccountKey[]; links: Link[]; consents: Consent[]; bound: Record<string, AccountKey>; evidence: number; bands: Record<string, string>; childDocs: { athlete: string; account: AccountKey }[]; acks: AccountKey[] } = { legalOpen: false, receipts: [], links: [], consents: [], bound: {}, evidence: 0, bands: {}, childDocs: [], acks: [] };
const PURPOSES = ['participation', 'data', 'internal_filming', 'publication'] as const;
const texts = PURPOSES.flatMap(purpose => (['he', 'ru', 'en'] as const).map(locale => ({ id: `text-${purpose}-${locale}`, organization_id: 'org', purpose, locale, version: 1, approved: true, body: 'נוסח סינתטי לבדיקה בלבד · synthetic wording, test only' })));
const keyOf = (id: string | null) => (Object.keys(UID) as AccountKey[]).find(k => UID[k] === id) ?? null;
const permitted = (athleteId: string, purpose: string) => family.consents.filter(c => c.athlete_id === athleteId && c.purpose === purpose && family.links.some(l => l.athlete_id === athleteId && !l.revoked_at && `synthetic-${l.account}` === c.signer_id)).at(-1)?.granted === true;
const bandOk = (a: { id: string; age_group: string }) => family.bands[a.id] === (a.age_group === 'minor' ? 'minor_10_17' : 'adult');
const docsOk = (athleteId: string) => family.childDocs.some(d => d.athlete === athleteId && family.links.some(l => l.athlete_id === athleteId && !l.revoked_at && l.account === d.account));
/** The 02B rule for one minor roster athlete and the account that is (or asks to be) theirs. A minor needs no adult receipts. */
const minorBlockers = (athleteId: string, who: AccountKey | null): string[] => { const out: string[] = [];
  if (!family.links.some(l => l.athlete_id === athleteId && !l.revoked_at)) out.push('guardian_link'); else { if (!family.links.some(l => l.athlete_id === athleteId && !l.revoked_at && family.receipts.includes(l.account))) out.push('guardian_terms'); if (!docsOk(athleteId)) out.push('guardian_documents'); }
  for (const p of ['participation', 'data']) if (!permitted(athleteId, p)) out.push(`permission_${p}`); if (!who || !family.acks.includes(who)) out.push('child_acknowledgement'); return out; };
const blockersOf = (r: Invite): string[] => { const who = keyOf(r.claimed_by); const out: string[] = [];
  const a = athletes.find(x => x.id === r.athlete_id); if (!a || !a.active) return [...(!who || !family.receipts.includes(who) ? ['terms'] : []), 'athlete_binding'];
  if (!bandOk(a)) out.push('eligibility'); const minor = a.age_group === 'minor';
  if (!(r.role === 'trainee' && minor) && (!who || !family.receipts.includes(who))) out.push('terms');
  if (r.role === 'trainee' && minor) out.push(...minorBlockers(a.id, who));
  return out; };
/** Why an approved synthetic family account is closed right now; empty for everyone else. */
const closedWhy = (who: AccountKey): string[] => { if (work.closed.includes(who)) return ['permission_participation']; const child = Object.keys(family.bound).find(id => family.bound[id] === who); if (child) return minorBlockers(child, who);
  if (family.links.some(l => l.account === who)) return [...(family.receipts.includes(who) ? [] : ['terms']), ...(family.links.some(l => l.account === who && !l.revoked_at) ? [] : ['guardian_link'])]; return []; };
const nextOf = (b: string[]) => (b.includes('terms') || b.includes('child_acknowledgement') ? 'you' : b.some(x => ['guardian_link', 'guardian_conflict', 'eligibility', 'athlete_binding'].includes(x)) ? 'owner' : b.some(x => x.startsWith('guardian_') || x.startsWith('permission_')) ? 'guardian' : 'owner');
Object.assign(contexts, { owner: contexts.coach }); Object.assign(details, { owner: details.coach });
const mine = (who: AccountKey) => family.links.filter(l => l.account === who && !l.revoked_at).map(l => l.athlete_id);
const wait = (ms = 120) => new Promise(r => setTimeout(r, ms));
const me = () => { if (!state.account) throw new Error('harness: signed out'); return state.account; };
const sampleLessons = [lessonFirst, lessonRotation, lessonReceive, lessonRoles, lessonAttack];
const sampleSlugs = ['first_rally', 'rotation_basics', 'serve_receive', 'roles', 'attack_foundations'];
const lessonId = (i: number) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
// Synthetic approvals below are for exercising the display only, never stored or published.
const draftSlugs: string[] = [];
// Fake per-account data for reloading the local browser only. Never bundled with the app.
type SampleProgress = {version_id:string;quiz_correct:number;quiz_total:number};
const lessonStore = () => 'harness-academy-' + me();
const sampleProgress = (): SampleProgress[] => JSON.parse(sessionStorage.getItem(lessonStore()) ?? '[]');
// Test-only team starts with two other synthetic contributors.
function sampleWeekly(data?:Record<string,unknown>,save=false){
 const player=me()==='player';
 if(data?.['team']!==TEAM || !(player?data['athlete']===KID:me()==='coach'&&data['athlete']===null))throw new Error('Denied');
 const week=weekStart(venue(Date.now()).date);
 const key='harness-weekly-'+week;
 let own=JSON.parse(sessionStorage.getItem(key)??'null')??{personal:false,together:false,revision:0,prior:true};
 if(save){
  if(state.failNext){state.failNext=false;throw new Error('Synthetic save failed')}
  if(!player||data['revision']!==own.revision||data['week']!==week)throw new Error('Conflict');
  own={...own,personal:data['personal'],together:data['together'],revision:own.revision+1};
  sessionStorage.setItem(key,JSON.stringify(own));
 }
 return {week,count:2+Number(own.together),target:3,own:player?own:null};
}
const handlers: Record<string, (input: { data?: Record<string, unknown> }) => unknown> = {
  getNotifications:()=>({items:[]}),
  getHabitsWorkspace:()=>structuredClone(habitFixture(me())),
  setHabitDay:({data})=>{
    if(state.failNext){state.failNext=false;throw new Error('Synthetic failure')}
    const model=habitFixture(me())
    model.logs=model.logs.filter(r=>r.day!==data?.day||r.habit!==data.habit)
    if(data?.state)model.logs.push({day:String(data.day),habit:String(data.habit),state:String(data.state)})
    return {ok:true}
  },
  saveHabitGoal:({data})=>{
    const model=habitFixture(me())
    model.goals=model.goals.filter(g=>g.habit!==data?.habit)
    model.goals.push({habit:String(data?.habit),active:!!data?.active,target:String(data?.target),reminders:!!data?.reminders,reminder_time:data?.reminderTime?String(data.reminderTime):null})
    return {ok:true}
  },
  reviewWellnessVersion:()=>{throw new Error('No synthetic reviewer scope')},
  getMediaWorkspace:()=>({userId:'synthetic-'+me(),accountState:'approved',canPrivate:false,staffTeams:[],clips:[],history:[],notes:[],links:[],viewers:[],subjects:[],athletes:[]}),
  getCourtHistory:({data})=>fakeLog(data),
  saveCourtRead:({data})=>fakeLog(data,'save'),
  setCourtSharing:({data})=>fakeLog(data,'share'),
  getWeeklyMission:({data})=>state.weeklyOffline ? null : sampleWeekly(data),
  setWeeklyMission:({data})=>sampleWeekly(data,true),
  getLearn: () => me()==='owner' ? ({userId:'sample-owner',approved:true,author:true,canCreate:true,reviewLocales:[],scopes:[],items:draftSlugs.map((slug,i)=>({id:lessonId(i),slug,kind:'lesson',topic:'foundation'})),versions:draftSlugs.map((slug,i)=>({id:lessonId(i+20),item_id:lessonId(i),version:1,texts:sampleLessons[sampleSlugs.indexOf(slug)],created_by:'sample-owner',diagram:null,links:[],sources:'synthetic',related_exercise_ids:[]})),reviews:[],bookmarks:[],progress:[],playlists:[],exerciseTitles:{}}) : ({ userId:`synthetic-${me()}`, approved:true, author:false, reviewLocales:[], scopes:[],
    items:sampleSlugs.map((slug,i)=>({id:lessonId(i),slug,kind:'lesson',topic:'foundation'})),
    versions:sampleLessons.map((texts,i)=>({id:lessonId(i+20),item_id:lessonId(i),version:1,texts:stripAnswers(texts),created_by:'sample-author',diagram:null,links:[],related_exercise_ids:[]})),
    reviews:sampleLessons.flatMap((_,i)=>['he','en','ru'].map(locale=>({version_id:lessonId(i+20),locale,decision:'approved',created_at:'2026-01-01'}))),
    bookmarks:[],progress:sampleProgress(),playlists:[],exerciseTitles:{} }),
  saveAcademyDraft: ({data}) => {const slug=String(data?.['slug']);if(me()!=='owner'||!sampleSlugs.includes(slug)||draftSlugs.includes(slug))throw new Error('Denied');draftSlugs.push(slug);return {id:lessonId(draftSlugs.length)};},
  completeLesson: ({data}) => {
    if(state.failNext){state.failNext=false;throw new Error('Synthetic save failed');}
    const index=sampleLessons.findIndex((_,i)=>lessonId(i+20)===data?.['versionId']);
    const loc=String(data?.['locale']) as 'he'|'en'|'ru';
    const quiz=sampleLessons[index]?.[loc]?.quiz;
    const answers=data?.['answers'] as number[];
    if(!quiz||answers?.length!==quiz.length)throw new Error('Unavailable');
    const results=quiz.map((q,i)=>q.a===answers[i]);
    const correct=results.filter(Boolean).length;
    const saved={completed_at:new Date().toISOString(),version_id:lessonId(index+20),quiz_correct:correct,quiz_total:quiz.length};
    sessionStorage.setItem(lessonStore(),JSON.stringify([...sampleProgress().filter(p=>p.version_id!==saved.version_id),saved]));
    return {correct,total:quiz.length,results,key:quiz.map(q=>q.a)};
  },

  getCatalog:()=>{
    const versions=demoExercises.filter(d=>d.domain==="court").map((d,i)=>({...d,id:lessonId(100+i),exercise_id:lessonId(200+i),version:1,created_at:"2026-01-01",created_by:"demo"}))
    if(me()!=="coach")return {access:false}
    return {access:true,userId:"sample-coach",accountState:"approved",owner:false,canAuthor:false,scopes:[],favorites:[],reviews:[],exercises:versions.map(v=>({id:v.exercise_id,domain:"court",created_at:v.created_at})),versions}
  },
  getCourtWorkspace: () => {
    const coach = me() === 'coach';
    return {accountState:'approved', owner:false, coachTeamIds:coach?[TEAM]:[], teams:coach?[{id:TEAM,name:'Demo team'}]:[], drafts:[], teamSessions:[], runs:[], corrections:[], plans:[],serverNow:new Date().toISOString()};
  },
  readCourtLinkStates: () => [],
  readSessionTools: ({data})=>{
    const s=sessions.find(x=>x.id===data?.['session'])
    if(!s)throw new Error('Unknown fixture')
    const staff=me()==='coach'
    return {staff,eventStart:s.starts_at,eventMinutes:s.minutes,closed:!!s.cancelled_at,plans:[],link:null,rows:staff?athletes.map(a=>({athlete:a.id,name:a.name.replace("שחקנית",document.documentElement.lang==="ru"?"Игрок":document.documentElement.lang==="en"?"Player":"שחקנית"),editable:false,revision:0,response:null})):[]}
  },
  saveCourtDraft: () => {if(me()!=='coach')throw new Error('Forbidden'); return {ok:true};},
  getToday: ({ data }) => { const who = me() as 'player' | 'coach' | 'guardian'; const c = contexts[who]; if (!c) throw new Error('harness: no context'); const requested = (data?.['context'] as string | undefined) ?? null; const denied = requested !== null && requested !== c.key;
    return { requested, state: 'approved', owner: false, contexts: [c], selectedKey: denied ? null : c.key, denied, detail: denied ? null : details[who] }; },
  getTeamCalendar: ({ data }) => { const who = me(); const teamId = String(data?.['teamId']); const from = String(data?.['from']); const to = String(data?.['to']); const staff = who === 'coach';
    if (teamId !== TEAM) return { teamId, from, to, denied: true, staff: false, sessions: [], athletes: [], attendance: [] };
    const inRange = sessions.filter(s => { const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(s.starts_at)); return d >= from && d <= to; });
    return { teamId, from, to, denied: false, staff, sessions: inRange, athletes: staff ? athletes : [], attendance: staff ? attendance.map(a => ({ ...a })) : [] }; },
  getTeamWorkspace: ({ data }) => { const who = me(); const staff = who === 'coach'; const wanted = data?.['teamId'] as string | undefined; const none = wanted !== undefined && wanted !== TEAM; const team = { id: TEAM, name: 'קבוצת הדגמה', organization_id: 'org' };
    return { requestedUnavailable: none, history: [], attendanceHistory: [], settings: null, teams: [team], owner: false, selected: none ? null : team, staff: none ? false : staff, athletes: none || !staff ? [] : athletes, sessions: none ? [] : sessions, attendance: [], announcements: [], handoffs: staff&&!none?[...staffLog]:[], memberships: [], sessionStaff: [], links: none ? [] : family.links.filter(l => staff || (l.account === who && !l.revoked_at)).map(({ account: _a, ...l }) => l), invitations: [], texts: none || !mine(who).length ? [] : texts, consents: none ? [] : family.consents.filter(c => staff || mine(who).includes(c.athlete_id)),
      ...(none || staff ? {} : { athletes: athletes.filter(a => mine(who).includes(a.id)) }) }; },
  saveTeamAction: ({ data }) => { const who = me();
    // A linked guardian decides one purpose at a time for their own child only; nothing else is writable by a parent.
    if (data?.['kind'] === 'consent' || data?.['kind'] === 'withdraw') { const child = String(data['athleteId']); if (!mine(who).includes(child)) throw new Error('Save denied');
      const purpose = data['kind'] === 'withdraw' ? String(data['purpose']) : texts.find(t => t.id === data['textId'])?.purpose; if (!purpose) throw new Error('Save denied');
      family.consents.push({ id: crypto.randomUUID(), athlete_id: child, team_id: TEAM, purpose, version: 1, granted: data['kind'] === 'consent' && data['granted'] === true, signed_at: nowIso(), signer_id: `synthetic-${who}`, locale: 'he', text_snapshot: 'synthetic' }); state.writes += 1; return { ok: true }; }
    if(who==='coach'&&data?.['kind']==='handoff'&&data['teamId']===TEAM&&sessions.some(s=>s.id===data['sessionId']&&!s.cancelled_at)){
      staffLog.unshift({id:crypto.randomUUID(),session_id:String(data['sessionId']),body:String(data['body']),author_id:'synthetic-coach',locale:String(data['locale'])})
      state.writes++;return {ok:true}
    }
    if (who !== 'coach' || data?.['kind'] !== 'attendance') throw new Error('Save denied'); if (state.failNext) { state.failNext = false; throw new Error('Save denied'); }
    state.writes += 1; const i = attendance.findIndex(a => a.session_id === data['sessionId'] && a.athlete_id === data['athleteId']); const row = { session_id: String(data['sessionId']), athlete_id: String(data['athleteId']), state: String(data['state']) }; if (i >= 0) attendance[i] = row; else attendance.push(row); return { ok: true }; },
  getOwnerAccess: () => me() === 'owner',
  getOwnerPending: () => (me() === 'owner' ? { owner: true, pending: 2 } : { owner: false }),
  getAdministration: () => { owner(); return { roster: athletes.map(a => ({...a,user_id: family.bound[a.id] ? UID[family.bound[a.id]!] : null})), accounts: (['owner', 'pending', 'pending2', 'blocked'] as const).map((k, i) => ({ user_id: UID[k], state: accountState[k], created_at: `2027-01-0${i + 1}T08:00:00.000Z` })), teams: [{ id: TEAM, name: 'קבוצת הדגמה' }], memberships: [], roles: [{ id: 'r1', user_id: UID.owner, role: 'owner' }], events: [] }; },
  getInvitations: () => { owner(); return { ready: true, invitations: invites.rows.map(listed), blockers: Object.fromEntries(invites.rows.filter(r => r.claimed_by && open(r)).map(r => [r.id, blockersOf(r)])), roster: athletes.map(a => ({ id: a.id, teamId: a.team_id, name: a.name, minor: a.age_group === 'minor', bound: Boolean(family.bound[a.id]), band: family.bands[a.id] ?? null })), serverNow: nowIso() }; },
  issueInvitation: ({ data }) => { owner(); if (data?.['teamId'] !== TEAM || !['trainee', 'parent'].includes(String(data['role'])) || ![24, 48, 72, 168].includes(Number(data['hours'])) || !athletes.some(a => a.id === data['athleteId']) || (data['role'] === 'trainee' && family.bound[String(data['athleteId'])])) throw new Error('Invalid invitation');
    const code = random(12); const row: Invite = { id: crypto.randomUUID(), team_id: TEAM, athlete_id: String(data['athleteId']), role: String(data['role']), ref: random(6), code, expires_at: new Date(Date.now() + Number(data['hours']) * 3600000).toISOString(), created_at: nowIso(), revoked_at: null, claimed_by: null, claimed_at: null, resolved_at: null, resolution: null };
    invites.rows.unshift(row); return { ok: true, id: row.id, ref: row.ref, code: code.replace(/(.{4})(?=.)/g, '$1-'), expiresAt: row.expires_at }; },
  revokeInvitation: ({ data }) => { owner(); const r = invites.rows.find(x => x.id === data?.['invitationId']); if (!r) return { ok: false, reason: 'failed' }; if (r.resolved_at) return { ok: false, reason: 'stale' }; r.revoked_at ??= nowIso(); return { ok: true }; },
  claimInvitation: ({ data }) => { const who = me(); const id = UID[who]; if (!id || accountState[who] !== 'pending') return { ok: false, reason: 'unavailable' };
    if ((invites.attempts[id] ?? 0) >= 5) return { ok: false, reason: 'tooMany' }; const canonical = String(data?.['code'] ?? '').toUpperCase().replace(/[\s-]/g, ''); const r = invites.rows.find(x => x.code === canonical);
    if (r && r.claimed_by === id && open(r)) return { ok: true };
    if (!r || !open(r) || r.claimed_by || Date.parse(r.expires_at) <= Date.now() || invites.rows.some(x => x.claimed_by === id && open(x))) { invites.attempts[id] = (invites.attempts[id] ?? 0) + 1; return { ok: false, reason: 'invalid' }; }
    r.claimed_by = id; r.claimed_at = nowIso(); invites.claims += 1; return { ok: true }; },
  getMyInvitation: () => { const id = UID[me()]; const r = invites.rows.find(x => x.claimed_by === id && open(x) && Date.parse(x.expires_at) > Date.now()); const b = r ? blockersOf(r) : []; return r ? { status: 'waiting', role: r.role, next: nextOf(b), ...(b.includes('terms') ? { step: 'terms' } : b.includes('child_acknowledgement') ? { step: 'acknowledge' } : {}) } : { status: 'none' }; },
  acceptNotices: ({ data }) => { const who = me(); if (!['pending', 'approved'].includes(accountState[who]) || data?.['terms'] !== true || data['privacy'] !== true) return { ok: false, reason: 'failed' }; if (!family.legalOpen) return { ok: false, reason: 'notReady' }; if (!family.receipts.includes(who)) family.receipts.push(who); return { ok: true }; },
  // Approval through an invitation is locked in the product (legal prerequisites are false), and here as well.
  decideInvitation: ({ data }) => { owner(); const r = invites.rows.find(x => x.id === data?.['invitationId']); if (!r || !open(r) || r.claimed_by !== data?.['expectedUser'] || r.team_id !== data['expectedTeam'] || r.role !== data['expectedRole']) return { ok: false, reason: 'stale' };
    if (r.athlete_id !== data['expectedAthlete']) return { ok: false, reason: 'stale' };
    if (data['decision'] === 'decline') { r.resolved_at = nowIso(); r.resolution = 'declined'; return { ok: true }; }
    const who = keyOf(r.claimed_by); if (!family.legalOpen || !who) return { ok: false, reason: 'locked' }; if (accountState[who] !== 'pending') return { ok: false, reason: 'stale' }; if (blockersOf(r).length) return { ok: false, reason: 'blocked' };
    if (r.role === 'parent' && String(data['verificationNote'] ?? '').trim().length < 5) return { ok: false, reason: 'evidence' };
    // Same order as the draft: scope, approval, then the link (parent) or the roster binding (player).
    r.resolved_at = nowIso(); r.resolution = 'approved'; accountState[who] = 'approved'; const child = String(r.athlete_id); const name = athletes.find(a => a.id === child)?.name ?? '';
    if (r.role === 'parent') { family.evidence += 1; family.links.push({ id: crypto.randomUUID(), athlete_id: child, team_id: TEAM, guardian_id: `synthetic-${who}`, verified_at: nowIso(), revoked_at: null, account: who }); Object.assign(contexts, { [who]: { ...contexts.guardian, key: `guardian:${child}`, athleteId: child, label: name } }); Object.assign(details, { [who]: details.guardian }); }
    else { family.bound[child] = who; Object.assign(contexts, { [who]: { ...contexts.player, key: `trainee:${child}`, athleteId: child, label: name } }); Object.assign(details, { [who]: details.player }); }
    return { ok: true }; },
  // ---- 02B: the status of a closed account, the child's own step, the guardian's step for a named child, the owner's band ----
  getMyAccess: () => { const who = me(); if (accountState[who] !== 'approved') return { open: false, state: 'other', next: 'owner', reason: 'review' }; const b = closedWhy(who); if (!b.length) return { open: true };
    const next = nextOf(b); return { open: false, state: 'approved', next, reason: b.includes('terms') ? 'terms' : next === 'you' ? 'acknowledge' : next === 'guardian' ? 'guardian' : 'review' }; },
  acknowledgeExplanation: ({ data }) => { const who = me(); if (data?.['understood'] !== true) return { ok: false, reason: 'failed' }; if (!family.legalOpen) return { ok: false, reason: 'notReady' };
    const id = UID[who]; const asked = invites.rows.some(x => x.claimed_by === id && open(x) && x.role === 'trainee'); if (!asked && !Object.values(family.bound).includes(who)) return { ok: false, reason: 'failed' }; if (!family.acks.includes(who)) family.acks.push(who); return { ok: true }; },
  acceptChildDocuments: ({ data }) => { const who = me(); const child = String(data?.['athleteId']); if (!mine(who).includes(child) || data?.['terms'] !== true || data['privacy'] !== true) return { ok: false, reason: 'failed' }; if (!family.legalOpen) return { ok: false, reason: 'notReady' };
    if (!family.childDocs.some(d => d.athlete === child && d.account === who)) family.childDocs.push({ athlete: child, account: who }); state.writes += 1; return { ok: true }; },
  getChildDocuments: ({ data }) => { const who = me(); const child = String(data?.['athleteId']); if (who !== 'coach' && !mine(who).includes(child)) throw new Error('Status unavailable'); const kid = family.bound[child]; return { state: docsOk(child) ? 'current' : 'none', acknowledged: Boolean(kid && family.acks.includes(kid)) }; },
  verifyEligibility: ({ data }) => { owner(); const id = String(data?.['athleteId']); if (!athletes.some(a => a.id === id) || data?.['verified'] !== true) return { ok: false, reason: 'failed' }; family.bands[id] = String(data['band']); return { ok: true }; },
  getDevelopment: () => ({userId:`synthetic-${me()}`,accountState:'approved',athletes:[],staffTeams:[]}),
  readJumpTests: ({data}) => {
    if (me()!=='player'||data?.['athlete']!==KID) return [];
    return [275,278,276,280].map((value,i)=>({
      id:lessonId(80+i),revision:1,reach:210,approach:[value],block:[],published:true,
      method:'wall',shoes:'shoes',observed_on:'2026-11-0'+(1+i),created_at:'2026-11-0'+(1+i)+'T12:00:00Z',
    }));
  },
  readPersonalMatchStats: ({data})=>{
    if(data?.['athlete']!==KID||!['player','guardian','coach'].includes(me())||state.statsMode==='denied')throw new Error('Denied');
    if(state.statsMode==='empty')return {counts:[],landings:[]};
    const counts=[];
    for(let game=1;game<=6;game++){
      counts.push({game,skill:'serve',area:'service',result:'ace',attempts:1},
        {game,skill:'serve',area:'service',result:'inPlay',attempts:5},
        {game,skill:'serve',area:'service',result:'error',attempts:2},
        {game,skill:'receive',area:5,result:'positive',attempts:3},
        {game,skill:'receive',area:6,result:'playable',attempts:1},
        {game,skill:'dig',area:5,result:'saved',attempts:4},
        {game,skill:'block',area:3,result:'touch',attempts:2});
      if(game!==4)counts.push({game,skill:'attack',area:4,result:'kill',attempts:game},
        {game,skill:'attack',area:2,result:'defended',attempts:2},
        {game,skill:'attack',area:'unknown',result:'error',attempts:1});
    }
    return {counts,landings:[{area:1,attempts:3},{area:6,attempts:1}]};
  },
  readAthleteCard: ({data}) => {
    const who=me(), today=venue(Date.now()).date;
    if(data?.['athlete']!==KID || !['player','guardian','coach'].includes(who))throw new Error('Denied');
    return {name:'נועם דוגמה',staff:who==='coach',self:who==='player',
      profile:{position:'outside',jersey:7,dominantHand:'right',hittingArm:'right',accent:'cobalt',revision:1},
      goal:{metric:'approach_touch',method:'wall',shoes:'shoes',target:285,baseline:275,best:280,dueOn:null,active:true,revision:1},
      week:{from:weekStart(today),to:today,attended:2,marked:3,workouts:1,tests:1},updates:[],history:[]};
  },
  getProgress: () => ({ userId: `synthetic-${me()}`, accountState: 'approved',
    staffTeams: me()==='coach'?[{id:TEAM,name:'קבוצת הדגמה'}]:[],
    athletes:['player','coach','guardian'].includes(me())?[{id:KID,team_id:TEAM,user_id:'synthetic-player',name:'נועם דוגמה',active:true}]:[],
    viewable: ['player','guardian'].includes(me())?[KID]:[], protocols: [], assessments: [], corrections: [], goals: [], assignments: [], notes: [], journal: [], grants: [], runs: [], workouts: [] }),
};
// ---- 03: assigned workouts, in memory. Same rules as the draft; invented templates, roster and rows. Kept in this tab's
// session storage only so that a real page reload shows the same record again, as a stored row would.
type Assignment = { id: string; operationId: string; sig: string; title: string; kind: 'fitness' | 'volleyball'; minutes: number; items: WorkoutItem[]; mode: 'personal' | 'session'; windowFrom: string | null; windowTo: string | null; sessionId: string | null; createdAt: string; cancelled: boolean; note: string | null; self: boolean;
  recipients: { id: string; athleteId: string; state: MyWorkout['state']; scheduledAt: string | null; startedAt: string | null; completedAt: string | null; done: number[]; revision: number }[] };
const STORE = 'next-touch-harness-work';
const saved = (() => { try { return JSON.parse(sessionStorage.getItem(STORE) ?? 'null') as { assignments: Assignment[]; grants: string[] } | null; } catch { return null; } })();
export const work: { assignments: Assignment[]; ops: Record<string, number>; grants: string[]; closed: AccountKey[]; writes: number } = { assignments: saved?.assignments ?? [], ops: {}, grants: saved?.grants ?? [], closed: [], writes: 0 };
const keep = () => { try { sessionStorage.setItem(STORE, JSON.stringify({ assignments: work.assignments, grants: work.grants })); } catch { /* memory only */ } };
const ADULT = 'athlete-adult';
const wRoster = [{ id: KID, name: 'שחקנית לדוגמה', minor: true, bound: true }, ...athletes.map(a => ({ id: a.id, name: a.name, minor: true, bound: false })), { id: ADULT, name: 'שחקן בוגר לדוגמה', minor: false, bound: false }];
const item = (name: string, v: string | null, instructions: string, sets: number | null = 3, reps: number | null = 10, seconds: number | null = null): WorkoutItem => ({ name, exerciseVersionId: v, sets, reps, seconds, restSec: 45, instructions });
const V = (n: number) => `00000000-0000-4000-8000-0000000000d${n}`;
const templates = [
  { key: `court:${V(1)}`, kind: 'volleyball' as const, sourceKind: 'court_plan' as const, sourceId: V(1), sourceRevision: 1, title: 'אימון אישי: קבלה ותנועה', minutes: 20, reviewed: true, items: [item('קבלה לקיר', V(2), 'עמידה נמוכה, 20 נגיעות רצופות.', null, null, 300), item('צעדי הזזה', V(3), 'ארבעה צעדים לכל צד, בלי להצליב רגליים.'), item('הגשה תחתית למטרה', V(4), 'עשר הגשות לאזור מסומן.', 2, 10)] },
  { key: `strength:${V(5)}:s1`, kind: 'fitness' as const, sourceKind: 'strength_version' as const, sourceId: V(5), sourceRevision: 2, title: 'כושר בסיסי · יום א׳ (לא נבדק)', minutes: 25, reviewed: false, items: [item('סקוואט משקל גוף', null, 'קצב איטי.'), item('פלאנק', null, 'גב ישר.', 3, null, 30)] },
];
const library = [{ versionId: V(2), name: 'קבלה לקיר' }, { versionId: V(3), name: 'צעדי הזזה' }, { versionId: V(4), name: 'הגשה תחתית למטרה' }];
const athleteOf = (who: AccountKey) => (who === 'player' ? KID : null); const childOf = (who: AccountKey) => (who === 'guardian' ? KID : who === 'guardian2' ? 'athlete-2' : null);
const rowsFor = (athleteId: string, own: boolean): MyWorkout[] => work.assignments.filter(a => own || !a.self).flatMap(a => a.recipients.filter(r => r.athleteId === athleteId).map(r => { const s = sessions.find(x => x.id === a.sessionId);
  return { recipientId: r.id, assignmentId: a.id, athleteId, teamId: TEAM, title: a.title, kind: a.kind, minutes: a.minutes, items: a.items, mode: a.mode, windowFrom: a.windowFrom, windowTo: a.windowTo, self: a.self, cancelled: a.cancelled, session: s ? { id: s.id, title: s.title, startsAt: s.starts_at, minutes: s.minutes, cancelled: Boolean(s.cancelled_at) } : null,
    state: r.state, scheduledAt: r.scheduledAt, startedAt: r.startedAt, completedAt: r.completedAt, done: r.done, revision: r.revision }; })).reverse();
const mineRow = (who: AccountKey, recipientId: unknown) => { const athleteId = athleteOf(who); for (const a of work.assignments) { const r = a.recipients.find(x => x.id === recipientId && x.athleteId === athleteId); if (r) return { a, r }; } return null; };
const staffOf = (who: AccountKey) => who === 'coach' || who === 'owner';
const newRecipient = (athleteId: string) => ({ id: crypto.randomUUID(), athleteId, state: 'assigned' as const, scheduledAt: null, startedAt: null, completedAt: null, done: [], revision: 1 });
export const sessionsSig = () => JSON.stringify(sessions.map(s => [s.id, s.starts_at, s.minutes, s.title, s.cancelled_at]));
Object.assign(contexts, { guardian2: { ...contexts.guardian, key: 'guardian:athlete-2', athleteId: 'athlete-2', label: 'שחקנית 02' } }); Object.assign(details, { guardian2: details.guardian });
Object.assign(handlers, {
  getTeamWorkouts: ({ data }) => { const who = me(); if (!staffOf(who) || data?.['teamId'] !== TEAM) throw new Error('Forbidden');
    return { ready: true, owner: who === 'owner', roster: wRoster.map(a => ({ ...a, selfBuild: work.grants.includes(a.id) })), templates, sessions: sessions.filter(s => !s.cancelled_at && Date.parse(s.starts_at) > Date.now()).map(s => ({ id: s.id, title: s.title, startsAt: s.starts_at, minutes: s.minutes })),
      assignments: work.assignments.filter(a => !a.self).map(a => ({ id: a.id, title: a.title, kind: a.kind, minutes: a.minutes, mode: a.mode, windowFrom: a.windowFrom, windowTo: a.windowTo, sessionId: a.sessionId, createdAt: a.createdAt, cancelled: a.cancelled, note: a.note, recipients: a.recipients.map(r => ({ athleteId: r.athleteId, state: r.state, scheduledAt: r.scheduledAt, completedAt: r.completedAt })) })).reverse(), serverNow: nowIso() }; },
  assignWorkout: ({ data }) => { const who = me(); if (!staffOf(who) || data?.['teamId'] !== TEAM) return { ok: false, reason: 'forbidden' }; const sig = JSON.stringify({ ...data, operationId: null });
    const prev = work.assignments.find(a => a.operationId === data['operationId']); if (prev) return prev.sig === sig ? { ok: true, recipients: prev.recipients.length, replayed: true } : { ok: false, reason: 'failed' };
    const t = templates.find(x => x.key === data['templateKey']); if (!t) return { ok: false, reason: 'forbidden' }; const ids = data['whole'] === true ? wRoster.map(a => a.id) : (data['athleteIds'] as string[]);
    if (!ids.length || !ids.every(id => wRoster.some(a => a.id === id))) return { ok: false, reason: 'forbidden' }; if (!t.reviewed && ids.some(id => wRoster.find(a => a.id === id)?.minor)) return { ok: false, reason: 'unreviewed' };
    const sch = data['schedule'] as { mode: 'personal' | 'session'; from?: string; to?: string; sessionId?: string }; const s = sessions.find(x => x.id === sch.sessionId);
    if (sch.mode === 'session' ? !s || s.cancelled_at : !sch.from || !sch.to || sch.to < sch.from) return { ok: false, reason: 'invalid' };
    work.assignments.push({ id: crypto.randomUUID(), operationId: String(data['operationId']), sig, title: t.title, kind: t.kind, minutes: t.minutes, items: t.items, mode: sch.mode, windowFrom: sch.from ?? null, windowTo: sch.to ?? null, sessionId: sch.sessionId ?? null, createdAt: nowIso(), cancelled: false, note: String(data['staffNote'] ?? '').trim() || null, self: false, recipients: ids.map(newRecipient) });
    work.writes += 1; keep(); return { ok: true, recipients: ids.length, replayed: false }; },
  getMyWorkouts: () => { const who = me(); const athleteId = athleteOf(who); if (!athleteId) return { ready: true, workouts: [], sessions: [], selfBuild: false, library: [], serverNow: nowIso() };
    const allowed = work.grants.includes(athleteId); return { ready: true, workouts: rowsFor(athleteId, true), sessions: sessions.filter(s => !s.cancelled_at).map(s => ({ startsAt: s.starts_at, minutes: s.minutes })), selfBuild: allowed, library: allowed ? library : [], serverNow: nowIso() }; },
  getChildWorkouts: ({ data }) => { const who = me(); if (childOf(who) !== data?.['athleteId']) throw new Error('Workouts unavailable'); return { ready: true, workouts: rowsFor(String(data['athleteId']), false), serverNow: nowIso() }; },
  scheduleWorkout: ({ data }) => { const who = me(); const hit = mineRow(who, data?.['recipientId']); if (!hit) return { ok: false, reason: 'forbidden' }; const { a, r } = hit; const op = String(data['operationId']); if (work.ops[op]) return { ok: true, revision: work.ops[op] };
    if (a.cancelled) return { ok: false, reason: 'cancelled' }; if (a.mode !== 'personal' || !a.windowFrom || !a.windowTo) return { ok: false, reason: 'fixed' }; if (r.revision !== data['revision'] || !['assigned', 'scheduled'].includes(r.state)) return { ok: false, reason: 'stale' };
    const problem = scheduleProblem({ date: String(data['date']), time: String(data['time']), windowFrom: a.windowFrom, windowTo: a.windowTo, now: Date.now(), minutes: a.minutes, sessions: sessions.filter(s => !s.cancelled_at).map(s => ({ startsAt: s.starts_at, minutes: s.minutes })) });
    if (problem) return { ok: false, reason: problem === 'gap' ? 'invalid' : problem }; const at = wallToInstant(String(data['date']), String(data['time'])); if (!at.ok) return { ok: false, reason: 'invalid' };
    r.state = 'scheduled'; r.scheduledAt = at.iso; r.revision += 1; work.ops[op] = r.revision; work.writes += 1; keep(); return { ok: true, revision: r.revision }; },
  progressWorkout: ({ data }) => { const who = me(); const hit = mineRow(who, data?.['recipientId']); if (!hit) return { ok: false, reason: 'forbidden' }; if (state.failNext) { state.failNext = false; throw new Error('Save failed'); } const { a, r } = hit; const op = String(data['operationId']); if (work.ops[op]) return { ok: true, revision: work.ops[op] };
    if (a.cancelled) return { ok: false, reason: 'cancelled' }; if (a.sessionId && sessions.find(s => s.id === a.sessionId)?.cancelled_at) return { ok: false, reason: 'sessionCancelled' }; if (r.revision !== data['revision']) return { ok: false, reason: 'stale' };
    if (data['action'] === 'start') { if (!['assigned', 'scheduled'].includes(r.state)) return { ok: false, reason: 'stale' }; r.state = 'in_progress'; r.startedAt = nowIso(); }
    else { if (r.state !== 'in_progress') return { ok: false, reason: 'stale' }; const done = data['done'] as number[]; if (!done.every(i => Number.isInteger(i) && i >= 0 && i < a.items.length)) return { ok: false, reason: 'failed' }; r.state = 'completed'; r.completedAt = nowIso(); r.done = done; }
    r.revision += 1; work.ops[op] = r.revision; work.writes += 1; keep(); return { ok: true, revision: r.revision }; },
  setSelfBuild: ({ data }) => { if (me() !== 'owner') throw new Error('Forbidden'); const id = String(data?.['athleteId']); const a = wRoster.find(x => x.id === id); if (!a) return { ok: false, reason: 'failed' };
    if (data?.['allowed'] === true) { if (!a.bound) return { ok: false, reason: 'forbidden' }; if (!work.grants.includes(id)) work.grants.push(id); } else work.grants = work.grants.filter(x => x !== id); keep(); return { ok: true }; },
  buildOwnWorkout: ({ data }) => { const athleteId = athleteOf(me()); if (!athleteId || !work.grants.includes(athleteId)) return { ok: false, reason: 'forbidden' }; const op = String(data?.['operationId']); if (work.assignments.some(a => a.operationId === op)) return { ok: true };
    const picked = (data?.['versionIds'] as string[]).map(v => library.find(l => l.versionId === v)); if (!picked.length || picked.some(p => !p)) return { ok: false, reason: 'unreviewed' };
    work.assignments.push({ id: crypto.randomUUID(), operationId: op, sig: '', title: String(data?.['title']), kind: 'fitness', minutes: picked.length * 5, items: picked.map(p => item(p?.name ?? '', p?.versionId ?? null, '')), mode: 'personal', windowFrom: String(data?.['from']), windowTo: String(data?.['to']), sessionId: null, createdAt: nowIso(), cancelled: false, note: null, self: true, recipients: [newRecipient(athleteId)] });
    work.writes += 1; keep(); return { ok: true }; },
} satisfies Record<string, (input: { data?: Record<string, unknown> }) => unknown>);
// ---- 04: the SAME synthetic match adapter as the public demo, with tab-only storage for mocked reload evidence.
const MATCH_STORE = 'next-touch-harness-matches'; let matchData: Promise<DemoData> | null = null;
const MATCH_NAMES: Record<string, keyof MatchPort> = { getMatchWorkspace: 'workspace', getMatch: 'match', setAthleteMatchProfile: 'setProfile', saveMatch: 'save', commandMatch: 'command', recordMatchEvent: 'record', undoMatchEvent: 'undo', correctMatchEvent: 'correct', getMatchStatistics: 'statistics' };
async function matchCall(name: string, input: { data?: Record<string, unknown> }) {
  matchData ??= (async () => { try { const saved = sessionStorage.getItem(MATCH_STORE); if (saved) return JSON.parse(saved) as DemoData; } catch { /* fresh synthetic demo */ }
    const d = await demoMatchData(); d.teamId = TEAM; for (const m of d.matches) m.team_id = TEAM; return d; })();
  const d = await matchData; const engine = createMatchEngine(d, { can: team => team === TEAM && state.account === 'coach' && accountState.coach === 'approved' }); const key = MATCH_NAMES[name]; if (!key) throw new Error('Unavailable');
  if (state.failNext && !['workspace','match','statistics'].includes(key)) { state.failNext = false; throw new Error('Synthetic save failed'); }
  const args = key === 'workspace' ? input.data?.['teamId'] : key === 'match' ? input.data?.['matchId'] : input.data;
  const result = await (engine[key] as (data: unknown) => Promise<unknown>)(args);
  sessionStorage.setItem(MATCH_STORE, JSON.stringify(d)); return result;
}
/** Every server function goes through here. One that has no synthetic answer fails, exactly like an unavailable backend. */
export async function call(name: string, input: { data?: Record<string, unknown> } = {}): Promise<unknown> {
  state.calls.push(name); await wait();
  if(name==='getLearn' && state.learnOffline) throw new Error('Synthetic learning service unavailable');
  const h = handlers[name];
  // The drafted account gate, on every call: an approved family account that the rule closes gets nothing but its own status and its own step.
  if (state.account && accountState[state.account] === 'approved' && !['getMyAccess', 'getMyInvitation', 'claimInvitation', 'acceptNotices', 'acknowledgeExplanation'].includes(name) && closedWhy(state.account).length) throw new Error('Access unavailable'); if (sessionStorage.getItem('arena-fixture')==='1' && ['getCatalog','listFeedback','readFeedback'].includes(name)) return sampleArena(name,input,state.account);
  if (MATCH_NAMES[name]) return matchCall(name, input); if (!h) throw new Error(`harness: ${name} has no synthetic adapter`); return h(input);
}

// Browser QA only. Simulate one synthetic athlete's server across reloads in this tab.
function fakeLog(data:Record<string,unknown>|undefined,action?:'save'|'share'){
 const self=me()==='player',week=weekStart(venue(Date.now()).date);
 if(data?.athlete!==KID||(!self&&(action||me()!=='coach')))throw new Error('Denied');
 const key='nt-harness-court-'+week;
 const rows:WeeklyRead[]=JSON.parse(sessionStorage.getItem(key)??'[]');
 if(action){
  const track=data.track as Track;
  const old=rows.find(r=>r.week===data.week&&r.track===track);
  if(action==='save'){
   if(old||data.week!==week)throw new Error('Conflict');
   const hits=weeklyReads(track,week).map(({target},i)=>target===(data.answers as number[])[i]) as WeeklyRead['hits'];
   rows.unshift({week,track,hits,shared:false,revision:1});
  }else{
   if(!old||old.revision!==data.revision)throw new Error('Conflict');
   old.shared=Boolean(data.shared);old.revision++;
  }
  sessionStorage.setItem(key,JSON.stringify(rows));
 }
 return {week,self,rows:rows.filter(r=>self||r.shared)};
}

import { dbTarget } from './support/db-target-runtime';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { actingSide, commandSchema, eventSchema, matchSchema, profileSchema, statisticsSchema, toDbCommand, toDbEvent } from '@/lib/next-touch/match-model';

const U = () => randomUUID();
it('names the side responsible for a play separately from the side that won the point', () => {
  expect(actingSide('attack_kill', 0)).toBe(0); expect(actingSide('other_error', 0)).toBe(1); expect(actingSide('serve_error', 1)).toBe(0); expect(actingSide('point', 1)).toBeNull();
});
it('accepts a point without detail and refuses impossible contacts, duplicate players and a secondary position without a primary', () => {
  expect(eventSchema.safeParse({ kind: 'rally', winnerSide: 0, action: 'point' }).success).toBe(true);
  expect(eventSchema.safeParse({ kind: 'rally', winnerSide: 0, action: 'point', participantId: U() }).success).toBe(false);
  expect(eventSchema.safeParse({ kind: 'rally', winnerSide: 0, action: 'attack_kill', contactArea: 'zone', contactZone: 4 }).success).toBe(true);
  expect(eventSchema.safeParse({ kind: 'rally', winnerSide: 0, action: 'attack_kill', contactArea: 'service' }).success).toBe(false);
  expect(eventSchema.safeParse({ kind: 'rally', winnerSide: 0, action: 'ace', contactArea: 'zone', contactZone: 1 }).success).toBe(false);
  expect(eventSchema.safeParse({ kind: 'rally', winnerSide: 0, action: 'tip', contactArea: 'zone', contactZone: 7 }).success).toBe(false);
  const one = U(); expect(eventSchema.safeParse({ kind: 'substitution', side: 0, participantId: one, participantOutId: one }).success).toBe(false);
  expect(profileSchema.safeParse({ athleteId: U(), jerseyNumber: null, primaryPosition: null, secondaryPosition: null }).success).toBe(true);
  expect(profileSchema.safeParse({ athleteId: U(), jerseyNumber: 100, primaryPosition: 'S', secondaryPosition: null }).success).toBe(false);
  expect(profileSchema.safeParse({ athleteId: U(), jerseyNumber: 7, primaryPosition: null, secondaryPosition: 'OH' }).success).toBe(false);
  expect(profileSchema.safeParse({ athleteId: U(), jerseyNumber: 7, primaryPosition: 'L', secondaryPosition: 'L' }).success).toBe(false);
});
it('an external match names its opponent and lists no opponent players; a lineup is six different players', () => {
  const a = U();
  expect(matchSchema.safeParse({ kind: 'external', awayLabel: ' ', participants: [] }).success).toBe(false);
  expect(matchSchema.safeParse({ kind: 'external', awayLabel: 'Synthetic rivals', participants: [{ athleteId: a, side: 1 }] }).success).toBe(false);
  expect(matchSchema.safeParse({ kind: 'internal', participants: [{ athleteId: a, side: 0 }, { athleteId: a, side: 1 }] }).success).toBe(false);
  const six = Array.from({ length: 6 }, U);
  expect(commandSchema.safeParse({ action: 'open_set', firstServingSide: 0, lineups: { home: { slots: six, libero: six[0] } } }).success).toBe(false);
  const open = commandSchema.parse({ action: 'open_set', firstServingSide: 1, lineups: { home: { slots: six } } });
  expect(toDbCommand(open)).toEqual({ first_serving_side: 1, lineups: { '0': { slots: six, libero: null } } });
  expect(toDbEvent(eventSchema.parse({ kind: 'rally', winnerSide: 1, action: 'point' }))).toEqual({ kind: 'rally', winner_side: 1, action: 'point', participant_id: null, contact_area: 'unknown', contact_zone: null });
});
it('statistics carry counts only, never an efficiency figure', () => {
  const keys = (s: { shape: object }) => Object.keys(s.shape);
  for (const k of [...keys(statisticsSchema.shape.sides.element), ...keys(statisticsSchema.shape.players.element)]) expect(k).not.toMatch(/eff|percent|rate|pct/i);
});

const { base, admin, key } = dbTarget();
describe.skipIf(!base || !admin || !key)('Persistent match center direct API', () => {
  type Actor = { id: string; headers: Record<string, string> };
  type State = { points: number[]; serving_side: number; rotations: number[]; server: string | null; court: { position: number; participant_id: string }[][]; libero: ({ participant_id: string; replaced: string | null } | null)[]; timeouts: number[]; substitutions: number[] };
  const actors: Actor[] = []; const teams: string[] = []; let org = ''; let owner: Actor; let coach: Actor; let rival: Actor; let pending: Actor; let trainee: Actor;
  const adults: string[] = []; let minor = ''; let outsider = ''; const matchId = U(); let setId = ''; let rev = 0; let setRev = 0; const part = new Map<string, string>(); let state: State;
  const priv = { apikey: admin ?? '', Authorization: `Bearer ${admin ?? ''}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  const request = (path: string, h: Record<string, string>, method = 'GET', body?: object) => fetch(base + path, { method, headers: h, ...(body ? { body: JSON.stringify(body) } : {}) });
  const rpc = (name: string, a: Actor, body: object) => request('/rest/v1/rpc/' + name, a.headers, 'POST', body);
  const rows = async (path: string, a: Actor) => { const r = await request('/rest/v1/' + path, a.headers); expect(r.ok).toBe(true); return await r.json() as Record<string, unknown>[]; };
  async function fixture() { const email = `next-touch-match-${U()}@example.com`; const password = U(); const r = await request('/auth/v1/admin/users', priv, 'POST', { email, password, email_confirm: true }); expect(r.ok).toBe(true); const u = await r.json(); const s = await (await request('/auth/v1/token?grant_type=password', { apikey: key ?? '', 'Content-Type': 'application/json' }, 'POST', { email, password })).json(); const a = { id: u.id, headers: { apikey: key ?? '', Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' } }; actors.push(a); return a; }
  async function athlete(team: string, name: string, age: 'adult' | 'minor') { const r = await request('/rest/v1/athletes', priv, 'POST', { team_id: team, organization_id: org, name, age_group: age }); expect(r.ok).toBe(true); return (await r.json())[0].id as string; }
  const profile = (a: Actor, id: string, jersey: number | null, first: string | null = null, second: string | null = null) => rpc('set_athlete_match_profile', a, { _athlete_id: id, _jersey_number: jersey, _primary_position: first, _secondary_position: second, _reason: 'Synthetic roster setup' });
  const save = (a: Actor, id: string, team: string, revision: number, match: object, op = U()) => rpc('save_match', a, { _id: id, _team_id: team, _operation_id: op, _revision: revision, _match: match });
  const command = async (action: string, payload: object = {}, a: Actor = coach, id = matchId, revision = rev) => rpc('command_match', a, { _match_id: id, _operation_id: U(), _revision: revision, _action: action, _payload: payload });
  const record = (event: object, op = U(), revision = setRev, a: Actor = coach, set = setId) => rpc('record_match_event', a, { _set_id: set, _operation_id: op, _revision: revision, _event: event });
  /** Records one event that must succeed and adopts the returned revision and state. */
  async function play(event: object) { const r = await record(event); expect(r.ok, JSON.stringify(event)).toBe(true); const j = await r.json(); setRev = j.revision; state = j.state; return j as { event_id: string; sequence: number; revision: number; state: State }; }
  const p = (i: number) => part.get(adults[i] ?? '') ?? '';
  const external = () => ({ kind: 'external', home_label: 'Synthetic home', away_label: 'Synthetic rivals', scheduled_at: '2026-11-24T16:00:00Z', participants: adults.slice(0, 8).map(a => ({ athlete_id: a, side: 0 })) });
  const stats = async (body: object, a: Actor = coach) => { const r = await rpc('match_statistics', a, { _team_id: teams[0], ...body }); expect(r.ok).toBe(true); return statisticsSchema.parse(await r.json()); };

  beforeAll(async () => {
    owner = await fixture(); coach = await fixture(); rival = await fixture(); pending = await fixture(); trainee = await fixture();
    expect((await request('/rest/v1/user_roles', priv, 'POST', { user_id: owner.id, role: 'owner' })).ok).toBe(true); await request('/rest/v1/account_access?user_id=eq.' + owner.id, priv, 'PATCH', { state: 'approved' });
    for (const n of ['A', 'B']) { const r = await rpc('owner_create_team', owner, { _name: 'isolated-match-' + n + '-' + U() }); expect(r.ok).toBe(true); teams.push(await r.json()); }
    org = (await (await request('/rest/v1/teams?id=eq.' + teams[0], priv)).json())[0].organization_id;
    for (const [a, role, team] of [[coach, 'coach', teams[0]], [rival, 'coach', teams[1]], [trainee, 'trainee', teams[0]]] as const) expect((await rpc('owner_review_account', owner, { _user_id: a.id, _state: 'approved', _role: role, _team_id: team })).ok).toBe(true);
    for (let i = 0; i < 9; i++) adults.push(await athlete(teams[0] ?? '', 'Synthetic adult ' + (i + 1), 'adult'));
    minor = await athlete(teams[0] ?? '', 'Synthetic minor', 'minor'); outsider = await athlete(teams[1] ?? '', 'Synthetic outsider', 'adult');
  }, 60000);
  afterAll(async () => {
    for (const team of teams) { for (const table of ['match_lineup_slots', 'match_events', 'matches', 'athletes', 'team_memberships']) expect((await request('/rest/v1/' + table + '?team_id=eq.' + team, priv, 'DELETE')).ok).toBe(true); await request('/rest/v1/record_history?team_id=eq.' + team, priv, 'DELETE'); await request('/rest/v1/teams?id=eq.' + team, priv, 'DELETE'); }
    for (const a of actors) { await request('/rest/v1/account_review_events?actor_id=eq.' + a.id, priv, 'DELETE'); expect((await request('/auth/v1/admin/users/' + a.id, priv, 'DELETE')).ok).toBe(true); }
  }, 60000);

  it('roster identity: numbers are optional, unique among active players of a team, adult-only, and never block a restore', async () => {
    expect((await rows('athletes?id=eq.' + adults[0] + '&select=jersey_number,primary_position,secondary_position', coach))[0]).toEqual({ jersey_number: null, primary_position: null, secondary_position: null });
    expect((await profile(coach, adults[0] ?? '', 7, 'S', 'OPP')).ok).toBe(true);
    expect((await profile(coach, adults[1] ?? '', 7, 'OH')).ok).toBe(false);
    expect((await request('/rest/v1/athletes?id=eq.' + adults[1], coach.headers, 'PATCH', { jersey_number: 7 })).ok).toBe(false);
    expect((await profile(coach, adults[1] ?? '', null, 'OH')).ok).toBe(true);
    for (const bad of [[0, 'S', null], [100, 'S', null], [9, 'XX', null], [9, null, 'OH'], [9, 'MB', 'MB']] as const) expect((await profile(coach, adults[2] ?? '', bad[0], bad[1], bad[2])).ok, JSON.stringify(bad)).toBe(false);
    expect((await profile(coach, minor, 12, 'L')).ok).toBe(false);
    expect((await request('/rest/v1/athletes?id=eq.' + minor, priv, 'PATCH', { jersey_number: 12 })).ok).toBe(false);
    for (const a of [rival, pending, trainee]) expect((await profile(a, adults[2] ?? '', 9, 'MB')).ok).toBe(false);
    expect((await profile(rival, outsider, 7, 'S')).ok).toBe(true);
    // An archived player's number may be reused; restoring that player later succeeds and only releases the number.
    expect((await rpc('update_team_record', coach, { _entity: 'athlete', _id: adults[8], _patch: { active: false }, _reason: 'Synthetic archive' })).ok).toBe(true);
    expect((await request('/rest/v1/athletes?id=eq.' + adults[8], priv, 'PATCH', { jersey_number: 3 })).ok).toBe(true);
    expect((await profile(coach, adults[2] ?? '', 3, 'MB')).ok).toBe(true);
    expect((await rpc('update_team_record', coach, { _entity: 'athlete', _id: adults[8], _patch: { active: true }, _reason: 'Synthetic restore' })).ok).toBe(true);
    expect((await rows('athletes?id=eq.' + adults[8] + '&select=active,jersey_number', coach))[0]).toEqual({ active: true, jersey_number: null });
    for (const [i, n, pos] of [[1, 2, 'OH'], [3, 4, 'OPP'], [4, 5, 'OH'], [5, 6, 'MB'], [6, 10, 'L'], [7, 11, 'OH']] as const) expect((await profile(coach, adults[i] ?? '', n, pos)).ok).toBe(true);
  });

  it('permissions: only an approved, explicitly assigned coach of the team creates, reads or manages a match', async () => {
    // The owner holds no coach assignment here, so ownership alone manages nothing.
    for (const a of [owner, rival, pending, trainee]) expect((await save(a, U(), teams[0] ?? '', 0, external())).ok).toBe(false);
    const op = U(); const twice = await Promise.all([save(coach, matchId, teams[0] ?? '', 0, external(), op), save(coach, matchId, teams[0] ?? '', 0, external(), op)]);
    expect(twice.every(r => r.ok)).toBe(true); expect(await twice[0]?.json()).toEqual({ id: matchId, status: 'draft', revision: 1 }); rev = 1;
    expect(await rows('matches?id=eq.' + matchId + '&select=kind,status,away_label,created_by', coach)).toEqual([{ kind: 'external', status: 'draft', away_label: 'Synthetic rivals', created_by: coach.id }]);
    expect(await rows('match_participants?match_id=eq.' + matchId, coach)).toHaveLength(8);
    for (const bad of [{ ...external(), participants: [{ athlete_id: minor, side: 0 }] }, { ...external(), participants: [{ athlete_id: outsider, side: 0 }] }, { ...external(), participants: [{ athlete_id: adults[0], side: 1 }] }, { ...external(), away_label: '' }, { ...external(), participants: [{ athlete_id: adults[0], side: 0 }, { athlete_id: adults[0], side: 0 }] }, { ...external(), status: 'live' }])
      expect((await save(coach, U(), teams[0] ?? '', 0, bad)).ok, JSON.stringify(bad).slice(0, 80)).toBe(false);
    expect((await save(coach, matchId, teams[0] ?? '', 0, external())).ok).toBe(false);
    for (const table of ['matches', 'match_participants']) { expect((await request('/rest/v1/' + table, coach.headers, 'POST', { id: U(), team_id: teams[0], organization_id: org, kind: 'internal', created_by: coach.id })).ok).toBe(false); await request('/rest/v1/' + table + '?team_id=eq.' + teams[0], coach.headers, 'DELETE'); }
    expect(await rows('matches?id=eq.' + matchId + '&select=id', coach)).toHaveLength(1); expect(await rows('match_participants?match_id=eq.' + matchId + '&select=id', coach)).toHaveLength(8);
    expect((await request('/rest/v1/matches?id=eq.' + matchId, coach.headers, 'PATCH', { status: 'completed' })).ok && (await rows('matches?id=eq.' + matchId, coach))[0]?.['status'] === 'completed').toBe(false);
    for (const a of [owner, rival, pending, trainee]) { for (const table of ['matches', 'match_participants', 'match_operations']) expect(await rows(table, a)).toEqual([]); expect((await command('start', {}, a)).ok).toBe(false); }
    // A suspended coach loses access at once and regains it only by a new approval.
    expect((await rpc('owner_review_account', owner, { _user_id: coach.id, _state: 'suspended' })).ok).toBe(true);
    expect(await rows('matches', coach)).toEqual([]); expect((await command('start')).ok).toBe(false); expect((await save(coach, U(), teams[0] ?? '', 0, external())).ok).toBe(false);
    expect((await rpc('owner_review_account', owner, { _user_id: coach.id, _state: 'approved' })).ok).toBe(true);
    expect(await rows('matches?select=id', coach)).toEqual([{ id: matchId }]);
  });

  it('starting freezes the roster snapshot; a set opens with six distinct players of the right side and a serving order', async () => {
    expect((await command('open_set', { first_serving_side: 0 })).ok).toBe(false);
    const started = await command('start'); expect(started.ok).toBe(true); rev = (await started.json()).revision; expect((await command('start')).ok).toBe(false);
    for (const row of await rows('match_participants?match_id=eq.' + matchId + '&select=id,athlete_id,name,jersey_number,primary_position', coach)) part.set(String(row['athlete_id']), String(row['id']));
    expect((await rows('match_participants?id=eq.' + p(0) + '&select=name,jersey_number,primary_position,secondary_position', coach))[0]).toEqual({ name: 'Synthetic adult 1', jersey_number: 7, primary_position: 'S', secondary_position: 'OPP' });
    expect((await save(coach, matchId, teams[0] ?? '', rev, { ...external(), participants: external().participants.slice(1) })).ok).toBe(false);
    const six = [0, 1, 2, 3, 4, 5].map(p);
    for (const bad of [{ first_serving_side: 2 }, { first_serving_side: 0, lineups: { '0': { slots: six.slice(1) } } }, { first_serving_side: 0, lineups: { '0': { slots: [p(0), p(0), p(2), p(3), p(4), p(5)] } } }, { first_serving_side: 0, lineups: { '0': { slots: six, libero: p(0) } } }, { first_serving_side: 0, lineups: { '0': { slots: [U(), ...six.slice(1)] } } }, { first_serving_side: 0, lineups: { '1': { slots: six } } }])
      expect((await command('open_set', bad)).ok, JSON.stringify(bad).slice(0, 60)).toBe(false);
    const opened = await command('open_set', { first_serving_side: 0, lineups: { '0': { slots: six, libero: p(6) } } }); expect(opened.ok).toBe(true); const o = await opened.json(); rev = o.revision; setId = o.set_id;
    expect((await command('open_set', { first_serving_side: 0 })).ok).toBe(false);
    const set = (await rows('match_sets?id=eq.' + setId, coach))[0] as { revision: number; state: State; number: number }; setRev = set.revision; state = set.state;
    expect(set.number).toBe(1); expect(state).toMatchObject({ points: [0, 0], serving_side: 0, rotations: [1, 1], server: p(0), timeouts: [0, 0], substitutions: [0, 0], libero: [{ participant_id: p(6), replaced: null }, null] });
    expect(state.court[0]?.map(c => c.participant_id)).toEqual(six); expect(state.court[1]).toEqual([]);
  });

  it('duplicate operations: a repeated or concurrent submission records one event; a stale or reused request is refused', async () => {
    const op = U(); const event = { kind: 'rally', winner_side: 0, action: 'ace', participant_id: p(0), contact_area: 'service' };
    const both = await Promise.all([record(event, op), record(event, op)]); expect(both.every(r => r.ok)).toBe(true);
    const [a, b] = await Promise.all(both.map(r => r.json())); expect(a).toEqual(b); expect(a).toMatchObject({ sequence: 1, state: { points: [1, 0], serving_side: 0 } });
    expect((await record(event, op)).ok).toBe(true); expect(await rows('match_events?set_id=eq.' + setId + '&select=sequence', coach)).toEqual([{ sequence: 1 }]);
    expect((await record({ ...event, action: 'attack_kill', contact_area: 'unknown' }, op)).ok).toBe(false);
    expect((await record(event, U(), setRev)).ok).toBe(false); expect((await record(event, U(), a.revision + 5)).ok).toBe(false);
    setRev = a.revision; state = a.state;
    expect((await rows('match_sets?id=eq.' + setId + '&select=home_points,away_points,next_sequence', coach))[0]).toEqual({ home_points: 1, away_points: 0, next_sequence: 2 });
    expect((await rows('match_events?set_id=eq.' + setId + '&select=acting_side,winner_side,serving_side,home_rotation,away_rotation,server_participant_id,recorded_by', coach))[0]).toEqual({ acting_side: 0, winner_side: 0, serving_side: 0, home_rotation: 1, away_rotation: 1, server_participant_id: p(0), recorded_by: coach.id });
  });

  it('event recording: point-only, errors by the other side, zones, serving context, rotation and cross-match references', async () => {
    const other = U(); expect((await save(coach, other, teams[0] ?? '', 0, { kind: 'internal', participants: [{ athlete_id: adults[0], side: 0 }, { athlete_id: adults[1], side: 1 }] })).ok).toBe(true);
    const foreign = String((await rows('match_participants?match_id=eq.' + other + '&athlete_id=eq.' + adults[0] + '&select=id', coach))[0]?.['id']);
    for (const bad of [{ kind: 'rally', winner_side: 0, action: 'attack_kill', participant_id: foreign }, { kind: 'rally', winner_side: 0, action: 'attack_kill', participant_id: U() }, { kind: 'rally', winner_side: 1, action: 'attack_kill', participant_id: p(1) },
      { kind: 'rally', winner_side: 0, action: 'ace', participant_id: p(1) }, { kind: 'rally', winner_side: 1, action: 'ace' }, { kind: 'rally', winner_side: 0, action: 'serve_error' }, { kind: 'rally', winner_side: 0, action: 'point', participant_id: p(1) },
      { kind: 'rally', winner_side: 0, action: 'attack_kill', contact_area: 'zone', contact_zone: 7 }, { kind: 'rally', winner_side: 0, action: 'attack_kill', contact_area: 'zone' }, { kind: 'rally', winner_side: 0, action: 'attack_kill', contact_area: 'service' },
      { kind: 'rally', winner_side: 0, action: 'attack_kill', acting_side: 1 }, { kind: 'rally', winner_side: 2, action: 'point' }, { kind: 'rally', winner_side: 0, action: 'spike' }, { kind: 'rally', winner_side: 0, action: 'point', score: 5 }, { kind: 'score' }])
      expect((await record(bad)).ok, JSON.stringify(bad).slice(0, 90)).toBe(false);
    expect((await rows('match_sets?id=eq.' + setId + '&select=revision,next_sequence', coach))[0]).toEqual({ revision: setRev, next_sequence: 2 });
    await play({ kind: 'rally', winner_side: 0, action: 'attack_kill', participant_id: p(1), contact_area: 'zone', contact_zone: 4 });
    await play({ kind: 'rally', winner_side: 0, action: 'point' });
    expect(state).toMatchObject({ points: [3, 0], serving_side: 0, rotations: [1, 1], server: p(0) });
    // The opponent wins on our attacker's error: winner and responsible side differ, and the serve passes without rotating us.
    await play({ kind: 'rally', winner_side: 1, action: 'other_error', participant_id: p(3), contact_area: 'zone', contact_zone: 2 });
    expect(state).toMatchObject({ points: [3, 1], serving_side: 1, rotations: [1, 2], server: null });
    expect((await record({ kind: 'rally', winner_side: 0, action: 'ace', participant_id: p(0), contact_area: 'service' })).ok).toBe(false);
    // The opponent's serve error gives us the point and the serve: we rotate once and the next player in order serves.
    await play({ kind: 'rally', winner_side: 0, action: 'serve_error' });
    expect(state).toMatchObject({ points: [4, 1], serving_side: 0, rotations: [2, 2], server: p(1) });
    expect(state.court[0]?.find(c => c.participant_id === p(1))?.position).toBe(1); expect(state.court[0]?.find(c => c.participant_id === p(0))?.position).toBe(6);
    await play({ kind: 'rally', winner_side: 0, action: 'block', participant_id: p(2), contact_area: 'zone', contact_zone: 3 });
    await play({ kind: 'rally', winner_side: 0, action: 'tip', participant_id: p(1), contact_area: 'zone', contact_zone: 4 });
    const log = await rows('match_events?set_id=eq.' + setId + '&order=sequence&select=sequence,action,winner_side,acting_side,participant_id,contact_area,contact_zone,serving_side,home_rotation,server_participant_id', coach);
    expect(log.map(e => e['sequence'])).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(log[2]).toMatchObject({ action: 'point', acting_side: null, participant_id: null, contact_area: 'unknown' }); expect(log[3]).toMatchObject({ action: 'other_error', winner_side: 1, acting_side: 0, participant_id: p(3), contact_zone: 2 });
    expect(log[4]).toMatchObject({ action: 'serve_error', winner_side: 0, acting_side: 1, participant_id: null, serving_side: 1, server_participant_id: null }); expect(log[5]).toMatchObject({ serving_side: 0, home_rotation: 2, server_participant_id: p(1) });
  });

  it('substitutions, libero replacements and time-outs keep the court consistent and stay within the same side and match', async () => {
    for (const bad of [{ kind: 'substitution', acting_side: 0, participant_id: p(1), participant_out_id: p(2) }, { kind: 'substitution', acting_side: 0, participant_id: p(7), participant_out_id: p(7) }, { kind: 'substitution', acting_side: 0, participant_id: p(6), participant_out_id: p(2) },
      { kind: 'substitution', acting_side: 1, participant_id: p(7), participant_out_id: p(2) }, { kind: 'substitution', acting_side: 0, participant_id: U(), participant_out_id: p(2) }, { kind: 'libero_in', acting_side: 0, participant_id: p(7), participant_out_id: p(5) },
      { kind: 'libero_out', acting_side: 0, participant_id: p(5), participant_out_id: p(6) }, { kind: 'timeout', acting_side: 0, participant_id: p(1) }, { kind: 'timeout' }])
      expect((await record(bad)).ok, JSON.stringify(bad).slice(0, 90)).toBe(false);
    await play({ kind: 'substitution', acting_side: 0, participant_id: p(7), participant_out_id: p(4) });
    expect(state.substitutions).toEqual([1, 0]); expect(state.court[0]?.map(c => c.participant_id)).toEqual([p(0), p(1), p(2), p(3), p(7), p(5)]);
    await play({ kind: 'libero_in', acting_side: 0, participant_id: p(6), participant_out_id: p(5) });
    expect(state.libero[0]).toEqual({ participant_id: p(6), replaced: p(5) }); expect(state.court[0]?.some(c => c.participant_id === p(5))).toBe(false);
    for (const bad of [{ kind: 'libero_in', acting_side: 0, participant_id: p(6), participant_out_id: p(3) }, { kind: 'substitution', acting_side: 0, participant_id: p(5), participant_out_id: p(3) }, { kind: 'substitution', acting_side: 0, participant_id: p(4), participant_out_id: p(6) }, { kind: 'libero_out', acting_side: 0, participant_id: p(4), participant_out_id: p(6) }])
      expect((await record(bad)).ok, JSON.stringify(bad).slice(0, 90)).toBe(false);
    await play({ kind: 'libero_out', acting_side: 0, participant_id: p(5), participant_out_id: p(6) });
    expect(state.libero[0]).toEqual({ participant_id: p(6), replaced: null }); expect(state.court[0]?.map(c => c.participant_id)).toEqual([p(0), p(1), p(2), p(3), p(7), p(5)]);
    await play({ kind: 'timeout', acting_side: 0 }); await play({ kind: 'timeout', acting_side: 1 }); await play({ kind: 'timeout', acting_side: 0 });
    expect(state.timeouts).toEqual([2, 1]); expect((await record({ kind: 'timeout', acting_side: 0 })).ok).toBe(false);
    expect(state.points).toEqual([6, 1]);
  });

  it('undo voids the latest event, keeps it as an audit trail and restores score, serve, rotation and court exactly', async () => {
    const before = state; const lost = await play({ kind: 'rally', winner_side: 1, action: 'attack_kill', contact_area: 'zone', contact_zone: 6 });
    expect(state).toMatchObject({ points: [6, 2], serving_side: 1, rotations: [2, 3] });
    expect((await rpc('undo_match_event', coach, { _set_id: setId, _operation_id: U(), _revision: setRev - 1, _reason: '' })).ok).toBe(false);
    for (const a of [owner, rival, pending, trainee]) expect((await rpc('undo_match_event', a, { _set_id: setId, _operation_id: U(), _revision: setRev, _reason: '' })).ok).toBe(false);
    const op = U(); const undo = () => rpc('undo_match_event', coach, { _set_id: setId, _operation_id: op, _revision: lost.revision, _reason: 'Synthetic mis-tap' });
    const both = await Promise.all([undo(), undo()]); expect(both.every(r => r.ok)).toBe(true); const u = await both[0]?.json(); expect(u.event_id).toBe(lost.event_id); expect(u.state).toEqual(before); setRev = u.revision; state = u.state;
    expect((await rows('match_sets?id=eq.' + setId + '&select=home_points,away_points,serving_side,state', coach))[0]).toEqual({ home_points: 6, away_points: 1, serving_side: 0, state: before });
    const voided = (await rows('match_events?id=eq.' + lost.event_id + '&select=sequence,voided_by,void_reason,voided_at', coach))[0]; expect(voided).toMatchObject({ sequence: lost.sequence, voided_by: coach.id, void_reason: 'Synthetic mis-tap' }); expect(voided?.['voided_at']).not.toBeNull();
    const trail = await rows('match_event_history?event_id=eq.' + lost.event_id + '&select=change,reason,actor_id,before,after', coach); expect(trail).toHaveLength(1); expect(trail[0]).toMatchObject({ change: 'undo', reason: 'Synthetic mis-tap', actor_id: coach.id, before: { voided_at: null } });
    // The undone sequence number is never reused, and an undone time-out gives the time-out back.
    const again = await play({ kind: 'rally', winner_side: 0, action: 'point' }); expect(again.sequence).toBe(lost.sequence + 1); expect(state.points).toEqual([7, 1]);
    const u2 = await rpc('undo_match_event', coach, { _set_id: setId, _operation_id: U(), _revision: setRev, _reason: '' }); expect(u2.ok).toBe(true); const j2 = await u2.json(); setRev = j2.revision;
    const u3 = await rpc('undo_match_event', coach, { _set_id: setId, _operation_id: U(), _revision: setRev, _reason: '' }); expect(u3.ok).toBe(true); const j3 = await u3.json(); setRev = j3.revision; state = j3.state;
    expect(state).toMatchObject({ points: [6, 1], timeouts: [1, 1] });
    expect((await request('/rest/v1/match_events?id=eq.' + lost.event_id, coach.headers, 'DELETE')).ok && (await rows('match_events?id=eq.' + lost.event_id, coach)).length === 0).toBe(false);
  });

  it('corrections change who and where with a reason and history, never the score, and refuse stale or foreign requests', async () => {
    const target = (await rows('match_events?set_id=eq.' + setId + '&sequence=eq.2&select=id,revision', coach))[0] as { id: string; revision: number };
    const fix = (patch: object, reason: string, revision = target.revision, a: Actor = coach, op = U()) => rpc('correct_match_event', a, { _event_id: target.id, _operation_id: op, _revision: revision, _patch: patch, _reason: reason });
    const patch = { action: 'tip', participant_id: p(3), contact_area: 'zone', contact_zone: 2 };
    expect((await fix(patch, ' ')).ok).toBe(false); expect((await fix(patch, 'Synthetic review', target.revision + 1)).ok).toBe(false);
    for (const bad of [{ ...patch, winner_side: 1 }, { ...patch, participant_id: U() }, { action: 'ace', participant_id: p(3) }, { action: 'point', participant_id: p(3) }, { participant_id: p(3) }]) expect((await fix(bad, 'Synthetic review')).ok, JSON.stringify(bad).slice(0, 70)).toBe(false);
    for (const a of [owner, rival, pending, trainee]) expect((await fix(patch, 'Synthetic review', target.revision, a)).ok).toBe(false);
    const op = U(); const done = await Promise.all([fix(patch, 'Synthetic review', target.revision, coach, op), fix(patch, 'Synthetic review', target.revision, coach, op)]); expect(done.every(r => r.ok)).toBe(true); expect(await done[0]?.json()).toEqual({ event_id: target.id, revision: target.revision + 1 });
    expect((await rows('match_events?id=eq.' + target.id + '&select=action,acting_side,winner_side,participant_id,contact_zone,revision', coach))[0]).toEqual({ action: 'tip', acting_side: 0, winner_side: 0, participant_id: p(3), contact_zone: 2, revision: target.revision + 1 });
    const trail = await rows('match_event_history?event_id=eq.' + target.id + '&select=change,reason,before,after', coach); expect(trail).toHaveLength(1); expect(trail[0]).toMatchObject({ change: 'correction', reason: 'Synthetic review', before: { action: 'attack_kill', participant_id: p(1), contact_zone: 4 }, after: { action: 'tip', participant_id: p(3) } });
    // Turning a winner's play into the other side's error keeps the point where it was.
    const flipped = await fix({ action: 'other_error' }, 'Synthetic second review', target.revision + 1); expect(flipped.ok).toBe(true);
    expect((await rows('match_events?id=eq.' + target.id + '&select=action,acting_side,winner_side,participant_id', coach))[0]).toEqual({ action: 'other_error', acting_side: 1, winner_side: 0, participant_id: null });
    expect((await fix(patch, 'Synthetic third review', target.revision + 2)).ok).toBe(true);
    const set = (await rows('match_sets?id=eq.' + setId + '&select=home_points,away_points,revision', coach))[0]; expect(set).toEqual({ home_points: 6, away_points: 1, revision: setRev });
    const gone = (await rows('match_events?set_id=eq.' + setId + '&voided_at=not.is.null&select=id,revision&limit=1', coach))[0] as { id: string; revision: number };
    expect((await rpc('correct_match_event', coach, { _event_id: gone.id, _operation_id: U(), _revision: gone.revision, _patch: { action: 'point' }, _reason: 'Synthetic review' })).ok).toBe(false);
  });

  it('cross-team isolation: another team\'s coach reads nothing and cannot write, even with exact ids', async () => {
    for (const table of ['matches', 'match_participants', 'match_sets', 'match_lineup_slots', 'match_events', 'match_event_history', 'match_operations']) { expect(await rows(table, rival)).toEqual([]); expect((await rows(table + '?limit=1', coach)).length).toBe(1); }
    expect((await record({ kind: 'rally', winner_side: 0, action: 'point' }, U(), setRev, rival)).ok).toBe(false); expect((await command('finish_set', {}, rival)).ok).toBe(false);
    expect((await save(rival, matchId, teams[1] ?? '', rev, { kind: 'internal', participants: [] })).ok).toBe(false); expect((await save(rival, matchId, teams[0] ?? '', rev, external())).ok).toBe(false);
    expect((await rpc('match_statistics', rival, { _team_id: teams[0] })).ok).toBe(false); for (const a of [owner, pending, trainee]) expect((await rpc('match_statistics', a, { _team_id: teams[0] })).ok).toBe(false);
    // The rival coach's own match cannot list or reference this team's players.
    const theirs = U(); expect((await save(rival, theirs, teams[1] ?? '', 0, { kind: 'internal', participants: [{ athlete_id: adults[0], side: 0 }] })).ok).toBe(false);
    expect((await save(rival, theirs, teams[1] ?? '', 0, { kind: 'internal', participants: [{ athlete_id: outsider, side: 0 }] })).ok).toBe(true);
    expect((await command('start', {}, rival, theirs, 1)).ok).toBe(true);
    expect((await command('open_set', { first_serving_side: 0, lineups: { '0': { slots: [0, 1, 2, 3, 4, 5].map(p) } } }, rival, theirs, 2)).ok).toBe(false);
    const opened = await command('open_set', { first_serving_side: 0 }, rival, theirs, 2); expect(opened.ok).toBe(true); const theirSet = (await opened.json()).set_id as string;
    expect((await record({ kind: 'rally', winner_side: 0, action: 'attack_kill', participant_id: p(1) }, U(), 2, rival, theirSet)).ok).toBe(false);
    expect((await record({ kind: 'rally', winner_side: 0, action: 'point' }, U(), 2, rival, theirSet)).ok).toBe(true);
    expect((await stats({})).matches).toBe(1); expect(await rows('matches?id=eq.' + theirs, coach)).toEqual([]);
    expect(await (await request('/rest/v1/matches?select=id', { apikey: key ?? '', Authorization: `Bearer ${key ?? ''}` })).json()).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: matchId })]));
  });

  it('historical statistics follow the athlete, not the name or number, by set, match and date range, and count voided events nowhere', async () => {
    const finished = await command('finish_set'); expect(finished.ok).toBe(true); rev = (await finished.json()).revision; expect((await record({ kind: 'rally', winner_side: 0, action: 'point' })).ok).toBe(false);
    const second = await command('open_set', { first_serving_side: 1, lineups: { '0': { slots: [0, 1, 2, 3, 7, 5].map(p) } } }); expect(second.ok).toBe(true); const s2 = await second.json(); rev = s2.revision; const firstSet = setId; setId = s2.set_id; setRev = 2;
    await play({ kind: 'rally', winner_side: 0, action: 'attack_kill', participant_id: p(1), contact_area: 'zone', contact_zone: 4 }); await play({ kind: 'rally', winner_side: 0, action: 'ace', participant_id: p(1), contact_area: 'service' }); await play({ kind: 'rally', winner_side: 1, action: 'serve_error', participant_id: p(1), contact_area: 'service' });
    // After the match the player is renamed and gives the number away; another player takes it.
    expect((await rpc('update_team_record', coach, { _entity: 'athlete', _id: adults[1], _patch: { name: 'Renamed adult' }, _reason: 'Synthetic rename' })).ok).toBe(true);
    expect((await profile(coach, adults[1] ?? '', 22, 'OPP')).ok).toBe(true); expect((await profile(coach, adults[8] ?? '', 2, 'OH')).ok).toBe(true);
    expect((await rows('match_participants?id=eq.' + p(1) + '&select=name,jersey_number,primary_position', coach))[0]).toEqual({ name: 'Synthetic adult 2', jersey_number: 2, primary_position: 'OH' });
    const all = await stats({ _match_id: matchId }); expect(all.matches).toBe(1); expect(all.sets).toBe(2);
    const us = all.sides.find(s => s.side === 0); const them = all.sides.find(s => s.side === 1);
    expect(us).toMatchObject({ match_kind: 'external', points: 8, unattributed_points: 1, opponent_error_points: 1, attack_kills: 1, blocks: 1, aces: 2, tips: 2, serve_errors: 1, other_errors: 1, zones: { '2': 2, '3': 1, '4': 2, service: 3 } });
    expect(them).toMatchObject({ points: 2, attack_kills: 0, serve_errors: 1, other_errors: 0, opponent_error_points: 2, zones: { unknown: 1 } });
    const renamed = all.players.find(x => x.athlete_id === adults[1]); expect(renamed).toMatchObject({ name: 'Renamed adult', jersey_number: 22, points: 3, attack_kills: 1, aces: 1, tips: 1, serve_errors: 1, zones: { '4': 2, service: 2 } });
    expect(all.players.find(x => x.athlete_id === adults[8])).toBeUndefined(); expect(all.players.find(x => x.athlete_id === adults[3])).toMatchObject({ points: 1, tips: 1, other_errors: 1, zones: { '2': 2 } });
    expect(all.players.reduce((n, x) => n + x.points, 0) + (us?.unattributed_points ?? 0) + (us?.opponent_error_points ?? 0)).toBe(us?.points);
    const one = await stats({ _match_id: matchId, _set_id: firstSet }); expect(one.sets).toBe(1); expect(one.sides.find(s => s.side === 0)?.points).toBe(6); expect(one.players.find(x => x.athlete_id === adults[1])).toMatchObject({ points: 1, tips: 1, aces: 0 });
    expect((await stats({ _from: '2000-01-01T00:00:00Z', _to: '2001-01-01T00:00:00Z' })).matches).toBe(0); expect((await stats({ _from: new Date(Date.now() - 3600000).toISOString(), _to: new Date(Date.now() + 3600000).toISOString() })).sides.find(s => s.side === 0)?.points).toBe(8);
    // An internal practice match takes both sides from the same roster and reports them apart from external matches.
    const practice = U(); expect((await save(coach, practice, teams[0] ?? '', 0, { kind: 'internal', home_label: 'A', away_label: 'B', participants: [{ athlete_id: adults[1], side: 0 }, { athlete_id: adults[3], side: 1 }] })).ok).toBe(true);
    expect((await command('start', {}, coach, practice, 1)).ok).toBe(true); const ps = await (await command('open_set', { first_serving_side: 0 }, coach, practice, 2)).json();
    const sideB = String((await rows('match_participants?match_id=eq.' + practice + '&athlete_id=eq.' + adults[3] + '&select=id', coach))[0]?.['id']);
    expect((await record({ kind: 'rally', winner_side: 1, action: 'block', participant_id: sideB }, U(), 2, coach, ps.set_id)).ok).toBe(true); expect((await record({ kind: 'rally', winner_side: 1, action: 'block', participant_id: p(3) }, U(), 3, coach, ps.set_id)).ok).toBe(false);
    const range = await stats({}); expect(range.matches).toBe(2); expect(range.sides.map(s => [s.match_kind, s.side, s.points])).toEqual([['external', 0, 8], ['external', 1, 2], ['internal', 0, 0], ['internal', 1, 1]]); expect(range.players.find(x => x.athlete_id === adults[3])).toMatchObject({ points: 2, blocks: 1 });
    // Finishing and cancelling: a completed match keeps its history, a cancelled match leaves the statistics.
    expect((await command('complete')).ok).toBe(false); const end = await command('finish_set'); rev = (await end.json()).revision; const complete = await command('complete'); expect(complete.ok).toBe(true); rev = (await complete.json()).revision;
    expect((await command('open_set', { first_serving_side: 0 })).ok).toBe(false); expect((await stats({ _match_id: matchId })).sides.find(s => s.side === 0)?.points).toBe(8);
    expect((await command('cancel', { reason: ' ' }, coach, practice, 3)).ok).toBe(false); expect((await command('cancel', { reason: 'Synthetic cancellation' }, coach, practice, 3)).ok).toBe(true); expect((await stats({})).matches).toBe(1);
  });
});

import {YOUTH_MATCH_READY,eligibleRosterSchema} from './youth-match';
import {attemptSchema} from './player-attempts';
import {OBSERVATIONS_READY,observationSchema,observationsSchema} from './match-observations';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Json } from '@/integrations/supabase/types';
import { commandSchema, correctionSchema, eventSchema, matchSchema, profileSchema, stateSchema, statisticsSchema, toDbCommand, toDbCorrection, toDbEvent, toDbMatch } from './match-model';

// Persistent match center. Every function runs as the signed-in user: the database decides access (approved account with an
// explicit coach assignment to the team) and applies each write in one checked transaction. Nothing here uses a privileged key.
const id = z.string().uuid();
const write = { operationId: id, revision: z.number().int().min(0) };
const receipt = z.object({ id, status: z.enum(['draft', 'live', 'completed', 'cancelled']), revision: z.number(), set_id: id.nullable().optional() });
const eventReceipt = z.object({ event_id: id, sequence: z.number(), revision: z.number(), state: stateSchema });
const observationRpc=(db:unknown)=>db as {rpc:(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>};
const json = (v: unknown) => v as Json;

/** Roster with match fields (adults only) and the team's matches, newest first. `canManage` false returns empty lists. */
export const getMatchWorkspace = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ teamId: id })).handler(async ({ data, context }) => {
  const db = context.supabase; const allowed = await db.rpc('can_manage_matches', { _team_id: data.teamId });
  if (allowed.error) throw new Error('Matches unavailable');
  if (allowed.data !== true) return { canManage: false, roster: [], matches: [] };
  const [roster, matches] = await Promise.all([
    YOUTH_MATCH_READY?observationRpc(db).rpc('match_roster',{_team:data.teamId}):db.from('athletes').select('id,name,active,jersey_number,primary_position,secondary_position').eq('team_id', data.teamId).eq('age_group', 'adult').order('name').order('id'),
    db.from('matches').select('id,kind,home_label,away_label,status,scheduled_at,started_at,finished_at,revision').eq('team_id', data.teamId).order('created_at', { ascending: false }).order('id').limit(100),
  ]);
  if (roster.error || matches.error) throw new Error('Matches unavailable');
  return { canManage: true, roster: eligibleRosterSchema.parse(YOUTH_MATCH_READY?roster.data:z.array(z.object({id,name:z.string(),active:z.boolean(),jersey_number:z.number().nullable(),primary_position:z.string().nullable(),secondary_position:z.string().nullable()})).parse(roster.data).map(r=>({...r,youth:false}))), matches: matches.data };
});

/** One match with its roster snapshot, sets (each with derived state), starting lineups and ordered event log. */
export const getMatch = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ matchId: id })).handler(async ({ data, context }) => {
  const db = context.supabase;
  const [match, participants, sets, lineups, events] = await Promise.all([
    db.from('matches').select('id,team_id,kind,home_label,away_label,status,scheduled_at,started_at,finished_at,cancel_reason,revision').eq('id', data.matchId).maybeSingle(),
    db.from('match_participants').select('id,athlete_id,side,name,jersey_number,primary_position,secondary_position').eq('match_id', data.matchId).order('side').order('jersey_number').order('id'),
    db.from('match_sets').select('id,number,status,first_serving_side,serving_side,home_points,away_points,state,revision,started_at,finished_at').eq('match_id', data.matchId).order('number'),
    db.from('match_lineup_slots').select('set_id,side,slot,participant_id').eq('match_id', data.matchId).order('set_id').order('side').order('slot'),
    db.from('match_events').select('id,set_id,sequence,kind,acting_side,winner_side,action,participant_id,participant_out_id,contact_area,contact_zone,serving_side,home_rotation,away_rotation,server_participant_id,recorded_at,revision,voided_at,void_reason').eq('match_id', data.matchId).order('set_id').order('sequence').limit(2000),
  ]);
  if (match.error || participants.error || sets.error || lineups.error || events.error) throw new Error('Match unavailable');
  if (!match.data) return { match: null, participants: [], sets: [], lineups: [], events: [] };
  const detail=OBSERVATIONS_READY&&match.data.status!=='cancelled'?await observationRpc(db).rpc('read_match_observations',{_match_id:data.matchId}):null;
  const samples=detail?await observationRpc(db).rpc('read_other_match_samples',{_match_id:data.matchId}):null;
  if(YOUTH_MATCH_READY){
    const current=await observationRpc(db).rpc('match_data_staff',{_match:data.matchId});
    if(current.error||current.data!==true)return {match:null,participants:[],sets:[],lineups:[],events:[]};
  }
  if(samples?.error)throw new Error('Samples unavailable');
  if(detail?.error)throw new Error('Observations unavailable');
  return { ...(detail?{observations:observationsSchema.parse(detail.data),samples:z.array(attemptSchema).parse(samples?.data)}:{}),match: match.data, participants: participants.data, sets: sets.data.map(s => ({ ...s, state: stateSchema.parse(s.state) })), lineups: lineups.data, events: events.data };
});

export const setAthleteMatchProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(profileSchema).handler(async ({ data, context }) => {
  const r = await context.supabase.rpc('set_athlete_match_profile', { _athlete_id: data.athleteId, _jersey_number: data.jerseyNumber as number, _primary_position: data.primaryPosition as string, _secondary_position: data.secondaryPosition as string, _reason: data.reason });
  if (r.error) return { ok: false as const, error: r.error.code === '23505' ? 'jersey_taken' as const : 'denied' as const };
  return { ok: true as const };
});

/** Creates (revision 0) or edits a match. A live match may only gain players; its snapshot rows are never replaced. */
export const saveMatch = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, teamId: id, ...write, match: matchSchema })).handler(async ({ data, context }) => {
  const r = await context.supabase.rpc('save_match', { _id: data.id, _team_id: data.teamId, _operation_id: data.operationId, _revision: data.revision, _match: json(toDbMatch(data.match)) });
  if (r.error) throw new Error('Match not saved');
  return receipt.parse(r.data);
});

/** start · open_set (first server and starting lineups) · finish_set · complete · cancel (with a reason). */
export const commandMatch = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ matchId: id, ...write, command: commandSchema })).handler(async ({ data, context }) => {
  const r = await context.supabase.rpc('command_match', { _match_id: data.matchId, _operation_id: data.operationId, _revision: data.revision, _action: data.command.action, _payload: json(toDbCommand(data.command)) });
  if (r.error) throw new Error('Match command refused');
  return receipt.parse(r.data);
});

/** Records a rally, substitution, libero replacement or time-out. `revision` is the set revision last seen; the reply carries the next one and the new state. */
export const recordMatchEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ setId: id, ...write, event: eventSchema })).handler(async ({ data, context }) => {
  const r = await context.supabase.rpc('record_match_event', { _set_id: data.setId, _operation_id: data.operationId, _revision: data.revision, _event: json(toDbEvent(data.event)) });
  if (r.error) throw new Error('Event not recorded');
  return eventReceipt.parse(r.data);
});

/** Voids the latest live event of the set; the event and a history row remain. */
export const undoMatchEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ setId: id, ...write, reason: z.string().trim().max(500).default('') })).handler(async ({ data, context }) => {
  const r = await context.supabase.rpc('undo_match_event', { _set_id: data.setId, _operation_id: data.operationId, _revision: data.revision, _reason: data.reason });
  if (r.error) throw new Error('Undo refused');
  return eventReceipt.parse(r.data);
});

/** Changes who made a recorded rally play and where; never who won it. `revision` is the event revision. */
export const correctMatchEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ eventId: id, ...write, correction: correctionSchema, observation:z.unknown().optional(), reason: z.string().trim().min(3).max(500) })).handler(async ({ data, context }) => {
  if(data.observation&&OBSERVATIONS_READY){
    const r=await observationRpc(context.supabase).rpc('correct_match_with_observation',{_event_id:data.eventId,_operation_id:data.operationId,_revision:data.revision,_patch:toDbCorrection(data.correction),_reason:data.reason,_detail:observationSchema.parse(data.observation)});
    if(r.error)throw new Error('Correction not saved');
    return z.object({event_id:id,revision:z.number()}).parse(r.data);
  }
  const r = await context.supabase.rpc('correct_match_event', { _event_id: data.eventId, _operation_id: data.operationId, _revision: data.revision, _patch: json(toDbCorrection(data.correction)), _reason: data.reason });
  if (r.error) throw new Error('Correction refused');
  return z.object({ event_id: id, revision: z.number() }).parse(r.data);
});

/** Counts for a team by date range (match start), one match or one set. Counts only: no efficiency percentages. */
export const getMatchStatistics = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ teamId: id, from: z.string().datetime({ offset: true }).optional(), to: z.string().datetime({ offset: true }).optional(), matchId: id.optional(), setId: id.optional() }))
  .handler(async ({ data, context }) => {
    const r = await context.supabase.rpc('match_statistics', { _team_id: data.teamId, ...(data.from ? { _from: data.from } : {}), ...(data.to ? { _to: data.to } : {}), ...(data.matchId ? { _match_id: data.matchId } : {}), ...(data.setId ? { _set_id: data.setId } : {}) });
    if (r.error) throw new Error('Statistics unavailable');
    return statisticsSchema.parse(r.data);
  });

export const recordOtherSample=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id,setId:id,participantId:id,skill:z.string().max(16),result:z.string().max(16),area:z.string().max(8)}).strict()).handler(async({data,context})=>{
 if(!OBSERVATIONS_READY)throw new Error('Samples unavailable');
 const r=await observationRpc(context.supabase).rpc('record_other_match_sample',{_id:data.id,_set_id:data.setId,_player:data.participantId,_skill:data.skill,_result:data.result,_area:data.area});
 if(r.error||r.data!==true)throw new Error('Sample refused');
 return true;
});
export const voidOtherSample=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id})).handler(async({data,context})=>{
 if(!OBSERVATIONS_READY)throw new Error('Samples unavailable');
 const r=await observationRpc(context.supabase).rpc('void_other_match_sample',{_id:data.id});
 if(r.error||r.data!==true)throw new Error('Sample cancellation refused');
 return true;
});

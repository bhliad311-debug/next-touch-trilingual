import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { teamActionSchema } from './team-validation';
import { validRange } from './calendar-model';
import { addDays, venue } from './session-flow';

export const getTeamWorkspace=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({teamId:z.string().uuid().optional()})).handler(async({data,context})=>{
 const [teams,owner]=await Promise.all([context.supabase.from('teams').select('id,name,organization_id').order('name'),context.supabase.rpc('is_approved_owner')]);
 if(teams.error || owner.error)throw new Error('Access unavailable');
 // Never substitute another team for an explicitly requested inaccessible one.
 const requestedUnavailable=!!data.teamId&&!teams.data?.some(team=>team.id===data.teamId);
 const selected=data.teamId?teams.data?.find(team=>team.id===data.teamId):teams.data?.[0];
 if(!selected)return {requestedUnavailable,history:[],attendanceHistory:[],settings:null,teams:teams.data ?? [],owner:owner.data ?? false,selected:null,staff:false,athletes:[],sessions:[],attendance:[],announcements:[],handoffs:[],memberships:[],sessionStaff:[],links:[],invitations:[],texts:[],consents:[]};
 // The staff directory (memberships, session staff) is read only for team staff; a player or guardian view never loads it.
 const staffCheck=await context.supabase.rpc('is_team_staff',{_team_id:selected.id});if(staffCheck.error)throw new Error('Workspace unavailable');const isStaff=staffCheck.data===true;
 const [staff,athletes,sessions,attendance,announcements,handoffs,memberships,sessionStaff,links,invitations,texts,consents,history,attendanceHistory,settings]=await Promise.all([
 Promise.resolve(staffCheck),context.supabase.from('athletes').select('*').eq('team_id',selected.id).order('name'),context.supabase.from('team_sessions').select('*').eq('team_id',selected.id).order('starts_at'),context.supabase.from('attendance').select('*').eq('team_id',selected.id),context.supabase.from('announcements').select('*').eq('team_id',selected.id).order('created_at',{ascending:false}),context.supabase.from('staff_handoffs').select('*').eq('team_id',selected.id).order('created_at',{ascending:false}),isStaff?context.supabase.from('team_memberships').select('id,user_id,role').eq('team_id',selected.id):Promise.resolve({data:[] as {id:string;user_id:string;role:string}[],error:null}),isStaff?context.supabase.from('session_staff').select('*').eq('team_id',selected.id):Promise.resolve({data:[] as {id:string;session_id:string;user_id:string}[],error:null}),context.supabase.rpc('get_guardian_relationships',{_team_id:selected.id}),context.supabase.from('guardian_invitations').select('id,athlete_id,guardian_id,expires_at,consumed_at,revoked_at').eq('team_id',selected.id),context.supabase.from('consent_texts').select('*').eq('organization_id',selected.organization_id).order('version',{ascending:false}),context.supabase.from('consent_history').select('*').eq('team_id',selected.id).order('signed_at',{ascending:false}),context.supabase.from('record_history').select('id,entity,entity_id,actor_id,before,after,reason,created_at').eq('team_id',selected.id).order('created_at',{ascending:false}).limit(100),context.supabase.from('attendance_history').select('*').eq('team_id',selected.id).order('recorded_at',{ascending:false}).limit(200),context.supabase.from('organization_settings').select('operator_contact,retention_policy,updated_at').maybeSingle(),
 ]);
 if([staff,athletes,sessions,attendance,announcements,handoffs,memberships,sessionStaff,links,invitations,texts,consents,history,attendanceHistory,settings].some(result=>result.error))throw new Error('Workspace unavailable');
 return {requestedUnavailable:false,history:history.data ?? [],attendanceHistory:attendanceHistory.data ?? [],settings:settings.data ?? null,teams:teams.data ?? [],owner:owner.data ?? false,selected,staff:staff.data ?? false,athletes:athletes.data ?? [],sessions:sessions.data ?? [],attendance:attendance.data ?? [],announcements:announcements.data ?? [],handoffs:handoffs.data ?? [],memberships:memberships.data ?? [],sessionStaff:sessionStaff.data ?? [],links:links.data ?? [],invitations:invitations.data ?? [],texts:texts.data ?? [],consents:consents.data ?? []};
});
export const saveTeamAction=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(teamActionSchema).handler(async({data,context})=>{
 const db=context.supabase;
 if(data.kind==='invite'){const r=await db.rpc('issue_guardian_invitation',{_athlete_id:data.athleteId,_guardian_id:data.guardianId,_verification_note:data.evidence});if(r.error)throw new Error('Invitation denied');return {invitation:r.data};}
 if(data.kind==='accept'){const r=await db.rpc('accept_guardian_invitation',{_token:data.token});if(r.error)throw new Error('Invalid invitation');return {ok:true};}
 if(data.kind==='revoke'){const r=await db.rpc('revoke_guardian_access',{_id:data.id,_invitation:data.invitation});if(r.error)throw new Error('Revocation denied');return {ok:true};}
 if(data.kind==='wording'){const r=await db.rpc('create_consent_text',{_purpose:data.purpose,_locale:data.locale,_version:data.version,_body:data.body,_approved:false});if(r.error)throw new Error('Wording denied');return {ok:true};}
 if(data.kind==='withdraw'){const r=await db.rpc('withdraw_athlete_consent',{_athlete_id:data.athleteId,_purpose:data.purpose});if(r.error)throw new Error('Withdrawal denied');return {ok:true};}
 if(data.kind==='attendance'){const r=await db.rpc('mark_attendance',{_session_id:data.sessionId,_athlete_id:data.athleteId,_state:data.state,_reason:data.reason});if(r.error)throw new Error(r.error.message.includes('reason')?'reason':r.error.message.includes('Participation')?'participation':'Save denied');return {ok:true};}
 if(data.kind==='editAthlete'||data.kind==='restore'||data.kind==='editSession'||data.kind==='cancelSession'||data.kind==='archiveAnnouncement'){const [entity,patch,reason]=data.kind==='editAthlete'?['athlete',{name:data.name,grade:data.grade},data.reason]:data.kind==='restore'?['athlete',{active:true},'']:data.kind==='editSession'?['session',{title:data.title,starts_at:data.startsAt,minutes:data.minutes,location:data.location},data.reason]:data.kind==='cancelSession'?['session',{cancel:true},data.reason]:['announcement',{},''];const r=await db.rpc('update_team_record',{_entity:entity,_id:data.id,_patch:patch,_reason:reason});if(r.error)throw new Error('Save denied');return {ok:true};}
 if(data.kind==='unstaff'){const r=await db.from('session_staff').delete().eq('id',data.id).select('id');if(r.error||!r.data?.length)throw new Error('Save denied');return {ok:true};}
 if(data.kind==='consent'){const r=await db.rpc('sign_athlete_consent',{_athlete_id:data.athleteId,_text_id:data.textId,_granted:data.granted});if(r.error)throw new Error('Consent denied');return {ok:true};}
 const team=await db.from('teams').select('organization_id').eq('id',data.teamId).single();if(team.error)throw new Error('Forbidden');const scope={team_id:data.teamId,organization_id:team.data.organization_id};
 const result=data.kind==='athlete'?await db.from('athletes').insert({...scope,name:data.name,grade:data.grade,age_group:data.ageGroup,...(data.userId?{user_id:data.userId}:{})}):data.kind==='archive'?await db.from('athletes').update({active:false}).eq('id',data.id).eq('team_id',data.teamId).select('id').single():data.kind==='session'?await db.from('team_sessions').insert({...scope,title:data.title,starts_at:data.startsAt,minutes:data.minutes,location:data.location,created_by:context.userId}):data.kind==='announcement'?await db.from('announcements').insert({...scope,title:data.title,body:data.body,locale:data.locale,author_id:context.userId}):data.kind==='handoff'?await db.from('staff_handoffs').insert({...scope,session_id:data.sessionId,body:data.body,locale:data.locale,author_id:context.userId}):await db.from('session_staff').insert({...scope,session_id:data.sessionId,user_id:data.userId});
 if(result.error)throw new Error('Save denied');return {ok:true};
});
/**
 * Sessions of one team for a bounded range of venue dates, read as the caller under the existing access rules.
 * A team the caller cannot read is reported as denied and is never replaced by another. Players and guardians get
 * the event fields only; the roster and recorded attendance are returned to team staff alone.
 */
export const getTeamCalendar=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({teamId:z.string().uuid(),from:z.string(),to:z.string()}).refine(d=>validRange(d.from,d.to))).handler(async({data,context})=>{
 const db=context.supabase;const empty={teamId:data.teamId,from:data.from,to:data.to,denied:true,staff:false,sessions:[] as {id:string;team_id:string;title:string;starts_at:string;minutes:number;location:string|null;cancelled_at:string|null}[],athletes:[] as {id:string;name:string;active:boolean}[],attendance:[] as {session_id:string;athlete_id:string;state:string}[]};
 const team=await db.from('teams').select('id').eq('id',data.teamId).maybeSingle();if(team.error)throw new Error('Calendar unavailable');if(!team.data)return empty;
 const staff=await db.rpc('is_team_staff',{_team_id:data.teamId});if(staff.error)throw new Error('Calendar unavailable');
 // One day of margin on each side in UTC, then an exact filter on the venue date, so day edges and clock changes cannot drop or leak a session.
 const rows=await db.from('team_sessions').select('id,team_id,title,starts_at,minutes,location,cancelled_at').eq('team_id',data.teamId).gte('starts_at',`${addDays(data.from,-1)}T00:00:00Z`).lt('starts_at',`${addDays(data.to,2)}T00:00:00Z`).order('starts_at').limit(400);
 if(rows.error)throw new Error('Calendar unavailable');
 const sessions=rows.data.filter(s=>{const d=venue(s.starts_at).date;return d>=data.from&&d<=data.to;});
 if(staff.data!==true||!sessions.length)return {...empty,denied:false,staff:staff.data===true,sessions};
 const [athletes,attendance]=await Promise.all([db.from('athletes').select('id,name,active').eq('team_id',data.teamId).eq('active',true).order('name'),db.from('attendance').select('session_id,athlete_id,state').eq('team_id',data.teamId).in('session_id',sessions.map(s=>s.id))]);
 if(athletes.error||attendance.error)throw new Error('Calendar unavailable');
 return {...empty,denied:false,staff:true,sessions,athletes:athletes.data,attendance:attendance.data};
});

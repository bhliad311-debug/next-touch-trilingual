import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { authorizeDecision, decisionInputSchema, type ScopeRole } from './owner-model';

export const getOwnerAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data, error } = await context.supabase.rpc('is_approved_owner');
 if (error) throw new Error('Access check failed');
 return data;
});
export const getAdministration = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data: owner, error } = await context.supabase.rpc('is_approved_owner');
 if (error || !owner) throw new Error('Forbidden');
 const [accounts, teams, memberships, roles, roster, events] = await Promise.all([
  context.supabase.from('account_access').select('user_id,state,created_at').order('created_at'),
  context.supabase.from('teams').select('id,name').order('name'),
  context.supabase.from('team_memberships').select('id,user_id,role,team_id'),
  context.supabase.from('user_roles').select('id,user_id,role'),
  context.supabase.from('athletes').select('id,name,user_id,team_id,active').eq('active',true).order('name'),
  context.supabase.from('account_review_events').select('id,user_id,action,details,created_at').order('created_at',{ascending:false}).limit(30),
 ]);
 if ([accounts,teams,memberships,roles,events,roster].some(result => result.error)) throw new Error('Administration unavailable');
 return {roster:roster.data ?? [],accounts:accounts.data ?? [],teams:teams.data ?? [],memberships:memberships.data ?? [],roles:roles.data ?? [],events:events.data ?? []};
});
/**
 * One owner decision on one account. The account's state, owner role and access are read again here, as the
 * caller, and compared with what the owner was shown; anything different is refused with nothing written.
 * Coaching is granted only by the dedicated pending-account onboarding decision. This read-then-write is
 * not atomic on the current schema (see docs/drafts/sprint-10-owner-decisions.sql).
 */
export const decideAccount = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(decisionInputSchema).handler(async ({data,context}):Promise<{ok:true}|{ok:false;reason:'stale'|'ownerTarget'|'notFound'|'invalid'}> => {
 const db=context.supabase;
 const {data:owner,error}=await db.rpc('is_approved_owner');
 if(error||!owner)throw new Error('Forbidden');
 const [account,memberships,roles]=await Promise.all([db.from('account_access').select('state').eq('user_id',data.userId).maybeSingle(),db.from('team_memberships').select('role,team_id').eq('user_id',data.userId),db.from('user_roles').select('role').eq('user_id',data.userId)]);
 if(account.error||memberships.error||roles.error)throw new Error('Review denied');
 const current=account.data?{state:account.data.state,owner:(roles.data??[]).some(r=>r.role==='owner'),scopes:[...(memberships.data??[]).filter(m=>['coach','trainee','parent'].includes(m.role)).map(m=>({role:m.role as ScopeRole,teamId:m.team_id})),...((roles.data??[]).some(r=>r.role==='adult_player')?[{role:'adult_player' as const,teamId:null}]:[])]}:null;
 // Invitation decisions have their own endpoint. Do not approve unknown accounts from the legacy list.
 if((data.kind==='approveCoach')||(data.kind==='approve'&&(current?.state!=='suspended'||data.grant!==null)))return {ok:false,reason:'invalid'};
 const decision=authorizeDecision(current,data);
 if(!decision.ok)return {ok:false,reason:decision.reason};
 const r=await db.rpc('owner_review_account',decision.rpc);
 if(r.error)throw new Error('Review denied');
 return {ok:true};
});
/** Pending-request count for the More entry: one owner check and two narrow reads, no directory and no history. */
export const getOwnerPending = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async ({context}):Promise<{owner:false}|{owner:true;pending:number|null}> => {
 const {data:owner,error}=await context.supabase.rpc('is_approved_owner');
 if(error)throw new Error('Access check failed');
 if(!owner)return {owner:false};
 const [pending,owners]=await Promise.all([context.supabase.from('account_access').select('user_id').eq('state','pending').limit(1000),context.supabase.from('user_roles').select('user_id').eq('role','owner')]);
 if(pending.error||owners.error)return {owner:true,pending:null};
 const skip=new Set((owners.data??[]).map(o=>o.user_id));
 return {owner:true,pending:(pending.data??[]).filter(p=>!skip.has(p.user_id)).length};
});
export const createTeam = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({name:z.string().trim().min(1).max(100)})).handler(async ({data,context}) => {
 const {data:teamId,error} = await context.supabase.rpc('owner_create_team',{_name:data.name});
 if (error) throw new Error('Team creation denied');
 return {ok:true,teamId};
});
export const revokeScope = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({userId:z.string().uuid(),role:z.enum(['coach','adult_player','trainee','parent']),teamId:z.string().uuid().optional()})).handler(async ({data,context}) => {
 const {error} = await context.supabase.rpc('owner_revoke_scope',{_user_id:data.userId,_role:data.role,...(data.teamId ? {_team_id:data.teamId} : {})});
 if (error) throw new Error('Scope removal denied');
 return {ok:true};
});
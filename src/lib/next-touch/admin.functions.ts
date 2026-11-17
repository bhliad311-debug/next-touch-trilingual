import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getOwnerAccess = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data, error } = await context.supabase.rpc('is_approved_owner');
 if (error) throw new Error('Access check failed');
 return data;
});
export const getAdministration = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data: owner, error } = await context.supabase.rpc('is_approved_owner');
 if (error || !owner) throw new Error('Forbidden');
 const [accounts, teams, memberships, roles, events] = await Promise.all([
  context.supabase.from('account_access').select('user_id,state,created_at').order('created_at'),
  context.supabase.from('teams').select('id,name').order('name'),
  context.supabase.from('team_memberships').select('id,user_id,role,team_id'),
  context.supabase.from('user_roles').select('id,user_id,role'),
  context.supabase.from('account_review_events').select('id,user_id,action,details,created_at').order('created_at',{ascending:false}).limit(30),
 ]);
 if ([accounts,teams,memberships,roles,events].some(result => result.error)) throw new Error('Administration unavailable');
 return {accounts:accounts.data ?? [],teams:teams.data ?? [],memberships:memberships.data ?? [],roles:roles.data ?? [],events:events.data ?? []};
});
export const reviewAccount = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({userId:z.string().uuid(),state:z.enum(['pending','approved','rejected','suspended']),role:z.enum(['coach','adult_player','trainee','parent']).optional(),teamId:z.string().uuid().optional()})).handler(async ({data,context}) => {
 const {error} = await context.supabase.rpc('owner_review_account',{_user_id:data.userId,_state:data.state,...(data.role ? {_role:data.role} : {}),...(data.teamId ? {_team_id:data.teamId} : {})});
 if (error) throw new Error('Review denied');
 return {ok:true};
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
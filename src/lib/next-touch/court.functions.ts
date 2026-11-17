import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { planSchema, type CourtRun, type SavedCourtPlan } from './court-model';
import type { Json } from '@/integrations/supabase/types';
export const getCourtWorkspace=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const db=context.supabase;
 const [teams,plans,runs]=await Promise.all([db.from('teams').select('id,name'),db.from('court_plans').select('*').order('starts_at'),db.from('court_runs').select('*')]);
 if(teams.error || plans.error || runs.error)throw new Error('Court unavailable');
 const access=await Promise.all((teams.data??[]).map(async t=>{const r=await db.rpc('is_team_staff',{_team_id:t.id});if(r.error)throw new Error('Access unavailable');return r.data?t:null;}));
 return {teams:access.filter(t=>t!==null),plans:(plans.data??[]) as unknown as SavedCourtPlan[],runs:(runs.data??[]) as unknown as CourtRun[],serverNow:new Date().toISOString()};
});
export const saveCourtPlan=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid(),teamId:z.string().uuid(),revision:z.number().int().min(0),operationId:z.string().uuid(),plan:planSchema})).handler(async({data,context})=>{const r=await context.supabase.rpc('save_court_plan',{_id:data.id,_team_id:data.teamId,_revision:data.revision,_operation_id:data.operationId,_plan:data.plan as unknown as Json});if(r.error)throw new Error('Save denied');return {id:r.data};});
export const commandCourtRun=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({planId:z.string().uuid(),operationId:z.string().uuid(),revision:z.number().int().min(0),action:z.enum(['start','pause','resume','next','previous','skip','finish']),note:z.string().max(4000).default(''),focus:z.string().max(1000).default('')})).handler(async({data,context})=>{const r=await context.supabase.rpc('command_court_run',{_plan_id:data.planId,_operation_id:data.operationId,_revision:data.revision,_action:data.action,_note:data.note,_focus:data.focus});if(r.error)throw new Error('Command denied');return {id:r.data};});
import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {SESSION_TOOLS_READY,sessionToolsSchema,rsvpInput,planInput,courtLinksSchema,response} from './session-tools';
const rpc=(client:unknown,name:string,args?:Record<string,unknown>)=>(client as {rpc:(n:string,a?:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>}).rpc(name,args);
async function call(client:unknown,name:string,args?:Record<string,unknown>){
 const {setResponseHeader}=await import('@tanstack/react-start/server');setResponseHeader('Cache-Control','no-store');
 if(!SESSION_TOOLS_READY)throw new Error('Unavailable');
 const r=await rpc(client,name,args);if(r.error)throw new Error('Not confirmed');return r.data;
}
export const readSessionTools=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({session:z.string().uuid()}).strict()).handler(async({data,context})=>sessionToolsSchema.parse(await call(context.supabase,'read_session_tools',{_session:data.session})));
export const saveSessionRsvp=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(rsvpInput).handler(async({data:d,context})=>z.object({revision:z.number().int(),response}).parse(await call(context.supabase,'save_session_rsvp',{_session:d.session,_athlete:d.athlete,_response:d.response,_revision:d.revision,_operation:d.operation,_event_start:d.eventStart,_event_minutes:d.eventMinutes})));
export const saveSessionPlan=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(planInput).handler(async({data:d,context})=>z.object({revision:z.number().int()}).parse(await call(context.supabase,'set_session_plan',{_session:d.session,_plan:d.plan,_plan_revision:d.planRevision,_revision:d.revision,_operation:d.operation,_event_start:d.eventStart,_event_minutes:d.eventMinutes})));
export const readCourtLinkStates=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>courtLinksSchema.parse(await call(context.supabase,'read_court_link_states')));

import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {ATHLETE_CARD_READY,athleteCardSchema,cardInput,goalInput} from './athlete-card';
const rpc=(client:unknown,name:string,args:Record<string,unknown>)=>(client as {rpc:(n:string,a:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>}).rpc(name,args);
async function call(client:unknown,name:string,args:Record<string,unknown>){
 const {setResponseHeader}=await import('@tanstack/react-start/server');setResponseHeader('Cache-Control','no-store');
 if(!ATHLETE_CARD_READY)throw new Error('Unavailable');
 const r=await rpc(client,name,args);if(r.error)throw new Error('Not confirmed');return r.data;
}
export const readAthleteCard=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({athlete:z.string().uuid()}).strict()).handler(async({data,context})=>athleteCardSchema.parse(await call(context.supabase,'read_athlete_card',{_athlete:data.athlete})));
const receipt=z.object({revision:z.number().int().positive()});
export const saveAthleteCard=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(cardInput).handler(async({data:d,context})=>receipt.parse(await call(context.supabase,'save_athlete_card',{_athlete:d.athlete,_operation:d.operation,_revision:d.revision,_position:d.position,_jersey:d.jersey,_hand:d.dominantHand,_arm:d.hittingArm,_accent:d.accent})));
export const saveNumericGoal=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(goalInput).handler(async({data:d,context})=>receipt.parse(await call(context.supabase,'save_numeric_goal',{_athlete:d.athlete,_operation:d.operation,_revision:d.revision,_metric:d.metric,_method:d.method,_shoes:d.shoes,_target:d.target,_due:d.dueOn,_active:d.active})));
export const markAthleteUpdate=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({update:z.string().uuid()}).strict()).handler(async({data,context})=>z.literal(true).parse(await call(context.supabase,'mark_card_update_read',{_update:data.update})));

import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {JUMP_TESTS_READY,jumpInputSchema,jumpTestSchema,jumpToday,validJumpInput} from './jump-tests';
const rpc=(client:unknown,name:string,args:Record<string,unknown>)=>(client as {rpc:(n:string,a:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>}).rpc(name,args);
const noStore=async()=>{const {setResponseHeader}=await import('@tanstack/react-start/server');setResponseHeader('Cache-Control','no-store');};
export const readJumpTests=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({athlete:z.string().uuid()}).strict()).handler(async({data,context})=>{
 await noStore();if(!JUMP_TESTS_READY)throw new Error('Unavailable');
 const r=await rpc(context.supabase,'read_jump_tests',{_athlete:data.athlete});if(r.error)throw new Error('Unavailable');
 return z.array(jumpTestSchema).parse(r.data);
});
export const saveJumpTest=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(jumpInputSchema).handler(async({data:d,context})=>{
 await noStore();if(!JUMP_TESTS_READY||!validJumpInput(d,jumpToday()))throw new Error('Unavailable');
 const r=await rpc(context.supabase,'save_jump_test',{_athlete:d.athlete,_id:d.id,_operation:d.operation,_revision:d.revision,_date:d.observed_on,_shoes:d.shoes,_method:d.method,_reach:d.reach,_approach:d.approach,_block:d.block,_published:d.published,_reason:d.reason});
 if(r.error)throw new Error('Save not confirmed');return jumpTestSchema.parse(r.data);
});

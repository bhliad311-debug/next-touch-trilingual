import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {detail,listInput,page,reportInput,reviewInput} from './feedback-model';
async function rpc(client:unknown,name:string,args:Record<string,unknown>){
 const {setResponseHeader}=await import('@tanstack/react-start/server');setResponseHeader('Cache-Control','no-store');
 const r=await (client as {rpc:(n:string,a:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>}).rpc(name,args);
 if(r.error)throw new Error('Feedback request not confirmed');return r.data;
}
export const listFeedback=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(listInput).handler(async({data:d,context:c})=>page.parse(await rpc(c.supabase,'nt_feedback_list',{_owner:d.owner,_offset:d.offset,_status:d.status,_category:d.category,_priority:d.priority})));
export const submitFeedback=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(reportInput).handler(async({data:d,context:c})=>z.string().uuid().parse(await rpc(c.supabase,'nt_feedback_submit',{_id:d.id,_name:d.name,_category:d.category,_title:d.title,_description:d.description,_path:d.path})));
export const readFeedback=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({id:z.string().uuid()}).strict()).handler(async({data:d,context:c})=>detail.parse(await rpc(c.supabase,'nt_feedback_read',{_id:d.id})));
export const reviewFeedback=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(reviewInput).handler(async({data:d,context:c})=>{await rpc(c.supabase,'nt_feedback_review',{_id:d.id,_operation:d.operation,_revision:d.revision,_status:d.status,_priority:d.priority,_reply:d.reply});return {ok:true};});

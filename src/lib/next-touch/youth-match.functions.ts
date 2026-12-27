import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {YOUTH_MATCH_READY,noticeSchema,landingSchema} from './youth-match';
import {parseFamilyCounts} from './family-stat-counts';
const id=z.string().uuid();
const locale=z.enum(['he','en','ru']);
const rpc=(db:unknown)=>db as {rpc:(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>};
export const readMatchNotice=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({athlete:id,locale}).strict()).handler(async({data,context})=>{
 if(!YOUTH_MATCH_READY)throw new Error('Unavailable');
 const r=await rpc(context.supabase).rpc('my_match_stat_notice',{_athlete:data.athlete,_locale:data.locale});
 if(r.error)throw new Error('Unavailable');
 return noticeSchema.parse(r.data);
});
export const decideMatchNotice=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({athlete:id,operation:id,revision:z.number().int().nonnegative(),version:z.number().int().positive(),locale,grant:z.boolean()}).strict()).handler(async({data,context})=>{
 if(!YOUTH_MATCH_READY)throw new Error('Unavailable');
 const r=await rpc(context.supabase).rpc('decide_match_stats',{_athlete:data.athlete,_op:data.operation,_expected:data.revision,_version:data.version,_locale:data.locale,_grant:data.grant});
 if(r.error)throw new Error('Not confirmed');
 return z.number().int().positive().parse(r.data);
});
export const readPersonalMatchStats=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({athlete:id}).strict()).handler(async({data,context})=>{
 if(!YOUTH_MATCH_READY)throw new Error('Unavailable');
 const {setResponseHeader}=await import('@tanstack/react-start/server');
 setResponseHeader('Cache-Control','private, no-store');
 const db=rpc(context.supabase);
 const [r,l]=await Promise.all([db.rpc('my_match_stat_counts',{_athlete:data.athlete}),db.rpc('my_match_stat_landings',{_athlete:data.athlete})]);
 if(r.error||l.error)throw new Error('Unavailable');
 return {counts:parseFamilyCounts(r.data),landings:landingSchema.parse(l.data)};
});

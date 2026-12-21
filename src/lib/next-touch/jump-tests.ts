import {z} from 'zod';
import {validDate} from './measure-model';
export const JUMP_TESTS_READY:boolean=false;
const cm=z.number().int().min(1).max(400);
const fields=z.object({observed_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),shoes:z.enum(['shoes','barefoot']),method:z.enum(['wall','vane','tape','other']),reach:cm,approach:z.array(cm).max(6),block:z.array(cm).max(6),published:z.boolean()});
const paired=(v:z.infer<typeof fields>)=>v.approach.length+v.block.length>0&&[...v.approach,...v.block].every(x=>x>=v.reach);
export const jumpTestSchema=fields.extend({id:z.string().uuid(),created_at:z.string().datetime({offset:true}),revision:z.number().int().min(1)}).strict().refine(paired);
export const jumpInputSchema=fields.extend({id:z.string().uuid(),athlete:z.string().uuid(),operation:z.string().uuid(),revision:z.number().int().min(0),reason:z.string().max(500)}).strict().refine(v=>paired(v)&&(v.revision===0||v.reason.trim().length>=3));
export type JumpTest=z.infer<typeof jumpTestSchema>;
export type JumpInput=z.infer<typeof jumpInputSchema>;
export const jumpToday=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');};
export const validJumpInput=(v:JumpInput,today:string)=>jumpInputSchema.safeParse(v).success&&validDate(v.observed_on,today);
export const jumpHeight=(row:JumpTest,kind:'approach'|'block')=>row[kind].length?Math.max(...row[kind])-row.reach:null;
export function jumpSeries(rows:JumpTest[],kind:'approach'|'block'){
 const groups=new Map<string,{date:string;id:string;height:number}[]>();
 for(const r of [...rows].sort((a,b)=>a.observed_on.localeCompare(b.observed_on)||Date.parse(a.created_at)-Date.parse(b.created_at)||a.id.localeCompare(b.id))){
  const height=jumpHeight(r,kind);if(height===null)continue;
  const key=r.method+'|'+r.shoes;
  groups.set(key,[...(groups.get(key)??[]),{date:r.observed_on,id:r.id,height}]);
 }
 return groups;
}

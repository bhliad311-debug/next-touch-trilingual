import {z} from 'zod';
export const SESSION_TOOLS_READY:boolean=false;
const id=z.string().uuid(),rev=z.number().int().min(0);
export const response=z.enum(['yes','no','maybe']);
export type RSVP=z.infer<typeof response>;
const timing={eventStart:z.string().datetime({offset:true}),eventMinutes:z.number().int().positive()};
const row=z.object({athlete:id,name:z.string(),response:response.nullable(),revision:rev,editable:z.boolean()}).strict();
const plan=z.object({id,title:z.string(),revision:rev,minutes:z.number().int().positive()}).strict();
export const linkSchema=z.object({revision:rev,planId:id.nullable(),title:z.string().nullable(),planRevision:rev.nullable(),currentRevision:rev.nullable(),eventChanged:z.boolean(),started:z.boolean()}).strict();
export const sessionToolsSchema=z.object({staff:z.boolean(),...timing,closed:z.boolean(),rows:z.array(row),plans:z.array(plan),link:linkSchema.nullable()}).strict();
export type SessionTools=z.infer<typeof sessionToolsSchema>;
export const rsvpInput=z.object({session:id,athlete:id,response,revision:rev,operation:id,...timing}).strict();
export const planInput=z.object({session:id,plan:id.nullable(),planRevision:rev.nullable(),revision:rev,operation:id,...timing}).strict().refine(x=>(x.plan===null)===(x.planRevision===null));
export const courtLinksSchema=z.array(z.object({planId:id,blocked:z.boolean()}).strict());
export function rsvpCounts(rows:SessionTools['rows']){
 const counts={yes:0,no:0,maybe:0,unanswered:0};
 for(const row of rows)counts[row.response??'unanswered']++;
 return counts;
}
export function planCanOpen(link:SessionTools['link']){return !!link?.planId&&(link.started||(!link.eventChanged&&link.currentRevision===link.planRevision));}
export function selectedEvent<T extends {id:string}>(rows:T[],id:string|undefined){return id?rows.find(r=>r.id===id):undefined;}

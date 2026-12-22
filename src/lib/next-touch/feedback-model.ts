import {z} from 'zod';
export const categories=['bug','account','training','match','statistics','suggestion','other'] as const;
export const statuses=['new','in_progress','on_hold','resolved','closed'] as const;
export const priorities=['low','normal','high','urgent'] as const;
export const reportInput=z.object({id:z.string().uuid(),name:z.string().trim().min(2).max(100),category:z.enum(categories),title:z.string().trim().min(3).max(120),description:z.string().trim().min(10).max(4000),path:z.string().max(160).regex(/^\/[a-zA-Z0-9/_-]*$/)}).strict();
export const reviewInput=z.object({id:z.string().uuid(),operation:z.string().uuid(),revision:z.number().int().positive(),status:z.enum(statuses),priority:z.enum(priorities),reply:z.string().trim().max(2000)}).strict();
export const listInput=z.object({owner:z.boolean(),offset:z.number().int().min(0).max(100000),status:z.enum(statuses).nullable(),category:z.enum(categories).nullable(),priority:z.enum(priorities).nullable()}).strict();
export const row=z.object({id:z.string().uuid(),reporter_name:z.string(),category:z.enum(categories),title:z.string(),description:z.string(),page_path:z.string(),status:z.enum(statuses),priority:z.enum(priorities),revision:z.number().int(),created_at:z.string(),updated_at:z.string(),unread:z.boolean()});
export const page=z.object({items:z.array(row),total:z.number().int(),unread:z.number().int()});
export const detail=z.object({report:row,replies:z.array(z.object({id:z.string().uuid(),body:z.string(),created_at:z.string()}))});
export type Detail=z.infer<typeof detail>;
export function safePath(path:string){return /^\/[a-zA-Z0-9/_-]*$/.test(path)&&path.length<=160?path:'/';}

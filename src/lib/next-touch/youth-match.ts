import {z} from 'zod';
// Both this code switch and the trusted database processing gate remain closed until reviewed installation.
export const YOUTH_MATCH_READY:boolean=false;
export const noticeSchema=z.object({version:z.number().int().positive(),text:z.string().min(1).max(20000),locale:z.enum(['he','en','ru']),accepting:z.boolean(),revision:z.number().int().nonnegative(),decision:z.boolean().nullable()}).strict();
export const landingSchema=z.array(z.object({area:z.number().int().min(1).max(6),attempts:z.number().int().positive().max(1000000)}).strict()).max(6).refine(rows=>new Set(rows.map(r=>r.area)).size===rows.length);
export const eligibleRosterSchema=z.array(z.object({id:z.string().uuid(),name:z.string(),active:z.boolean(),jersey_number:z.number().int().min(1).max(99).nullable(),primary_position:z.enum(['S','OH','MB','OPP','L']).nullable(),secondary_position:z.enum(['S','OH','MB','OPP','L']).nullable(),youth:z.boolean()}).strict());

import {z} from 'zod';
// Enable only after the SQL draft is installed and read/write/rollback checks against the intended backend pass.
export const OBSERVATIONS_READY:boolean=false;
const zone=z.number().int().min(1).max(6);
export const observationSchema=z.object({
 finish:z.enum(['point','attack_kill','tip','block','ace','serve_error','other_error','blockOut','attackError']),
 target:zone.nullable().optional(),
 block:z.object({player:z.string().uuid(),zone:z.union([z.literal(2),z.literal(3),z.literal(4)]),result:z.enum(['touch','missed'])}).strict().optional(),
 receive:z.object({player:z.string().uuid(),zone:zone.nullable(),result:z.enum(['positive','playable','error'])}).strict().optional()
}).strict();
export const savedObservation=observationSchema.extend({id:z.string().uuid(),revision:z.number().int().min(2)});
export const observationsSchema=z.record(z.string().uuid(),savedObservation);

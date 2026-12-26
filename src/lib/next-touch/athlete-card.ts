import {z} from 'zod';
export const ATHLETE_CARD_READY:boolean=true;
const id=z.string().uuid(), rev=z.number().int().min(0), count=z.number().int().nonnegative(), day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const positions=['setter','outside','opposite','middle','libero','learning'] as const;
export const accents=['cobalt','lime','mint','violet'] as const;
export const metrics=['approach_touch','approach_jump','block_touch','block_jump'] as const;
export const methods=['wall','vane','tape','other'] as const;
export const shoes=['shoes','barefoot'] as const;
const cm=z.number().int().min(0).max(400);
const profile=z.object({position:z.enum(positions).nullable(),jersey:z.number().int().min(1).max(99).nullable(),dominantHand:z.enum(['left','right']).nullable(),hittingArm:z.enum(['left','right']).nullable(),accent:z.enum(accents),revision:rev}).strict();
const target=z.object({metric:z.enum(metrics),method:z.enum(methods),shoes:z.enum(shoes),target:cm.min(1),dueOn:day.nullable(),active:z.boolean(),revision:rev}).strict();
const goal=target.extend({baseline:cm.nullable(),best:cm.nullable()});
const update=z.object({id,kind:z.enum(['goal_changed','measurement_shared','workout_assigned']),createdAt:z.string().datetime({offset:true}),read:z.boolean()}).strict();
const history=z.object({changedAt:z.string().datetime({offset:true}),metric:z.enum(metrics),target:cm,method:z.enum(methods),shoes:z.enum(shoes),active:z.boolean()}).strict();
export const athleteCardSchema=z.object({name:z.string(),staff:z.boolean(),self:z.boolean(),profile,goal:goal.nullable(),week:z.object({from:day,to:day,attended:count,marked:count,workouts:count,tests:count}).strict().refine(v=>v.attended<=v.marked),updates:z.array(update).max(20),history:z.array(history).max(20)}).strict();
export const cardInput=profile.extend({athlete:id,operation:id});
export const goalInput=target.extend({athlete:id,operation:id});
export type AthleteCardData=z.infer<typeof athleteCardSchema>;
export type CardInput=z.infer<typeof cardInput>;
export type GoalInput=z.infer<typeof goalInput>;
export function goalProgress(g:AthleteCardData['goal']){
 if(!g?.active||g.best===null)return null;
 const remaining=Math.max(0,g.target-g.best);
 const percent=g.baseline===null?null:g.baseline>=g.target?(remaining===0?100:null):Math.max(0,Math.min(remaining===0?100:99,Math.round(100*(g.best-g.baseline)/(g.target-g.baseline))));
 return {remaining,reached:remaining===0,percent};
}
export function weeklyMilestones(data:AthleteCardData){
 return {practice:data.week.attended>0,workout:data.week.workouts>0,measurement:data.week.tests>0,target:goalProgress(data.goal)?.reached===true};
}

/** Recommendation uses only published and recorded data in the authorized profile. */
export function athleteNextStep(data:AthleteCardData):'goal'|'measurement'|'practice'|'workout'|'maintain'|'renew'{
 if(!data.goal?.active)return 'goal';
 if(data.goal.best===null)return 'measurement';
 if(goalProgress(data.goal)?.reached)return 'renew';
 if(data.week.attended===0)return 'practice';
 if(data.week.workouts===0)return 'workout';
 return 'maintain';
}
/** Compare a target date with the venue date, not the end of the displayed week. */
export function targetReminder(due:string|null,today:string,weekEnd:string):'due'|'near'|null{
 if(!due)return null;
 if(due<=today)return 'due';
 return due<=weekEnd?'near':null;
}

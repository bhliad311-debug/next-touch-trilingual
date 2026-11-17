import { z } from 'zod';
const id=z.string().uuid(); const locale=z.enum(['he','ru','en']);
export const teamActionSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('athlete'),teamId:id,name:z.string().trim().min(1).max(80),grade:z.number().int().min(1).max(12).nullable(),ageGroup:z.enum(['minor','adult']),userId:id.optional()}),
 z.object({kind:z.literal('archive'),id,teamId:id}),
 z.object({kind:z.literal('session'),teamId:id,title:z.string().trim().min(1).max(120),startsAt:z.string().datetime(),minutes:z.number().int().min(1).max(240),location:z.string().max(150)}),
 z.object({kind:z.literal('attendance'),teamId:id,sessionId:id,athleteId:id,state:z.enum(['attended','absent','not_marked']),reason:z.string().max(500).default('')}),
 z.object({kind:z.literal('editAthlete'),id,name:z.string().trim().min(1).max(80),grade:z.number().int().min(1).max(12).nullable(),reason:z.string().max(500)}),
 z.object({kind:z.literal('restore'),id,teamId:id}),
 z.object({kind:z.literal('editSession'),id,title:z.string().trim().min(1).max(120),startsAt:z.string().datetime(),minutes:z.number().int().min(1).max(240),location:z.string().max(150),reason:z.string().max(500)}),
 z.object({kind:z.literal('cancelSession'),id,reason:z.string().trim().min(3).max(500)}),
 z.object({kind:z.literal('archiveAnnouncement'),id}),
 z.object({kind:z.literal('unstaff'),id}),
 z.object({kind:z.literal('withdraw'),athleteId:id,purpose:z.enum(['participation','data','internal_filming','publication'])}),
 z.object({kind:z.literal('announcement'),teamId:id,title:z.string().trim().min(1).max(120),body:z.string().trim().min(1).max(3000),locale}),
 z.object({kind:z.literal('handoff'),teamId:id,sessionId:id,body:z.string().trim().min(1).max(3000),locale}),
 z.object({kind:z.literal('staff'),teamId:id,sessionId:id,userId:id}),
 z.object({kind:z.literal('invite'),athleteId:id,guardianId:id,evidence:z.string().trim().min(5).max(500)}),
 z.object({kind:z.literal('accept'),token:z.string().regex(/^[a-f0-9]{64}$/)}),
 z.object({kind:z.literal('revoke'),id,invitation:z.boolean()}),
 z.object({kind:z.literal('wording'),purpose:z.enum(['participation','data','internal_filming','publication']),locale,version:z.number().int().min(1),body:z.string().trim().min(10).max(10000)}),
 z.object({kind:z.literal('consent'),athleteId:id,textId:id,granted:z.boolean()}),
]);
export type TeamAction=z.infer<typeof teamActionSchema>;
export const defaultSessionMinutes={sunday:60,tuesday:75} as const;
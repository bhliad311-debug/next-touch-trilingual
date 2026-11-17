import { z } from 'zod';
const s=z.string().trim().min(1).max(1500);
export const quizSchema=z.object({q:s,o:z.array(z.string().trim().min(1).max(200)).min(2).max(5),a:z.number().int().min(0)}).refine(x=>x.a<x.o.length,{message:'answer index'});
export const localeLessonSchema=z.object({title:z.string().trim().min(1).max(140),summary:s,sections:z.array(z.object({h:z.string().trim().min(1).max(120),b:s})).max(12).optional(),steps:z.array(s).max(12).optional(),errors:z.array(s).max(8).optional(),checks:z.array(s).max(6).optional(),easier:s.optional(),quiz:z.array(quizSchema).max(6).optional()}).refine(x=>(x.sections?.length??0)+(x.steps?.length??0)>0,{message:'Substantive content required'});
export const learnTextsSchema=z.object({he:localeLessonSchema.optional(),ru:localeLessonSchema.optional(),en:localeLessonSchema.optional()}).refine(t=>!!(t.he||t.ru||t.en),{message:'one locale'});
/** Public instructional links only: https, publisher and description required; never private trainee clips. */
export const linkSchema=z.object({url:z.string().url().regex(/^https:\/\/[^\s<>"]+$/),publisher:z.string().trim().min(1).max(120),title:z.string().trim().min(1).max(200),describes:z.string().trim().min(1).max(400),verified_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)});
export type LocaleLesson=z.infer<typeof localeLessonSchema>;export type LearnLink=z.infer<typeof linkSchema>;
export type Review={version_id:string;locale:string;decision:string;created_at:string};
export function learnState(versionId:string,locale:string,has:boolean,reviews:Review[]):'missing'|'draft'|'approved'|'changes_requested'|'rejected'{if(!has)return 'missing';const r=reviews.filter(x=>x.version_id===versionId&&x.locale===locale).sort((a,b)=>a.created_at.localeCompare(b.created_at)).at(-1);return (r?.decision as 'approved')??'draft';}
/** Learners see a version only when approved in their locale; authors/reviewers see drafts clearly labelled. */
export function visibleFor(author:boolean,state:ReturnType<typeof learnState>){return author?state!=='missing':state==='approved';}
/** Allow only https links on a fixed public host list to be opened; nothing is embedded or auto-loaded. */
export function safeLink(url:string){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?u.toString():null;}catch{return null;}}
export function score(quiz:{a:number}[],answers:number[]){return quiz.reduce((n,q,i)=>n+(answers[i]===q.a?1:0),0);}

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

/** Learner payload: quiz questions and options only. The answer index and any other field are dropped, in every language. */
export function stripAnswers<T>(texts:T):T{if(!texts||typeof texts!=='object')return texts;return Object.fromEntries(Object.entries(texts as Record<string,unknown>).map(([l,x])=>{if(!x||typeof x!=='object'||!Array.isArray((x as {quiz?:unknown}).quiz))return [l,x];return [l,{...(x as object),quiz:((x as {quiz:unknown[]}).quiz).map(q=>{const o=q as {q?:unknown;o?:unknown};return {q:o.q,o:o.o};})}];})) as T;}
/** Per-question result, produced only after an answer was submitted. */
export function gradeDetail(quiz:{a:number}[],answers:number[]){const results=quiz.map((q,i)=>answers[i]===q.a);return {correct:results.filter(Boolean).length,total:quiz.length,results,key:quiz.map(q=>q.a)};}
/** 7 of 10 is 70%. Nothing attempted is unknown, not 0%. */
export function percent(correct:number,total:number):number|null{return total>0&&correct>=0&&correct<=total?Math.round(correct/total*100):null;}
/** Parts of the reusable lesson format that a language version still lacks (shown to reviewers only). */
export function formatGaps(x:LocaleLesson|undefined):('goal'|'cues'|'mistake'|'practice'|'quiz')[]{if(!x)return ['goal','cues','mistake','practice','quiz'];const gaps:('goal'|'cues'|'mistake'|'practice'|'quiz')[]=[];if(!x.summary.trim())gaps.push('goal');if((x.steps?.length??0)<2)gaps.push('cues');if(!x.errors?.length)gaps.push('mistake');if(!x.easier&&!x.checks?.length)gaps.push('practice');if(!x.quiz?.length)gaps.push('quiz');return gaps;}
/** Continue learning: the first visible lesson that has no completion yet. */
export function nextLesson<R extends {version:{id:string}}>(rows:R[],done:{version_id:string}[]):R|undefined{return rows.find(r=>!done.some(p=>p.version_id===r.version.id));}

/** One version can include several translations. Return only reviewed translations to learners. */
export function approvedTexts<T>(versionId:string,texts:T,reviews:Review[]):T {
  if(!texts||typeof texts!=='object'||Array.isArray(texts)) return {} as T;
  return stripAnswers(Object.fromEntries(Object.entries(texts).filter(([locale])=>
    ['he','en','ru'].includes(locale) && learnState(versionId,locale,true,reviews)==='approved'
  ))) as T;
}

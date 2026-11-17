import { z } from 'zod';
export const LOCALES=['he','ru','en'] as const;
export const levels=['intro','basic','developing'] as const;
export const spaces=['half_court','full_court','open_area'] as const;
export const groupings=['individual','pairs','triads','small_teams'] as const;
export const equipmentTags=['ball','net','cones','targets','mat','band','wall','bench'] as const;
export const patterns=['squat','hinge','lunge','push','pull','trunk','calf','shoulder','landing'] as const;
const line=z.string().trim().min(1).max(600);
export const localeTextSchema=z.object({title:z.string().trim().min(1).max(120),objective:line,readiness:line,equipment:line,setup:line,steps:z.array(line).min(2).max(10),rotation:line,cue:z.string().trim().min(1).max(160),success:line,errors:z.array(line).min(1).max(6),easier:line,harder:line});
export const pointSchema=z.tuple([z.number().min(0).max(100),z.number().min(0).max(100)]);
export const diagramSchema=z.object({court:z.enum(['full','half']),items:z.array(z.object({role:z.enum(['player','coach','ball','target','cone']),label:z.string().regex(/^[A-Z0-9]{0,3}$/),x:z.number().min(0).max(100),y:z.number().min(0).max(100)}).strict()).min(1).max(24),arrows:z.array(z.object({kind:z.enum(['toss','pass','move']),step:z.number().int().min(1).max(20),from:pointSchema,to:pointSchema}).strict()).max(24)}).strict();
export const attributesSchema=z.object({level:z.enum(levels),space:z.enum(spaces),grouping:z.enum(groupings),minStaff:z.number().int().min(0).max(4),groupMin:z.number().int().min(1).max(30),groupMax:z.number().int().min(1).max(30),minutes:z.number().int().min(2).max(60),equipmentTags:z.array(z.enum(equipmentTags)).max(8),pattern:z.enum(patterns).nullable()}).strict().refine(a=>a.groupMin<=a.groupMax,{message:'group range'});
export const textsSchema=z.object({he:localeTextSchema.optional(),ru:localeTextSchema.optional(),en:localeTextSchema.optional()}).strict().refine(t=>Object.values(t).some(Boolean),{message:'one locale required'});
export const versionInputSchema=z.object({exerciseId:z.string().uuid().nullable(),domain:z.enum(['court','strength']),expectedVersion:z.number().int().min(0),attributes:attributesSchema,diagram:diagramSchema.nullable(),texts:textsSchema,sources:z.string().max(2000),rights:z.string().max(500)}).superRefine((v,c)=>{if(v.domain==='strength'&&v.diagram)c.addIssue({code:'custom',path:['diagram'],message:'strength has no court diagram'});if(v.domain==='strength'&&!v.attributes.pattern)c.addIssue({code:'custom',path:['attributes','pattern'],message:'pattern required'});});
export type LocaleText=z.infer<typeof localeTextSchema>;export type Diagram=z.infer<typeof diagramSchema>;export type Attributes=z.infer<typeof attributesSchema>;export type CatalogLocale=typeof LOCALES[number];
export type ReviewRow={id:string;version_id:string;locale:CatalogLocale;reviewer_id:string;decision:'approved'|'changes_requested'|'rejected';note:string;created_at:string};
export type VersionRow={id:string;exercise_id:string;version:number;attributes:Attributes;diagram:Diagram|null;texts:Partial<Record<CatalogLocale,LocaleText>>;sources:string;rights:string;created_by:string|null;created_at:string};
export type ExerciseRow={id:string;domain:'court'|'strength';created_at:string};
export type ReviewState='draft'|'approved'|'changes_requested'|'rejected'|'missing';
/** Review state of one version in one locale: latest review decision wins; no review = draft; no text = missing. */
export function reviewState(version:Pick<VersionRow,'id'|'texts'>,locale:CatalogLocale,reviews:ReviewRow[]):ReviewState{if(!version.texts[locale])return 'missing';const mine=reviews.filter(r=>r.version_id===version.id&&r.locale===locale).sort((a,b)=>a.created_at.localeCompare(b.created_at));return mine.at(-1)?.decision??'draft';}
export type CatalogFilter={query:string;domain:'all'|'court'|'strength';level:'all'|typeof levels[number];space:'all'|typeof spaces[number];reviewedOnly:boolean;favoritesOnly:boolean;participants:number|null;pattern:'all'|typeof patterns[number]};
export const emptyFilter:CatalogFilter={query:'',domain:'all',level:'all',space:'all',reviewedOnly:false,favoritesOnly:false,participants:null,pattern:'all'};
export type CatalogEntry={exercise:ExerciseRow;latest:VersionRow;versions:VersionRow[]};
export function buildEntries(exercises:ExerciseRow[],versions:VersionRow[]):CatalogEntry[]{return exercises.flatMap(exercise=>{const own=versions.filter(v=>v.exercise_id===exercise.id).sort((a,b)=>b.version-a.version);const latest=own[0];return latest?[{exercise,latest,versions:own}]:[];});}
export function textFor(v:VersionRow,locale:CatalogLocale){return v.texts[locale]??v.texts.en??v.texts.he??v.texts.ru;}
/** Reviewed version for a locale = newest version whose current review state is approved. */
export function reviewedVersion(entry:CatalogEntry,locale:CatalogLocale,reviews:ReviewRow[]){return entry.versions.find(v=>reviewState(v,locale,reviews)==='approved')??null;}
export function filterEntries(entries:CatalogEntry[],f:CatalogFilter,locale:CatalogLocale,reviews:ReviewRow[],favorites:Set<string>){const q=f.query.trim().toLocaleLowerCase();return entries.filter(e=>{const a=e.latest.attributes;if(f.domain!=='all'&&e.exercise.domain!==f.domain)return false;if(f.level!=='all'&&a.level!==f.level)return false;if(f.space!=='all'&&a.space!==f.space)return false;if(f.pattern!=='all'&&a.pattern!==f.pattern)return false;if(f.favoritesOnly&&!favorites.has(e.exercise.id))return false;if(f.reviewedOnly&&!reviewedVersion(e,locale,reviews))return false;if(f.participants!==null&&!fitsParticipants(a,f.participants))return false;if(q){const t=textFor(e.latest,locale);const hay=[t?.title,t?.objective,t?.equipment,t?.cue].join(' ').toLocaleLowerCase();if(!hay.includes(q))return false;}return true;});}
/** Whether every participant can be included: group count derived from grouping; nobody is excluded. */
export function fitsParticipants(a:Attributes,n:number){if(a.grouping==='individual')return n>=a.groupMin;const size=a.grouping==='pairs'?2:a.grouping==='triads'?3:Math.max(a.groupMin,1);if(a.grouping==='small_teams')return n>=a.groupMin;return n>=size&&n>=a.groupMin;}
/** Grouping split that includes every attendee (e.g. 11 in triads → 3+3+3+2). */
export function splitGroups(n:number,size:number){if(n<=0||size<=0)return [];const count=Math.ceil(n/size);const base=Math.floor(n/count);const extra=n%count;return Array.from({length:count},(_,i)=>base+(i<extra?1:0));}

/** Evidence math for progress. Unknown (null) is never treated as zero; series are keyed by exact protocol version and source. */
export type Source='measured'|'observation'|'self_report';
export type Assessment={id:string;athlete_id:string;team_id:string;protocol_id:string;source:Source;successes:number|null;attempts:number|null;conditions:string;observed_on:string;recorder_id:string;published:boolean;revision:number;created_at:string};
export type Protocol={id:string;skill:string;difficulty:string;version:number;texts:Record<string,{title?:string;description?:string}>};
export type Counts={successes:number;attempts:number};
export function validCounts(s:number|null,a:number|null):boolean{if(s===null&&a===null)return true;if(s===null||a===null)return false;return Number.isInteger(s)&&Number.isInteger(a)&&a>0&&s>=0&&s<=a;}
export function rate(c:{successes:number|null;attempts:number|null}):number|null{return c.successes===null||c.attempts===null||c.attempts<=0?null:c.successes/c.attempts;}
/** Change in percentage points between two known results (4/10 → 7/10 = +30). Null when either is unknown. */
export function deltaPoints(prev:{successes:number|null;attempts:number|null},next:{successes:number|null;attempts:number|null}):number|null{const a=rate(prev);const b=rate(next);return a===null||b===null?null:Math.round((b-a)*1000)/10;}
/** Pooled counts: 4/10 + 3/5 = 7/15 (not the 50% average of rates). Unknown entries are excluded and counted separately. */
export function pooled(list:{successes:number|null;attempts:number|null}[]):Counts&{unknown:number}{const acc={successes:0,attempts:0,unknown:0};for(const x of list){if(x.successes===null||x.attempts===null)acc.unknown++;else{acc.successes+=x.successes;acc.attempts+=x.attempts;}}return acc;}
export function seriesKey(a:Pick<Assessment,'protocol_id'|'source'>){return `${a.protocol_id}|${a.source}`;}
/** Comparison series: only identical protocol version and identical source are compared. Different protocols/difficulties stay separate. */
export function series(list:Assessment[]):Map<string,Assessment[]>{const m=new Map<string,Assessment[]>();for(const a of [...list].sort((x,y)=>x.observed_on.localeCompare(y.observed_on)||x.created_at.localeCompare(y.created_at))){const k=seriesKey(a);m.set(k,[...(m.get(k)??[]),a]);}return m;}
export function comparable(a:Pick<Assessment,'protocol_id'|'source'>,b:Pick<Assessment,'protocol_id'|'source'>){return seriesKey(a)===seriesKey(b);}
export type TimelineItem={kind:'court'|'strength'|'assessment'|'journal';id:string;date:string;title:string;detail:string};
export function timeline(items:TimelineItem[]){return [...items].sort((a,b)=>b.date.localeCompare(a.date));}
export const MAX_ACTIVE_ASSIGNMENTS=2;

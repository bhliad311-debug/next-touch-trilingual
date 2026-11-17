import type { Attributes } from './exercise-model';
/** Deterministic court logistics planner. Pure functions; this is a logistics check, not a safety certification. */
export type Logistics={balls:number;courts:number;openArea:boolean;staff:number};
export type PlannerExercise={key:string;title:string;attributes:Pick<Attributes,'space'|'grouping'|'minStaff'|'groupMin'|'groupMax'|'minutes'|'equipmentTags'>};
export type ConflictKind='staff'|'space'|'participants'|'balls'|'time'|'capacity';
export type Conflict={index:number;kind:ConflictKind;need:number;have:number;alternative?:{groups:number[]}};
export type ScheduleItem={kind:'setup'|'exercise'|'transition'|'water'|'closing';minutes:number;exerciseIndex?:number;groups?:number[]};
export type PlanResult={ok:boolean;conflicts:Conflict[];accepted:Conflict[];schedule:ScheduleItem[];total:number};
export const OVERHEAD={setup:5,transition:2,water:3,closing:5,minExercise:4} as const;
export function baseSize(g:Attributes['grouping'],groupMin:number){return g==='pairs'?2:g==='triads'?3:g==='small_teams'?Math.max(groupMin,4):1;}
/** Splits every attendee into groups of at least the base size; odd counts make one or more larger groups (13 pairs -> 3+2+2+2+2+2). Nobody is excluded. */
export function includeAll(n:number,size:number):number[]{if(n<=0)return [];if(size<=1)return Array(n).fill(1);const count=Math.max(1,Math.floor(n/size));return groupsByCount(n,count);}
export function groupsByCount(n:number,count:number){const c=Math.max(1,Math.min(n,count));const base=Math.floor(n/c);const extra=n%c;return Array.from({length:c},(_,i)=>base+(i<extra?1:0));}
export function waterBreaks(minutes:number){return Math.max(1,Math.floor(minutes/30));}
/** Groups and conflicts for one exercise. Ball shortage proposes fewer, larger groups; it never invents balls or drops participants. */
export function checkExercise(ex:PlannerExercise,index:number,participants:number,lg:Logistics){const a=ex.attributes;const conflicts:Conflict[]=[];const groups=includeAll(participants,baseSize(a.grouping,a.groupMin));
 if(a.minStaff>lg.staff)conflicts.push({index,kind:'staff',need:a.minStaff,have:lg.staff});
 if(participants<a.groupMin)conflicts.push({index,kind:'participants',need:a.groupMin,have:participants});
 const spaceOk=a.space==='open_area'?lg.courts>0||lg.openArea:lg.courts>0;if(!spaceOk)conflicts.push({index,kind:'space',need:1,have:lg.courts});
 else if(a.space==='half_court'&&groups.length>lg.courts*6)conflicts.push({index,kind:'capacity',need:Math.ceil(groups.length/6),have:lg.courts,alternative:{groups:groupsByCount(participants,lg.courts*6)}});
 if(a.equipmentTags.includes('ball')&&lg.balls<groups.length)conflicts.push({index,kind:'balls',need:groups.length,have:lg.balls,...(lg.balls>0?{alternative:{groups:groupsByCount(participants,lg.balls)}}:{})});
 return {groups,conflicts};}
const key=(c:Conflict)=>`${c.index}:${c.kind}`;
export function conflictKey(c:Conflict){return key(c);}
/** Builds a schedule whose total equals the requested minutes exactly, or reports why it cannot. Duration and equipment are never changed silently. */
export function planSession(input:{minutes:number;participants:number;logistics:Logistics;exercises:PlannerExercise[];accepted?:Set<string>}):PlanResult{const {minutes,participants,logistics,exercises}=input;const accepted=input.accepted??new Set<string>();const conflicts:Conflict[]=[];const taken:Conflict[]=[];const groupsPer:number[][]=[];
 exercises.forEach((ex,i)=>{const r=checkExercise(ex,i,participants,logistics);let groups=r.groups;for(const c of r.conflicts){if(c.alternative&&accepted.has(key(c))){taken.push(c);groups=c.alternative.groups;}else conflicts.push(c);}
  if(ex.attributes.equipmentTags.includes('ball')&&logistics.balls<groups.length&&!conflicts.some(c=>c.index===i&&c.kind==='balls')){conflicts.push({index:i,kind:'balls',need:groups.length,have:logistics.balls});}
  groupsPer.push(groups);});
 const k=exercises.length;const waters=waterBreaks(minutes);const overhead=OVERHEAD.setup+OVERHEAD.closing+OVERHEAD.transition*Math.max(0,k-1)+OVERHEAD.water*waters;const available=minutes-overhead;
 if(k===0||available<OVERHEAD.minExercise*k){conflicts.push({index:-1,kind:'time',need:overhead+OVERHEAD.minExercise*Math.max(1,k),have:minutes});return {ok:false,conflicts,accepted:taken,schedule:[],total:0};}
 const weights=exercises.map(e=>Math.max(1,e.attributes.minutes));const W=weights.reduce((a,b)=>a+b,0);const mins=weights.map(w=>Math.max(OVERHEAD.minExercise,Math.floor(available*w/W)));let diff=available-mins.reduce((a,b)=>a+b,0);
 const order=weights.map((w,i)=>[w,i] as const).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>x[1]);let guard=0;while(diff!==0&&guard++<10000){for(const i of order){if(diff===0)break;if(diff>0){mins[i]=(mins[i]??0)+1;diff--;}else if((mins[i]??0)>OVERHEAD.minExercise){mins[i]=(mins[i]??0)-1;diff++;}}}
 const schedule:ScheduleItem[]=[{kind:'setup',minutes:OVERHEAD.setup}];const waterAfter=new Set(Array.from({length:waters},(_,w)=>Math.min(k-1,Math.floor((w+1)*k/(waters+1)))));let placed=0;
 exercises.forEach((_,i)=>{schedule.push({kind:'exercise',minutes:mins[i]??0,exerciseIndex:i,groups:groupsPer[i]??[]});if(i<k-1){if(waterAfter.has(i)&&placed<waters){schedule.push({kind:'water',minutes:OVERHEAD.water});placed++;}schedule.push({kind:'transition',minutes:OVERHEAD.transition});}});
 while(placed<waters){schedule.splice(schedule.length,0,{kind:'water',minutes:OVERHEAD.water});placed++;}
 schedule.push({kind:'closing',minutes:OVERHEAD.closing});const total=schedule.reduce((n,s)=>n+s.minutes,0);
 return {ok:conflicts.length===0&&total===minutes,conflicts,accepted:taken,schedule,total};}
export type RotationCell={participant:string;position:string};
/** Position rotation: every participant has a position in every round and changes position each round, so nobody stays idle. */
export function rotation(groups:number[],rounds?:number):RotationCell[][][]{let p=1;return groups.map(size=>{const members=Array.from({length:size},()=>`P${p++}`);const r=rounds??size;return Array.from({length:r},(_,round)=>members.map((m,i)=>({participant:m,position:String.fromCharCode(65+((i+round)%size))})));});}

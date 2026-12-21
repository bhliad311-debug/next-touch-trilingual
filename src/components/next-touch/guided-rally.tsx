import {Target,courtCopy} from './rally-court';
import {roleAt} from '@/lib/next-touch/guided-rally';
import {useState} from 'react';
import type {Locale} from '@/lib/next-touch/locales';
import {allowedActions,attribution,COURT_ORDER,isServe,other,type Participant} from '@/lib/next-touch/match-center-model';
import type {Side,Action,MatchCorrection,MatchSetState} from '@/lib/next-touch/match-model';
import {six,type Touch} from '@/lib/next-touch/guided-rally';
import type {MatchCopy} from '@/lib/next-touch/match-center-locales';
export const guideLabels={
 he:['פירוט אוטומטי','הנקודה נשמרה','מי סיים את המהלך?','טעות של היריבה','סוג הפעולה','מאיזה אזור בוצעה המכה?','בלוק אאוט','טעות בהתקפה','הוספת קבלה','מי קיבל את ההגשה?','אזור הקבלה','איכות הקבלה','חיובית','כדור למשחק','שגיאה','שמירת הפירוט','דלג על הפירוט','התחלה מחדש','רשת','ללא שיוך','נקודה בלבד','אין הרכב · בחירה מהסגל','פירוט נוסף נשמר בתרגול בלבד'],
 en:['Auto details','Point recorded','Who finished the rally?','Opponent error','Action','Contact zone','Block out','Attack error','Add reception','Who received the serve?','Reception zone','Reception quality','Positive','Playable','Error','Save details','Skip details','Start over','Net','Unassigned','Score only','No lineup · choose from roster','Extra details last for this practice only'],
 ru:['Авторазбор','Очко записано','Кто завершил розыгрыш?','Ошибка соперника','Действие','Зона касания','Блок-аут','Ошибка атаки','Добавить приём','Кто принимал подачу?','Зона приёма','Качество приёма','Позитивный','В игре','Ошибка','Сохранить детали','Пропустить','Заново','Сетка','Без игрока','Только счёт','Нет расстановки · выбор из состава','Дополнительные данные только в демо']
} as const;
export type Snapshot={before:MatchSetState;winner:Side;id:string;pool:Participant[]; setters:[number,number]};
export function Guide({snap,c,locale,demo,save,skip,persisted=false}:{persisted?:boolean;snap:Snapshot;c:MatchCopy;locale:Locale;demo:boolean;save:(correction:MatchCorrection,extra:Omit<Touch,'id'|'revision'>)=>void;skip:()=>void}){
 const l=guideLabels[locale],{before,winner,pool}=snap;
 const [error,flip]=useState(false),[player,pick]=useState<string|null|undefined>(),[action,act]=useState<Action>(),[finish,label]=useState(''),[zone,mark]=useState<number|null|undefined>();
 const [pass,add]=useState(false),[receiver,who]=useState<string>(),[spot,place]=useState<number|null|undefined>(),[quality,rate]=useState<'positive'|'playable'|'error'>();
 const h=courtCopy[locale];
 const [target,aim]=useState<number|null>(),[blocking,startBlock]=useState(false),[blocker,selectBlock]=useState<string>(),[blockZone,bz]=useState<number>(),[result,grade]=useState<'touch'|'missed'>();
 const attack=action==='attack_kill'||action==='tip';
 const side=error?other(winner):winner;
 const court=(team:Side,select:(id:string)=>void,front=false)=>{
   const cells=six(before,pool,team),known=cells.some(x=>x.player);
   const options=known?cells:pool.filter(x=>x.side===team).map(player=>({zone:0,player}));
   return <><p>{team?'B':'A'} · {known?l[18]:l[21]}</p><div className="ntg-grid" dir="ltr">{options.map(({zone,player:p})=><button key={zone||p?.id} data-slot={zone} disabled={!p||(front&&known&&(![2,3,4].includes(zone)||p.id===before.libero[team]?.participant_id))} onClick={()=>p&&select(p.id)}><small>{zone||''} {zone&&snap.setters[team]?(before.libero[team]?.participant_id===p?.id?'L':roleAt(snap.setters[team],before.rotations[team],zone)):''}</small><b>{p?.jersey_number!=null?'#'+p.jersey_number:'—'}</b><bdi>{p?.name}</bdi></button>)}</div></>;
 };
 const areas=(choose:(z:number|null)=>void,netOnly=false)=><><small>{l[18]}</small><div className="ntg-grid" dir="ltr">{COURT_ORDER.filter(z=>!netOnly||[2,3,4].includes(z)).map(z=><button data-contact={z} key={z} onClick={()=>choose(z)}>{z}</button>)}</div><button onClick={()=>choose(null)}>{c.unknown}</button></>;
 const chosenZone=before.court[side].find(x=>x.participant_id===player)?.position;
 const canBlock=!player||(!chosenZone||[2,3,4].includes(chosenZone))&&before.libero[side]?.participant_id!==player;
 const actions=allowedActions(winner,before.serving_side).filter(a=>a!=='point'&&(a!=='block'||canBlock)&&a.endsWith('error')===error&&(!isServe(a)||!player||!before.server||before.server===player));
 const select=(a:Action,k:string=a)=>{act(a);label(k);if(isServe(a))mark(null)};
 const name=(id?:string|null)=>pool.find(x=>x.id===id)?.name??l[19];
 const desc=action==='tip'?h[18]:finish==='blockOut'?l[6]:finish==='attackError'?l[7]:action?c[action]:'';
 return <div className="ntg" data-guide>
   <p>{side?'B':'A'} · {player===undefined?'':name(player)} {desc} {zone?' · '+h[21]+' '+zone:''} {target?' · '+h[22]+' '+target:''} {finish==='blockOut'?' · '+h[25]:''}</p>
   {player===undefined?<><h3>{l[2]}</h3>{court(side,pick)}<button data-error-side aria-pressed={error} onClick={()=>flip(!error)}>{error?(winner?'B':'A'):l[3]}</button><button onClick={()=>pick(null)}>{l[19]}</button></>
   :!action?<><h3>{l[4]}</h3><div className="ntg-actions">{actions.map(a=><button key={a} data-kind={a} onClick={()=>select(a)}>{locale==='he'&&a==='tip'?'חור · הנחת כדור':c[a]}</button>)}
   <button data-kind={error?'attackError':'blockOut'} onClick={()=>error?select('other_error','attackError'):select('attack_kill','blockOut')}>{error?l[7]:l[6]}</button></div></>
   :zone===undefined?<><h3>{l[5]}</h3>{areas(mark,action==='block')}</>
   :attack&&finish!=='blockOut'&&target===undefined?<Target locale={locale} origin={zone} choose={aim}/>
   :blocking&&!blocker?<><h3>{h[10]}</h3>{court(other(side),selectBlock,true)}</>
   :blocking&&!blockZone?<><h3>{h[11]} · {name(blocker)}</h3><small>{l[18]}</small><div className="ntg-grid" dir="ltr">{[4,3,2].map(z=><button key={z} data-block-zone={z} onClick={()=>{bz(z);if(finish==='blockOut')grade('touch')}}>{z}</button>)}</div></>
   :blocking&&!result?<><h3>{name(blocker)}</h3><button data-block-touch onClick={()=>grade('touch')}>{h[12]}</button><button data-block-missed onClick={()=>grade('missed')}>{h[13]}</button></>
   :pass&&!receiver?<><h3>{l[9]}</h3>{court(other(before.serving_side),who)}</>
   :pass&&spot===undefined?<><h3>{l[10]} · {name(receiver)}</h3>{areas(place)}</>
   :pass&&!quality?<><h3>{l[11]}</h3>{(['positive','playable'] as const).map((r,i)=><button key={r} data-rating={r} onClick={()=>rate(r)}>{l[12+i]}</button>)}</>
   :<>
   {attack&&finish!=='blockOut'&&<button data-change-target onClick={()=>aim(undefined)}>{h[22]} · {target??c.unknown}</button>}
   {attack&&!blocking&&pool.some(p=>p.side!==side)&&<button data-add-block onClick={()=>startBlock(true)}>{h[9]}</button>}
   {blocking&&result&&<button onClick={()=>{startBlock(false);selectBlock(undefined);bz(undefined);grade(undefined)}}>{name(blocker)} · {blockZone} · {result==='touch'?h[12]:h[13]} · {h[28]}</button>}
   {!pass&&action!=='serve_error'&&pool.some(p=>p.side!==before.serving_side)&&<button data-add-pass onClick={()=>{add(true);if(action==='ace')rate('error')}}>{l[8]}</button>}
   {pass&&quality&&<button onClick={()=>{add(false);who(undefined);place(undefined);rate(undefined)}}>{name(receiver)} · {spot??c.unknown} · {l[quality==='positive'?12:quality==='playable'?13:14]} · {h[27]}</button>}
   <button data-finish onClick={()=>save(attribution(action,player,zone),{finish,...(target!==undefined?{target}:{}),...(blocking&&blocker&&blockZone&&result?{block:{player:blocker,zone:blockZone,result}}:{}),...(pass&&receiver&&quality?{receive:{player:receiver,zone:spot??null,result:quality}}:{})})}>{l[15]}</button></>}
   {!persisted&&<small>{demo?l[22]:h[20]}</small>}
   <div className="ntg-actions"><button onClick={()=>{startBlock(false);selectBlock(undefined);bz(undefined);grade(undefined);aim(undefined);pick(undefined);flip(false);act(undefined);mark(undefined);add(false);who(undefined);place(undefined);rate(undefined);label('')}}>{l[17]}</button><button data-skip onClick={skip}>{l[16]}</button></div>
 </div>
}

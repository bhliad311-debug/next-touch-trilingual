import {useState} from 'react';
import type {Locale} from '@/lib/next-touch/locales';
import {allowedActions,attribution,COURT_ORDER,isServe,other,type Participant} from '@/lib/next-touch/match-center-model';
import type {Side,Action,MatchCorrection,MatchSetState} from '@/lib/next-touch/match-model';
import {six,type Touch} from '@/lib/next-touch/guided-rally';
import type {MatchCopy} from '@/lib/next-touch/match-center-locales';
export const guideLabels={
 he:['פירוט אוטומטי','הנקודה נשמרה','מי סיים את המהלך?','טעות של היריבה','סוג הפעולה','מאיזה אזור?','בלוק אאוט','טעות בהתקפה','הוספת קבלה','מי קיבל את ההגשה?','אזור הקבלה','איכות הקבלה','חיובית','כדור למשחק','שגיאה','שמירת הפירוט','דלג על הפירוט','התחלה מחדש','רשת','ללא שיוך','נקודה בלבד','אין הרכב · בחירה מהסגל','פירוט נוסף נשמר בתרגול בלבד'],
 en:['Auto details','Point recorded','Who finished the rally?','Opponent error','Action','Contact zone','Block out','Attack error','Add reception','Who received the serve?','Reception zone','Reception quality','Positive','Playable','Error','Save details','Skip details','Start over','Net','Unassigned','Score only','No lineup · choose from roster','Extra details last for this practice only'],
 ru:['Авторазбор','Очко записано','Кто завершил розыгрыш?','Ошибка соперника','Действие','Зона касания','Блок-аут','Ошибка атаки','Добавить приём','Кто принимал подачу?','Зона приёма','Качество приёма','Позитивный','В игре','Ошибка','Сохранить детали','Пропустить','Заново','Сетка','Без игрока','Только счёт','Нет расстановки · выбор из состава','Дополнительные данные только в демо']
} as const;
export type Snapshot={before:MatchSetState;winner:Side;id:string;pool:Participant[]};
export function Guide({snap,c,locale,demo,save,skip}:{snap:Snapshot;c:MatchCopy;locale:Locale;demo:boolean;save:(correction:MatchCorrection,extra:Omit<Touch,'id'|'revision'>)=>void;skip:()=>void}){
 const l=guideLabels[locale],{before,winner,pool}=snap;
 const [error,flip]=useState(false),[player,pick]=useState<string|null|undefined>(),[action,act]=useState<Action>(),[finish,label]=useState(''),[zone,mark]=useState<number|null|undefined>();
 const [pass,add]=useState(false),[receiver,who]=useState<string>(),[spot,place]=useState<number|null|undefined>(),[quality,rate]=useState<'positive'|'playable'|'error'>();
 const side=error?other(winner):winner;
 const court=(team:Side,select:(id:string)=>void)=>{
   const cells=six(before,pool,team),known=cells.some(x=>x.player);
   const options=known?cells:pool.filter(x=>x.side===team).map(player=>({zone:0,player}));
   return <><p>{team?'B':'A'} · {known?l[18]:l[21]}</p><div className="ntg-grid" dir="ltr">{options.map(({zone,player:p})=><button key={zone||p?.id} data-slot={zone} disabled={!p} onClick={()=>p&&select(p.id)}><small>{zone||''}</small><b>{p?.jersey_number!=null?'#'+p.jersey_number:'—'}</b><bdi>{p?.name}</bdi></button>)}</div></>;
 };
 const areas=(choose:(z:number|null)=>void)=><><small>{l[18]}</small><div className="ntg-grid" dir="ltr">{COURT_ORDER.map(z=><button data-contact={z} key={z} onClick={()=>choose(z)}>{z}</button>)}</div><button onClick={()=>choose(null)}>{c.unknown}</button></>;
 const actions=allowedActions(winner,before.serving_side).filter(a=>a!=='point'&&a.endsWith('error')===error&&(!isServe(a)||!player||!before.server||before.server===player));
 const select=(a:Action,k:string=a)=>{act(a);label(k);if(isServe(a))mark(null)};
 const name=(id?:string|null)=>pool.find(x=>x.id===id)?.name??l[19];
 const desc=finish==='blockOut'?l[6]:finish==='attackError'?l[7]:action?c[action]:'';
 return <div className="ntg" data-guide>
   <p>{winner?'B':'A'} · {player===undefined?'':name(player)} {desc} {zone? ' · '+zone:''}</p>
   {player===undefined?<><h3>{l[2]}</h3>{court(side,pick)}<button data-error-side aria-pressed={error} onClick={()=>flip(!error)}>{error?(winner?'B':'A'):l[3]}</button><button onClick={()=>pick(null)}>{l[19]}</button></>
   :!action?<><h3>{l[4]}</h3><div className="ntg-actions">{actions.map(a=><button key={a} data-kind={a} onClick={()=>select(a)}>{locale==='he'&&a==='tip'?'הנחת כדור · חור':c[a]}</button>)}
   {demo&&<button data-kind={error?'attackError':'blockOut'} onClick={()=>error?select('other_error','attackError'):select('attack_kill','blockOut')}>{error?l[7]:l[6]}</button>}</div></>
   :zone===undefined?<><h3>{l[5]}</h3>{areas(mark)}</>
   :pass&&!receiver?<><h3>{l[9]}</h3>{court(other(before.serving_side),who)}</>
   :pass&&spot===undefined?<><h3>{l[10]} · {name(receiver)}</h3>{areas(place)}</>
   :pass&&!quality?<><h3>{l[11]}</h3>{(['positive','playable','error'] as const).map((r,i)=><button key={r} data-rating={r} onClick={()=>rate(r)}>{l[12+i]}</button>)}</>
   :<>{demo&&!pass&&action!=='serve_error'&&pool.some(p=>p.side!==before.serving_side)&&<button data-add-pass onClick={()=>{add(true);if(action==='ace')rate('error')}}>{l[8]}</button>}
   {pass&&quality&&<p>{name(receiver)} · {spot??c.unknown} · {l[quality==='positive'?12:quality==='playable'?13:14]}</p>}
   <button data-finish onClick={()=>save(attribution(action,player,zone),{finish,...(pass&&receiver&&quality?{receive:{player:receiver,zone:spot??null,result:quality}}:{})})}>{l[15]}</button></>}
   {demo&&<small>{l[22]}</small>}
   <div className="ntg-actions"><button onClick={()=>{pick(undefined);flip(false);act(undefined);mark(undefined);add(false);who(undefined);place(undefined);rate(undefined);label('')}}>{l[17]}</button><button data-skip onClick={skip}>{l[16]}</button></div>
 </div>
}

import { useState } from 'react';
import { useLocale } from './locale-provider';
import { ROTATIONS } from '@/lib/next-touch/tactics-model';
import { courtState, initialLineup, roles, validLineup, type Member, type Lineup } from '@/lib/next-touch/match-lineup';

export const samples:Member[]=Array.from({length:12},(_,i)=>({id:'demo-'+i,name:'P'+(i+1)}));
export const words={
  he:['הרכב פותח','סדר הגשה','חילופים','פסק זמן','מגישים ראשונים','התחלת מערכה','מספרי חולצה','בלי ליברו','לכל עמדה שחקן אחר ולכל שחקן מספר ייחודי בין 1 ל־99.','רשת','בחוץ','הרכב למשחק אימון','פעיל במערכה זו בלבד. חילופים חופשיים באימון.','מספרים זמניים לפי סדר הרשימה. אפשר לערוך לפני ההתחלה.','בוגרים פעילים בלבד. דרושים לפחות שישה.','בחירת מחליף','ביצוע חילוף','ביטול','שינוי הרכב','מערך 5–1','נדרש אישור לשינוי ההרכב','הגשה','יש לבחור שחקן מתוך ההרכב או להשאיר ללא שיוך.'],
  en:['Starting six','Service order','Substitutions','Time-out','Serve first','Start set','Jersey numbers','No libero','Choose distinct players and unique numbers from 1 to 99.','Net','Off court','Practice lineup','This set only. Free practice substitutions.','Temporary numbers follow roster order. Edit before starting.','At least six active adults required.','Select substitute','Substitute','Cancel','Edit lineup','5–1','Confirm lineup change','Serve','Pick a player on court or leave unassigned.'],
  ru:['Стартовый состав','Порядок подачи','Замены','Тайм-аут','Подаём первыми','Начать партию','Номера','Без либеро','Разные игроки и уникальные номера от 1 до 99.','Сетка','Вне площадки','Учебная игра','Только эта партия. Свободные замены.','Номера временные. Можно изменить до начала.','Нужно хотя бы шесть активных взрослых.','Выбор замены','Заменить','Отмена','Изменить состав','5–1','Подтвердите состав','Подача','Выберите игрока на площадке или пропустите.']
} as const;
export function Setup({members,previous,start}:{members:Member[];previous:Lineup|null;start:(v:Lineup)=>void}){
  const {locale}=useLocale();const w=words[locale];
  const [line,set]=useState(()=>previous??initialLineup(members));
  const ok=validLineup(members,line);
  if(members.length<6)return <p>{w[14]}</p>;
  return <div className="nt-setup">
    <h3>{w[0]} · <bdi>5–1</bdi></h3>
    <details><summary>{w[6]}</summary><p>{w[13]}</p>
      {members.map(m=><label key={m.id}><bdi>{m.name}</bdi><input disabled={!!previous} inputMode="numeric" maxLength={2} value={line.numbers[m.id]??''} onChange={e=>set({...line,numbers:{...line.numbers,[m.id]:e.target.value}})}/></label>)}
    </details>
    {roles.map(role=><label key={role}><bdi>{role}</bdi><select value={line.assignment[role]} onChange={e=>{
      const id=e.target.value;
      const old=roles.find(r=>id && line.assignment[r]===id);
      const assignment={...line.assignment,[role]:id};
      if(old) assignment[old]=line.assignment[role];
      set({...line,assignment});
    }}>{role==='L'&&<option value="">{w[7]}</option>}{members.map(m=><option key={m.id} value={m.id}>#{line.numbers[m.id]} · {m.name}</option>)}</select></label>)}
    <div className="nt-inline" dir="ltr">{ROTATIONS.map(r=><button key={r} aria-pressed={r===line.initial} onClick={()=>set({...line,initial:r})}>R{r}</button>)}</div>
    <label>{w[4]}<input type="checkbox" checked={line.serveFirst} onChange={e=>set({...line,serveFirst:e.target.checked})}/></label>
    {!ok&&<p role="alert">{w[8]}</p>}
    <button data-start-set className="nt-save" disabled={!ok} onClick={()=>start(line)}>{w[5]}</button>
  </div>;
}

export function LiveSix({members,line,points,swap,disabled}:{members:Member[];line:Lineup;points:{winner:number}[];swap:(next:Lineup)=>void;disabled:boolean}){
  const {locale}=useLocale();const w=words[locale];
  const state=courtState(line,points);
  const [out,choose]=useState<typeof roles[number]|null>(null);
  const [incoming,replace]=useState('');
  const reserves=members.filter(m=>!Object.values(line.assignment).includes(m.id));
  const name=(id:string)=>members.find(m=>m.id===id)?.name;
  const clear=()=>{choose(null);replace('')};
  return <div className="nt-setup">
    <b>{w[1]} · R{state.rotation}</b>
    <div className="nt-order" dir="ltr">{state.sequence.map(id=><span key={id} data-serving={id===state.server}>#{line.numbers[id]}</span>)}</div>
    <div className="nt-six" dir="ltr"><small>{w[9]}</small>
      {state.positions.map(({zone,role,id})=><button key={zone} data-zone={zone} disabled={disabled||role==='L'||!reserves.length} aria-pressed={role===out} onClick={()=>{choose(role);replace('')}}>
        <small>{zone} · {role}</small><strong>#{line.numbers[id]}</strong><bdi>{name(id)}</bdi>
      </button>)}
    </div>
    <small>{w[10]} · {members.filter(m=>!state.positions.some(p=>p.id===m.id)).map(m=>'#'+line.numbers[m.id]).join(' · ')||'—'}</small>
    {out&&!disabled&&<><label>{w[15]} · {out}<select value={incoming} onChange={e=>replace(e.target.value)}><option value="">—</option>{reserves.map(m=><option key={m.id} value={m.id}>#{line.numbers[m.id]} · {m.name}</option>)}</select></label>
      <div className="nt-inline"><button disabled={!incoming} onClick={()=>{if(!reserves.some(m=>m.id===incoming))return;swap({...line,assignment:{...line.assignment,[out]:incoming}});clear()}}>{w[16]}</button><button onClick={clear}>{w[17]}</button></div></>}
    <small>{w[12]}</small>
  </div>
}

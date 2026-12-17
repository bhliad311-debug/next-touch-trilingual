import { Setup, LiveSix, samples, words } from './match-lineup';
import { courtState, type Member, type Lineup } from '@/lib/next-touch/match-lineup';
import { useState } from 'react';
import { useLocale } from './locale-provider';
import { useAuth } from './auth-provider';

const copy = {
  he: ['משחק אימון','הדגמה בלבד עם כינויים ומספרים לדוגמה. יציאה מהמסך או רענון ימחקו את הנתונים.','שלנו','יריבה','הנקודה לזכות','הנחתה','חסימה','אייס','הנחת כדור','טעות הגשה','טעות אחרת','מבצע הפעולה','מספר או כינוי','אזור המגע בכדור','מאחורי קו הסיום','ללא אזור','רישום נקודה','ביטול נקודה אחרונה','מערכה חדשה','סיכום המשחק','נקודות אישיות','טעויות','מערכה','ללא שיוך','רשת','לסיים את המערכה ולהתחיל חדשה?','כניסה לחשבון לצורך הדגמה'],
  en: ['Practice match','Demo only. Use sample aliases and numbers. Leaving or reloading clears all data.','Us','Them','Point for','Spike','Block','Ace','Tip','Serve error','Other error','Action by','Number or alias','Contact zone','Behind end line','No zone','Record point','Undo last point','New set','Match totals','Player points','Errors','Set','Unassigned','Net','Finish this set and start another?','Sign in for the demo'],
  ru: ['Учебный матч','Демо. Используйте вымышленные имена и номера. При выходе или обновлении данные исчезнут.','Мы','Соперник','Очко','Атака','Блок','Эйс','Скидка','Ошибка подачи','Другая ошибка','Действие','Номер или псевдоним','Зона касания','За лицевой линией','Без зоны','Записать очко','Отменить очко','Новая партия','Итоги матча','Личные очки','Ошибки','Партия','Без игрока','Сетка','Завершить партию и начать новую?','Войдите для демонстрации'],
} as const;
type Side = 0 | 1;
type Rally = { set: number; winner: Side; actor: Side; player: string; hit: number; zone: number };
const sides = [0,1] as const;
const hits = [5,6,7,8,9,10] as const;
const other = (s: Side): Side => s === 0 ? 1 : 0;
export function MatchPreview() {
  const { user } = useAuth();
  const { locale } = useLocale();
  return user ? <Recorder key={user.id}/> : <p>{copy[locale][26]}</p>;
}
export function TeamPractice({members}:{members:Member[]}) {
  const {user}=useAuth();
  return user?<Recorder key={user.id} members={members} />:null;
}
function Recorder({members}:{members?:Member[]}) {
  const { locale } = useLocale();
  const t = copy[locale];
  const w=words[locale];
  const pool=members??samples;
  const warning=({he:'תרגול זמני בלבד. יציאה או רענון ימחקו את התוצאה. אין להזין פרטי קטינים.',en:'Temporary practice. Leaving or reloading clears scores. No minor data.',ru:'Тренировка без сохранения. При выходе данные исчезнут. Не вводите данные детей.'})[locale];
  const [line,setLine]=useState<Lineup|null>(null);
  const [editing,edit]=useState(!!members);
  const [timeouts,count]=useState<[number,number]>([0,0]);
  const [changes,subs]=useState<{previous:Lineup;at:number}[]>([]);
  const display=(id:string)=>line?'#'+line.numbers[id]+' · '+(pool.find(m=>m.id===id)?.name??''):id;
  const named=(side:Side,id:string)=>line&&side===0?display(id):id;
  const [events, update] = useState<Rally[]>([]);
  const [set, changeSet] = useState(1);
  const [winner, pick] = useState<Side | null>(null);
  const [hit, select] = useState(0);
  const [zone, aim] = useState(0);
  const [player, identify] = useState('');
  const [filter, setFilter] = useState(0);
  const [team, setTeam] = useState<Side>(0);
  const [view, setView] = useState(0);
  const ui = {
    he:['סיכום','קבוצות','שחקנים','הכול','הפרש נקודות במערכה','עדיין אין פעולות','נקודה ללא פירוט','ביטול','נקודות מטעות יריבה','הגשה הבאה','מערכות שהסתיימו'],
    ru:['Итог','Команды','Игроки','Все','Разница очков в партии','Нет действий','Без деталей','Отмена','Ошибки соперника','Следующая подача','Завершённые партии'],
    en:['Summary','Teams','Players','All','Set point differential','No actions yet','Point only','Cancel','Opponent errors','Next serve','Completed sets'],
  }[locale];
  const rows = filter ? events.filter(e=>e.set===filter) : events;
  const sets = Array.from({length:set},(_,i)=>i+1);
  const scores = sets.map(n=>sides.map(side=>events.filter(e=>e.set===n&&e.winner===side).length));
  const wins = sides.map(side=>scores.slice(0,-1).filter(score=>(score[side]??0)>(score[other(side)]??0)).length);
  const current = events.filter(e => e.set === set);
  const match=line?courtState(line,current):null;
  const lead = [0];
  for (const event of current) lead.push((lead.at(-1)??0)+(event.winner===0?1:-1));
  const peak = Math.max(1,...lead.map(Math.abs));
  const last = current.at(-1);
  const roster = [...new Set(rows.filter(e=>e.actor===team && e.player).map(e=>e.player))].map(name=>{
    const actions=rows.filter(e=>e.actor===team&&e.player===name);
    return {name,actions,points:actions.filter(e=>e.hit<9).length};
  }).sort((a,b)=>b.points-a.points);
  const actor = winner === null ? null : hit >= 9 ? other(winner) : winner;
  const serve = hit === 7 || hit === 9;

  const players = (side: Side) => [...new Set(events.filter(e => e.actor === side).map(e => e.player))];
  function clear() { pick(null); select(0); aim(0); identify(''); }
  function quick(side: Side) {
    update([...events,{set,winner:side,actor:side,hit:0,player:'',zone:0}]);
    clear();
  }
  function save() {
    if (winner === null || actor === null || !hit) return;
    update([...events, {set,winner,actor,hit,player:player.trim(),zone:serve ? 7 : zone}]);
    clear();
  }
  if(editing)return <section className="nt-match"><p>{members?warning:t[1]}</p>
    <Setup members={pool} previous={line} start={next=>{setLine(next);edit(false);clear();}}/>
    {(!members||line)&&<button onClick={()=>edit(false)}>{w[17]}</button>}
  </section>;
  return <section className="nt-match">
    <h2 className="text-xl font-bold">{t[0]} · {t[22]} {set}</h2>
    <p className="text-sm text-muted-foreground">{members?warning:t[1]}</p>
    {!events.length && !line && winner===null && <button data-lineup onClick={()=>edit(true)}>{w[11]} · {w[19]}</button>}
    {line && !current.length && !changes.length && winner===null && <button onClick={()=>edit(true)}>{w[18]}</button>}
    {match ? <p className="nt-service">{w[21]} · {match.server?display(match.server):t[3]}</p> : last && <p className="nt-service">{ui[9]} · {t[2+last.winner]}</p>}
    <div className="nt-score" role="group" aria-label={t[4]}>
      {sides.map(s => <button key={s} aria-label={t[4]+" "+t[2+s]+" · "+current.filter(e=>e.winner===s).length} aria-pressed={s===winner} onClick={()=>{clear();pick(s===winner?null:s)}}>
        {t[2+s]}<strong aria-live="polite" key={current.length}>{current.filter(e=>e.winner===s).length}</strong><span className="nt-plus" aria-hidden>＋</span>
      </button>)}
    </div>
    {winner === null ? <p className="text-center font-bold">{t[4]} ↑</p> : <>
      <div className="nt-inline"><button onClick={()=>quick(winner)}>{ui[6]} · {t[2+winner]}</button><button onClick={clear}>{ui[7]}</button></div>
      <div className="nt-hits">{hits.map(h=><button key={h} disabled={!!match&&(h===7||h===9)&&((h===7?winner:other(winner))===0)!==match.serving} aria-pressed={hit===h} onClick={()=>{if(line||((hit>=9)!==(h>=9))) identify('');select(h);aim(0)}}>{t[h]}</button>)}</div>
      {hit>0 && actor!==null && <>
        {actor===0 && match ? <div className="nt-setup">
          <p>{t[11]} · {t[2]}</p>
          <div className="nt-hits">{match.positions.map(({id,role,zone:z})=><button key={id} disabled={serve?match.server!==id:role==='L'||(hit===6&&![4,3,2].includes(z))} aria-pressed={id===player} onClick={()=>identify(player===id?'':id)}><bdi>{display(id)}</bdi></button>)}</div>
          <small>{w[22]}</small>
        </div> : <><label className="grid gap-1">{t[11]} · {t[2+actor]}
          <input className="rounded-xl border bg-background p-3" autoComplete="off" maxLength={22} dir="auto" placeholder={t[12]} value={player} onChange={e=>identify(e.target.value)}/>
        </label>
        <div className="flex flex-wrap gap-2">{players(actor).filter(Boolean).map(p=><button key={p} aria-pressed={p===player} onClick={()=>identify(p)}><bdi>{p}</bdi></button>)}</div></>}
        <p>{t[13]} · {serve?t[14]:zone||t[15]}</p>
        {!serve && <div className="nt-zones" dir="ltr"><span>{t[24]}</span>{[4,3,2,5,6,1].map(z=><button key={z} aria-pressed={zone===z} onClick={()=>aim(zone===z?0:z)}>{z}</button>)}</div>}
        <button className="nt-save" onClick={save}>{t[16]} · {t[2+winner]}</button>
      </>}
    </>}
    <div className="flex flex-wrap gap-2">
      <button disabled={!current.length} onClick={()=>{
        const rewind=changes.find(c=>c.at===current.length);
        if(rewind){setLine(rewind.previous);subs(changes.filter(c=>c.at<current.length))}
        update(events.slice(0,-1));clear()
      }}>{t[17]}</button>
      <button disabled={!current.length || winner!==null} onClick={()=>{if(window.confirm(t[25])) {changeSet(set+1);setFilter(0);count([0,0]);subs([]);if(line){setLine({...line,serveFirst:!line.serveFirst});edit(true)}}}}>{t[18]}</button>
    </div>
    {line && winner===null && <details className="nt-bench" open>
      <summary>{w[19]} · {w[2]} {changes.length}</summary>
      <LiveSix key={set+'-'+current.length+'-'+changes.length} line={line} members={pool} points={current} disabled={false} swap={next=>{subs([...changes,{previous:line,at:current.length}]);setLine(next)}}/>
      {changes.at(-1)?.at===current.length&&<button onClick={()=>{setLine(changes.at(-1)!.previous);subs(changes.slice(0,-1))}}>{w[17]} · {w[2]}</button>}
      <div className="nt-inline">{sides.map(side=><button key={side} disabled={timeouts[side]>=2} onClick={()=>count(side===0?[timeouts[0]+1,timeouts[1]]:[timeouts[0],timeouts[1]+1])}>{w[3]} · {t[2+side]} {timeouts[side]}/2</button>)}</div>
      {timeouts.some(Boolean)&&<div className="nt-inline">{sides.map(side=>timeouts[side]>0&&<button key={side} onClick={()=>count(side===0?[timeouts[0]-1,timeouts[1]]:[timeouts[0],timeouts[1]-1])}>{w[17]} · {w[3]} · {t[side+2]}</button>)}</div>}
    </details>}
    {last && <figure className="nt-lead">
      <figcaption>{ui[4]} · {t[2]} <bdi>{lead.at(-1)}</bdi></figcaption>
      <svg viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true" style={{direction:"ltr"}}>
        <path d="M0 32H300" stroke="currentColor" strokeDasharray="4 4" opacity=".35"/>
        <polyline fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinejoin="round"
          points={lead.map((v,i)=>[i*300/current.length,32-v*28/peak].join(',')).join(' ')}/>
      </svg>
    </figure>}
    <div className="nt-switch">{ui.slice(0,3).map((label,i)=><button key={i} aria-pressed={view===i} onClick={()=>setView(i)}>{label}</button>)}</div>
    {view===0 ? <div className="nt-summary">
      <h3>{t[19]}</h3>
      <div className="nt-inline"><b>{t[2]}</b><strong dir="ltr">{(locale==="he"?[...wins].reverse():wins).join(' – ')}</strong><b>{t[3]}</b></div>
      <small>{ui[10]}</small>
      <div className="nt-inline">{scores.map((pair,i)=><span key={i}>{t[22]} {i+1}<bdi dir="ltr">{(locale==="he"?[...pair].reverse():pair).join(' – ')}</bdi></span>)}</div>
    </div> : <>
      <div className="nt-inline">{[0,...sets].map(n=><button key={n} aria-pressed={filter===n} onClick={()=>setFilter(n)}>{n?t[22]+' '+n:ui[3]}</button>)}</div>
      {view===1 ? <div className="nt-compare">
        <div><b>{t[2]}</b><span>{t[0]}</span><b>{t[3]}</b></div>
        {[-1,...hits,0].map(h=>{
          const counts = sides.map(side=>rows.filter(e=>h===-1?e.winner===side:e.actor===side&&e.hit===h).length);
          return <div key={h}><b>{counts[0]}</b><span>{h===-1?t[19]:h===0?t[23]:t[h]}</span><b>{counts[1]}</b></div>
        })}
      </div> : <>
        <div className="nt-switch">{sides.map(side=><button key={side} aria-pressed={team===side} onClick={()=>setTeam(side)}>{t[2+side]}</button>)}</div>
        <small>{ui[8]} · {rows.filter(e=>e.winner===team&&e.hit>=9).length} · {t[23]} · {rows.filter(e=>e.winner===team&&e.hit<9&&!e.player).length}</small>
        {!roster.length && <p>{ui[5]}</p>}
        {roster.map(({name,actions,points})=><details key={name} className="nt-athlete">
          <summary><bdi>{named(team,name)}</bdi><b>{t[20]} {points}</b><small>{t[21]} {actions.length-points}</small>
            <span aria-hidden="true">{[5,6,7,8].map(h=><i key={h} style={{width:100*actions.filter(e=>e.hit===h).length/Math.max(1,roster[0]?.points??0)+'%'}}/>)}</span>
          </summary>
          {hits.map(h=>{
            const attempts=actions.filter(e=>e.hit===h);
            return attempts.length?<p key={h}>{t[h]} × {attempts.length} · {t[13]} {attempts.map(e=>e.zone===7?t[14]:e.zone||t[15]).join(', ')}</p>:null
          })}
        </details>)}
      </>}
    </>}
  </section>;
}

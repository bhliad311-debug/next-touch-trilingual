import {Face,club,RosterFilter} from './club';
import {MailPlus,UserRoundPlus} from 'lucide-react';
import {useRef,useState} from 'react';
import {directory,fullName,type Person} from '@/lib/next-touch/owner-directory';
import type {Locale} from '@/lib/next-touch/locales';
import {technicalName} from '@/lib/next-touch/team-label';

export function OwnerRoster({locale,rows,teams,save,invite}:{invite:(team:string,athlete:string)=>void;locale:Locale;rows:Person[];teams:{id:string;name:string}[];save:(team:string,name:string)=>Promise<void>}){
 const c=directory[locale],lock=useRef(false);
 const [team,set]=useState(teams.length===1?teams[0]!.id:'');
 const [first,f]=useState(''),[last,l]=useState(''),[search,q]=useState('');
 const [confirmed,confirm]=useState(false),[status,show]=useState<'busy'|'ok'|'error'|null>(null);
 const name=fullName(first,last),busy=status==='busy';
 const active=rows.filter(x=>x.active&&(!team||x.team_id===team));
 const duplicate=active.some(x=>x.name.trim().toLowerCase()===name?.toLowerCase());
 const reset=()=>{confirm(false);show(null)};
 const valid=!!name&&teams.some(x=>x.id===team)&&(!duplicate||confirmed);
 const copy={
 he:['כל הקבוצות','בחירת קבוצה','עדיין אין שחקנים בסגל הזה.','חיפוש לפי שם מלא','לא נמצאו תוצאות','אין קבוצות זמינות. יש ליצור קבוצה או לבדוק את השיוך.'],
 en:['All teams','Choose a team','This roster is empty.','Search by full name','No matches','No available teams. Create a team or check access.'],
 ru:['Все команды','Выберите команду','В составе пока нет игроков.','Поиск по имени и фамилии','Ничего не найдено','Нет доступных команд. Создайте команду или проверьте доступ.']
 }[locale];
 const [slice,choose]=useState(0), w=club[locale];
 const linked=active.filter(x=>x.user_id).length;
 const filtered=active.filter(x=>(slice===0 || (slice===1?!x.user_id:!!x.user_id)) && x.name.toLowerCase().includes(search.trim().toLowerCase()));
 if(!teams.length)return <p role="status">{copy[5]}</p>;
 return <section className="club-directory grid gap-3">
   <label>{c[4]}<select className="admin-select" value={team} disabled={busy} onChange={e=>{set(e.target.value);choose(0);q('');reset()}}>
     <option value="">{copy[0]}</option>{teams.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
   <details className="rounded-2xl border border-border p-4"><summary className="cursor-pointer font-bold"><UserRoundPlus size={18} aria-hidden/>{c[13]}</summary>
    <form className="mt-3 grid gap-3" onSubmit={async e=>{
      e.preventDefault(); if(!valid||!name||lock.current)return;
      lock.current=true;show('busy');
      try{await save(team,name);f('');l('');confirm(false);q('');choose(0);show('ok')}
      catch{show('error')}finally{lock.current=false}
    }}>
    <p className="text-sm">{c[10]}</p>{!team&&<p className="font-semibold">{copy[1]}</p>}
    <label>{c[2]}<input className="admin-select" required autoComplete="off" value={first} maxLength={80} disabled={busy} onChange={e=>{f(e.target.value);reset()}}/></label>
    <label>{c[3]}<input className="admin-select" required autoComplete="off" value={last} maxLength={80} disabled={busy} onChange={e=>{l(e.target.value);reset()}}/></label>
    {duplicate&&<label><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> {c[12]}</label>}
    <button className="min-h-11 rounded-xl bg-primary text-primary-foreground disabled:opacity-50" disabled={!valid||busy||status==='error'}>{busy?'…':c[5]}</button>
    {status==='ok'&&<p role="status">{c[6]}</p>}{status==='error'&&<p role="alert">{c[11]}</p>}
    </form></details>
   <label>{c[0]} · {active.length}<input placeholder={copy[3]} className="admin-select" type="search" value={search} onChange={e=>q(e.target.value)}/></label>
   {active.length>0 && <RosterFilter locale={locale} labels={[w.all,w.free+' · '+(active.length-linked),w.linked+' · '+linked]} value={slice} change={choose}/>}
   {!filtered.length&&<p role="status" className="rounded-2xl bg-muted/40 p-4 text-center text-sm">{active.length?copy[4]:copy[2]}</p>}
   {filtered.map(x=><article className="club-person" key={x.id}><Face name={x.name}/>
    <div className="min-w-0 break-words"><strong><bdi>{technicalName(x.name)?c[1]:x.name}</bdi></strong><small className="block">{teams.find(t=>t.id===x.team_id)?.name}</small></div>
    <span className="club-bound" data-bound={!!x.user_id}>{x.user_id?c[9]:c[8]}</span>
    {!x.user_id&&<button type="button" disabled={busy} onClick={()=>invite(x.team_id,x.id)}><MailPlus aria-hidden/>{w.prepare}</button>}</article>)}
 </section>
}

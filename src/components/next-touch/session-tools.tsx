import {LiveSession,type CourtSide} from './live-session';
import {useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {Link} from '@tanstack/react-router';
import {Button} from '@/components/ui/button';
import {useAuth} from './auth-provider';
import {useLocale} from './locale-provider';
import {SESSION_TOOLS_READY,rsvpCounts,planCanOpen,type RSVP,type SessionTools as Data} from '@/lib/next-touch/session-tools';
import {ASSIGNMENTS_BACKEND_READY} from '@/lib/next-touch/assignment-readiness';
import {readSessionTools,saveSessionRsvp,saveSessionPlan} from '@/lib/next-touch/session-tools.functions';
const words={
 he:{rsvp:'אישור הגעה',note:'תכנון הגעה בלבד, לא סימון נוכחות בפועל.',yes:'מגיעים',no:'לא מגיעים',maybe:'אולי',unanswered:'טרם ענו',closed:'אין אפשרות לשנות תשובה לאחר תחילת האימון או ביטולו.',plan:'תוכנית המגרש',none:'טרם שויכה תוכנית.',choose:'בחירת תוכנית שמורה',attach:'שיוך לאימון',remove:'הסרת שיוך',open:'פתיחת התוכנית',stale:'התוכנית או מועד האימון השתנו. יש לאשר מחדש את השיוך לפני התחלה.',assigned:'הקצאת אימון לשחקנים',staffOnly:'התוכנית לצוות בלבד; הקצאת התרגילים לשחקנים נעשית בנפרד.',error:'השמירה לא אושרה. יש לנסות שוב או לטעון מחדש.',retry:'ניסיון חוזר',reload:'טעינה מחדש',load:'טוען…',denied:'המידע אינו זמין.',empty:'אין משתתפים זכאים לתצוגה.',count:'משתתפים זכאים',saved:'נשמר',cancelled:'האימון בוטל'},
 en:{rsvp:'RSVP',note:'Planned attendance only, not actual attendance.',yes:'Coming',no:'Not coming',maybe:'Maybe',unanswered:'No reply',closed:'Replies close when practice starts or is cancelled.',plan:'Court plan',none:'No plan linked.',choose:'Choose saved plan',attach:'Link to practice',remove:'Unlink',open:'Open plan',stale:'The plan or event changed. Confirm the link again before starting.',assigned:'Assign workout to players',staffOnly:'Staff plan only; player exercise assignments are separate.',error:'Save not confirmed. Retry or reload.',retry:'Retry',reload:'Reload',load:'Loading…',denied:'Information unavailable.',empty:'No eligible participants to display.',count:'Eligible participants',saved:'Saved',cancelled:'Practice cancelled'},
 ru:{rsvp:'Участие в тренировке',note:'План участия, не фактическая посещаемость.',yes:'Приду',no:'Не приду',maybe:'Возможно',unanswered:'Нет ответа',closed:'Ответ нельзя изменить после начала или отмены тренировки.',plan:'План тренировки',none:'План ещё не привязан.',choose:'Выбрать сохранённый план',attach:'Привязать к тренировке',remove:'Отвязать',open:'Открыть план',stale:'План или время изменились. Подтвердите связь перед запуском.',assigned:'Назначить тренировку игрокам',staffOnly:'План для тренеров; упражнения игрокам назначаются отдельно.',error:'Сохранение не подтверждено. Повторите попытку или обновите данные.',retry:'Повторить',reload:'Обновить',load:'Загрузка…',denied:'Информация недоступна.',empty:'Нет участников с разрешённым доступом.',count:'Допущенные участники',saved:'Сохранено',cancelled:'Тренировка отменена'}
} as const;
type Task=({kind:'rsvp';athlete:string;response:RSVP;revision:number;operation:string}|{kind:'plan';plan:string|null;planRevision:number|null;revision:number;operation:string})&{eventStart:string;eventMinutes:number};
export function SessionTools({session,team,minutes,cancelled,side}:{session:string;team:string;minutes:number;cancelled:boolean;side?:CourtSide|undefined}){
 const {user}=useAuth();if(!SESSION_TOOLS_READY||!user)return null;
 return <Panel side={side} key={user.id+':'+session} user={user.id} session={session} team={team} minutes={minutes} cancelled={cancelled}/>;
}
function Panel({user,session,team,minutes,cancelled,side}:{user:string;session:string;team:string;minutes:number;cancelled:boolean;side?:CourtSide|undefined}){
 const {locale}=useLocale(),c=words[locale],load=useServerFn(readSessionTools),save=useServerFn(saveSessionRsvp),link=useServerFn(saveSessionPlan);
 const q=useQuery({queryKey:['session-tools',user,session],queryFn:()=>load({data:{session}}),retry:false,gcTime:0,refetchOnMount:'always',refetchInterval:15000});
 const [picked,setPicked]=useState(''),[pending,setPending]=useState<Task|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[saved,setSaved]=useState(false);
 const lock=useRef(false);
 if(q.isError)return <div role="alert"><p>{c.denied}</p><Button variant="outline" onClick={()=>void q.refetch()}>{c.reload}</Button></div>;
 if(q.isPending)return <p role="status">{c.load}</p>;
 const d=q.data,counts=rsvpCounts(d.rows),selected=d.plans.find(p=>p.id===picked&&p.minutes<=minutes),l=d.link;
 const run=async(task:Task)=>{if(lock.current)return;lock.current=true;setPending(task);setBusy(true);setError(false);setSaved(false);
 try{if(task.kind==='rsvp'){const {kind,...data}=task;await save({data:{...data,session}});}else{const {kind,...data}=task;await link({data:{...data,session}});}const refreshed=await q.refetch();if(refreshed.isError)throw Error('Refresh');setPending(null);setSaved(true);}catch{setError(true);}finally{lock.current=false;setBusy(false);}};
 const choose=(r:Data['rows'][number],response:RSVP)=>void run({kind:'rsvp',athlete:r.athlete,response,revision:r.revision,operation:crypto.randomUUID(),eventStart:d.eventStart,eventMinutes:d.eventMinutes});
 const attach=(plan:string|null,planRevision:number|null)=>void run({kind:'plan',plan,planRevision,revision:l?.revision??0,operation:crypto.randomUUID(),eventStart:d.eventStart,eventMinutes:d.eventMinutes});
 const locked=busy||!!pending;
 return <>{side&&side.sessionId===session&&d.staff&&!cancelled&&d.eventMinutes===minutes&&<LiveSession tools={d} side={side}/>}<div className="grid gap-4 rounded-2xl border border-border p-3">
 <section className="grid gap-2"><h5 className="font-semibold">{c.rsvp}</h5><p className="text-xs text-muted-foreground">{c.note}</p>
 {d.staff&&<><p className="text-xs">{c.count}: {d.rows.length}</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(['yes','no','maybe','unanswered'] as const).map(k=><div key={k} className="rounded-xl bg-muted p-2"><bdi className="block text-xl font-bold">{counts[k]}</bdi><small>{c[k]}</small></div>)}</div></>}
 {d.closed&&<p className="text-xs">{c.closed}</p>}{!d.rows.length&&<p>{c.empty}</p>}
 <ul className="grid gap-2">{d.rows.map(r=><li key={r.athlete} className="border-b border-border pb-2"><div className="flex flex-wrap justify-between gap-2"><b className="break-words">{r.name}</b><span>{c[r.response??'unanswered']}</span></div>{r.editable&&!d.closed&&!cancelled&&<div className="mt-2 grid grid-cols-3 gap-1">{(['yes','no','maybe'] as const).map(k=><Button key={k} type="button" className="min-h-11 whitespace-normal px-1" variant={r.response===k?'default':'outline'} aria-pressed={r.response===k} disabled={locked||r.response===k} onClick={()=>choose(r,k)}>{c[k]}</Button>)}</div>}</li>)}</ul>
 </section>
 {d.staff&&<section className="grid gap-2 border-t border-border pt-3"><h5 className="font-semibold">{c.plan}</h5><p className="text-xs">{c.staffOnly}</p><p>{l?.title??c.none}</p>{l?.planId&&!planCanOpen(l)&&<p role="status">{c.stale}</p>}
 {l?.planId&&planCanOpen(l)&&<Button asChild variant="outline"><Link to="/training" search={{mode:'court',session:l.planId}}>{c.open}</Link></Button>}
 {!cancelled&&!l?.started&&<><label className="grid gap-1 text-sm">{c.choose}<select className="admin-select min-h-11" value={picked} disabled={locked} onChange={e=>setPicked(e.target.value)}><option value="">—</option>{d.plans.filter(p=>p.minutes<=minutes).map(p=><option key={p.id} value={p.id}>{p.title} · {p.minutes}′</option>)}</select></label><div className="flex flex-wrap gap-2"><Button disabled={!selected||locked} onClick={()=>selected&&attach(selected.id,selected.revision)}>{c.attach}</Button>{l?.planId&&<Button variant="outline" disabled={locked} onClick={()=>attach(null,null)}>{c.remove}</Button>}</div></>}
 {!d.closed&&!cancelled&&ASSIGNMENTS_BACKEND_READY&&<Button asChild variant="outline"><Link to="/assignments" search={{ctx:'staff:'+team,session}}>{c.assigned}</Link></Button>}
 </section>}
 {saved&&<p role="status">{c.saved}</p>}{error&&pending&&<div role="alert" className="grid gap-2"><p>{c.error}</p><div className="flex gap-2"><Button disabled={busy} onClick={()=>void run(pending)}>{c.retry}</Button><Button variant="outline" disabled={busy} onClick={()=>{setPending(null);setError(false);void q.refetch();}}>{c.reload}</Button></div></div>}
 </div></>;
}

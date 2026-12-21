import {useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {Button} from '@/components/ui/button';
import {useLocale} from './locale-provider';
import {useAuth} from './auth-provider';
import {FamilyPerformanceProfile} from './performance-profile';
import {readMatchNotice,decideMatchNotice,readPersonalMatchStats} from '@/lib/next-touch/youth-match.functions';
import {YOUTH_MATCH_READY} from '@/lib/next-touch/youth-match';
const copy={
 he:{title:'ביצועי משחק אישיים',open:'פתיחת סטטיסטיקה',notice:'הרשאה נפרדת לנתוני משחק',read:'קראתי את הנוסח המלא',yes:'מתן הרשאה',no:'סירוב / משיכת הרשאה',current:'ההרשאה שלך',granted:'ניתנה',denied:'לא ניתנה',unknown:'טרם הוחלט',closed:'האפשרות עדיין סגורה או שאין הרשאה תקפה.',fail:'הפעולה לא אומתה. יש לבדוק את המצב לפני ניסיון נוסף.',retry:'בדיקה מחדש',landings:'יעדי התקפה מתועדים',coverage:'משחקים שהושלמו בלבד. נספרים רק ניסיונות שנרשמו בפועל. אזורי יעד מוצגים בנפרד מאזורי מגע.',total:'סה״כ נחיתות מתועדות'},
 en:{title:'Personal match performance',open:'Open statistics',notice:'Separate match-data permission',read:'I read the full notice',yes:'Grant permission',no:'Decline / withdraw permission',current:'Your decision',granted:'Granted',denied:'Not granted',unknown:'Not decided',closed:'Not yet available, or permission is not current.',fail:'The action was not confirmed. Check the status before retrying.',retry:'Check again',landings:'Recorded attack destinations',coverage:'Completed matches only. Only observed attempts count. Landing zones are separate from contact zones.',total:'Total recorded landings'},
 ru:{title:'Личная статистика матчей',open:'Открыть статистику',notice:'Отдельное разрешение на данные матчей',read:'Я прочитал(а) полный текст',yes:'Дать разрешение',no:'Отказать / отозвать разрешение',current:'Ваше решение',granted:'Дано',denied:'Не дано',unknown:'Нет решения',closed:'Пока недоступно или нет действующего разрешения.',fail:'Действие не подтверждено. Проверьте статус перед повтором.',retry:'Проверить снова',landings:'Записанные зоны попадания атак',coverage:'Только завершённые матчи и зарегистрированные попытки. Зоны попадания отдельно от зон контакта.',total:'Всего записанных попаданий'}
} as const;
export function MatchPermission({athlete}:{athlete:string}){
 const {user}=useAuth();return YOUTH_MATCH_READY&&user?<Permission key={user.id+athlete} athlete={athlete} user={user.id}/>:null;
}
function Permission({athlete,user}:{athlete:string;user:string}){
 const {locale}=useLocale(),c=copy[locale],load=useServerFn(readMatchNotice),save=useServerFn(decideMatchNotice),client=useQueryClient();
 const q=useQuery({queryKey:['match-permission',user,athlete,locale],queryFn:()=>load({data:{athlete,locale}}),retry:false,gcTime:0,refetchOnMount:'always',refetchInterval:15000});
 const [read,setRead]=useState(''),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),guard=useRef(false);
 const d=q.data,ack=d?locale+':'+d.version+':'+d.revision:'';
 async function act(grant:boolean){
  if(!d||guard.current||q.isError||q.isFetching||(grant&&(!d.accepting||read!==ack)))return;
  guard.current=true;setBusy(true);setFailed(false);
  try{await save({data:{athlete,locale,operation:crypto.randomUUID(),revision:d.revision,version:d.version,grant}});setRead('');}
  catch{setFailed(true);setRead('');}
  finally{await client.invalidateQueries();guard.current=false;setBusy(false);}
 }
 return <section className="grid gap-2 rounded-xl border border-border p-3"><h3 className="font-semibold">{c.notice}</h3>
 {q.isPending?<p role="status">…</p>:q.isError||!d?<><p>{c.closed}</p><Button variant="outline" onClick={()=>void q.refetch()}>{c.retry}</Button></>:<>
 <p>{c.current}: {d.decision===null?c.unknown:d.decision?c.granted:c.denied}</p><p className="whitespace-pre-wrap break-words text-sm">{d.text}</p>
 <label className="flex items-center gap-2"><input type="checkbox" checked={read===ack} onChange={e=>setRead(e.target.checked?ack:'')} disabled={busy||!d.accepting}/>{c.read}</label>
 <Button disabled={busy||q.isFetching||!d.accepting||read!==ack||d.decision===true} onClick={()=>void act(true)}>{c.yes}</Button>
 <Button variant="outline" disabled={busy||q.isFetching||d.decision===false} onClick={()=>void act(false)}>{c.no}</Button>
 </>}{failed&&<p role="alert">{c.fail}</p>}</section>;
}
export function PersonalMatchStats({athlete}:{athlete:string}){
 const {user}=useAuth();return YOUTH_MATCH_READY&&user?<Personal key={user.id+athlete} user={user.id} athlete={athlete}/>:null;
}
function Personal({athlete,user}:{athlete:string;user:string}){
 const {locale}=useLocale(),c=copy[locale];const [open,setOpen]=useState(false);
 return <section className="grid gap-2"><h3 className="font-semibold">{c.title}</h3><p className="text-sm text-muted-foreground">{c.coverage}</p>
 {open?<PersonalOpen athlete={athlete} user={user} close={()=>setOpen(false)}/>:<Button onClick={()=>setOpen(true)}>{c.open}</Button>}</section>;
}
function PersonalOpen({athlete,user,close}:{athlete:string;user:string;close:()=>void}){
 const {locale}=useLocale(),c=copy[locale],load=useServerFn(readPersonalMatchStats);
 const q=useQuery({queryKey:['personal-match-stats',user,athlete],queryFn:()=>load({data:{athlete}}),gcTime:0,retry:false,refetchOnMount:'always',refetchInterval:15000});
 if(q.isPending)return <p role="status">…</p>;
 if(q.isError||!q.data)return <><p role="status">{c.closed}</p><Button variant="outline" onClick={()=>void q.refetch()}>{c.retry}</Button></>;
 const d=q.data,total=d.landings.reduce((n,r)=>n+r.attempts,0);
 return <>
 <FamilyPerformanceProfile locale={locale} counts={d.counts} close={close}/>
 <section className="ntp"><h3>{c.landings}</h3><p>{c.total}: <bdi>{total}</bdi></p><div className="ntp-court" dir="ltr">{[1,6,5,2,3,4].map(z=>{const n=d.landings.find(r=>r.area===z)?.attempts??0;return <div className="rounded-lg border p-2 text-center" key={z} style={{backgroundColor:total&&n?'rgba(66,145,90,'+(0.15+0.6*n/total)+')':undefined}}><small>{z}</small><p><bdi>{n}/{total}</bdi></p><p>{total?Math.round(100*n/total)+'%':'—'}</p></div>})}</div></section></>;
}

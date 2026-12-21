import {useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useLocale} from './locale-provider';
import {JUMP_TESTS_READY,jumpHeight,jumpSeries,jumpToday,validJumpInput,type JumpInput,type JumpTest} from '@/lib/next-touch/jump-tests';
import {readJumpTests,saveJumpTest} from '@/lib/next-touch/jump-tests.functions';

const copy={
 he:{title:'מדידות קפיצה',description:'גובה נגיעה פחות גובה הגעה בעמידה, מאותו מבדק בלבד.',new:'מבדק חדש',date:'תאריך',reach:'גובה הגעה בעמידה (ס״מ)',approach:'נגיעות עם תנופה (ס״מ)',block:'נגיעות בחסימה (ס״מ)',shoe:'נעליים',bare:'יחף',method:'שיטת מדידה',publish:'הצגה לשחקן ולהורה המקושר',save:'שמירת מדידה',edit:'תיקון',reason:'סיבת תיקון',cancel:'ביטול',retry:'ניסיון חוזר',error:'השמירה לא אושרה. אפשר לנסות שוב או לקרוא את התוצאה מחדש.',empty:'אין מדידות שמורות.',load:'טוען מדידות…',denied:'המדידות לא זמינות כרגע.',best:'שיא במבדקים המוצגים',history:'היסטוריית מבדקים',limit:'עד 200 המבדקים האחרונים. השוואה רק באותה שיטה והנעלה.',hint:'אפשר להכניס עד 6 תוצאות, מופרדות ברווח.',pending:'בודק שמירה…',close:'קריאה מחדש',cm:'ס״מ'},
 en:{title:'Jump testing',description:'Touch height minus standing reach, measured in the same test.',new:'New test',date:'Date',reach:'Standing reach (cm)',approach:'Approach touches (cm)',block:'Block touches (cm)',shoe:'Shoes',bare:'Barefoot',method:'Measurement method',publish:'Share with player and linked guardian',save:'Save measurement',edit:'Correct',reason:'Correction reason',cancel:'Cancel',retry:'Retry',error:'Save not confirmed. Retry or read the result again.',empty:'No saved measurements.',load:'Loading measurements…',denied:'Measurements are unavailable.',best:'Best recorded here',history:'Test history',limit:'Up to 200 recent tests. Compare only the same method and footwear.',hint:'Up to 6 results separated by spaces.',pending:'Checking save…',close:'Read again',cm:'cm'},
 ru:{title:'Измерения прыжка',description:'Высота касания минус высота вытянутой руки стоя в одном тесте.',new:'Новый тест',date:'Дата',reach:'Высота руки стоя (см)',approach:'Касания с разбега (см)',block:'Касания на блоке (см)',shoe:'В обуви',bare:'Босиком',method:'Метод измерения',publish:'Показать игроку и связанному родителю',save:'Сохранить измерение',edit:'Исправить',reason:'Причина исправления',cancel:'Отмена',retry:'Повторить',error:'Сохранение не подтверждено. Повторите попытку или обновите данные.',empty:'Сохранённых измерений нет.',load:'Загрузка измерений…',denied:'Измерения недоступны.',best:'Лучший результат в списке',history:'История тестов',limit:'До 200 последних тестов. Сравнение только при одинаковом методе и обуви.',hint:'До 6 результатов через пробел.',pending:'Проверка сохранения…',close:'Обновить данные',cm:'см'}
} as const;
const numbers=(s:string)=>s.trim()?s.trim().split(/\s+/).map(x=>/^\d+$/.test(x)?Number(x):NaN):[];
export function JumpTestsPanel({athlete,user,staff}:{athlete:string;user:string;staff:boolean}){
 if(!JUMP_TESTS_READY)return null;
 return <Panel key={user+':'+athlete+':'+staff} athlete={athlete} user={user} staff={staff}/>;
}
function Panel({athlete,user,staff}:{athlete:string;user:string;staff:boolean}){
 const {locale,t}=useLocale(),c=copy[locale],read=useServerFn(readJumpTests);
 const q=useQuery({queryKey:['jump-tests',user,athlete],queryFn:()=>read({data:{athlete}}),gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:true});
 const [form,setForm]=useState<JumpTest|true|null>(null);
 if(q.isError)return <section role="alert"><p>{c.denied}</p><Button variant="outline" onClick={()=>void q.refetch()}>{c.retry}</Button></section>;
 if(q.isPending)return <p role="status">{c.load}</p>;
 const rows=q.data;
 return <section className="grid gap-4 rounded-2xl border border-border p-4"><header><h3 className="text-lg font-semibold">{c.title}</h3><p className="text-sm text-muted-foreground">{c.description}</p></header>
 {staff&&!form&&<Button onClick={()=>setForm(true)}>{c.new}</Button>}
 {staff&&form&&<Editor key={form===true?'new':form.id} athlete={athlete} row={form===true?undefined:form} done={async()=>{setForm(null);await q.refetch();}}/>}
 {!rows.length&&<p>{c.empty}</p>}
 <div className="grid gap-3">{(['approach','block'] as const).flatMap(kind=>[...jumpSeries(rows,kind)].map(([key,points])=>{const latest=points.at(-1)!;const [method,shoes]=key.split('|') as [JumpTest['method'],JumpTest['shoes']];return <article key={kind+key} className="rounded-xl bg-muted p-3"><p className="text-sm">{c[kind]} · {t(method)} · {shoes==='shoes'?c.shoe:c.bare}</p><bdi className="text-3xl font-bold tabular-nums">{latest.height} {c.cm}</bdi><p className="text-xs">{c.best}: {Math.max(...points.map(p=>p.height))} {c.cm} · {latest.date}</p><div className="mt-2 flex flex-wrap gap-1" dir="ltr">{points.slice(-12).map(p=><span key={p.id} className="rounded-md bg-background px-2 py-1 text-xs" title={p.date}>{p.height}</span>)}</div></article>}))}</div>
 <p className="text-xs text-muted-foreground">{c.limit}</p><details><summary>{c.history} · {rows.length}</summary><ul className="grid gap-3 pt-3">{rows.map(r=><li key={r.id} className="border-b border-border pb-2 text-sm"><bdi>{r.observed_on}</bdi> · {t(r.method)} · {r.shoes==='shoes'?c.shoe:c.bare}<p>{c.reach}: {r.reach}</p>{(['approach','block'] as const).map(k=>r[k].length>0&&<p key={k}>{c[k]}: <bdi>{r[k].join(' / ')} → {jumpHeight(r,k)} {c.cm}</bdi></p>)}{staff&&<><small>{r.published?'✓':'—'} {c.publish} · v{r.revision}</small><Button size="sm" variant="ghost" disabled={!!form} onClick={()=>setForm(r)}>{c.edit}</Button></>}</li>)}</ul></details>
 </section>;
}
function Editor({athlete,row,done}:{athlete:string;row:JumpTest|undefined;done:()=>Promise<void>}){
 const {locale,t}=useLocale(),c=copy[locale],save=useServerFn(saveJumpTest);
 const [id]=useState(()=>row?.id??crypto.randomUUID()),[date,D]=useState(row?.observed_on??jumpToday()),[reach,R]=useState(row?.reach.toString()??''),[approach,A]=useState(row?.approach.join(' ')??''),[block,B]=useState(row?.block.join(' ')??''),[shoes,S]=useState<JumpTest['shoes']>(row?.shoes??'shoes'),[method,M]=useState<JumpTest['method']>(row?.method??'wall'),[published,P]=useState(row?.published??false),[reason,H]=useState('');
 const [pending,Q]=useState<JumpInput|null>(null),[busy,U]=useState(false),[failed,F]=useState(false);const lock=useRef(false);
 const data:JumpInput={athlete,id,operation:id,revision:row?.revision??0,observed_on:date,reach:/^\d+$/.test(reach)?Number(reach):NaN,approach:numbers(approach),block:numbers(block),shoes,method,published,reason};
 const submit=async()=>{if(lock.current)return;const payload=pending??{...data,operation:crypto.randomUUID()};if(!validJumpInput(payload,jumpToday()))return;lock.current=true;Q(payload);U(true);F(false);try{await save({data:payload});await done();}catch{F(true);}finally{lock.current=false;U(false);}};
 return <div className="grid gap-3"><fieldset disabled={!!pending} className="grid gap-3"><label>{c.date}<Input type="date" max={jumpToday()} value={date} onChange={e=>D(e.target.value)}/></label><label>{c.reach}<Input inputMode="numeric" value={reach} onChange={e=>R(e.target.value)}/></label><label>{c.approach}<Input inputMode="text" dir="ltr" value={approach} onChange={e=>A(e.target.value)}/></label><label>{c.block}<Input inputMode="text" dir="ltr" value={block} onChange={e=>B(e.target.value)}/></label><small>{c.hint}</small><select aria-label={c.method} className="admin-select" value={method} onChange={e=>M(e.target.value as JumpTest['method'])}>{(['wall','vane','tape','other'] as const).map(x=><option key={x} value={x}>{t(x)}</option>)}</select><select aria-label={c.shoe} className="admin-select" value={shoes} onChange={e=>S(e.target.value as JumpTest['shoes'])}><option value="shoes">{c.shoe}</option><option value="barefoot">{c.bare}</option></select><label className="flex items-center gap-2"><input type="checkbox" checked={published} onChange={e=>P(e.target.checked)}/>{c.publish}</label>{row&&<label>{c.reason}<Input maxLength={500} value={reason} onChange={e=>H(e.target.value)}/></label>}</fieldset>
 {failed&&<p role="alert">{c.error}</p>}<div className="flex gap-2"><Button disabled={busy||(!pending&&!validJumpInput(data,jumpToday()))} onClick={()=>void submit()}>{busy?c.pending:pending?c.retry:c.save}</Button><Button variant="outline" disabled={busy} onClick={()=>void done()}>{pending?c.close:c.cancel}</Button></div></div>;
}

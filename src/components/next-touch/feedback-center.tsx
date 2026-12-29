import { arenaCopy } from './arena';
import {useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {Bug,RefreshCw,Inbox,MessageSquareText,ShieldCheck,Send} from 'lucide-react';
import type {z} from 'zod';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {useAuth} from './auth-provider';
import {useLocale} from './locale-provider';
import {listFeedback,readFeedback,reviewFeedback,submitFeedback} from '@/lib/next-touch/feedback.functions';
import {categories,priorities,statuses,reportInput,safePath,type Detail,type reviewInput} from '@/lib/next-touch/feedback-model';
import {feedbackCopy} from '@/lib/next-touch/feedback-locales';
const root=['feedback'];
export function FeedbackEntry({path}:{path:string}){const {user}=useAuth();return user?<ReportEntry key={user.id} path={path}/>:null;}
function ReportEntry({path}:{path:string}){
 const {user}=useAuth();const {locale}=useLocale();const w=feedbackCopy[locale];const client=useQueryClient();const list=useServerFn(listFeedback);const submit=useServerFn(submitFeedback);
 const [open,setOpen]=useState(false);const [mine,setMine]=useState(false);const [name,setName]=useState('');const [category,setCategory]=useState<typeof categories[number]>('bug');const [title,setTitle]=useState('');const [description,setDescription]=useState('');const [origin,setOrigin]=useState('/');const [busy,setBusy]=useState(false);const [result,setResult]=useState<'sent'|'failed'|null>(null);
 const lock=useRef(false);const request=useRef<z.infer<typeof reportInput>|null>(null);
 const badge=useQuery({queryKey:[...root,'badge',user?.id],enabled:!!user,queryFn:()=>list({data:{owner:false,offset:0,status:null,category:null,priority:null}}),gcTime:0,staleTime:60000,refetchInterval:60000,retry:false});
 const valid=reportInput.safeParse({id:'00000000-0000-4000-8000-000000000001',name,category,title,description,path:origin}).success;
 const frozen=busy||request.current!==null;
 async function send(){if(lock.current)return;if(!request.current)request.current=reportInput.parse({id:crypto.randomUUID(),name,category,title,description,path:origin});lock.current=true;setBusy(true);setResult(null);
  try{await submit({data:request.current});request.current=null;setTitle('');setDescription('');setResult('sent');await client.invalidateQueries({queryKey:root});}catch{setResult('failed');}finally{lock.current=false;setBusy(false);}
 }
 return <><button type="button" id="nt-feedback" className="guide-button nt-feedback-button" title={w.entry} aria-label={w.entry+(badge.data?.unread?' · '+w.unread:'')} onClick={()=>{if(!request.current)setOrigin(safePath(path));setOpen(true);if(badge.data?.unread)setMine(true);}}><Bug aria-hidden/><span>{w.entry}</span>{!!badge.data?.unread&&<i className="nt-feedback-dot" aria-hidden/>}</button>
 <Dialog open={open} onOpenChange={v=>{if(!lock.current)setOpen(v);}}><DialogContent className="nt-feedback-dialog" dir={locale==='he'?'rtl':'ltr'} lang={locale}>
  <DialogHeader><DialogTitle className="nt-report-head"><MessageSquareText aria-hidden/>{w.title}</DialogTitle><DialogDescription>{w.intro}</DialogDescription></DialogHeader>
  <div className="nt-report-tabs"><Button aria-pressed={!mine} variant={!mine?'default':'outline'} onClick={()=>setMine(false)}>{w.create}</Button><Button aria-pressed={mine} variant={mine?'default':'outline'} onClick={()=>setMine(true)}>{w.mine}{badge.data?.unread?' · '+badge.data.unread:''}</Button></div>
  <div className="nt-feedback-scroll">{mine?<FeedbackBoard/>:<form className="grid gap-3" onSubmit={e=>{e.preventDefault();if(valid||request.current)void send();}}>
   <p className="nt-report-note"><ShieldCheck aria-hidden/>{w.privacy}</p>
   <label className="grid gap-1 text-sm">{w.name}<Input required minLength={2} maxLength={100} autoComplete="name" disabled={frozen} value={name} onChange={e=>setName(e.target.value)}/></label>
   <label className="grid gap-1 text-sm">{w.category}<select className="admin-select" disabled={frozen} value={category} onChange={e=>setCategory(e.target.value as typeof category)}>{categories.map(k=><option value={k} key={k}>{w.categories[k]}</option>)}</select></label>
   <label className="grid gap-1 text-sm">{w.subject}<Input required minLength={3} maxLength={120} disabled={frozen} value={title} onChange={e=>setTitle(e.target.value)}/></label>
   <label className="grid gap-1 text-sm">{w.description}<textarea aria-label={w.description} className="admin-select min-h-28 resize-y" required minLength={10} maxLength={4000} disabled={frozen} value={description} onChange={e=>setDescription(e.target.value)}/><small className="text-muted-foreground">{description.length}/4000</small></label>
   <p className="text-xs text-muted-foreground">{w.page}: <bdi dir="ltr">{origin}</bdi></p><p className="text-xs text-muted-foreground">{w.note}</p>
   {result&&<p className="notice text-sm" role={result==='failed'?'alert':'status'}>{w[result]}</p>}
   <Button type="submit" className="min-h-11" disabled={busy||(!valid&&!request.current)}><Send aria-hidden/>{busy?w.sending:result==='failed'?w.retry:w.send}</Button>
  </form>}</div>
 </DialogContent></Dialog></>;
}
export function FeedbackBoard({owner=false}:{owner?:boolean}){
 const {user}=useAuth();const {locale}=useLocale();const w=feedbackCopy[locale];const list=useServerFn(listFeedback);
 const [selected,setSelected]=useState<string|null>(null);const [offset,setOffset]=useState(0);const [status,setStatus]=useState<typeof statuses[number]|''>('');const [category,setCategory]=useState<typeof categories[number]|''>('');const [priority,setPriority]=useState<typeof priorities[number]|''>('');
 const q=useQuery({queryKey:[...root,'list',user?.id,owner,offset,status,category,priority],enabled:!!user,queryFn:()=>list({data:{owner,offset,status:status||null,category:category||null,priority:priority||null}}),gcTime:0,retry:false,refetchInterval:30000});
 if(selected)return <ReportCase id={selected} owner={owner} back={()=>setSelected(null)}/>;
 return <section className="nt-reports grid min-w-0 gap-3" aria-label={owner?w.manage:w.mine}>
  <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{owner?w.manage:w.mine}</h3><Button variant="ghost" size="icon" aria-label={w.refresh} onClick={()=>void q.refetch()}><RefreshCw/></Button></div>
  <div className="nt-report-filters">
   <label className="grid gap-1 text-sm">{w.status}<select className="admin-select" value={status} onChange={e=>{setStatus(e.target.value as typeof status);setOffset(0);}}><option value="">{w.all}</option>{statuses.map(k=><option value={k} key={k}>{w.statuses[k]}</option>)}</select></label>
   <label className="grid gap-1 text-sm">{w.category}<select className="admin-select" value={category} onChange={e=>{setCategory(e.target.value as typeof category);setOffset(0);}}><option value="">{w.all}</option>{categories.map(k=><option value={k} key={k}>{w.categories[k]}</option>)}</select></label>
   {owner&&<label className="grid gap-1 text-sm">{w.priority}<select className="admin-select" value={priority} onChange={e=>{setPriority(e.target.value as typeof priority);setOffset(0);}}><option value="">{w.all}</option>{priorities.map(k=><option value={k} key={k}>{w.priorities[k]}</option>)}</select></label>}
  </div>
  {q.isPending?<p role="status">{w.loading}</p>:q.isError?<div role="alert" className="notice grid gap-2"><p>{w.unavailable}</p><Button onClick={()=>void q.refetch()}>{w.retry}</Button></div>:<>
   <p className="nt-report-count" role="status">{arenaCopy[locale].matches}<bdi>{q.data.total}</bdi></p>{!q.data.items.length?<p className="nt-report-empty"><Inbox aria-hidden/>{w.empty}</p>:q.data.items.map(r=><button type="button" data-unread={r.unread} className="nt-feedback-card text-start" key={r.id} onClick={()=>setSelected(r.id)}><span className="flex flex-wrap items-center gap-2 text-xs"><span className="nt-feedback-pill" data-state={r.status}>{w.statuses[r.status]}</span>{owner&&<span data-priority={r.priority}>{w.priorities[r.priority]}</span>}{r.unread&&<strong>{w.unread}</strong>}</span><strong className="break-words">{r.title}</strong><span className="text-xs text-muted-foreground">{owner&&r.reporter_name+' · '}{w.categories[r.category]} · {new Date(r.created_at).toLocaleDateString(locale)}</span></button>)}
   {(offset>0||q.data.total>30)&&<div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-30))}>{w.previous}</Button><Button variant="outline" disabled={offset+30>=q.data.total} onClick={()=>setOffset(n=>n+30)}>{w.next}</Button></div>}
  </>}
 </section>;
}
function ReportCase({id,owner,back}:{id:string;owner:boolean;back:()=>void}){
 const {user}=useAuth();const {locale}=useLocale();const w=feedbackCopy[locale];const read=useServerFn(readFeedback);const client=useQueryClient();
 const q=useQuery({queryKey:[...root,'detail',user?.id,id],enabled:!!user,queryFn:async()=>{const value=await read({data:{id}});void client.invalidateQueries({queryKey:[...root,'badge']});void client.invalidateQueries({queryKey:[...root,'list']});return value;},gcTime:0,retry:false});
 return <section className="nt-report-detail grid min-w-0 gap-3"><Button variant="ghost" className="justify-self-start" onClick={back}>{w.back}</Button>
 {q.isPending?<p role="status">{w.loading}</p>:q.isError?<div role="alert"><p>{w.unavailable}</p><Button onClick={()=>void q.refetch()}>{w.retry}</Button></div>:<>
  <div className="nt-feedback-card"><div className="flex flex-wrap gap-2 text-xs"><span className="nt-feedback-pill" data-state={q.data.report.status}>{w.statuses[q.data.report.status]}</span><span>{w.priority}: {w.priorities[q.data.report.priority]}</span></div><h3 className="break-words text-lg font-semibold">{q.data.report.title}</h3><p className="text-xs text-muted-foreground">{q.data.report.reporter_name} · {w.categories[q.data.report.category]}</p><p className="whitespace-pre-wrap break-words text-sm">{q.data.report.description}</p><p className="text-xs text-muted-foreground">{w.page}: <bdi dir="ltr">{q.data.report.page_path}</bdi></p></div>
  <h4 className="font-semibold">{w.replies}</h4>{!q.data.replies.length?<p className="text-sm text-muted-foreground">{w.noReplies}</p>:q.data.replies.map(r=><article key={r.id} className="nt-feedback-card"><p className="whitespace-pre-wrap break-words text-sm">{r.body}</p><time className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString(locale)}</time></article>)}
  {owner&&<ReportReview key={q.data.report.id+':'+q.data.report.revision} detail={q.data} refresh={async()=>{await q.refetch();await client.invalidateQueries({queryKey:root});}}/>}<p className="text-xs text-muted-foreground">{w.note}</p>
 </>}
 </section>;
}
function ReportReview({detail,refresh}:{detail:Detail;refresh:()=>Promise<unknown>}){
 const {locale}=useLocale();const w=feedbackCopy[locale];const review=useServerFn(reviewFeedback);const [status,setStatus]=useState(detail.report.status);const [priority,setPriority]=useState(detail.report.priority);const [reply,setReply]=useState('');const [busy,setBusy]=useState(false);const [failed,setFailed]=useState(false);const lock=useRef(false);const request=useRef<z.infer<typeof reviewInput>|null>(null);const frozen=busy||request.current!==null;
 async function save(){if(lock.current)return;lock.current=true;setBusy(true);setFailed(false);request.current??={id:detail.report.id,operation:crypto.randomUUID(),revision:detail.report.revision,status,priority,reply};try{await review({data:request.current});request.current=null;await refresh();}catch{setFailed(true);}finally{lock.current=false;setBusy(false);}}
 return <form className="nt-feedback-card" onSubmit={e=>{e.preventDefault();void save();}}><div className="nt-report-filters">
  <label className="grid gap-1 text-sm">{w.status}<select className="admin-select" disabled={frozen} value={status} onChange={e=>setStatus(e.target.value as typeof status)}>{statuses.map(k=><option key={k} value={k}>{w.statuses[k]}</option>)}</select></label>
  <label className="grid gap-1 text-sm">{w.priority}<select className="admin-select" disabled={frozen} value={priority} onChange={e=>setPriority(e.target.value as typeof priority)}>{priorities.map(k=><option key={k} value={k}>{w.priorities[k]}</option>)}</select></label></div>
  <label className="grid gap-1 text-sm">{w.reply}<textarea aria-label={w.reply} className="admin-select min-h-28" maxLength={2000} disabled={frozen} value={reply} onChange={e=>setReply(e.target.value)}/><small className="text-muted-foreground">{w.replyHint}</small></label>
  {failed&&<p role="alert" className="text-sm">{w.failed}</p>}<div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy||(!reply.trim()&&status===detail.report.status&&priority===detail.report.priority)}>{busy?w.sending:failed?w.retry:w.save}</Button>{failed&&<Button type="button" disabled={busy} variant="outline" onClick={()=>{request.current=null;setFailed(false);void refresh();}}>{w.refresh}</Button>}</div>
 </form>;
}

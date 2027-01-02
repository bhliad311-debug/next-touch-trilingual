import { AcademyAssistant } from "./academy-assistant";
import { studyPlan } from "@/lib/next-touch/academy-assistant";
import { ReceiveCourt } from "./receive-court";
import { OpenCourt } from "./open-court";
import { SubjectIcon, arenaCopy, FlightArt } from './arena';
import { weeklyKnowledge } from '@/lib/next-touch/weekly-knowledge';
import { useWeek } from './week-clock';
import { BeginnerPath, PathAction } from './academy-path';
import { academyPath, choiceOrder } from '@/lib/next-touch/academy-path';
import { AcademyDraftImport } from './academy-draft-import';
import { LessonIllustration } from './lesson-illustration';
import { RotationIllustration } from './rotation-illustration';
import { DecisionGame } from './decision-game';
import {AcademyJourney} from "./academy-journey";
import {RoleTrack} from './role-track';
import { RallyLab } from './rally-lab';
import { CourtChallenge } from './court-round';
import { ReadCourt } from './read-court';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Bookmark, BookmarkCheck, ChevronLeft, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { ExerciseDiagram } from './exercise-diagram';
import { getLearn, toggleBookmark, completeLesson, reviewLearn, saveLearnVersion, savePlaylist, deletePlaylist } from '@/lib/next-touch/learn.functions';
import { learnState, visibleFor, safeLink, learnTextsSchema, linkSchema, type LocaleLesson, type LearnLink } from '@/lib/next-touch/learn-model';
import { diagramSchema, type Diagram } from '@/lib/next-touch/exercise-model';
import { ReviewQueue } from './review-queue';
import { buildQueue, pickVersion } from '@/lib/next-touch/review-queue';
import { formatGaps, nextLesson, percent } from '@/lib/next-touch/learn-model';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { z } from 'zod';

type Data=Awaited<ReturnType<typeof getLearn>>;type Version=Data['versions'][number];type Item=Data['items'][number];
export function useLearn(){const {user}=useAuth();const load=useServerFn(getLearn);return useQuery({queryKey:['learn',user?.id],queryFn:()=>load(),enabled:!!user});}
function useAct(){const client=useQueryClient();const {user}=useAuth();const [busy,setBusy]=useState(false);const [error,setError]=useState<string|null>(null);return {busy,error,run:async(fn:()=>Promise<unknown>)=>{if(busy)return false;setBusy(true);setError(null);try{await fn();await client.invalidateQueries({queryKey:['learn',user?.id]});return true;}catch(e){setError(e instanceof Error?e.message:'x');return false;}finally{setBusy(false);}}};}
const stateKey={draft:'lDraft',approved:'lApproved',missing:'lMissing',changes_requested:'lChanges',rejected:'lRejected'} as const;
type Row={item:Item;version:Version;text:LocaleLesson|undefined;state:keyof typeof stateKey};
/** Learners get the newest version approved in their locale; authors get the newest version (drafts labelled). */
function rows(d:Data,locale:string):Row[]{return d.items.flatMap(item=>{const own=d.versions.filter(v=>v.item_id===item.id);const pick=pickVersion(own,locale,d.reviews,d.author);if(!pick)return [];const texts=pick.texts as Record<string,LocaleLesson>;const state=learnState(pick.id,locale,!!texts[locale],d.reviews);if(!visibleFor(d.author,state))return [];return [{item,version:pick,text:texts[locale]??texts['en']??texts['he'],state}];});}

export function academySummary(data:Data,locale:string,week:string){
 const path=academyPath(rows(data,locale),data.progress);
 const goal=weeklyKnowledge(path.steps,data.progress,week);
 const suggestion=path.next??goal.missed??(!goal.done?goal.next:undefined);
 return {path,goal,suggestion};
}

export function TodayAcademy() {
 const {locale}=useLocale();
 const {data,isError}=useLearn();
 const week=useWeek();
 const navigate=useNavigate();
 if(isError||!data?.approved||data.author)return null;
 const {path,goal,suggestion}=academySummary(data,locale,week);
 const open=(lesson:string)=>void navigate({to:'/training',search:{mode:'learn',lesson}});
 const w={
  he:{goal:'יעד ידע שבועי',done:'יעד הידע הושלם',review:'לחזרה',quiz:'חידונים שונים השבוע'},
  en:{goal:'Weekly knowledge goal',done:'Knowledge goal reached',review:'Review',quiz:'Different quizzes this week'},
  ru:{goal:'Цель недели по теории',done:'Цель по теории достигнута',review:'Повторить',quiz:'Разные тесты за неделю'}
 }[locale];
 if(!goal.target)return <BeginnerPath compact path={path} open={open}/>;
 return <section data-testid="academy-today" className="my-4 grid min-w-0 gap-3 rounded-3xl border bg-card p-4">
   <h2 className="text-lg font-bold">{goal.done?'✓ '+w.done:w.goal}</h2>
   <div className="flex justify-between gap-2 text-sm"><span>{w.quiz}</span><bdi dir="ltr">{Math.min(goal.count,goal.target)} / {goal.target}</bdi></div>
   {suggestion&&<button type="button" className="min-h-12 break-words rounded-xl bg-primary p-3 font-bold text-primary-foreground" data-testid="academy-next" onClick={()=>open(suggestion.item.slug)}>{suggestion.text?.title}</button>}
   {goal.missed&&goal.missed!==suggestion&&<button type="button" className="min-h-11 text-start text-sm underline" onClick={()=>goal.missed&&open(goal.missed.item.slug)}>{w.review} · {goal.missed.text?.title}</button>}
 </section>;
}

export function LearnWorkspace({lessonSlug:open,setOpen}:{lessonSlug?:string|undefined;setOpen:(slug:string|null)=>void}){const {t,locale}=useLocale();const {user}=useAuth();const q=useLearn();const week=useWeek();const [query,setQuery]=useState('');const [onlyMarks,setOnlyMarks]=useState(false);
 if(!user)return <p className="notice">{t('noProgressAccess')} <Button variant="link" asChild><Link to="/auth">{t('signIn')}</Link></Button></p>;if(q.isPending)return <p>{t('loading')}</p>;if(q.isError||!q.data)return <div role="alert"><p>{t('learnFailed')}</p><Button variant="outline" onClick={()=>void q.refetch()}>{t('retryCourt')}</Button></div>;const d=q.data;if(!d.approved)return <p className="notice">{t('noProgressAccess')}</p>;
 const all=rows(d,locale);
 const plan=studyPlan(d,user.id,locale,all,week);
 const path=academyPath(all,d.progress);
 const queue=(d.author||d.scopes.length>0)?buildQueue('learn',d.items.map(i=>({id:i.id,slug:i.slug,topic:i.topic,versions:d.versions.filter(v=>v.item_id===i.id)})),d.reviews):[];
 const current=all.find(r=>r.item.slug===open);
 if(current)return <Lesson key={JSON.stringify([user.id,current.version.id,locale])} d={d} row={current} path={path} back={()=>setOpen(null)} openSlug={setOpen}/>;
 const qq=query.trim().toLocaleLowerCase();const list=all.filter(r=>(!onlyMarks||d.bookmarks.includes(r.item.id))&&(!qq||[r.text?.title,r.text?.summary].join(' ').toLocaleLowerCase().includes(qq)));
 const group=(kind:string,label:TranslationKey)=>{const g=list.filter(r=>r.item.kind===kind);return g.length?<section className="nt-lessons grid gap-2"><h3 className="font-semibold">{t(label)}</h3>{g.map(r=>{const done=d.progress.some(p=>p.version_id===r.version.id);return <article key={r.item.id} data-done={done}><SubjectIcon slug={r.item.slug} kind={kind==='path'?'path':kind==='physiology'?'physiology':'lesson'}/><div className="min-w-0"><h4 className="font-semibold break-words">{r.text?.title}</h4><p className="text-xs text-muted-foreground">{t(stateKey[r.state])} · {t('lessonVersion')} {r.version.version}{done?` · ✓ ${t('completed')}`:''}</p></div><Button variant="outline" size="sm" aria-label={arenaCopy[locale].open+" · "+(r.text?.title??r.item.slug)} onClick={()=>setOpen(r.item.slug)}>{arenaCopy[locale].open}</Button></article>;})}</section>:null;};
 return <div className="nt-study grid gap-5"><AcademyJourney key={JSON.stringify([user.id,locale])} locale={locale} steps={path.steps} open={setOpen}/>{plan&&<AcademyAssistant key={JSON.stringify([user.id,locale,week])} plan={plan} locale={locale} open={setOpen}/>}<button className="nt-collection" onClick={()=>{const node=document.getElementById("nt-lesson-search");node?.focus({preventScroll:true});node?.scrollIntoView({block:'start'})}}><div><strong>{arenaCopy[locale].jump}</strong><p>{t('learnLessons')} · {all.length}</p></div><FlightArt/></button>{d.canCreate&&<AcademyDraftImport key={user.id} reviews={queue} existing={d.items.map(i=>i.slug)}/>}<BeginnerPath path={path} open={setOpen}/><OpenCourt key={"gap:"+user.id} locale={locale}/><ReceiveCourt key={"receive:"+user.id} locale={locale}/><DecisionGame key={"decisions:"+user.id}/><section aria-label={{he:"תרגול אינטראקטיבי",en:"Interactive practice",ru:"Интерактивная практика"}[locale]}><h2 className="text-xl font-bold">{{he:"לומדים דרך משחק",en:"Learn by playing",ru:"Учимся играя"}[locale]}</h2><p className="text-sm text-muted-foreground">{{he:"מהלך בשלוש נגיעות ושני אתגרים לתרגול סבבים וקריאת המגרש.",en:"Explore three touches, then practise rotations and reading the court.",ru:"Разберите три касания и потренируйтесь в переходах и чтении площадки."}[locale]}</p><RoleTrack key={"roles:"+user.id}/><RallyLab key={user.id}/><CourtChallenge/><ReadCourt/></section><p className="text-sm text-muted-foreground">{t(d.author?'existingDrafts':'learnHint')}</p><div id="nt-lesson-search" tabIndex={-1} className="nt-shelf-filter"><label className="grid min-w-0 flex-1 gap-1 text-sm">{t('learnSearch')}<Input aria-label={t('learnSearch')} value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyMarks} onChange={e=>setOnlyMarks(e.target.checked)}/>{t('learnBookmarks')}</label>
   {(onlyMarks||query.trim())&&<div className="nt-shelf-options"><span role="status">{list.length ? arenaCopy[locale].results+' · '+list.length : arenaCopy[locale].none}</span><Button variant="outline" onClick={()=>{setQuery('');setOnlyMarks(false)}}>{arenaCopy[locale].reset}</Button></div>}</div>
  {!all.length&&<p className="notice">{t('noLessonsVisible')}</p>}{!d.author&&all.length>0&&!path.next&&(()=>{const n=nextLesson(all,d.progress);return n?<Button size="lg" className="min-w-0 whitespace-normal justify-self-start" onClick={()=>setOpen(n.item.slug)}>{t('lqContinue')}: {n.text?.title}</Button>:path.total?null:<p className="text-sm text-primary">{t('lqAllDone')}</p>;})()}{group('path','learnPaths')}{group('lesson','learnLessons')}{group('physiology','learnPhysiology')}<Playlists d={d} rows={all} open={setOpen}/>{(d.author||d.scopes.length>0)&&<ReviewQueue rows={queue} scopes={d.scopes} userId={d.userId} textOf={(id,l)=>(d.versions.find(v=>v.id===id)?.texts as Record<string,unknown>|undefined)?.[l]} gapsOf={r=>r.state==='missing'?[]:formatGaps((d.versions.find(v=>v.id===r.versionId)?.texts as Record<string,LocaleLesson>|undefined)?.[r.locale])} openLesson={setOpen}/>}{d.canCreate&&<Author d={d}/>}</div>;}

function Lesson({d,row,path,back,openSlug}:{path:ReturnType<typeof academyPath<Row>>;d:Data;row:Row;back:()=>void;openSlug:(s:string)=>void}){const {t,locale}=useLocale();const bm=useServerFn(toggleBookmark);const done=useServerFn(completeLesson);const act=useAct();const x=row.text;const quiz=x?.quiz??[];const [answers,setAnswers]=useState<(number|null)[]>(()=>quiz.map(()=>null));const [result,setResult]=useState<{correct:number;total:number;results:boolean[]|null;key:number[]|null}|null>(null);const [preview,setPreview]=useState(false);const staffView=(d.author||d.reviewLocales.length>0)&&!preview;const marked=d.bookmarks.includes(row.item.id);const progress=d.progress.find(p=>p.version_id===row.version.id);
 const inPath=path.steps.some(s=>s.row.version.id===row.version.id);
 const [choices]=useState(()=>quiz.map(q=>inPath?choiceOrder(q.o.length):q.o.map((_,i)=>i)));
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
   heading.current?.focus({preventScroll:true});
   heading.current?.scrollIntoView?.({block:'start'});
 },[]);
 const retry=()=>{setResult(null);setAnswers(quiz.map(()=>null));};
 const parsedDiagram=diagramSchema.safeParse(row.version.diagram);const links=z.array(linkSchema).safeParse(row.version.links);const translated=!!(row.version.texts as Record<string,unknown>)[locale];
 return <article className="nt-reading grid gap-5"><Button variant="ghost" className="justify-self-start" onClick={back}><ChevronLeft/>{t('backLearn')}</Button><div>{(d.author||d.reviewLocales.length>0)&&<Button variant="outline" size="sm" className="mb-2" aria-pressed={preview} onClick={()=>setPreview(!preview)}>{t(preview?'rqPreviewOff':'rqPreview')}</Button>}{preview&&row.state!=='approved'&&<p className="notice text-sm">{t('rqPreviewOn')}</p>}{!preview&&<p className="text-xs text-primary">{t(stateKey[row.state])} · {t('lessonVersion')} {row.version.version}</p>}<h2 ref={heading} tabIndex={-1} className="mt-1 scroll-mt-40 text-2xl font-semibold break-words">{x?.title}</h2>{!translated&&<p className="notice">{t('lMissing')}</p>}<p className="mt-2">{x?.summary}</p>{row.item.kind==='physiology'&&<p className="mt-2 notice">{t('notGeneralAdvice')}</p>}</div>
  <Button variant="outline" className="justify-self-start" disabled={act.busy} onClick={()=>void act.run(()=>bm({data:{itemId:row.item.id,on:!marked}}))}>{marked?<BookmarkCheck/>:<Bookmark/>}{t(marked?'unbookmark':'bookmark')}</Button>
  {x?.sections?.map((s,i)=><section key={i}><h3 className="font-semibold">{s.h}</h3><p className="whitespace-pre-wrap break-words">{s.b}</p></section>)}
  {parsedDiagram.success&&<ExerciseDiagram diagram={parsedDiagram.data as Diagram}/>}
  {row.item.slug==='rotation_basics'&&<RotationIllustration/>}
  {row.item.slug==='serve_receive'&&<LessonIllustration kind='receive'/>}
  {row.item.slug==='attack_foundations'&&<LessonIllustration kind='attack'/>}
  {row.item.slug==='rotation_basics'&&<section aria-label={{he:'תרגול רוטציה',en:'Rotation practice',ru:'Практика перехода'}[locale]}><CourtChallenge/></section>}
  {row.item.slug==='attack_foundations'&&<section aria-label={{he:'תרגול בחירת יעד',en:'Target practice',ru:'Практика выбора цели'}[locale]}><ReadCourt/></section>}
  {!!x?.steps?.length&&<section><h3 className="font-semibold">{t('steps')}</h3><ol className="list-decimal ps-5">{x.steps.map((s,i)=><li key={i}>{s}</li>)}</ol></section>}
  {!!x?.errors?.length&&<section><h3 className="font-semibold">{t('commonErrors')}</h3><ul className="list-disc ps-5">{x.errors.map((s,i)=><li key={i}>{s}</li>)}</ul></section>}
  {!!x?.checks?.length&&<section><h3 className="font-semibold">{t('selfCheck')}</h3><ul className="list-disc ps-5">{x.checks.map((s,i)=><li key={i}>{s}</li>)}</ul></section>}
  {x?.easier&&<section><h3 className="font-semibold">{t('easierPractice')}</h3><p>{x.easier}</p></section>}
  {row.version.related_exercise_ids.length>0&&<section><h3 className="font-semibold">{t('relatedDrills')}</h3><ul className="list-disc ps-5">{row.version.related_exercise_ids.map(id=>{const tt=d.exerciseTitles[id];return <li key={id}>{tt?(tt[locale]??tt['en']):'—'}{tt&&<Button variant="link" size="sm" asChild><Link to="/training" search={{mode:'library'}}>{t('library')}</Link></Button>}</li>;})}</ul></section>}
  <section className="grid gap-2"><h3 className="font-semibold">{t('demoLinks')}</h3><p className="text-xs text-muted-foreground">{t('demoNote')}</p>{links.success&&links.data.length?links.data.map((l:LearnLink)=>{const href=safeLink(l.url);return href?<a key={l.url} href={href} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="grid gap-1 border border-border p-3 hover:bg-muted"><span className="flex items-center gap-2 font-semibold break-words"><ExternalLink size={16}/>{l.publisher} · {l.title}</span><span className="text-sm text-muted-foreground">{l.describes}</span><span className="text-xs text-muted-foreground">{t('verifiedOn')} {l.verified_on}</span></a>:null;}):<p className="text-sm">{t('noDemo')}</p>}</section>
  {quiz.length>0&&<section className="grid gap-3 border-t border-border pt-4"><h3 className="font-semibold">{t('quiz')}</h3>{quiz.map((qq,i)=><fieldset key={i} className="grid gap-1"><legend className="font-medium">{i+1}. {qq.q}</legend>{choices[i]?.map(j=><label key={j} className="flex min-h-12 items-center gap-3 rounded-xl border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10"><input type="radio" className="size-4 shrink-0 accent-primary" name={`q${i}`} disabled={act.busy||!!result} checked={answers[i]===j} onChange={()=>setAnswers(a=>a.map((v,n)=>n===i?j:v))}/>{qq.o[j]}</label>)}{result?.results&&<p role="status" className={`text-sm ${result.results[i]?'text-primary':'auth-error'}`}>{result.results[i]?t('lqCorrect'):`${t('lqWrong')}: ${qq.o[result.key?.[i]??-1]??'—'}`}</p>}</fieldset>)}</section>}
  <div className="grid gap-2"><p className="text-xs text-muted-foreground">{t('completionNote')}</p>{progress&&!result&&<p className="text-sm text-primary">✓ {t('completed')} · {t('quizResult')}: {progress.quiz_correct}/{progress.quiz_total}</p>}{result&&<p role="status" className="text-sm">{t('quizResult')}: <bdi dir="ltr">{result.correct}/{result.total}{percent(result.correct,result.total)!==null?` (${percent(result.correct,result.total)}%)`:''}</bdi></p>}
  {result&&result.correct<result.total&&<Button variant="outline" data-testid="academy-retry" className="justify-self-start" disabled={act.busy} onClick={retry}>{t('lqRetry')}</Button>}
  {!result&&<Button className="justify-self-start" disabled={act.busy||answers.some(a=>a===null)} onClick={()=>void act.run(async()=>setResult(await done({data:{versionId:row.version.id,locale,answers:answers.map(a=>a??0)}})))}>{t('completeLesson')}</Button>}
  {result&&!act.busy&&progress&&inPath&&
    <PathAction path={path.finished&&path.revisit?.version.id===row.version.id?{...path,revisit:undefined}:path} open={openSlug} back={back}/>}
  {answers.some(a=>a===null)&&<p className="text-xs text-muted-foreground">{t('answerAll')}</p>}{act.error&&<p role="alert" className="auth-error">{t('learnFailed')}</p>}</div>
  <p className="text-xs text-muted-foreground">{t('sources')}: {row.version.sources||'—'}</p>
  {staffView&&d.reviewLocales.includes(locale)&&<ReviewBox d={d} version={row.version}/>}
  <RelatedBy d={d} row={row} openSlug={openSlug}/>
 </article>;}
function RelatedBy({d,row,openSlug}:{d:Data;row:Row;openSlug:(s:string)=>void}){const {t,locale}=useLocale();const others=rows(d,locale).filter(r=>r.item.id!==row.item.id&&r.version.related_exercise_ids.some(id=>row.version.related_exercise_ids.includes(id)));return others.length?<section><h3 className="font-semibold">{t('learnAboutLink')}</h3><div className="flex flex-wrap gap-2">{others.slice(0,5).map(o=><Button key={o.item.id} size="sm" variant="outline" onClick={()=>openSlug(o.item.slug)}>{o.text?.title}</Button>)}</div></section>:null;}
function ReviewBox({d,version}:{d:Data;version:Version}){const {t,locale}=useLocale();const fn=useServerFn(reviewLearn);const act=useAct();const [note,setNote]=useState('');const own=version.created_by===d.userId;
 return <section className="grid gap-2 border-t border-border pt-4"><h3 className="font-semibold">{t('reviewLesson')} · {locale}</h3>{own?<p className="text-sm">{t('authorOwn')}</p>:<><Textarea aria-label={t('reviewNote')} value={note} onChange={e=>setNote(e.target.value)}/><div className="flex flex-wrap gap-2">{(['approved','changes_requested','rejected'] as const).map(dd=><Button key={dd} size="sm" variant={dd==='approved'?'default':'outline'} title={dd!=='approved'&&!note.trim()?t('rqNoteNeeded'):undefined} disabled={act.busy||(dd!=='approved'&&!note.trim())} onClick={()=>void act.run(()=>fn({data:{versionId:version.id,locale:locale as 'he',decision:dd,note}}))}>{t(dd==='approved'?'approve':dd==='rejected'?'reject':'requestChanges')}</Button>)}</div></>}{act.error&&<p role="alert" className="auth-error">{t('learnFailed')}</p>}</section>;}
function Playlists({d,rows:all,open}:{d:Data;rows:Row[];open:(s:string)=>void}){const {t}=useLocale();const save=useServerFn(savePlaylist);const del=useServerFn(deletePlaylist);const act=useAct();const [title,setTitle]=useState('');const [picked,setPicked]=useState<string[]>([]);
 const visible=d.playlists.map(p=>({p,items:p.item_ids.map(id=>all.find(r=>r.item.id===id)).filter((r):r is Row=>!!r)})).filter(x=>x.items.length);
 if(!visible.length&&!d.author)return null;
 return <section className="grid gap-3 border-t border-border pt-4"><h3 className="font-semibold">{t('playlists')}</h3>{visible.map(({p,items})=><div key={p.id} className="grid gap-1"><p className="font-medium break-words">{p.title}</p><div className="flex flex-wrap gap-2">{items.map((r,i)=><Button key={r.item.id} size="sm" variant="outline" onClick={()=>open(r.item.slug)}>{i+1}. {r.text?.title}</Button>)}{p.created_by===d.userId&&<Button size="sm" variant="ghost" disabled={act.busy} onClick={()=>void act.run(()=>del({data:{id:p.id}}))}>{t('deletePlaylist')}</Button>}</div></div>)}
  {d.author&&<div className="grid gap-2"><label className="grid gap-1 text-sm">{t('playlistTitle')}<Input aria-label={t('playlistTitle')} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="grid gap-1 text-sm">{t('addToPlaylist')}<select aria-label={t('addToPlaylist')} className="admin-select" value="" onChange={e=>{const v=e.target.value;if(v)setPicked(p=>p.includes(v)?p:[...p,v]);}}><option value="">—</option>{all.map(r=><option key={r.item.id} value={r.item.id}>{r.text?.title}</option>)}</select></label>{picked.length>0&&<p className="text-sm">{picked.map(id=>all.find(r=>r.item.id===id)?.text?.title).join(' → ')}</p>}<Button className="justify-self-start" variant="outline" disabled={act.busy||!title.trim()||!picked.length} onClick={()=>void act.run(()=>save({data:{title,itemIds:picked}})).then(ok=>{if(ok){setTitle('');setPicked([]);}})}>{t('savePlaylist')}</Button>{act.error&&<p role="alert" className="auth-error">{t('learnFailed')}</p>}</div>}</section>;}
function Author({d}:{d:Data}){const {t}=useLocale();const fn=useServerFn(saveLearnVersion);const act=useAct();const [itemId,setItem]=useState(d.items[0]?.id??'');const item=d.items.find(i=>i.id===itemId);const latest=d.versions.find(v=>v.item_id===itemId);const [texts,setTexts]=useState('');const [links,setLinks]=useState('');const [bad,setBad]=useState(false);
 function load(id:string){setItem(id);const v=d.versions.find(x=>x.item_id===id);setTexts(JSON.stringify(v?.texts??{},null,1));setLinks(JSON.stringify(v?.links??[],null,1));}
 async function submit(){try{const tx=learnTextsSchema.parse(JSON.parse(texts));const ln=z.array(linkSchema).parse(JSON.parse(links||'[]'));if(!item||!latest)return;setBad(false);await act.run(()=>fn({data:{itemId:item.id,slug:item.slug,kind:item.kind as 'lesson',topic:item.topic,expectedVersion:latest.version,texts:tx,links:ln,sources:latest.sources,related:latest.related_exercise_ids,diagram:latest.diagram??null}}));}catch{setBad(true);}}
 return <details className="border-t border-border pt-4"><summary className="cursor-pointer font-semibold">{t('newLessonVersion')}</summary><div className="mt-3 grid gap-3"><select className="admin-select" aria-label={t('newLessonVersion')} value={itemId} onChange={e=>load(e.target.value)}>{d.items.map(i=><option key={i.id} value={i.id}>{i.slug}</option>)}</select><Button size="sm" variant="ghost" className="justify-self-start" onClick={()=>load(itemId)}>JSON</Button><label className="grid gap-1 text-sm">{t('lessonJson')}<Textarea dir="ltr" rows={10} className="font-mono text-xs" value={texts} onChange={e=>setTexts(e.target.value)}/></label><label className="grid gap-1 text-sm">{t('linksJson')}<Textarea dir="ltr" rows={4} className="font-mono text-xs" value={links} onChange={e=>setLinks(e.target.value)}/></label>{bad&&<p role="alert" className="auth-error">{t('courtInvalid')}</p>}{act.error&&<p role="alert" className="auth-error">{t(act.error==='conflict'?'learnConflict':'learnFailed')}</p>}<Button className="justify-self-start" disabled={act.busy||!texts} onClick={()=>void submit()}>{t('saveVersion')}</Button></div></details>;}

/** Contextual links from an exercise card to lessons that reference it. */
export function LessonLinksForExercise({exerciseId}:{exerciseId:string}){const {t,locale}=useLocale();const q=useLearn();if(!q.data?.approved)return null;const list=rows(q.data,locale).filter(r=>r.version.related_exercise_ids.includes(exerciseId));if(!list.length)return null;return <div className="text-sm"><p className="font-semibold">{t('learnAboutLink')}</p><div className="flex flex-wrap gap-2">{list.map(r=><Button key={r.item.id} size="sm" variant="outline" asChild><Link to="/training" search={{mode:'learn',lesson:r.item.slug}}>{r.text?.title}</Link></Button>)}</div></div>;}

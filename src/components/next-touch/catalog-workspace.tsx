import { DrillFilters } from "./drill-shelf";
import {DrillArt} from "./exercise-diagram";
import { clearFacets,copy,matches } from "@/lib/next-touch/drill-shelf";
import { arenaCopy, FlightArt, SubjectIcon } from './arena';
import { useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, Plus, RefreshCw, Save, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { ExerciseDiagram } from './exercise-diagram';
import { LessonLinksForExercise } from './learn-workspace';
import { type CatalogData, getCatalog, grantReviewerScope, reviewExerciseVersion, revokeReviewerScope, saveExerciseVersion, toggleFavorite } from '@/lib/next-touch/catalog.functions';
import { LOCALES, buildEntries, diagramSchema, emptyFilter, equipmentTags, filterEntries, groupings, levels, localeTextSchema, patterns, reviewState, reviewedVersion, spaces, splitGroups, textFor, versionInputSchema, type Attributes, type CatalogEntry, type CatalogFilter, type CatalogLocale, type LocaleText, type VersionRow } from '@/lib/next-touch/exercise-model';
import { localeNames } from '@/lib/next-touch/locales';
import type { TranslationKey } from '@/lib/next-touch/locales';

export function useCatalog(){const {user}=useAuth();const load=useServerFn(getCatalog);return useQuery({queryKey:['catalog',user?.id],queryFn:()=>load(),enabled:!!user});}
type Loaded=CatalogData;
function Sel<T extends string>({label,value,options,onChange,render}:{label:TranslationKey;value:T;options:readonly T[];onChange:(v:T)=>void;render:(v:T)=>string}){const {t}=useLocale();return <label className="grid min-w-0 gap-1 text-sm">{t(label)}<select aria-label={t(label)} className="admin-select" value={value} onChange={e=>onChange(e.target.value as T)}>{options.map(o=><option key={o} value={o}>{render(o)}</option>)}</select></label>;}
function StateChip({state}:{state:ReturnType<typeof reviewState>}){const {t}=useLocale();return <span className={`chip ${state==='approved'?'chip-approved':''}`}>{t(`rs_${state}` as TranslationKey)}</span>;}

export function CatalogWorkspace({coach=false}:{coach?:boolean}={}){const [facets,setFacets]=useState(clearFacets);const [openedVersion,selectVersion]=useState("");const {t,locale}=useLocale();const {user}=useAuth();const q=useCatalog();const [open,setOpen]=useState<string|null>(null);const [editing,setEditing]=useState<{entry:CatalogEntry|null}|null>(null);const [filter,setFilter]=useState<CatalogFilter>(emptyFilter);
 if(!user)return <p className="notice">{t('catalogNoAccess')} <Button variant="link" asChild><Link to="/auth">{t('signIn')}</Link></Button></p>;
 if(q.isPending)return <p>{t('loading')}</p>;
 if(q.isError)return <div role="alert" className="grid gap-3"><p>{t('catalogLoadFailed')}</p><Button className="justify-self-start" variant="outline" onClick={()=>void q.refetch()}><RefreshCw/>{t('catalogRetry')}</Button></div>;
 const data=q.data;if(!data.access)return <p className="notice">{data.accountState!=='approved'?<>{t('courtAccountBlocked')} · {t(data.accountState)}</>:t('catalogNoAccess')}</p>;
 const entries=buildEntries(data.exercises,data.versions);const L=locale as CatalogLocale;
 if(editing)return <ExerciseEditor data={data} entry={editing.entry} close={id=>{setEditing(null);if(id){selectVersion("");setOpen(id);}}}/>;
 const current=entries.find(e=>e.exercise.id===open);
 if(current)return <ExerciseDetail coach={coach} initialVersion={openedVersion} data={data} entry={current} back={()=>setOpen(null)} edit={()=>setEditing({entry:current})}/>;
 const favs=new Set(data.favorites);const candidates=filter.reviewedOnly?entries.flatMap(e=>{const latest=reviewedVersion(e,L,data.reviews);return latest?[{...e,latest}]:[]}):entries;const shown=filterEntries(candidates,filter,L,data.reviews,favs).filter(e=>matches(e.latest,facets)).sort((a,b)=>(textFor(a.latest,L)?.title??'').localeCompare(textFor(b.latest,L)?.title??'',locale));const anyReviewed=entries.some(e=>reviewedVersion(e,L,data.reviews));
 const extra = ['level','space','pattern','participants'].filter(k=>filter[k as keyof CatalogFilter]!==emptyFilter[k as keyof CatalogFilter]).length;
 return <div className="nt-shelf grid gap-4"><header className="nt-collection"><div><h2>{t('library')}</h2><p>{entries.length} {t('catalogCount')}</p></div><FlightArt/></header><div className="nt-shelf-new">{data.canAuthor&&<Button onClick={()=>setEditing({entry:null})}><Plus/>{t('newExercise')}</Button>}</div>
  <p className="text-sm text-muted-foreground">{data.canAuthor?t('existingDrafts'):anyReviewed?t('recommendedReviewed'):t('noReviewed')}</p>
  <section aria-label={t('catalogFilters')} className="nt-shelf-filter">
   <label className="grid gap-1 text-sm">{t('catalogSearch')}<Input aria-label={t('catalogSearch')} value={filter.query} onChange={e=>setFilter({...filter,query:e.target.value})}/></label>
    <Sel label="catalogDomain" value={filter.domain} options={['all','court','strength'] as const} onChange={domain=>setFilter({...filter,domain})} render={v=>t(v==='all'?'allFilter':v)}/>
   <DrillFilters value={facets} onChange={setFacets}/>
   <details><summary>{arenaCopy[locale].advanced}{extra>0&&<bdi> ({extra})</bdi>}</summary><div className="nt-shelf-extra">
    <Sel label="catalogLevel" value={filter.level} options={['all',...levels] as const} onChange={level=>setFilter({...filter,level})} render={v=>t(v==='all'?'allFilter':v)}/>
    <Sel label="catalogSpace" value={filter.space} options={['all',...spaces] as const} onChange={space=>setFilter({...filter,space})} render={v=>t(v==='all'?'allFilter':v)}/>
    <Sel label="catalogPattern" value={filter.pattern} options={['all',...patterns] as const} onChange={pattern=>setFilter({...filter,pattern})} render={v=>t(v==='all'?'allFilter':v)}/>
    <label className="grid gap-1 text-sm">{t('catalogParticipants')}<Input aria-label={t('catalogParticipants')} type="number" min={1} max={30} value={filter.participants??''} onChange={e=>setFilter({...filter,participants:e.target.value?Math.max(1,Number(e.target.value)):null})}/></label>
   </div></details>
   <div className="nt-shelf-options"><label className="flex items-center gap-2"><input type="checkbox" checked={filter.reviewedOnly} onChange={e=>setFilter({...filter,reviewedOnly:e.target.checked})}/>{t('reviewedOnly')}</label><label className="flex items-center gap-2"><input type="checkbox" checked={filter.favoritesOnly} onChange={e=>setFilter({...filter,favoritesOnly:e.target.checked})}/>{t('favoritesOnly')}</label><Button size="sm" variant="ghost" onClick={()=>{setFilter(emptyFilter);setFacets(clearFacets)}}>{t('clearFilters')}</Button></div>
  </section>
  <p className="text-sm text-muted-foreground">{shown.length} {t('catalogCount')}</p>
  {!entries.length?<p className="notice">{t('catalogEmpty')}</p>:!shown.length?<p className="notice">{filter.favoritesOnly&&!favs.size?t('noFavorites'):filter.reviewedOnly?t('noReviewed'):t('catalogNoMatch')}</p>:<ul className="nt-shelf-items">{shown.map(e=>{const tx=textFor(e.latest,L);const a=e.latest.attributes;return <li key={e.exercise.id} className="flex items-start justify-between gap-3 border-b border-border py-4"><button className="nt-shelf-item" onClick={()=>{selectVersion(e.latest.id);setOpen(e.exercise.id)}}><SubjectIcon kind={e.exercise.domain}/><span className="font-semibold break-words">{tx?.title}</span>{e.latest.diagram&&<span className="nt33-thumb"><DrillArt language={L} diagram={e.latest.diagram} title={t("diagramLabel")}/>{tx?.objective}</span>}<span className="text-sm text-muted-foreground">{t(e.exercise.domain)} · {t(a.level)} · {a.pattern?t(a.pattern):t(a.space)} · {a.minutes} {t('exMinutes')}</span><span className="flex flex-wrap gap-2"><StateChip state={reviewState(e.latest,L,data.reviews)}/><span className="chip">{t('exVersion')} {e.latest.version}</span></span></button><FavoriteButton id={e.exercise.id} on={favs.has(e.exercise.id)}/></li>;})}</ul>}
  {data.owner&&<ReviewerScopes data={data}/>}
 </div>;}

function useMutate(){const client=useQueryClient();const {user}=useAuth();const lock=useRef(false);const [busy,setBusy]=useState(false);const [error,setError]=useState<string|null>(null);
 return {busy,error,setError,run:async(fn:()=>Promise<unknown>,fail='failed')=>{if(lock.current)return false;lock.current=true;setBusy(true);setError(null);try{await fn();await client.invalidateQueries({queryKey:['catalog',user?.id]});return true;}catch(e){setError(e instanceof Error&&e.message==='Conflict'?'conflict':fail);return false;}finally{lock.current=false;setBusy(false);}}};}
function FavoriteButton({id,on}:{id:string;on:boolean}){const {t}=useLocale();const fav=useServerFn(toggleFavorite);const m=useMutate();return <Button size="icon" variant="ghost" aria-pressed={on} aria-label={t(on?'unfavorite':'favorite')} title={t(on?'unfavorite':'favorite')} disabled={m.busy} onClick={()=>void m.run(()=>fav({data:{exerciseId:id,on:!on}}))}><Star className={on?'fill-current text-primary':''}/></Button>;}

function ExerciseDetail({data,entry,back,edit,coach,initialVersion}:{coach:boolean;initialVersion:string;data:Loaded;entry:CatalogEntry;back:()=>void;edit:()=>void}){const {t,locale}=useLocale();const [view,setView]=useState<CatalogLocale>(locale as CatalogLocale);const [vid,setVid]=useState(initialVersion||entry.latest.id);const v=entry.versions.find(x=>x.id===vid)??entry.latest;const tx=v.texts[view];const state=reviewState(v,view,data.reviews);const history=data.reviews.filter(r=>r.version_id===v.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));const fmt=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'});const a=v.attributes;const favs=new Set(data.favorites);
 return <article className="nt-reading grid gap-5"><div className="flex flex-wrap items-center justify-between gap-2"><Button variant="ghost" onClick={back}><ChevronLeft/>{t('catalogBack')}</Button><div className="flex gap-2"><FavoriteButton id={entry.exercise.id} on={favs.has(entry.exercise.id)}/>{data.canAuthor&&<Button variant="outline" onClick={edit}>{t('newVersion')}</Button>}</div></div>
  <div className="grid grid-cols-2 gap-3"><Sel label="viewLocale" value={view} options={LOCALES} onChange={setView} render={l=>localeNames[l]}/><Sel label="exHistory" value={vid} options={entry.versions.map(x=>x.id)} onChange={setVid} render={id=>`${t('exVersion')} ${entry.versions.find(x=>x.id===id)?.version}`}/></div>
  <div className="flex flex-wrap gap-2">{LOCALES.map(l=><span key={l} className="chip">{localeNames[l]}: {t(`rs_${reviewState(v,l,data.reviews)}` as TranslationKey)}</span>)}</div>
  {state!=='approved'&&<p className="notice" role="note">{t('draftNotice')}</p>}
  <div dir={view==='he'?'rtl':'ltr'} lang={view} className="grid gap-4">{!tx?<p className="notice">{t('rs_missing')}</p>:<>
   <h2 className="text-2xl font-semibold break-words">{tx.title}</h2>
   <p className="text-sm text-muted-foreground">{t(entry.exercise.domain)} · {t(a.level)} · {t(a.space)} · {t(a.grouping)} · {a.minutes} {t('exMinutes')} · {t('exStaff')}: {a.minStaff} · {t('exGroup')}: {a.groupMin}–{a.groupMax}</p>
   {coach&&view===locale&&entry.exercise.domain==="court"&&(state==="approved"||state==="draft")&&<Link className="nt33-add" to="/training" search={{mode:"court",create:true,drill:v.id}} hash="nt-drillShelf">{copy.open[view]}</Link>}
   {v.diagram?<ExerciseDiagram key={v.id} diagram={v.diagram} language={view}/>:entry.exercise.domain==='court'?<p className="text-sm text-muted-foreground">{t('noDiagram')}</p>:null}<LessonLinksForExercise exerciseId={entry.exercise.id}/>
   <Def k="exObjective" v={tx.objective}/><Def k="exReadiness" v={tx.readiness}/><Def k="exEquipment" v={tx.equipment}/><Def k="exSetup" v={tx.setup}/>
   <div><h3 className="text-xs font-semibold text-muted-foreground">{t('exSteps')}</h3><ol className="mt-1 list-decimal ps-6">{tx.steps.map((s,i)=><li key={i} className="break-words">{s}</li>)}</ol></div>
   <Def k="exRotation" v={tx.rotation}/><Def k="exCue" v={tx.cue}/><Def k="exSuccess" v={tx.success}/>
   <div><h3 className="text-xs font-semibold text-muted-foreground">{t('exErrors')}</h3><ul className="mt-1 list-disc ps-6">{tx.errors.map((s,i)=><li key={i}>{s}</li>)}</ul></div>
   <Def k="exEasier" v={tx.easier}/><Def k="exHarder" v={tx.harder}/></>}</div>
  <Def k="exSources" v={v.sources||'—'}/><Def k="exRights" v={v.rights||'—'}/>
  <section className="grid gap-3 border-t border-border pt-4"><h3 className="font-semibold">{t('reviewHeading')}</h3>{!history.length?<p className="text-sm text-muted-foreground">{t('reviewHistoryEmpty')}</p>:<ul className="grid gap-2 text-sm">{history.map(r=><li key={r.id} className="border-b border-border pb-2">{localeNames[r.locale]} · {t(`rs_${r.decision}` as TranslationKey)} · {fmt.format(new Date(r.created_at))} · <span className="font-mono text-xs break-all">{r.reviewer_id.slice(0,8)}</span>{r.note&&<p className="whitespace-pre-wrap break-words">{r.note}</p>}</li>)}</ul>}
   <ReviewPanel data={data} entry={entry} version={v} locale={view}/></section>
 </article>;}
function Def({k,v}:{k:TranslationKey;v:string}){const {t}=useLocale();return <div><h3 className="text-xs font-semibold text-muted-foreground">{t(k)}</h3><p className="whitespace-pre-wrap break-words">{v}</p></div>;}
function ReviewPanel({data,entry,version,locale}:{data:Loaded;entry:CatalogEntry;version:VersionRow;locale:CatalogLocale}){const {t}=useLocale();const review=useServerFn(reviewExerciseVersion);const m=useMutate();const [note,setNote]=useState('');
 const scope=data.scopes.find(s=>s.user_id===data.userId&&!s.revoked_at&&s.domain===entry.exercise.domain&&s.locale===locale);
 if(!scope)return <p className="text-sm text-muted-foreground">{t('reviewNoScope')}</p>;
 if(version.created_by===data.userId)return <p className="text-sm text-muted-foreground">{t('reviewOwnBlocked')}</p>;
 if(!version.texts[locale])return null;
 const submit=(decision:'approved'|'changes_requested'|'rejected')=>{if(decision!=='approved'&&!note.trim()){m.setError('note');return;}void m.run(()=>review({data:{versionId:version.id,locale,decision,note}}),'review').then(ok=>{if(ok)setNote('');});};
 return <div className="grid gap-3"><label className="grid gap-1 text-sm">{t('reviewNote')}<Textarea aria-label={t('reviewNote')} value={note} maxLength={2000} onChange={e=>setNote(e.target.value)}/></label>{m.error&&<p role="alert" className="auth-error">{t(m.error==='note'?'reviewNoteRequired':'reviewFailed')}</p>}<div className="flex flex-wrap gap-2"><Button disabled={m.busy} onClick={()=>submit('approved')}>{t('reviewApprove')}</Button><Button disabled={m.busy} variant="outline" onClick={()=>submit('changes_requested')}>{t('reviewChanges')}</Button><Button disabled={m.busy} variant="ghost" onClick={()=>submit('rejected')}>{t('reviewReject')}</Button></div></div>;}

function ReviewerScopes({data}:{data:Loaded}){const {t,locale}=useLocale();const grant=useServerFn(grantReviewerScope);const revoke=useServerFn(revokeReviewerScope);const m=useMutate();const [form,setForm]=useState({userId:'',domain:'court' as 'court'|'strength',locale:'he' as CatalogLocale,basis:''});const fmt=new Intl.DateTimeFormat(locale,{dateStyle:'medium'});
 const submit=()=>{if(!/^[0-9a-f-]{36}$/i.test(form.userId.trim())||form.basis.trim().length<3){m.setError('invalid');return;}void m.run(()=>grant({data:{...form,userId:form.userId.trim()}}),'scope').then(ok=>{if(ok)setForm({...form,userId:'',basis:''});});};
 return <section className="grid gap-3 border-t border-border pt-5"><h3 className="font-semibold">{t('reviewerScopes')}</h3><p className="text-sm text-muted-foreground">{t('reviewerHint')}</p>
  <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">{t('scopeUser')}<Input aria-label={t('scopeUser')} value={form.userId} onChange={e=>setForm({...form,userId:e.target.value})}/></label><Sel label="catalogDomain" value={form.domain} options={['court','strength'] as const} onChange={domain=>setForm({...form,domain})} render={v=>t(v)}/><Sel label="scopeLocale" value={form.locale} options={LOCALES} onChange={l=>setForm({...form,locale:l})} render={l=>localeNames[l]}/><label className="grid gap-1 text-sm">{t('scopeBasis')}<Input aria-label={t('scopeBasis')} value={form.basis} maxLength={500} onChange={e=>setForm({...form,basis:e.target.value})}/></label></div>
  {m.error&&<p role="alert" className="auth-error">{t(m.error==='invalid'?'scopeInvalid':'scopeFailed')}</p>}
  <Button className="justify-self-start" disabled={m.busy} onClick={submit}>{t('grantScope')}</Button>
  {!data.scopes.length?<p className="text-sm text-muted-foreground">{t('noScopes')}</p>:<ul className="grid gap-2 text-sm">{data.scopes.map(s=><li key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2"><span className="min-w-0 break-words"><span className="font-mono text-xs">{s.user_id.slice(0,8)}</span> · {t(s.domain)} · {localeNames[s.locale]} · {s.basis} · {fmt.format(new Date(s.granted_at))}{s.revoked_at&&<> · {t('scopeRevoked')}</>}</span>{!s.revoked_at&&<Button size="sm" variant="outline" disabled={m.busy} onClick={()=>void m.run(()=>revoke({data:{scopeId:s.id}}),'scope')}>{t('revokeScope')}</Button>}</li>)}</ul>}
 </section>;}

type TextDraft={title:string;objective:string;readiness:string;equipment:string;setup:string;steps:string;rotation:string;cue:string;success:string;errors:string;easier:string;harder:string};
const blankText:TextDraft={title:'',objective:'',readiness:'',equipment:'',setup:'',steps:'',rotation:'',cue:'',success:'',errors:'',easier:'',harder:''};
const toDraft=(x?:LocaleText):TextDraft=>x?{...x,steps:x.steps.join('\n'),errors:x.errors.join('\n')}:{...blankText};
const lines=(s:string)=>s.split('\n').map(x=>x.trim()).filter(Boolean);
const textKeys:{k:keyof TextDraft;label:TranslationKey;area?:boolean}[]=[{k:'title',label:'courtTitle'},{k:'objective',label:'exObjective',area:true},{k:'readiness',label:'exReadiness',area:true},{k:'equipment',label:'exEquipment'},{k:'setup',label:'exSetup',area:true},{k:'steps',label:'exSteps',area:true},{k:'rotation',label:'exRotation',area:true},{k:'cue',label:'exCue'},{k:'success',label:'exSuccess',area:true},{k:'errors',label:'exErrors',area:true},{k:'easier',label:'exEasier',area:true},{k:'harder',label:'exHarder',area:true}];
function ExerciseEditor({data,entry,close}:{data:Loaded;entry:CatalogEntry|null;close:(id?:string)=>void}){const {t,locale}=useLocale();const save=useServerFn(saveExerciseVersion);const m=useMutate();const base=entry?.latest;
 const [domain,setDomain]=useState<'court'|'strength'>(entry?.exercise.domain??'court');
 const [attrs,setAttrs]=useState<Attributes>(base?.attributes??{level:'intro',space:'half_court',grouping:'pairs',minStaff:1,groupMin:2,groupMax:30,minutes:10,equipmentTags:['ball'],pattern:null});
 const [texts,setTexts]=useState<Record<CatalogLocale,TextDraft>>(()=>({he:toDraft(base?.texts.he),ru:toDraft(base?.texts.ru),en:toDraft(base?.texts.en)}));
 const [edit,setEdit]=useState<CatalogLocale>(locale as CatalogLocale);
 const [diagram,setDiagram]=useState(base?.diagram?JSON.stringify(base.diagram,null,1):JSON.stringify({court:'half',items:[{role:'player',label:'A',x:50,y:70}],arrows:[]},null,1));
 const [sources,setSources]=useState(base?.sources??'');const [rights,setRights]=useState(base?.rights??'');const [invalid,setInvalid]=useState<TranslationKey|null>(null);
 const preview=useMemo(()=>{try{const p=diagramSchema.safeParse(JSON.parse(diagram));return p.success?p.data:null;}catch{return null;}},[diagram]);
 async function submit(){const out:Partial<Record<CatalogLocale,LocaleText>>={};for(const l of LOCALES){const d=texts[l];if(Object.values(d).every(v=>!v.trim()))continue;const p=localeTextSchema.safeParse({...d,steps:lines(d.steps),errors:lines(d.errors)});if(!p.success){setEdit(l);setInvalid('editorInvalid');return;}out[l]=p.data;}
  if(domain==='court'&&!preview){setInvalid('diagramInvalid');return;}
  const input={exerciseId:entry?.exercise.id??null,domain,expectedVersion:entry?.latest.version??0,attributes:{...attrs,pattern:domain==='strength'?attrs.pattern??'squat':null},diagram:domain==='court'?preview:null,texts:out,sources,rights};
  const parsed=versionInputSchema.safeParse(input);if(!parsed.success){setInvalid('editorInvalid');return;}setInvalid(null);let id='';if(await m.run(async()=>{await save({data:parsed.data});id=parsed.data.exerciseId??'';},'save'))close(id||undefined);}
 const d=texts[edit];const num=(k:'minStaff'|'groupMin'|'groupMax'|'minutes',label:TranslationKey)=><label className="grid gap-1 text-sm">{t(label)}<Input aria-label={t(label)} type="number" value={attrs[k]} onChange={e=>setAttrs({...attrs,[k]:Number(e.target.value)})}/></label>;
 return <form className="grid gap-5" onSubmit={e=>{e.preventDefault();void submit();}}><div className="flex flex-wrap justify-between gap-2"><h2 className="text-xl font-semibold">{t(entry?'newVersion':'newExercise')}{entry&&<> · {t('exVersion')} {entry.latest.version+1}</>}</h2><Button type="button" variant="ghost" onClick={()=>close()}>{t('catalogBack')}</Button></div>
  <p className="text-sm text-muted-foreground">{t('editorVersionNote')} {t('draftNotice')}</p>
  <fieldset disabled={m.busy} className="grid min-w-0 gap-5">
   <div className="grid grid-cols-2 gap-3">{!entry&&<Sel label="catalogDomain" value={domain} options={['court','strength'] as const} onChange={setDomain} render={v=>t(v)}/>}<Sel label="catalogLevel" value={attrs.level} options={levels} onChange={level=>setAttrs({...attrs,level})} render={v=>t(v)}/><Sel label="catalogSpace" value={attrs.space} options={spaces} onChange={space=>setAttrs({...attrs,space})} render={v=>t(v)}/><Sel label="catalogGrouping" value={attrs.grouping} options={groupings} onChange={grouping=>setAttrs({...attrs,grouping})} render={v=>t(v)}/>{domain==='strength'&&<Sel label="catalogPattern" value={attrs.pattern??'squat'} options={patterns} onChange={pattern=>setAttrs({...attrs,pattern})} render={v=>t(v)}/>}{num('minutes','blockMinutes')}{num('minStaff','exStaff')}{num('groupMin','exGroup')}{num('groupMax','exGroup')}</div>
   <fieldset className="flex flex-wrap gap-3 text-sm"><legend className="mb-1">{t('exEquipment')}</legend>{equipmentTags.map(tag=><label key={tag} className="flex items-center gap-1"><input type="checkbox" checked={attrs.equipmentTags.includes(tag)} onChange={e=>setAttrs({...attrs,equipmentTags:e.target.checked?[...attrs.equipmentTags,tag]:attrs.equipmentTags.filter(x=>x!==tag)})}/>{copy[tag][locale]}</label>)}</fieldset>
   <Sel label="editorLocale" value={edit} options={LOCALES} onChange={setEdit} render={l=>localeNames[l]}/><p className="text-xs text-muted-foreground">{t('editorSkipLocale')} · {t('editorLines')}: {t('exSteps')}, {t('exErrors')}</p>
   <div dir={edit==='he'?'rtl':'ltr'} lang={edit} className="grid gap-3">{textKeys.map(f=><label key={f.k} className="grid gap-1 text-sm">{t(f.label)}{f.area?<Textarea aria-label={t(f.label)} value={d[f.k]} onChange={e=>setTexts({...texts,[edit]:{...d,[f.k]:e.target.value}})}/>:<Input aria-label={t(f.label)} value={d[f.k]} onChange={e=>setTexts({...texts,[edit]:{...d,[f.k]:e.target.value}})}/>}</label>)}</div>
   {domain==='court'&&<div className="grid gap-3"><label className="grid gap-1 text-sm">{t('diagramData')}<Textarea aria-label={t('diagramData')} className="font-mono text-xs" dir="ltr" rows={8} value={diagram} onChange={e=>setDiagram(e.target.value)}/></label>{preview?<ExerciseDiagram diagram={preview}/>:<p role="alert" className="auth-error">{t('diagramInvalid')}</p>}</div>}
   <label className="grid gap-1 text-sm">{t('exSources')}<Textarea aria-label={t('exSources')} value={sources} maxLength={2000} onChange={e=>setSources(e.target.value)}/></label><label className="grid gap-1 text-sm">{t('exRights')}<Input aria-label={t('exRights')} value={rights} maxLength={500} onChange={e=>setRights(e.target.value)}/></label>
  </fieldset>
  {invalid&&<p role="alert" className="auth-error">{t(invalid)}</p>}{m.error&&<p role="alert" className="auth-error">{t(m.error==='conflict'?'versionConflict':'editorFailed')}</p>}
  <Button type="submit" disabled={m.busy}><Save/>{t('saveVersion')}</Button></form>;}

/** Planner picker: only court exercises; reviewed versions listed first. Fills block fields from a specific immutable version. */
export function CatalogPicker({value,onPick}:{value?:string|undefined;onPick:(v:{versionId:string;text:LocaleText;minutes:number;version:VersionRow;reviewed:boolean;locale:CatalogLocale})=>void}){const {t,locale}=useLocale();const q=useCatalog();if(!q.data||!q.data.access)return null;const L=locale as CatalogLocale;const data=q.data;const entries=buildEntries(data.exercises,data.versions).filter(e=>e.exercise.domain==='court');const opts=entries.map(e=>{const rv=reviewedVersion(e,L,data.reviews);const v=rv??e.latest;return {v,reviewed:!!rv,title:textFor(v,L)?.title??''};}).sort((a,b)=>Number(b.reviewed)-Number(a.reviewed)||a.title.localeCompare(b.title,locale));
 const linked=data.versions.find(v=>v.id===value);
 return <label className="grid gap-1 text-sm">{t('pickFromCatalog')}<select aria-label={t('pickFromCatalog')} className="admin-select" value={value??''} onChange={e=>{const o=opts.find(x=>x.v.id===e.target.value);const tx=o&&textFor(o.v,L);if(o&&tx)onPick({versionId:o.v.id,text:tx,minutes:o.v.attributes.minutes,version:o.v,reviewed:o.reviewed,locale:L});}}><option value="">{t('pickNone')}</option>{linked&&!opts.some(o=>o.v.id===linked.id)&&<option value={linked.id}>{textFor(linked,L)?.title} · {t('exVersion')} {linked.version}</option>}{opts.map(o=><option key={o.v.id} value={o.v.id}>{o.title} · {t('exVersion')} {o.v.version} · {t(o.reviewed?'rs_approved':'rs_draft')}</option>)}</select>{linked&&<span className="text-xs text-muted-foreground">{t('linkedVersion')} {linked.version}</span>}</label>;}
export function GroupSplit({participants,grouping}:{participants:number;grouping:Attributes['grouping']}){const {t}=useLocale();const size=grouping==='pairs'?2:grouping==='triads'?3:grouping==='small_teams'?4:1;if(size===1)return null;return <p className="text-xs text-muted-foreground">{t('groupSplit')}: {splitGroups(participants,size).join(' + ')}</p>;}

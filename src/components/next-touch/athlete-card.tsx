import {StaffCourtLog} from './court-log';
import {COURT_HISTORY_READY} from '@/lib/next-touch/court-history-ready';
import {PlayerHome} from './player-home';
import {useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {Link} from '@tanstack/react-router';
import {GoalRing} from './daily-art';
import {Shirt,ArrowUpRight,Check,Target,CalendarDays,Bell,Activity,Trophy,Compass} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useLocale} from './locale-provider';
import {ATHLETE_CARD_READY,positions,accents,metrics,methods,shoes,goalProgress,weeklyMilestones,athleteNextStep,targetReminder,cardInput,goalInput,type AthleteCardData,type CardInput,type GoalInput} from '@/lib/next-touch/athlete-card';
import {venue} from '@/lib/next-touch/session-flow';
import {PlayerWeek} from './player-week';
import {playerWeek} from '@/lib/next-touch/player-week';
import {ASSIGNMENTS_BACKEND_READY} from '@/lib/next-touch/assignment-readiness';
import {PlayerMissions} from './player-missions';
import {readAthleteCard,saveAthleteCard,saveNumericGoal,markAthleteUpdate} from '@/lib/next-touch/athlete-card.functions';

const texts={
 he:{title:'הפרופיל הספורטיבי שלי',role:'תפקיד',jersey:'מספר חולצה',hand:'יד דומיננטית',arm:'יד מכה',color:'צבע אישי',edit:'עריכת פרופיל',week:'השבוע שלי',attended:'אימונים שהגעת אליהם',marked:'אימונים שסומנה בהם נוכחות',workouts:'אימונים מוקצים שהושלמו',tests:'מבדקים שפורסמו',goal:'היעד הבא',set:'הגדרת יעד',change:'עדכון יעד',noGoal:'עוד לא הוגדר יעד מדיד.',current:'השיא המתועד',baseline:'נקודת התחלה',target:'יעד',remaining:'נותרו',achieved:'יעד הושג',noData:'עדיין אין מדידה תואמת שפורסמה.',cm:'ס״מ',method:'שיטה',footwear:'הנעלה',due:'תאריך יעד (רשות)',active:'יעד פעיל',history:'היסטוריית יעדים',weekBadges:'הישגים השבוע',achievement:['אימון שתועד','אימון אישי שהושלם','מבדק שפורסם','יעד הושג'],metric:['גובה נגיעה בהתקפה','גובה קפיצת התקפה','גובה נגיעה בחסימה','גובה קפיצת חסימה'],positions:['מוסר','קבלן','מצליב','חוסם אמצע','ליברו','לומד את התפקידים'],accents:['קובלט','ליים','מנטה','סגול'],side:['שמאל','ימין'],methods:['קיר','מכשיר נגיעה','סרט מדידה','אחר'],shoes:['עם נעליים','יחף'],updates:'עדכונים',events:{goal_changed:'המאמן עדכן את היעד',measurement_shared:'מדידה פורסמה',workout_assigned:'נוסף אימון מוקצה'},read:'סימון כנקרא',save:'שמירה',cancel:'ביטול',retry:'ניסיון חוזר',reload:'טעינה מחדש',error:'השמירה לא אושרה. אפשר לנסות שוב או לטעון מחדש.',load:'טוען פרופיל…',denied:'הפרופיל אינו זמין.',empty:'אין עדכונים',open:'ההתקדמות שלי',shared:'יעד משותף עם המתאמן וההורה המקושר',private:'נתוני הספורט של המתאמן בלבד',noMilestone:'עדיין אין פעילות מתועדת השבוע.',reminder:'תזכורת: מועד היעד הגיע',near:'מועד היעד השבוע'},
 en:{title:'My athlete profile',role:'Position',jersey:'Jersey number',hand:'Dominant hand',arm:'Hitting arm',color:'Personal colour',edit:'Edit profile',week:'My week',attended:'Practices attended',marked:'Practices with attendance marked',workouts:'Assigned workouts completed',tests:'Published tests',goal:'Next target',set:'Set target',change:'Update target',noGoal:'No measurable target yet.',current:'Recorded best',baseline:'Starting point',target:'Target',remaining:'Remaining',achieved:'Target reached',noData:'No comparable published measurement yet.',cm:'cm',method:'Method',footwear:'Footwear',due:'Target date (optional)',active:'Active target',history:'Target history',weekBadges:'This week’s milestones',achievement:['Practice recorded','Personal workout completed','Test published','Target reached'],metric:['Approach touch','Approach jump height','Block touch','Block jump height'],positions:['Setter','Outside hitter','Opposite','Middle blocker','Libero','Learning positions'],accents:['Cobalt','Lime','Mint','Violet'],side:['Left','Right'],methods:['Wall','Touch device','Tape','Other'],shoes:['Shoes','Barefoot'],updates:'Updates',events:{goal_changed:'Coach updated the target',measurement_shared:'Measurement published',workout_assigned:'Workout assigned'},read:'Mark read',save:'Save',cancel:'Cancel',retry:'Retry',reload:'Reload',error:'Save not confirmed. Retry or reload.',load:'Loading profile…',denied:'Profile unavailable.',empty:'No updates',open:'My progress',shared:'Shared with athlete and linked guardian',private:'Only this athlete’s sports data',noMilestone:'No recorded activity this week yet.',reminder:'Reminder: target date has arrived',near:'Target date this week'},
 ru:{title:'Мой спортивный профиль',role:'Амплуа',jersey:'Номер формы',hand:'Ведущая рука',arm:'Ударная рука',color:'Личный цвет',edit:'Изменить профиль',week:'Моя неделя',attended:'Посещённые тренировки',marked:'Тренировки с отметкой посещения',workouts:'Выполненные задания',tests:'Опубликованные тесты',goal:'Следующая цель',set:'Задать цель',change:'Изменить цель',noGoal:'Измеримая цель пока не задана.',current:'Лучший результат',baseline:'Исходное значение',target:'Цель',remaining:'Осталось',achieved:'Цель достигнута',noData:'Нет сопоставимого опубликованного замера.',cm:'см',method:'Метод',footwear:'Обувь',due:'Срок цели (необязательно)',active:'Активная цель',history:'История целей',weekBadges:'Достижения недели',achievement:['Посещение записано','Задание выполнено','Тест опубликован','Цель достигнута'],metric:['Касание в атаке','Высота прыжка в атаке','Касание на блоке','Высота прыжка на блоке'],positions:['Связующий','Доигровщик','Диагональный','Центральный блокирующий','Либеро','Изучаю позиции'],accents:['Кобальт','Лайм','Мята','Фиолетовый'],side:['Левая','Правая'],methods:['Стена','Измеритель касания','Рулетка','Другое'],shoes:['В обуви','Босиком'],updates:'Обновления',events:{goal_changed:'Тренер обновил цель',measurement_shared:'Замер опубликован',workout_assigned:'Назначена тренировка'},read:'Прочитано',save:'Сохранить',cancel:'Отмена',retry:'Повторить',reload:'Обновить',error:'Сохранение не подтверждено. Повторите или обновите.',load:'Загрузка профиля…',denied:'Профиль недоступен.',empty:'Нет обновлений',open:'Мой прогресс',shared:'Доступно игроку и связанному родителю',private:'Только спортивные данные этого игрока',noMilestone:'На этой неделе пока нет записей.',reminder:'Напоминание: срок цели наступил',near:'Срок цели на этой неделе'}
} as const;
const viewerText={
 he:{title:'פרופיל ספורטיבי',week:'סיכום השבוע',attended:'נוכחות באימונים',open:'לפרופיל המלא'},
 en:{title:'Athlete profile',week:'Weekly summary',attended:'Practice attendance',open:'View full profile'},
 ru:{title:'Профиль игрока',week:'Итоги недели',attended:'Посещения',open:'Профиль игрока'}
} as const;
const nextText={
 he:{renew:'הגעת ליעד. זה הזמן לבחור עם המאמן את המטרה הבאה.',assign:'לאימונים שלי',gain:'שינוי מנקודת ההתחלה',title:'הצעד הבא שלי',goal:'כדאי לדבר עם המאמן על יעד מדיד שמתאים לך.',measurement:'כדאי לבקש מהמאמן מדידה שתואמת ליעד שלך.',practice:'האימון הקרוב הוא הזדמנות לתרגל את המטרה שלך.',workout:'אפשר לבדוק אם ממתין לך אימון אישי שהמאמן הקצה.',maintain:'אפשר להמשיך לתרגל ולעקוב אחר ההתקדמות שלך.',achieved:'היעד הושג'},
 en:{renew:'Target reached. Pick your next goal with your coach.',assign:'My workouts',gain:'Change from baseline',title:'My next step',goal:'Talk to your coach about a measurable goal.',measurement:'Ask your coach for a measurement that matches your goal.',practice:'The next practice is a chance to work on your goal.',workout:'Check whether your coach assigned a workout.',maintain:'Keep practising and tracking your progress.',achieved:'Target reached'},
 ru:{renew:'Цель достигнута. Выбери следующую цель вместе с тренером.',assign:'Мои тренировки',gain:'Изменение от исходного значения',title:'Мой следующий шаг',goal:'Обсуди с тренером измеримую цель.',measurement:'Попроси тренера провести измерение для твоей цели.',practice:'Следующая тренировка — возможность поработать над целью.',workout:'Проверь, назначил ли тренер тренировку.',maintain:'Продолжай тренироваться и следить за прогрессом.',achieved:'Цель достигнута'}
} as const;
const colors={cobalt:'#1749d6',lime:'#396400',mint:'#006652',violet:'#6434a5'};
type Words=(typeof texts)[keyof typeof texts];
const fmtDate=(iso:string,locale:string)=>new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',timeZone:'Asia/Jerusalem'}).format(new Date(iso.length===10?iso+'T12:00:00Z':iso));
const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]??'').join('');
export function AthleteCard({athlete,user,compact=false}:{athlete:string;user:string;compact?:boolean}){
 if(!ATHLETE_CARD_READY)return null;
 return <Card key={user+':'+athlete} athlete={athlete} user={user} compact={compact}/>;
}
function Card({athlete,user,compact}:{athlete:string;user:string;compact:boolean}){
 const {locale}=useLocale(),c=texts[locale],load=useServerFn(readAthleteCard),mark=useServerFn(markAthleteUpdate);
 const q=useQuery({queryKey:['athlete-card',user,athlete],queryFn:()=>load({data:{athlete}}),gcTime:0,retry:false,refetchOnMount:'always',refetchInterval:30000});
 const [edit,setEdit]=useState<'profile'|'goal'|null>(null),[marking,setMarking]=useState<string|null>(null),[markError,setMarkError]=useState(false);const markLock=useRef(false);
 if(q.isError)return <section role="alert"><p>{c.denied}</p><Button variant="outline" onClick={()=>void q.refetch()}>{c.reload}</Button></section>;
 if(q.isPending)return <p role="status">{c.load}</p>;
 const d=q.data,p=d.profile,g=d.goal,progress=goalProgress(g),milestones=weeklyMilestones(d),earned=[milestones.practice,milestones.workout,milestones.measurement];
 const unread=d.updates.filter(x=>!x.read).length;
 const done=async()=>{const r=await q.refetch();if(r.isError)throw Error('Refresh');setEdit(null);};
 const read=async(id:string)=>{if(markLock.current)return;markLock.current=true;setMarking(id);setMarkError(false);try{await mark({data:{update:id}});await q.refetch();}catch{setMarkError(true);}finally{markLock.current=false;setMarking(null);}};
 const labels=d.self?c:viewerText[locale];const snapshot=playerWeek(d,null);const reminderKind=g?.active&&!progress?.reached?targetReminder(g.dueOn,venue(Date.now()).date,snapshot.weekEnd):null;const reminder=reminderKind==='due'?c.reminder:reminderKind==='near'?c.near:null;const next=nextText[locale];
 if(compact&&d.self)return <PlayerHome data={d} athlete={athlete} labels={c} accent={colors[p.accent]}
   number={p.jersey===null?initials(d.name):'#'+p.jersey} position={p.position?c.positions[positions.indexOf(p.position)]!:''}
   period={fmtDate(d.week.from,locale)+' – '+fmtDate(d.week.to,locale)} step={next[athleteNextStep(d)]}
   metric={g?c.metric[metrics.indexOf(g.metric)]!:''} method={g?c.methods[methods.indexOf(g.method)]+' · '+c.shoes[shoes.indexOf(g.shoes)]:''}
   due={g?.dueOn?c.due+': '+fmtDate(g.dueOn,locale)+(reminder?' · '+reminder:''):''}/>;
 return <section data-testid={compact?"player-preview":"athlete-card"} className="daily-player grid min-w-0 grid-cols-1 gap-4 overflow-hidden rounded-3xl border border-border bg-card p-4">
 <div className="daily-profile relative overflow-hidden rounded-2xl p-4 text-white" style={{backgroundColor:colors[p.accent]}}><div aria-hidden className="pointer-events-none absolute -end-8 -top-12 size-44 rounded-full border-[26px] border-white/10"/><div className="relative flex min-w-0 items-center gap-3"><div className="daily-shirt"><Shirt aria-hidden fill="currentColor" strokeWidth={1}/>{p.jersey!==null?<bdi>#{p.jersey}</bdi>:initials(d.name)}</div><div className="min-w-0"><p className="text-xs text-white/90">{labels.title}</p><h3 className="break-words text-xl font-black">{d.name}</h3>{p.position&&<p className="text-sm">{c.positions[positions.indexOf(p.position)]}</p>}</div></div>{!compact&&<p className="relative mt-3 text-xs text-white/90">{c.private}</p>}</div>
 {!compact&&(d.staff||d.self)&&!edit&&<Button className="justify-self-start" size="sm" variant="outline" onClick={()=>setEdit('profile')}>{c.edit}</Button>}
 {!compact&&(p.dominantHand||p.hittingArm)&&<div className="flex flex-wrap gap-3 text-sm">{p.dominantHand&&<span>{c.hand}: {c.side[p.dominantHand==='left'?0:1]}</span>}{p.hittingArm&&<span>{c.arm}: {c.side[p.hittingArm==='left'?0:1]}</span>}</div>}
 {edit==='profile'&&(d.staff||d.self)&&<ProfileEditor athlete={athlete} d={d} done={done}/>}
 <section className="daily-goal"><h4 className="flex items-center gap-2 font-semibold"><Target size={18}/>{c.goal}</h4>
 {g?.active?<><div className="daily-metric"><div><p className="font-semibold">{c.metric[metrics.indexOf(g.metric)]}</p><p className="text-xs text-muted-foreground">{c.methods[methods.indexOf(g.method)]} · {c.shoes[shoes.indexOf(g.shoes)]}</p>
 </div>{progress && progress.percent!==null && <GoalRing value={progress.percent} label={c.goal}/>}</div>
 <div className="daily-pair"><div><small>{c.current}</small><bdi className="block text-2xl font-black">{g.best===null?'—':g.best+' '+c.cm}</bdi></div><div><small>{c.target}</small><bdi className="block text-2xl font-black">{g.target} {c.cm}</bdi></div></div>
 {progress?<><p className="daily-distance"><ArrowUpRight aria-hidden size={18}/>{progress.reached?'✓ '+c.achieved:c.remaining+': '+progress.remaining+' '+c.cm}</p></>:<p className="text-sm">{c.noData}</p>}
 {!compact&&g.baseline!==null&&<p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground"><span>{c.baseline} · <bdi>{g.baseline} {c.cm}</bdi></span>{snapshot.gain!==null&&<span>{next.gain} · <bdi dir="ltr">{snapshot.gain>0?'+':''}{snapshot.gain}</bdi> {c.cm}</span>}</p>}
 {g.dueOn&&<p className="text-xs">{c.due}: {fmtDate(g.dueOn,locale)}{reminder?' · '+reminder:''}</p>}</>:<p className="text-sm">{c.noGoal}</p>}
 {!compact&&d.staff&&!edit&&<Button variant="outline" size="sm" onClick={()=>setEdit('goal')}>{g?c.change:c.set}</Button>}
 {edit==='goal'&&d.staff&&<GoalEditor athlete={athlete} d={d} done={done}/>}
 </section>
 {!compact&&d.self&&<section className="grid min-w-0 gap-2 rounded-2xl border bg-primary/5 p-3"><h4 className="flex items-center gap-2 font-semibold"><Compass size={18} aria-hidden/>{next.title}</h4><p className="text-sm">{next[athleteNextStep(d)]}</p>
 {ASSIGNMENTS_BACKEND_READY&&<Link className="flex min-h-11 items-center gap-1 text-sm font-bold underline" to="/assignments" search={{ctx:'trainee:'+athlete}}>{next.assign}<ArrowUpRight size={16} aria-hidden/></Link>}</section>}
 {!compact&&d.self?<><PlayerWeek user={user} data={d} athlete={athlete} metricNames={c.metric}/><PlayerMissions athlete={athlete} user={user}/></>:<section className="grid gap-2"><div className="flex flex-wrap justify-between gap-2"><h4 className="flex items-center gap-2 font-semibold"><CalendarDays size={18}/>{labels.week}</h4><small>{fmtDate(d.week.from,locale)} – {fmtDate(d.week.to,locale)}</small></div><div className="grid grid-cols-3 gap-2">{[[d.week.marked?d.week.attended+' / '+d.week.marked:'—',labels.attended],[d.week.workouts,c.workouts],[d.week.tests,c.tests]].map(([value,label])=><div key={label} className="min-w-0 rounded-xl bg-muted p-2"><bdi dir="ltr" className="block text-xl font-bold">{value}</bdi><span className="break-words text-xs">{label}</span></div>)}</div><small className="text-muted-foreground">{c.marked}: {d.week.marked}</small></section>}
 {!compact&&d.staff&&!d.self&&COURT_HISTORY_READY&&<StaffCourtLog key={user+athlete} user={user} athlete={athlete} initial={p.position??'learning'}/>}
 {!compact&&!d.self&&<section className="grid gap-2"><h4 className="flex gap-2 font-semibold"><Activity size={18}/>{c.weekBadges}</h4><div className="flex flex-wrap gap-2">{earned.map((ok,i)=>ok&&<span key={i} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-2 text-xs font-semibold"><Check size={14}/>{c.achievement[i]}</span>)}</div>{!earned.some(Boolean)&&<p className="text-sm">{c.noMilestone}</p>}</section>}{!compact&&!d.self&&milestones.target&&<p className="flex items-center gap-2 rounded-xl bg-primary/10 p-3 font-semibold"><Trophy size={18} aria-hidden/>{next.achieved}</p>}
 {compact?<Button asChild><Link to="/progress" search={{profile:athlete,goal:false}}>{labels.open}<ArrowUpRight size={18}/>{unread>0&&<bdi aria-label={c.updates}>{unread}</bdi>}</Link></Button>:<>
 {(d.self||!d.staff)&&<section className="grid gap-2"><h4 className="flex gap-2 font-semibold"><Bell size={18}/>{c.updates}{unread>0&&<bdi>{unread}</bdi>}</h4>{!d.updates.length&&<p className="text-sm">{c.empty}</p>}{markError&&<p role="alert">{c.error}</p>}<ul className="grid gap-2">{d.updates.map(u=><li key={u.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2"><span className={u.read?'text-sm text-muted-foreground':'text-sm font-semibold'}>{c.events[u.kind]} · {fmtDate(u.createdAt,locale)}</span>{!u.read&&<Button variant="ghost" size="sm" disabled={!!marking} onClick={()=>void read(u.id)}>{c.read}</Button>}</li>)}</ul></section>}
 {!!d.history.length&&<details><summary>{c.history}</summary><ul className="grid gap-1 pt-2 text-sm">{d.history.map((h,i)=><li key={h.changedAt+i}>{fmtDate(h.changedAt,locale)} · {c.metric[metrics.indexOf(h.metric)]} · <bdi>{h.target} {c.cm}</bdi> · {c.methods[methods.indexOf(h.method)]} · {c.shoes[shoes.indexOf(h.shoes)]}{!h.active?' · —':''}</li>)}</ul></details>}</>}
 </section>;
}
function Select<T extends string>({label,items,labels,value,onChange,disabled=false,nullable=false}:{label:string;items:readonly T[];labels:readonly string[];value:T|'';onChange:(v:T|'')=>void;disabled?:boolean;nullable?:boolean}){
 return <label className="grid gap-1 text-sm">{label}<select className="admin-select min-h-11" disabled={disabled} value={value} onChange={e=>onChange(e.target.value as T|'')}>{nullable&&<option value="">—</option>}{items.map((x,i)=><option key={x} value={x}>{labels[i]}</option>)}</select></label>;
}
function useSave<T>(save:(data:T)=>Promise<unknown>,done:()=>Promise<void>){
 const lock=useRef(false);const [pending,setPending]=useState<T|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const run=async(v:T)=>{if(lock.current)return;lock.current=true;setPending(v);setBusy(true);setError(false);try{await save(v);await done();}catch{setError(true);}finally{lock.current=false;setBusy(false);}};
 return {pending,busy,error,run};
}
function SaveBar<T>({c,s,data,valid,done}:{c:Words;s:ReturnType<typeof useSave<T>>;data:T;valid:boolean;done:()=>Promise<void>}){
 return <>{s.error&&<p role="alert">{c.error}</p>}<div className="flex gap-2"><Button disabled={s.busy||(!s.pending&&!valid)} onClick={()=>void s.run(s.pending??data)}>{s.pending?c.retry:c.save}</Button><Button variant="outline" disabled={s.busy} onClick={()=>void done()}>{s.pending?c.reload:c.cancel}</Button></div></>;
}
function ProfileEditor({athlete,d,done}:{athlete:string;d:AthleteCardData;done:()=>Promise<void>}){
 const {locale}=useLocale(),c=texts[locale],save=useServerFn(saveAthleteCard);
 const [v,set]=useState<CardInput>(()=>({...d.profile,athlete,operation:crypto.randomUUID()}));
 const s=useSave((data:CardInput)=>save({data}),done);
 const patch=(p:Partial<CardInput>)=>set(old=>({...old,...p}));
 return <div className="grid gap-3"><fieldset disabled={!!s.pending} className="grid gap-2">{d.staff&&<><Select label={c.role} items={positions} labels={c.positions} value={v.position??''} nullable onChange={position=>patch({position:position||null})}/><label>{c.jersey}<Input value={v.jersey??''} inputMode="numeric" type="number" min={1} max={99} onChange={e=>patch({jersey:e.target.value?Number(e.target.value):null})}/></label><Select label={c.hand} items={['left','right'] as const} labels={c.side} value={v.dominantHand??''} nullable onChange={dominantHand=>patch({dominantHand:dominantHand||null})}/><Select label={c.arm} items={['left','right'] as const} labels={c.side} value={v.hittingArm??''} nullable onChange={hittingArm=>patch({hittingArm:hittingArm||null})}/></>}
 <Select label={c.color} items={accents} labels={c.accents} value={v.accent} onChange={accent=>accent&&patch({accent})}/></fieldset><SaveBar c={c} s={s} data={v} valid={cardInput.safeParse(v).success} done={done}/></div>;
}
function GoalEditor({athlete,d,done}:{athlete:string;d:AthleteCardData;done:()=>Promise<void>}){
 const {locale}=useLocale(),c=texts[locale],save=useServerFn(saveNumericGoal),g=d.goal;
 const [v,set]=useState<GoalInput>(()=>({athlete,operation:crypto.randomUUID(),metric:g?.metric??'approach_touch',method:g?.method??'wall',shoes:g?.shoes??'shoes',target:g?.target??0,dueOn:g?.dueOn??null,active:g?.active??true,revision:g?.revision??0}));
 const s=useSave((data:GoalInput)=>save({data}),done);
 const patch=(p:Partial<GoalInput>)=>set(old=>({...old,...p}));
 return <div className="grid gap-3"><p className="text-xs">{c.shared}</p><fieldset disabled={!!s.pending} className="grid gap-2"><Select label={c.goal} items={metrics} labels={c.metric} value={v.metric} onChange={metric=>metric&&patch({metric})}/><Select label={c.method} items={methods} labels={c.methods} value={v.method} onChange={method=>method&&patch({method})}/><Select label={c.footwear} items={shoes} labels={c.shoes} value={v.shoes} onChange={shoes=>shoes&&patch({shoes})}/><label>{c.target} ({c.cm})<Input type="number" inputMode="numeric" min={1} max={400} value={v.target||''} onChange={e=>patch({target:Number(e.target.value)})}/></label><label>{c.due}<Input type="date" value={v.dueOn??''} onChange={e=>patch({dueOn:e.target.value||null})}/></label><label className="flex items-center gap-2"><input type="checkbox" checked={v.active} onChange={e=>patch({active:e.target.checked})}/>{c.active}</label></fieldset><SaveBar c={c} s={s} data={v} valid={goalInput.safeParse(v).success} done={done}/></div>;
}

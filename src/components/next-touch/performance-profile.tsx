import { familySeries, type FamilyCounts } from '@/lib/next-touch/family-stat-counts';
import { useState } from 'react';
import { ArrowUpRight, Activity, X } from 'lucide-react';
import type { Locale } from '@/lib/next-touch/locales';
import { skills, type Skill, type Attempt } from '@/lib/next-touch/player-attempts';
import { exampleIds, exampleLog, exampleMeasurements, jumpReport, profileSeries } from '@/lib/next-touch/performance-profile';

const labels = {
  he:{title:'הביצועים שלי',demo:'פרופיל לדוגמה · נתונים מומצאים',practice:'ניסיונות שנרשמו בתרגול בלבד',name:'מיה לוי',back:'חזרה',all:'כל המשחקים',game:'משחק',trend:'מגמה לפי משחק',court:'אזור המגע',net:'רשת',none:'אין ניסיונות מתועדים',more:'בחירת אזור מציגה את הנתונים שלו',metric:['התקפות מנצחות','אייסים','קבלות חיוביות','הצלות','חסימות לנקודה'],skills:['התקפה','הגשה','קבלה','הגנה','חסימה'],fault:'שגיאות',eff:'יעילות התקפה',in:'הגשות מוצלחות כולל אייסים',unknown:'אזור לא ידוע',jump:'קפיצת התקפה',touch:'שיא נגיעה',height:'שיא קפיצה',goal:'יעד נגיעה',left:'נותרו ליעד',unit:'ס״מ',reach:'גובה נגיעה בעמידה',data:'מדידה אחרונה · קיר, עם נעליים',empty:'אין מדידות תואמות בתרגול הזה',note:'היעד זמני ומתאפס ביציאה',hint:'המספרים מציינים סדר משחקים'},
  en:{title:'My performance',demo:'Sample profile · fictional data',practice:'Recorded practice attempts only',name:'Maya Levi',back:'Back',all:'All matches',game:'Match',trend:'Trend by match',court:'Contact zone',net:'Net',none:'No recorded attempts',more:'Tap a zone for its breakdown',metric:['Attack kills','Aces','Positive receptions','Successful digs','Point blocks'],skills:['Attack','Serve','Receive','Dig','Block'],fault:'Errors',eff:'Attack efficiency',in:'Serves in including aces',unknown:'Unknown zone',jump:'Approach jump',touch:'Best touch',height:'Best jump',goal:'Touch goal',left:'To goal',unit:'cm',reach:'Standing reach',data:'Last measurement · wall, shoes on',empty:'No paired measurements in this practice',note:'Temporary goal resets on exit',hint:'Numbers show match order'},
  ru:{title:'Мои результаты',demo:'Демопрофиль · вымышленные данные',practice:'Только записанные попытки',name:'Майя Леви',back:'Назад',all:'Все матчи',game:'Матч',trend:'Динамика по матчам',court:'Зона касания',net:'Сетка',none:'Нет записанных попыток',more:'Нажмите на зону для подробностей',metric:['Выигранные атаки','Эйсы','Позитивный приём','Успешная защита','Результативные блоки'],skills:['Атака','Подача','Приём','Защита','Блок'],fault:'Ошибки',eff:'Эффективность атаки',in:'Успешные подачи с эйсами',unknown:'Неизвестная зона',jump:'Прыжок с разбега',touch:'Лучшее касание',height:'Лучший прыжок',goal:'Цель касания',left:'До цели',unit:'см',reach:'Досягаемость стоя',data:'Последний замер · у стены, в обуви',empty:'Нет парных измерений',note:'При выходе цель сбрасывается',hint:'Цифры показывают порядок матчей'}
};
const percent=(n:number|null|undefined)=>n==null?'—':n+'%';
const samples=exampleLog();
function heat(n:number|null) {
  if (n===null) return '#465268';
  // Fixed success scale across games, with a text label on every cell.
  return n>=75?'#006045':n>=55?'#00776e':n>=50?'#1358ba':n>=40?'#263f87':'#202d53';
}
type Practice={recorded?:boolean;team:string;athlete:string;name:string;ids:string[];log:Attempt[]};
export function PerformanceProfile({locale,practice,close}:{locale:Locale;practice?:Practice;close:()=>void}){
  return <ProfileView locale={locale} close={close} mode={practice?'practice':'example'} data={practice??{log:samples,ids:exampleIds,team:'demo',athlete:'demo-7',name:labels[locale].name}}/>;
}

// Render only after an authorized response. Unmount on scope change, denial or sign-out.
export function FamilyPerformanceProfile({locale,counts,close}:{locale:Locale;counts:FamilyCounts;close:()=>void}){
  return <ProfileView locale={locale} close={close} mode="family" counts={counts}/>;
}
type ViewProps = {locale:Locale;close:()=>void} & ({mode:'family';counts:FamilyCounts}|{mode:'practice'|'example';data:Practice});
function ProfileView(props:ViewProps){
  const {locale,close}=props;
  const l=labels[locale];
  const [skill,pick]=useState<Skill>('attack');
  const [which,show]=useState<number|null>(null);
  const [zone,mark]=useState<number|null>(null);
  const [goal,setGoal]=useState(285);
  const {summary,points}=props.mode==='family'?familySeries(props.counts,skill):
    profileSeries(props.data.log,props.data.team,props.data.athlete,skill,props.data.ids);
  const view=which===null?summary:points[which];
  const selected=zone===null?null:view?.zones[zone];
  const jump=jumpReport(props.mode==='example'?exampleMeasurements:[],props.mode==='family'?'':props.data.athlete,goal);
  const last=jump.pairs.at(-1);
  const errors=view?.breakdown.find(b=>b.result==='error');
  const metric=l.metric[skills.indexOf(skill)];
  const coords=points.map((p,i)=>p?{x:10+280*i/Math.max(1,points.length-1),y:92-0.82*(p.primary.percent??0)}:null);
  const selectGame=(i:number|null)=>{show(i);mark(null)};
  return <section className="ntp" data-profile>
    <div className="ntp-head"><span><Activity size={18}/>{props.mode==='family'?({he:'צפייה בלבד',en:'Read only',ru:'Только просмотр'}[locale]):props.mode==='practice'?(props.data.recorded?({he:'נתוני משחק מתועדים',en:'Recorded match samples',ru:'Записанные данные матчей'})[locale]:l.practice):l.demo}</span><button aria-label={l.back} onClick={close}><X size={20}/></button></div>
    <h2>{props.mode==='family'?({he:'ביצועי משחק',en:'Match performance',ru:'Результаты матчей'}[locale]):props.data.name} {props.mode==='example'&&<small dir="ltr">#07</small>}</h2>
    <div className="ntp-tabs">{skills.map((k,i)=><button key={k} data-skill={k} aria-pressed={k===skill} onClick={()=>{pick(k);mark(null)}}>{l.skills[i]}</button>)}</div>
    <div className="ntp-hero" key={skill}>
      <div className="ntp-space"><span>{metric}</span><button onClick={()=>selectGame(null)} aria-pressed={which===null}>{l.all}</button></div>
      <div className="ntp-value"><bdi data-profile-rate>{percent(view?.primary.percent)}</bdi><bdi>{view?.n?view.primary.value+' / '+view.n:l.none}</bdi></div>
      <div className="ntp-space"><strong>{l.trend}</strong><span>{which===null?l.all:l.game+' '+(which+1)}</span></div>
      <svg viewBox="0 0 300 100" aria-hidden="true" width="100%">
        {[10,51,92].map(y=><path key={y} d={'M10 '+y+'h280'} stroke="#ffffff42" strokeDasharray="3 4"/>)}
        {coords.map((p,i)=>{const prev=coords[i-1];return p&&<g key={i}>{prev&&<line x1={prev.x} y1={prev.y} x2={p.x} y2={p.y} stroke="#dfff62" strokeWidth="3"/>}<circle cx={p.x} cy={p.y} r={which===i?7:4} fill={which===i?'white':'#dfff62'}/></g>})}
      </svg>
      <div dir="ltr" className="ntp-games" aria-label={l.hint}>{points.map((p,i)=><button key={i} data-game={i} aria-label={l.game+' '+(i+1)+' '+percent(p?.primary.percent)} aria-pressed={which===i} onClick={()=>selectGame(i===which?null:i)}>{i+1}<small>{percent(p?.primary.percent)}</small></button>)}</div>
    </div>
    {view?.n?<div className="ntp-rows">{errors&&<p>{l.fault}<bdi>{errors.value}/{view.n} · {percent(errors.percent)}</bdi></p>}
      {skill==='attack'&&<p>{l.eff}<bdi>{percent(view.efficiency)}</bdi></p>}
      {view.servesIn&&<p>{l.in}<bdi>{view.servesIn.value}/{view.n} · {percent(view.servesIn.percent)}</bdi></p>}
    </div>:null}
    {skill!=='serve'&&<><h3>{l.court}</h3><div className="ntp-space"><small>{l.more}</small><b>{l.net}</b></div>
      {view && <div className="ntp-court" dir="ltr">{view?.zones.slice(0,6).map((z,i)=><button key={z.area} data-area={z.area} aria-pressed={zone===i} onClick={()=>mark(i===zone?null:i)}
        style={{backgroundColor:heat(z.primary.percent)}}>
        <small>{z.area}</small><strong>{percent(z.primary.percent)}</strong><span>{z.n?z.primary.value+'/'+z.n:'—'}</span>
      </button>)}</div>}
      <p aria-live="polite" data-zone-info>{selected?l.court+' '+selected.area+' · '+metric+' ':null}{selected&&<bdi>{selected.n?selected.primary.value+'/'+selected.n+' · '+percent(selected.primary.percent):l.none}</bdi>}</p>
      {!!view?.zones[6]?.n&&<small>{l.unknown} · <bdi>{view.zones[6].primary.value}/{view.zones[6].n}</bdi></small>}</>}
    {props.mode!=='family'&&<><h3>{l.jump} <ArrowUpRight size={20}/></h3>
    {last?<div className="ntp-jump">
      <div className="ntp-space">{[[l.touch,jump.best],[l.height,jump.jump],[l.left,jump.gap]].map(([k,v])=><span key={k}>{k}<strong>{v} <small>{l.unit}</small></strong></span>)}</div>
      <p>{l.data} · <bdi>{last.observedOn}</bdi><br/>{l.reach} · <bdi>{last.reach} {l.unit}</bdi><br/><bdi dir="ltr">{last.touch} − {last.reach} = {last.value}</bdi> {l.unit}</p>
      <label>{l.goal} · <bdi>{goal} {l.unit}</bdi><input data-target type="range" min={jump.best??0} max={320} value={goal} onChange={e=>setGoal(Number(e.target.value))}/></label>
      <small>{l.note}</small>
    </div>:<p>{l.empty}</p>}</>}
  </section>
}

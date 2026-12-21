import { PerformanceProfile } from './performance-profile';
import { useRef, useState } from 'react';
import type { MatchDetail } from '@/lib/next-touch/match-center-model';
import type { Locale } from '@/lib/next-touch/locales';
import { addAttempt, court, personalTotals, outcomes, skills, summarize, type Area, type Attempt, type Outcome, type Skill } from '@/lib/next-touch/player-attempts';

const copy = {
  he: {
    title:'ביצועים אישיים', note:'פירוט הנקודה נספר אוטומטית. כאן מוסיפים רק ניסיונות אחרים. רענון מאפס את התרגול.',
    team:'כל הצד', set:'מערכה', all:'כל המערכות', area:'אזור המגע', unknown:'לא ידוע', net:'רשת', player:'בחירת שחקן או שחקנית', undo:'ביטול ניסיון אחרון', total:'ניסיונות', efficiency:'יעילות התקפה', formula:'(מנצחות פחות שגיאות) חלקי כל ניסיונות ההתקפה', record:'רישום ניסיון', viewing:'סיכום בלבד', last:'נרשם',
    attack:'התקפה', serve:'הגשה', receive:'קבלה', dig:'הגנה', block:'חסימה',
    kill:'מנצחת', defended:'המשך משחק', error:'שגיאה', ace:'אייס', inPlay:'נכנסה למגרש', positive:'קבלה חיובית', playable:'כדור למשחק', saved:'הצלה', missed:'ללא הצלחה', stuff:'חסימה לנקודה', touch:'המשך משחק',
  },
  en: {
    title:'Player performance', note:'Point details count automatically. Add only other attempts here. Refresh resets practice.',
    team:'Entire side',set:'Set',all:'All sets',area:'Contact zone',unknown:'Unknown',net:'Net',player:'Player',undo:'Undo last attempt',total:'Attempts',efficiency:'Attack efficiency',formula:'(Kills − errors) / all attacks',record:'Record attempt',viewing:'Summary only',last:'Recorded',
    attack:'Attack',serve:'Serve',receive:'Pass',dig:'Dig',block:'Block',
    kill:'Kill',defended:'In play',error:'Error',ace:'Ace',inPlay:'In play',positive:'Positive pass',playable:'Playable',saved:'Saved',missed:'Missed',stuff:'Stuff block',touch:'In play',
  },
  ru: {
    title:'Личная статистика',note:'Детали очка учтены автоматически. Здесь добавляйте только другие попытки. Обновление сбросит демо.',
    team:'Вся команда',set:'Партия',all:'Все партии',area:'Зона касания',unknown:'Неизвестно',net:'Сетка',player:'Игрок',undo:'Отменить попытку',total:'Попытки',efficiency:'Эффективность атаки',formula:'(Выигранные атаки − ошибки) / все атаки',record:'Записать попытку',viewing:'Только итог',last:'Записано',
    attack:'Атака',serve:'Подача',receive:'Приём',dig:'Защита',block:'Блок',
    kill:'Очко',defended:'Игра идёт',error:'Ошибка',ace:'Эйс',inPlay:'В игре',positive:'Позитивный',playable:'В игре',saved:'Спасение',missed:'Неудача',stuff:'Блок на очко',touch:'Игра идёт',
  },
};
const pct = (n: number | null) => n === null ? '—' : n + '%';

// This component receives only synthetic participants. Samples never enter MatchPort.
export function DemoAttempts({persist,remove,readOnly=false,d, eligible, locale, log, change, disabled}: {
  persist?:(item:Attempt,participantId:string)=>void;remove?:(id:string)=>void;
  readOnly?:boolean;d: MatchDetail; eligible: ReadonlySet<string>; locale: Locale; log: Attempt[]; change: (fn: (rows: Attempt[]) => Attempt[]) => void; disabled: boolean;
}) {
  const c = copy[locale];
  const live = d.sets.find(s => s.status === 'live');
  const [side, chooseSide] = useState<0|1>(0);
  const [who, choose] = useState('');
  const [skill, select] = useState<Skill>('attack');
  const [zone, mark] = useState<Area>('unknown');
  const [setId, showSet] = useState('');
  const [history, showHistory] = useState(false);
  const labels = {
    he: ['המשחק הזה', 'כל משחקי התרגול', 'משחקים עם ניסיונות', 'הגשות שעברו בהצלחה'],
    ru: ['Этот матч', 'Все учебные матчи', 'Матчи с попытками', 'Удачные подачи'],
    en: ['This match', 'All practice matches', 'Matches with samples', 'Serves in'],
  }[locale];
  const [profile, openProfile] = useState(false);
  const lastTap = useRef(-Infinity);
  if (!d.match) return null;
  const matchId = d.match.id;
  const pool = d.participants.filter(p => p.side === side);
  const person = pool.find(p => p.athlete_id === who);
  const teamId = d.match.team_id;
  const scope = { teamId, matchId, side, skill, athleteId: person?.athlete_id, setId: setId || undefined };
  const cumulative = history && person ? personalTotals(log, teamId, person.athlete_id, skill, eligible) : null;
  const stats = cumulative ?? summarize(log, scope);
  const last = log.filter(x => !x.id.startsWith("rally-") && !x.id.startsWith("pass-") && !x.id.startsWith("block-") && x.matchId === matchId && x.side === side && x.athleteId === who && x.skill === skill && (!setId || x.setId === setId)).at(-1);
  const edit = !readOnly && (!persist||!!live?.state.court[side].some(x=>x.participant_id===person?.id)) && !cumulative && d.match.status !== 'cancelled' && !!person && !!live && (!setId || setId === live.id) && !disabled;
  function record(result: Outcome) {
    if (!edit || !live || !person) return;
    const now = performance.now();
    if (now - lastTap.current < 350) return;
    lastTap.current = now;
    const item = { id: crypto.randomUUID(), teamId, matchId, setId: live.id, side, athleteId: person.athlete_id, skill, result, area: skill === 'serve' ? 'service' : zone };
    if(persist)persist(item,person.id);else change(rows => addAttempt(rows, item));
  }
  return <details className="nt-samples" data-attempts>
    <summary>{c.title} <bdi>{stats.n ? stats.primary.value + '/' + stats.n : '＋'}</bdi></summary>
    <p className="mc-muted">{(readOnly||persist)?({he:'ניסיונות מתועדים בלבד. כאן מוסיפים נגיעות שלא נכללו בפירוט הנקודה.',en:'Recorded attempts only. Add other contacts that were not included in rally details.',ru:'Добавляйте только касания, не учтённые в деталях розыгрыша.'})[locale]:c.note}</p>
    <div className="flex gap-2 my-2">
      {([0,1] as const).map(n => <button key={n} disabled={!d.participants.some(p=>p.side===n)} aria-pressed={side===n} onClick={()=>{showHistory(false);chooseSide(n); choose('');mark('unknown')}}>{n?'B':'A'}</button>)}
      <select disabled={!!cumulative} aria-label={c.set} value={setId} onChange={e=>showSet(e.target.value)}><option value="">{c.all}</option>{d.sets.map(s=><option key={s.id} value={s.id}>{c.set} {s.number}</option>)}</select>
    </div>
    <select aria-label={c.player} data-player value={who} onChange={e=>{showHistory(false);choose(e.target.value);mark('unknown')}}>
      <option value="">{c.team}</option>{pool.map(p=><option key={p.id} value={p.athlete_id}>{p.jersey_number!=null?'#'+p.jersey_number+' · ':''}{p.name}</option>)}
    </select>
    <div className="flex flex-wrap my-2 gap-1">{skills.map(k=><button key={k} aria-pressed={skill===k} onClick={()=>{select(k);mark('unknown')}}>{c[k]}</button>)}</div>
    {person && !readOnly && !persist && <div className="flex flex-wrap gap-2 my-2">
      <button data-current aria-pressed={!history} onClick={()=>showHistory(false)}>{labels[0]}</button>
      <button data-history aria-pressed={history} onClick={()=>{showSet('');showHistory(true)}}>{labels[1]}</button>
    </div>}
    {cumulative && <p data-game-count>{labels[2]} · {cumulative.games.length}</p>}
    {stats.servesIn && <div>{labels[3]} <bdi>{stats.servesIn.value}/{stats.n} · {pct(stats.servesIn.percent)}</bdi></div>}
    {person&&!readOnly&&!persist&&<button data-player-profile aria-expanded={profile} onClick={()=>openProfile(!profile)}>{{he:'פרופיל ביצועים',en:'Player profile',ru:'Профиль игрока'}[locale]}</button>}
    {profile && person && <PerformanceProfile key={person.athlete_id} locale={locale} close={()=>openProfile(false)}
      practice={{team:teamId,athlete:person.athlete_id,name:person.name,ids:Array.from(new Set(log.filter(a=>a.teamId===teamId&&eligible.has(a.matchId)&&a.athleteId===person.athlete_id).map(a=>a.matchId))),log}}/>}
    <div className="nt-ratio" aria-live="polite"><span>{c[stats.primary.result]}<br/><bdi>{stats.primary.value} / {stats.n}</bdi></span><strong dir="ltr">{pct(stats.primary.percent)}</strong></div>
    {stats.breakdown.slice(1).map(b=><div className="flex justify-between" key={b.result}><span>{c[b.result]}</span><bdi>{b.value} / {stats.n} · {pct(b.percent)}</bdi></div>)}
    {skill==='attack' && <p>{c.efficiency} <bdi>{pct(stats.efficiency)}</bdi><small className="block mc-muted">{c.formula}</small></p>}
    {skill!=='serve' && <><div className="flex justify-between mt-3"><b>{c.area}</b><span>{c.net}</span></div>
      <div className="nt-zones" dir="ltr">{[...court,'unknown' as const].map(z=>{
        const v=stats.zones.find(x=>x.area===z)!;
        return <button key={z} data-zone={z} disabled={!edit} aria-pressed={zone===z && edit} onClick={()=>mark(z)}>
          <b>{z==='unknown'?c.unknown:z}</b><span>{v.n?v.primary.value+'/'+v.n+' · '+pct(v.primary.percent):'—'}</span>
        </button>;
      })}</div></>}
    {edit ? <><b>{c.record} · <bdi>{person?.name}</bdi></b>
      <div className="flex gap-1 mt-1">{outcomes[skill].filter(result=>!persist || !(["kill","ace","error","stuff"] as string[]).includes(result)).map(result=><button key={result} data-result={result} onClick={()=>record(result)}>{c[result]}</button>)}</div>
      {last && <div className="flex flex-wrap gap-2 items-center mt-2"><small>{c.last} · {c[last.result]} {typeof last.area==='number'?last.area:''}</small>
        <button data-undo-attempt onClick={()=>remove?remove(last.id):change(rows=>rows.filter(x=>x.id!==last.id))}>{c.undo}</button></div>}</>
      : <p className="mc-muted">{!who ? c.player : c.viewing}</p>}
  </details>;
}

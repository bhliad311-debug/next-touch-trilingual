import {useState} from 'react';
import type {Locale} from '@/lib/next-touch/locales';
import type {MatchDetail} from '@/lib/next-touch/match-center-model';
import {COURT_ORDER} from '@/lib/next-touch/match-center-model';
import {destinations,farCourt,type Touch,type System} from '@/lib/next-touch/guided-rally';
import type {Side} from '@/lib/next-touch/match-model';
export const courtCopy={
 he:['סדר רגיל','מערך 5–1','מיקום המוסר בפתיחה','סיבוב עם כיוון השעון רק כשזוכים בהגשה','איפה הכדור נחת?','מגרש היריבה','הצד התוקף','רשת','לא ראיתי','הוספת ניסיון חסימה','מי ניסה לחסום?','איפה הייתה החסימה?','נגיעה בחסימה','ללא מגע','מפת נחיתות · התקפות מנצחות','כל השחקנים','כל המכות','הנחתה','חור','נחיתות שתועדו','פירוט נוסף זמין במסך הזה בלבד ונמחק ברענון או ביציאה.','מקור','יעד','כל המערכות','הרכב לראלי הבא','ללא נחיתה במגרש','רק יעדים שסומנו נספרים. בלוק אאוט מוצג בנפרד.','הסרת קבלה','הסרת חסימה','עמדת פתיחה','הערכה לפי עמדות הסבב. מיקום המגע נבחר בנפרד.'],
 en:['Standard','5–1 system','Starting setter zone','Rotate clockwise only when gaining serve','Where did it land?','Opposing court','Attacking side','Net','Unknown','Add block attempt','Who tried to block?','Block zone','Block touch','No touch','Landing map · winning attacks','All players','All shots','Spike','Tip','Recorded landings','Extra details last only on this screen until reload or exit.','From','To','All sets','Next rally lineup','No in-court landing','Only recorded targets count. Block outs are separate.','Remove reception','Remove block','Starting slot','Rotation slots shown. Choose the actual contact separately.'],
 ru:['Обычная','Система 5–1','Стартовая зона связующего','Переход по часовой стрелке только при переходе подачи','Куда упал мяч?','Поле соперника','Сторона атаки','Сетка','Неизвестно','Добавить попытку блока','Кто ставил блок?','Зона блока','Касание','Без касания','Карта попаданий · выигранные атаки','Все игроки','Все удары','Атака','Скидка','Отмеченные попадания','Дополнительные данные исчезнут при выходе или обновлении.','Откуда','Куда','Все партии','Расстановка на следующий розыгрыш','Мяч вне площадки','Учтены только отмеченные зоны. Блок-аут отдельно.','Убрать приём','Убрать блок','Исходная зона','Показаны зоны расстановки. Укажите место касания отдельно.']
} as const;
export function SystemPicker({locale,mode,choose,disabled=false}:{locale:Locale;mode:System;choose:(m:System)=>void;disabled?:boolean}){
 const l=courtCopy[locale];
 return <div className="rc-picker"><div>{(['classic','51'] as const).map((m,i)=><button disabled={disabled} type="button" key={m} data-system={m} aria-pressed={mode===m} onClick={()=>choose(m)}>{l[i]}</button>)}</div><small>{l[3]}</small></div>
}
export function Target({locale,origin,choose}:{locale:Locale;origin:number|null;choose:(n:number|null)=>void}){
 const l=courtCopy[locale];
 return <><h3>{l[4]}</h3><div className="rc-field">
 <small>{l[5]}</small><div className="rc-six" dir="ltr">{farCourt.map(z=><button key={z} data-target={z} onClick={()=>choose(z)}>{z}</button>)}</div>
 <div className="rc-net">{l[7]}</div>
 <div className="rc-six rc-near" dir="ltr">{COURT_ORDER.map(z=><span key={z} data-origin={origin===z}>{z}</span>)}</div><small>{l[6]}</small></div>
 <button onClick={()=>choose(null)}>{l[8]}</button></>
}
export function Landings({d,extra,locale,persisted=false}:{persisted?:boolean;d:MatchDetail;extra:Record<string,Touch>;locale:Locale}){
 const [side,s]=useState<Side>(0),[player,p]=useState(''),[kind,k]=useState(''),[set,t]=useState('');
 const l=courtCopy[locale],counts=destinations(d,extra,side,player,kind,set),max=Math.max(...counts,1);
 const out=d.events.filter(e=>!e.voided_at&&e.acting_side===side&&extra[e.id]?.revision===e.revision&&extra[e.id]?.finish==='blockOut'&&(!player||player===e.participant_id)&&(!set||set===e.set_id)).length;
 return <details data-landings className="rc-map"><summary>{l[14]}</summary>
 <div className="rc-filters">
 <select aria-label="A / B" value={side} onChange={e=>{s(+e.target.value as Side);p('')}}><option value="0">{d.match?.home_label||'A'}</option><option value="1">{d.match?.away_label||'B'}</option></select>
 <select aria-label={l[15]} value={player} onChange={e=>p(e.target.value)}><option value="">{l[15]}</option>{d.participants.filter(a=>a.side===side).map(a=><option key={a.id} value={a.id}>{a.jersey_number??''} {a.name}</option>)}</select>
 <select aria-label={l[16]} value={kind} onChange={e=>k(e.target.value)}><option value="">{l[16]}</option><option value="attack_kill">{l[17]}</option><option value="tip">{l[18]}</option></select>
 <select aria-label={l[23]} value={set} onChange={e=>t(e.target.value)}><option value="">{l[23]}</option>{d.sets.map(x=><option key={x.id} value={x.id}>{x.number}</option>)}</select>
 </div>
 <p>{l[19]} · <b data-total>{counts.reduce((a,b)=>a+b,0)}</b></p>
 <div className="rc-field"><small>{l[5]}</small><div className="rc-six" dir="ltr">{farCourt.map(z=><span key={z} data-hit={z} style={{background:'rgba(242,92,38,'+(.08+.78*counts[z]!/max)+')'}}>{z}<b>{counts[z]}</b></span>)}</div><div className="rc-net">{l[7]}</div></div>
 {!kind&&<p>{({he:'בלוק אאוט',en:'Block out',ru:'Блок-аут'})[locale]} · {out}</p>}
 <small>{l[26]} {!persisted&&l[20]}</small></details>
}

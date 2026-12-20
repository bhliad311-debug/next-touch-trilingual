import { useState } from 'react';
import './practice-preview.css';

const labels = {
 he: {
   badge:'הדגמה • בלי הרשמה', tabs:['האימון הבא','אתגר מגרש','ההתקדמות שלי'],
   day:'יום שלישי • אולם לדוגמה', goal:'עובדים על קבלה בזוגות', task:'לפני שהכדור מגיע, קוראים ״שלי!״ ומכוונים את הקבלה אל השותף או השותפה.',
   warm:'חימום ותנועה לצדדים', drill:'קבלה בזוגות', game:'משחקון קבוצתי', min:'דק׳',
   question:'איפה עמדה', net:'רשת', hint:'מסתכלים לכיוון הרשת. נוגעים באזור המתאים.', again:'כמעט! נסו אזור אחר.', win:'בול! זאת עמדה', next:'לעמדה הבאה', points:'עמדות שזיהיתם',
   score:'כמה הגשות נכנסו?', explain:'נסו לסמן עשר הגשות. המספר מתעדכן בכל לחיצה.', good:'בפנים', bad:'בחוץ', undo:'ביטול', restart:'שוב', done:'סיימתם עשר הגשות!', result:'הגשות מוצלחות',
   privacy:'הכול כאן לדוגמה. התוצאות מתאפסות ברענון.', start:'מתחילים באתגר', parents:'להורים', about:'הבטא מיועדת רק למתאמנים של ליעד. תיאום הצטרפות, שאלות על פרטיות ובקשות להסרת מידע אפשר להפנות לליעד ישירות בהודעה פרטית.'
 },
 en: {
   badge:'Demo • No account needed', tabs:['Next practice','Court quiz','My progress'],
   day:'Tuesday • Sample gym', goal:'Partner passing', task:'Call “Mine!” before the ball arrives and pass to your partner.',
   warm:'Warm-up and lateral movement', drill:'Partner passing', game:'Team game', min:'min',
   question:'Where is position', net:'Net', hint:'Face the net and tap a zone.', again:'Almost! Try another zone.', win:'Correct! Position', next:'Next position', points:'Positions found',
   score:'How many serves landed in?', explain:'Try scoring ten serves. Each tap updates your result.', good:'In', bad:'Out', undo:'Undo', restart:'Restart', done:'Ten serves completed!', result:'Successful serves',
   privacy:'Sample data only. Reload to clear your results.', start:'Try the court quiz', parents:'For parents', about:'This private beta is for players training with Liad. Send Liad a private message about joining, privacy or data removal.'
 },
 ru: {
   badge:'Демо • Без регистрации', tabs:['Тренировка','Площадка','Мой прогресс'],
   day:'Вторник • Пример зала', goal:'Приём в парах', task:'До касания крикните «Я!» и направьте мяч партнёру.',
   warm:'Разминка и приставные шаги', drill:'Приём в парах', game:'Командная игра', min:'мин',
   question:'Где зона', net:'Сетка', hint:'Встаньте лицом к сетке и выберите зону.', again:'Попробуйте другую зону.', win:'Верно! Зона', next:'Следующая зона', points:'Найдено зон',
   score:'Сколько подач попало в площадку?', explain:'Отметьте десять подач. Результат меняется после каждого нажатия.', good:'В поле', bad:'Аут', undo:'Отменить', restart:'Заново', done:'Десять подач выполнено!', result:'Удачные подачи',
   privacy:'Это пример. Обновление страницы сбросит результаты.', start:'Найти зону', parents:'Родителям', about:'Закрытая бета для тех, кто тренируется у Лиада. Чтобы присоединиться, задать вопрос о данных или попросить их удалить, напишите Лиаду лично.'
 },
};

const zones = [4,3,2,5,6,1];
const order = [1,4,6,2,5,3];

export function PracticePreview({ locale }: { locale: keyof typeof labels }) {
 const c = labels[locale];
 const [tab, show] = useState(0);
 const [round, advance] = useState(0);
 const [pick, choose] = useState(0);
 const [serves, update] = useState<boolean[]>([]);
 const zone = order[round];
 const solved = zone === pick;
 const full = serves.length === 10;
 const hits = serves.filter(Boolean).length;
 const add = (hit: boolean) => update(old => old.length < 10 ? [...old, hit] : old);
 return <section className="nt-demo" dir={locale === 'he' ? 'rtl' : 'ltr'}>
   <div className="nt-label">{c.badge}</div>
   <div className="nt-tabs">{c.tabs.map((text,i) => <button type="button" key={i} aria-pressed={tab === i} onClick={() => show(i)}>{text}</button>)}</div>
   <div className="nt-stage" key={tab}>
    {tab === 0 && <>
     <div className="nt-time"><bdi dir="ltr">17:30</bdi><span>{c.day}</span></div>
     <h2>{c.goal}</h2><p>{c.task}</p>
     {[c.warm,c.drill,c.game].map((text,i) => <div className="nt-row" key={i}><strong>{text}</strong><span>{[10,20,30][i]} {c.min}</span></div>)}
     <button type="button" className="nt-primary" onClick={() => show(1)}>{c.start}</button>
    </>}
    {tab === 1 && <>
     <h2>{c.question} {zone}?</h2>
     <p aria-live="polite">{solved ? c.win + ' ' + zone : pick ? c.again : c.hint}</p>
     <div className="nt-net">{c.net}</div>
     <div className="nt-court" dir="ltr">{zones.map((z,i) =>
      <button type="button" key={z} aria-label={['↖','↑','↗','↙','↓','↘'][i]} disabled={solved}
       data-hit={pick === z ? solved ? 'yes' : 'no' : ''} onClick={() => choose(z)}>
       {solved ? z : pick === z ? '×' : '＋'}
      </button>)}</div>
     <div className="nt-count">{c.points} <bdi>{round + Number(solved)}/6</bdi></div>
     {solved && <button type="button" className="nt-primary" onClick={() => {
       choose(0); if (round === 5) show(2); advance((round+1)%6);
     }}>{round === 5 ? c.tabs[2] : c.next}</button>}
    </>}
    {tab === 2 && <>
     <h2>{full ? c.done : c.score}</h2>
     <p>{c.explain}</p>
     <div className="nt-time" aria-live="polite"><bdi dir="ltr">{hits}/{serves.length}</bdi><span>{c.result}</span></div>
     <div className="nt-tries" dir="ltr">{Array.from({length:10},(_,i) => <span key={i} data-hit={i>=serves.length ? '' : serves[i] ? 'yes' : 'no'}>{i>=serves.length ? '·' : serves[i] ? '✓' : '×'}</span>)}</div>
     <div className="nt-actions"><button type="button" disabled={full} className="nt-primary" onClick={() => add(true)}>{c.good}</button><button type="button" disabled={full} onClick={() => add(false)}>{c.bad}</button></div>
     <div className="nt-actions"><button type="button" disabled={!serves.length} onClick={() => update(v=>v.slice(0,-1))}>{c.undo}</button><button type="button" onClick={() => update([])}>{c.restart}</button></div>
    </>}
   </div>
   <small>{c.privacy}</small>
   <details><summary>{c.parents}</summary><p>{c.about}</p></details>
 </section>;
}

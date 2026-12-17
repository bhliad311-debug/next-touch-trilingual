import { useState } from 'react';
import { useLocale } from './locale-provider';
import { useAuth } from './auth-provider';

const copy = {
  he: ['משחק אימון','הדגמה בלבד עם כינויים ומספרים לדוגמה. יציאה מהמסך או רענון ימחקו את הנתונים.','שלנו','יריבה','הנקודה לזכות','הנחתה','חסימה','אייס','הנחת כדור','טעות הגשה','טעות אחרת','מבצע הפעולה','מספר או כינוי','אזור המגע בכדור','מאחורי קו הסיום','ללא אזור','רישום נקודה','ביטול נקודה אחרונה','מערכה חדשה','סיכום המשחק','נקודות אישיות','טעויות','מערכה','ללא שיוך','רשת','לסיים את המערכה ולהתחיל חדשה?','כניסה לחשבון לצורך הדגמה'],
  en: ['Practice match','Demo only. Use sample aliases and numbers. Leaving or reloading clears all data.','Us','Them','Point for','Spike','Block','Ace','Tip','Serve error','Other error','Action by','Number or alias','Contact zone','Behind end line','No zone','Record point','Undo last point','New set','Match totals','Player points','Errors','Set','Unassigned','Net','Finish this set and start another?','Sign in for the demo'],
  ru: ['Учебный матч','Демо. Используйте вымышленные имена и номера. При выходе или обновлении данные исчезнут.','Мы','Соперник','Очко','Атака','Блок','Эйс','Скидка','Ошибка подачи','Другая ошибка','Действие','Номер или псевдоним','Зона касания','За лицевой линией','Без зоны','Записать очко','Отменить очко','Новая партия','Итоги матча','Личные очки','Ошибки','Партия','Без игрока','Сетка','Завершить партию и начать новую?','Войдите для демонстрации'],
} as const;
type Side = 0 | 1;
type Rally = { set: number; winner: Side; actor: Side; player: string; hit: number; zone: number };
const sides = [0,1] as const;
const hits = [5,6,7,8,9,10] as const;
const other = (s: Side): Side => s === 0 ? 1 : 0;
export function MatchPreview() {
  const { user } = useAuth();
  const { locale } = useLocale();
  return user ? <Recorder key={user.id}/> : <p>{copy[locale][26]}</p>;
}
function Recorder() {
  const { locale } = useLocale();
  const t = copy[locale];
  const [events, update] = useState<Rally[]>([]);
  const [set, changeSet] = useState(1);
  const [winner, pick] = useState<Side | null>(null);
  const [hit, select] = useState(0);
  const [zone, aim] = useState(0);
  const [player, identify] = useState('');
  const actor = winner === null ? null : hit >= 9 ? other(winner) : winner;
  const serve = hit === 7 || hit === 9;
  const current = events.filter(e => e.set === set);
  const players = (side: Side) => [...new Set(events.filter(e => e.actor === side).map(e => e.player))];
  function clear() { pick(null); select(0); aim(0); identify(''); }
  function save() {
    if (winner === null || actor === null || !hit) return;
    update([...events, {set,winner,actor,hit,player:player.trim(),zone:serve ? 7 : zone}]);
    clear();
  }
  return <section className="nt-match">
    <h2 className="text-xl font-bold">{t[0]} · {t[22]} {set}</h2>
    <p className="text-sm text-muted-foreground">{t[1]}</p>
    <div className="nt-score" role="group" aria-label={t[4]}>
      {sides.map(s => <button key={s} aria-pressed={s===winner} onClick={()=>{clear();pick(s)}}>
        {t[2+s]}<strong aria-live="polite" key={current.length}>{current.filter(e=>e.winner===s).length}</strong>
      </button>)}
    </div>
    {winner === null ? <p className="text-center font-bold">{t[4]} ↑</p> : <>
      <div className="nt-hits">{hits.map(h=><button key={h} aria-pressed={hit===h} onClick={()=>{if((hit>=9)!==(h>=9)) identify('');select(h);aim(0)}}>{t[h]}</button>)}</div>
      {hit>0 && actor!==null && <>
        <label className="grid gap-1">{t[11]} · {t[2+actor]}
          <input className="rounded-xl border bg-background p-3" autoComplete="off" maxLength={22} dir="auto" placeholder={t[12]} value={player} onChange={e=>identify(e.target.value)}/>
        </label>
        <div className="flex flex-wrap gap-2">{players(actor).filter(Boolean).map(p=><button key={p} aria-pressed={p===player} onClick={()=>identify(p)}><bdi>{p}</bdi></button>)}</div>
        <p>{t[13]} · {serve?t[14]:zone||t[15]}</p>
        {!serve && <div className="nt-zones" dir="ltr"><span>{t[24]}</span>{[4,3,2,5,6,1].map(z=><button key={z} aria-pressed={zone===z} onClick={()=>aim(zone===z?0:z)}>{z}</button>)}</div>}
        <button className="nt-save" onClick={save}>{t[16]} · {t[2+winner]}</button>
      </>}
    </>}
    <div className="flex flex-wrap gap-2">
      <button disabled={!current.length} onClick={()=>{update(events.slice(0,-1));clear()}}>{t[17]}</button>
      <button disabled={!current.length || winner!==null} onClick={()=>{if(window.confirm(t[25])) changeSet(set+1)}}>{t[18]}</button>
    </div>
    <h3 className="font-bold">{t[19]}</h3>
    {Array.from({length:set},(_,i)=><p key={i}>{t[22]} {i+1} · <bdi dir="ltr">{sides.map(s=>events.filter(e=>e.set===i+1&&e.winner===s).length).join(' – ')}</bdi></p>)}
    {sides.map(s=><div key={s} className="border-t pt-3">
      <h4 className="font-bold">{t[2+s]} · {events.filter(e=>e.winner===s).length}</h4>
      {players(s).map(p=>{
        const own=events.filter(e=>e.actor===s&&e.player===p);
        return <details key={p}><summary className="cursor-pointer py-3"><bdi>{p||t[23]}</bdi> · {t[20]} {own.filter(e=>e.hit<9).length} · {t[21]} {own.filter(e=>e.hit>=9).length}</summary>
          {hits.map(h=>{const rows=own.filter(e=>e.hit===h);return rows.length?<p key={h}>{t[h]} × {rows.length} · {t[13]} {rows.map(e=>e.zone===7?t[14]:e.zone||t[15]).join(', ')}</p>:null})}
        </details>
      })}
    </div>)}
  </section>;
}

import { Link } from '@tanstack/react-router';
import { CalendarDays, MapPin, Target, TrendingUp, Volleyball, Check } from 'lucide-react';
import { TacticsBoard } from './tactics-board';
import { SeriesChart } from './progress-workspace';
import type { Assessment } from '@/lib/next-touch/progress-model';

type Scene = 'schedule' | 'tactics' | 'progress';
/** Only explicit, route-matched synthetic scenes; this never grants account access. */
export function filmScene(path: string, value: unknown): Scene | null {
  if (path === '/team' && value === 'schedule') return 'schedule';
  if (path === '/training' && value === 'tactics') return 'tactics';
  if (path === '/progress' && value === 'progress') return 'progress';
  return null;
}

const samples: Assessment[] = [
  { id: 'film-first', athlete_id: 'demo', team_id: 'demo', protocol_id: 'demo-reception-v1', source: 'measured', successes: 4, attempts: 10, conditions: 'קבלה למטרה · 10 כדורים', observed_on: '2026-12-15', recorder_id: 'demo-coach', published: true, revision: 1, created_at: '2026-12-15T16:00:00Z' },
  { id: 'film-second', athlete_id: 'demo', team_id: 'demo', protocol_id: 'demo-reception-v1', source: 'measured', successes: 7, attempts: 10, conditions: 'קבלה למטרה · 10 כדורים', observed_on: '2026-12-20', recorder_id: 'demo-coach', published: true, revision: 1, created_at: '2026-12-20T16:00:00Z' },
];

export function FilmDemo({ scene }: { scene: Scene }) {
  return <div className="film-demo" dir="rtl" lang="he">
    <header className="film-top"><span className="wordmark" dir="ltr">NEXT TOUCH<i className="wordmark-dot">.</i></span><span className="film-label">נתוני הדגמה</span></header>
    <main className="film-main">
      {scene === 'schedule' && <>
        <p className="film-eyebrow">השבוע שלך במגרש</p><h1>מגיעים מוכנים.</h1><p className="film-subtitle">האימון הבא והמיקוד השבועי, במקום אחד.</p>
        <div className="film-week" aria-label="שבוע לדוגמה"><span>דצמבר <bdi>2026</bdi></span><bdi dir="ltr">20–26</bdi></div>
        <div className="film-days">{['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'].map((day, i) => <div key={day} data-selected={i === 2}><span>{day}</span><b>{20 + i}</b>{i === 2 && <i aria-hidden />}</div>)}</div>
        <section className="film-practice"><div className="film-section-label"><CalendarDays size={18} /><span>האימון הקרוב · יום שלישי</span></div><h2>אימון קבוצתי</h2><p className="film-time"><bdi dir="ltr">18:00–19:15</bdi></p><p className="film-location"><MapPin size={20} />אולם הספורט · מגרש 1</p><span className="film-card-note">22 בדצמבר · זמן ומקום לדוגמה</span></section>
        <section className="film-focus"><div className="film-section-label"><Target size={19} /><span>המיקוד השבועי</span></div><h2>קבלה מדויקת.<br />תנועה חכמה.</h2><p>קבלה למטרה והיכרות עם התפקיד שלך במערך <bdi dir="ltr">5–1</bdi>.</p></section>
        <section className="film-task"><span className="film-task-icon"><Check size={20} /></span><div><h3>המשימה לקראת האימון</h3><p>לעבור על עמדת הפתיחה בלוח הטקטי.</p></div></section>
      </>}
      {scene === 'tactics' && <><p className="film-eyebrow">התפקיד שלך. המקום שלך.</p><TacticsBoard film /><p className="film-caption">דוגמת מערך בלבד · ללא מעקב בזמן אמת</p></>}
      {scene === 'progress' && <>
        <p className="film-eyebrow">התקדמות ששותפה איתך</p><h1>כל תרגול נחשב.</h1><p className="film-subtitle">שתי תוצאות של אותו תרגיל, באותם תנאים.</p>
        <section className="film-drill"><div className="film-section-label"><Volleyball size={20} /><span>קבלה למטרה</span></div><h2>דיוק בקבלת כדור</h2><p>10 כדורים · אותו פרוטוקול · גרסה 1</p><span className="film-shared"><Check size={16} />שיתוף מאמן · הדגמה</span></section>
        <section className="film-results" aria-label="שתי תוצאות לדוגמה"><div className="film-section-label"><TrendingUp size={20} /><h2>מתרגול לתרגול</h2></div><SeriesChart rows={samples} compact /><div className="film-result-dates"><span>15 בדצמבר</span><span>20 בדצמבר</span></div></section>
        <div className="film-entries">{samples.map((row, i) => <section key={row.id}><span className="film-entry-number"><bdi>{i + 1}</bdi></span><div><h3>קבלה למטרה</h3><p>{i === 0 ? '15' : '20'} בדצמבר · נתוני הדגמה</p></div><strong><bdi dir="ltr">{row.successes}/{row.attempts}</bdi><small>קבלות למטרה</small></strong></section>)}</div>
        <p className="film-caption">נתונים מומצאים לצילום בלבד. אין כאן הערכה בזמן אמת או תחזית ביצועים.</p>
      </>}
    </main>
    <nav className="film-nav" aria-label="מסכי הדגמה">
      <Link to="/team" search={{ film: 'schedule' }} aria-current={scene === 'schedule' ? 'page' : undefined}><CalendarDays size={22} /><span>לוח שבועי</span></Link>
      <Link to="/training" search={{ mode: 'tactics', film: 'tactics' }} aria-current={scene === 'tactics' ? 'page' : undefined}><Volleyball size={22} /><span>לוח טקטי</span></Link>
      <Link to="/progress" search={{ goal: false, film: 'progress' }} aria-current={scene === 'progress' ? 'page' : undefined}><TrendingUp size={22} /><span>התקדמות</span></Link>
    </nav>
  </div>;
}
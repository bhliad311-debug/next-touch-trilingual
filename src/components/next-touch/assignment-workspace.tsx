import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { CalendarClock, CheckCircle2, ClipboardList, Dumbbell, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ASSIGNMENTS_BACKEND_READY } from '@/lib/next-touch/assignment-readiness';
import { assignWorkout, buildOwnWorkout, getChildWorkouts, getMyWorkouts, getTeamWorkouts, progressWorkout, scheduleWorkout, setSelfBuild } from '@/lib/next-touch/assignment.functions';
import { nextStep, recipientsOf, scheduleProblem, statusCounts, todayPick, whenOf, WORKOUT_STATES, type MyWorkout, type Refusal, type ScheduleProblem, type WorkoutItem, type WorkoutState } from '@/lib/next-touch/assignment-model';
import { addDays, VENUE_TZ, venue } from '@/lib/next-touch/session-flow';
import { getToday } from '@/lib/next-touch/today.functions';
import type { TodayContext } from '@/lib/next-touch/today-model';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';

type Copy = { title: string; notReady: string; none: string; noneChild: string; loadFailed: string; retry: string; open: string; history: string; minutes: string; kind: Record<'fitness' | 'volleyball', string>; state: Record<WorkoutState, string>;
  step: Record<'schedule' | 'reschedule' | 'start' | 'continue' | 'finish', string>; pickTime: string; window: string; date: string; time: string; saveTime: string; cancel: string; fixed: string; sessionCancelled: string; assignmentCancelled: string; needsTime: string;
  doneOf: string; rest: string; sets: string; seconds: string; saved: string; savedTime: string; finished: string; problem: Record<ScheduleProblem, string>; refusal: Record<Refusal, string>; childTitle: string; readOnly: string;
  coachTitle: string; template: string; chooseTemplate: string; noTemplates: string; buildCourt: string; buildStrength: string; reviewed: string; unreviewed: string; who: string; one: string; some: string; team: string; chooseAthlete: string; when: string; flexible: string; fixedSession: string; from: string; to: string; chooseSession: string; noSessions: string;
  note: string; noteHint: string; preview: string; nobody: string; confirm: string; assigned: string; replayed: string; status: string; noAssignments: string; staffNote: string; self: string; selfHint: string; allow: string; revoke: string; notBound: string; ownTitle: string; ownHint: string; ownName: string; ownBuild: string; ownBadge: string; adult: string; todayTitle: string; todayOpen: string; todayCoach: string; todayChild: string };
export const assignCopy: Record<'he' | 'en' | 'ru', Copy> = {
  he: { title: 'האימונים שלי', notReady: 'אימונים מוקצים עדיין לא פעילים: האחסון שלהם לא הותקן בשרת ולא אומת. שום דבר לא נשמר.', none: 'עדיין לא הוקצה לך אימון.', noneChild: 'עדיין לא הוקצה אימון.', loadFailed: 'לא הצלחנו לטעון את האימונים.', retry: 'ניסיון נוסף', open: 'פתוחים', history: 'הושלמו', minutes: 'דק׳', kind: { fitness: 'כושר', volleyball: 'כדורעף' }, state: { assigned: 'ממתין לבחירת זמן', scheduled: 'נקבע זמן', in_progress: 'בביצוע', completed: 'הושלם' },
    step: { schedule: 'בחירת זמן', reschedule: 'שינוי זמן', start: 'התחלת האימון', continue: 'המשך האימון', finish: 'סיום האימון' }, pickTime: 'מתי מתאים לך?', window: 'אפשר לבחור בין {from} ל־{to}', date: 'יום', time: 'שעה', saveTime: 'שמירת הזמן', cancel: 'ביטול', fixed: 'אימון קבוצתי: הזמן קבוע', sessionCancelled: 'האימון הקבוצתי בוטל, ולכן אי אפשר להתחיל את האימון הזה.', assignmentCancelled: 'המאמן ביטל את האימון הזה.', needsTime: 'עוד לא נבחר זמן',
    doneOf: '{done} מתוך {all} תרגילים', rest: 'מנוחה', sets: 'סטים', seconds: 'שניות', saved: 'נשמר', savedTime: 'הזמן נשמר.', finished: 'האימון נשמר כהושלם.', problem: { invalid: 'התאריך או השעה לא תקינים.', gap: 'השעה הזאת לא קיימת ביום הזה (מעבר לשעון קיץ). בחרו שעה אחרת.', outside: 'התאריך מחוץ לחלון שהמאמן קבע.', past: 'הזמן הזה כבר עבר.', overlap: 'הזמן הזה מתנגש עם אימון קבוצתי. האימון הקבוצתי לא זז; בחרו זמן אחר.' },
    refusal: { notReady: 'עדיין לא זמין. שום דבר לא נשמר.', stale: 'המצב השתנה בינתיים. טענו מחדש ונסו שוב. שום דבר לא נשמר.', overlap: 'הזמן הזה מתנגש עם אימון קבוצתי. בחרו זמן אחר.', outside: 'התאריך מחוץ לחלון שהמאמן קבע.', past: 'הזמן הזה כבר עבר.', invalid: 'התאריך או השעה לא תקינים.', unreviewed: 'לא ניתן להקצות: יש בתבנית תוכן שעוד לא נבדק, ויש בין הנמענים קטינים.', forbidden: 'הפעולה לא מורשית.', sessionCancelled: 'האימון הקבוצתי בוטל.', cancelled: 'האימון בוטל.', fixed: 'הזמן של אימון קבוצתי קבוע.', failed: 'לא נשמר. נסו שוב.' },
    childTitle: 'האימונים של {name}', readOnly: 'לצפייה בלבד: תרגילים, זמן וביצוע. אין כאן הערות של הצוות.',
    coachTitle: 'הקצאת אימון', template: 'תבנית', chooseTemplate: 'בחירת תבנית שמורה', noTemplates: 'אין עדיין תבנית שמורה לקבוצה הזאת.', buildCourt: 'בניית אימון מגרש', buildStrength: 'בניית אימון כושר', reviewed: 'תוכן שנבדק', unreviewed: 'יש תוכן שלא נבדק: לא ניתן להקצות לקטינים', who: 'למי', one: 'שם אחד מהסגל', some: 'כמה שחקנים', team: 'כל הקבוצה', chooseAthlete: 'בחירה מהסגל', when: 'מתי', flexible: 'זמן אישי בתוך חלון', fixedSession: 'באימון קבוצתי קבוע', from: 'מתאריך', to: 'עד תאריך', chooseSession: 'בחירת אימון קבוצתי', noSessions: 'אין אימון קבוצתי קרוב.',
    note: 'הערה לצוות בלבד', noteHint: 'לא מוצגת לשחקנים ולא להורים.', preview: 'יקבלו את האימון', nobody: 'עוד לא נבחר אף אחד.', confirm: 'הקצאה ל־{n}', assigned: 'האימון הוקצה ל־{n}.', replayed: 'ההקצאה הזאת כבר נשמרה; לא נוצרה כפילות.', status: 'מעקב', noAssignments: 'עוד לא הוקצה אימון בקבוצה הזאת.', staffNote: 'הערת צוות',
    self: 'בנייה עצמית (בעלים בלבד)', selfHint: 'כבויה לכולם. מפעילים לשם מסוים בסגל בלבד, אחרי אימות אישי. מאפשרת טיוטה אישית מתוכן שנבדק, ולא עריכה של תוכניות המאמן.', allow: 'הפעלה', revoke: 'ביטול', notBound: 'אין חשבון מקושר', ownTitle: 'בניית אימון אישי', ownHint: 'רק מתרגילים שנבדקו. האימון נשמר אצלך בלבד.', ownName: 'שם האימון', ownBuild: 'שמירת האימון', ownBadge: 'בניתי בעצמי', adult: 'אימוני הכוח הפרטיים שלך נמצאים במסך האימונים.',
    todayTitle: 'האימון האישי הבא', todayOpen: 'לאימונים שלי', todayCoach: 'אימונים שהוקצו', todayChild: 'האימונים של {name}' },
  en: { title: 'My workouts', notReady: 'Assigned workouts are not active yet: their storage is not installed on the server and has not been verified. Nothing is saved.', none: 'No workout has been assigned to you yet.', noneChild: 'No workout has been assigned yet.', loadFailed: 'The workouts could not be loaded.', retry: 'Try again', open: 'Open', history: 'Completed', minutes: 'min', kind: { fitness: 'Fitness', volleyball: 'Volleyball' }, state: { assigned: 'Needs a time', scheduled: 'Time set', in_progress: 'In progress', completed: 'Completed' },
    step: { schedule: 'Choose a time', reschedule: 'Change time', start: 'Start workout', continue: 'Continue workout', finish: 'Finish workout' }, pickTime: 'When suits you?', window: 'Choose between {from} and {to}', date: 'Day', time: 'Time', saveTime: 'Save time', cancel: 'Cancel', fixed: 'Team practice: the time is fixed', sessionCancelled: 'The team practice was cancelled, so this workout cannot be started.', assignmentCancelled: 'The coach cancelled this workout.', needsTime: 'No time chosen yet',
    doneOf: '{done} of {all} exercises', rest: 'Rest', sets: 'sets', seconds: 'seconds', saved: 'Saved', savedTime: 'Time saved.', finished: 'The workout was saved as completed.', problem: { invalid: 'The date or time is not valid.', gap: 'That time does not exist on that day (daylight saving change). Choose another time.', outside: 'The date is outside the window the coach set.', past: 'That time has already passed.', overlap: 'That time clashes with a team practice. The practice does not move; choose another time.' },
    refusal: { notReady: 'Not available yet. Nothing was saved.', stale: 'Something changed in the meantime. Reload and try again. Nothing was saved.', overlap: 'That time clashes with a team practice. Choose another time.', outside: 'The date is outside the window the coach set.', past: 'That time has already passed.', invalid: 'The date or time is not valid.', unreviewed: 'Cannot be assigned: the template has content that is not reviewed yet and the recipients include minors.', forbidden: 'This action is not allowed.', sessionCancelled: 'The team practice was cancelled.', cancelled: 'The workout was cancelled.', fixed: 'A team practice has a fixed time.', failed: 'Not saved. Try again.' },
    childTitle: '{name}’s workouts', readOnly: 'View only: exercises, time and completion. No staff notes are shown here.',
    coachTitle: 'Assign a workout', template: 'Template', chooseTemplate: 'Choose a saved template', noTemplates: 'This team has no saved template yet.', buildCourt: 'Build a court session', buildStrength: 'Build a fitness session', reviewed: 'Reviewed content', unreviewed: 'Contains unreviewed content: cannot be assigned to minors', who: 'Who', one: 'One athlete', some: 'Several athletes', team: 'Whole team', chooseAthlete: 'Choose from the roster', when: 'When', flexible: 'Personal time within a window', fixedSession: 'At a fixed team practice', from: 'From', to: 'Until', chooseSession: 'Choose a team practice', noSessions: 'No upcoming team practice.',
    note: 'Note for staff only', noteHint: 'Not shown to players or parents.', preview: 'Will receive the workout', nobody: 'Nobody chosen yet.', confirm: 'Assign to {n}', assigned: 'The workout was assigned to {n}.', replayed: 'This assignment was already saved; no duplicate was created.', status: 'Follow-up', noAssignments: 'No workout has been assigned in this team yet.', staffNote: 'Staff note',
    self: 'Self-building (owner only)', selfHint: 'Off for everyone. Switch it on for one athlete at a time, after verifying them yourself. It allows a personal draft from reviewed content, never editing the coach’s plans.', allow: 'Allow', revoke: 'Revoke', notBound: 'No linked account', ownTitle: 'Build my own workout', ownHint: 'From reviewed exercises only. The workout is saved for you alone.', ownName: 'Workout name', ownBuild: 'Save workout', ownBadge: 'Built by me', adult: 'Your private strength workouts are on the Training screen.',
    todayTitle: 'Next personal workout', todayOpen: 'To my workouts', todayCoach: 'Assigned workouts', todayChild: '{name}’s workouts' },
  ru: { title: 'Мои тренировки', notReady: 'Назначенные тренировки пока не работают: их хранилище не установлено на сервере и не проверено. Ничего не сохраняется.', none: 'Тебе ещё не назначили тренировку.', noneChild: 'Тренировка ещё не назначена.', loadFailed: 'Не удалось загрузить тренировки.', retry: 'Повторить', open: 'Открытые', history: 'Выполненные', minutes: 'мин', kind: { fitness: 'Фитнес', volleyball: 'Волейбол' }, state: { assigned: 'Нужно выбрать время', scheduled: 'Время выбрано', in_progress: 'Выполняется', completed: 'Выполнено' },
    step: { schedule: 'Выбрать время', reschedule: 'Изменить время', start: 'Начать тренировку', continue: 'Продолжить', finish: 'Завершить тренировку' }, pickTime: 'Когда тебе удобно?', window: 'Можно выбрать с {from} по {to}', date: 'День', time: 'Время', saveTime: 'Сохранить время', cancel: 'Отмена', fixed: 'Командная тренировка: время фиксировано', sessionCancelled: 'Командная тренировка отменена, поэтому начать эту тренировку нельзя.', assignmentCancelled: 'Тренер отменил эту тренировку.', needsTime: 'Время ещё не выбрано',
    doneOf: '{done} из {all} упражнений', rest: 'Отдых', sets: 'подх.', seconds: 'сек', saved: 'Сохранено', savedTime: 'Время сохранено.', finished: 'Тренировка сохранена как выполненная.', problem: { invalid: 'Дата или время указаны неверно.', gap: 'Такого времени в этот день нет (переход на летнее время). Выбери другое.', outside: 'Дата вне окна, которое задал тренер.', past: 'Это время уже прошло.', overlap: 'Это время совпадает с командной тренировкой. Она не переносится; выбери другое время.' },
    refusal: { notReady: 'Пока недоступно. Ничего не сохранено.', stale: 'За это время что-то изменилось. Обнови и попробуй снова. Ничего не сохранено.', overlap: 'Это время совпадает с командной тренировкой. Выбери другое.', outside: 'Дата вне окна, которое задал тренер.', past: 'Это время уже прошло.', invalid: 'Дата или время указаны неверно.', unreviewed: 'Назначить нельзя: в шаблоне есть непроверенные материалы, а среди получателей есть несовершеннолетние.', forbidden: 'Действие не разрешено.', sessionCancelled: 'Командная тренировка отменена.', cancelled: 'Тренировка отменена.', fixed: 'У командной тренировки фиксированное время.', failed: 'Не сохранено. Повтори.' },
    childTitle: 'Тренировки: {name}', readOnly: 'Только просмотр: упражнения, время и выполнение. Заметок тренеров здесь нет.',
    coachTitle: 'Назначить тренировку', template: 'Шаблон', chooseTemplate: 'Выбрать сохранённый шаблон', noTemplates: 'У этой команды ещё нет сохранённого шаблона.', buildCourt: 'Собрать тренировку на площадке', buildStrength: 'Собрать фитнес-тренировку', reviewed: 'Проверенные материалы', unreviewed: 'Есть непроверенные материалы: нельзя назначать несовершеннолетним', who: 'Кому', one: 'Одному игроку', some: 'Нескольким игрокам', team: 'Всей команде', chooseAthlete: 'Выбрать из состава', when: 'Когда', flexible: 'Личное время в пределах окна', fixedSession: 'На командной тренировке', from: 'С', to: 'По', chooseSession: 'Выбрать командную тренировку', noSessions: 'Ближайших командных тренировок нет.',
    note: 'Заметка только для тренеров', noteHint: 'Не показывается игрокам и родителям.', preview: 'Получат тренировку', nobody: 'Пока никто не выбран.', confirm: 'Назначить: {n}', assigned: 'Тренировка назначена: {n}.', replayed: 'Это назначение уже сохранено; дубликат не создан.', status: 'Контроль', noAssignments: 'В этой команде ещё не назначали тренировок.', staffNote: 'Заметка тренеров',
    self: 'Самостоятельная сборка (только владелец)', selfHint: 'Выключена для всех. Включается для одного игрока после личной проверки. Позволяет личный черновик из проверенных материалов, но не правку планов тренера.', allow: 'Разрешить', revoke: 'Отозвать', notBound: 'Нет привязанного аккаунта', ownTitle: 'Собрать свою тренировку', ownHint: 'Только из проверенных упражнений. Тренировка сохраняется только у тебя.', ownName: 'Название тренировки', ownBuild: 'Сохранить тренировку', ownBadge: 'Собрано мной', adult: 'Твои личные силовые тренировки — на экране «Тренировки».',
    todayTitle: 'Следующая личная тренировка', todayOpen: 'К моим тренировкам', todayCoach: 'Назначенные тренировки', todayChild: 'Тренировки: {name}' },
};
const field = 'admin-select min-h-11 w-full'; const card = 'grid grid-cols-[minmax(0,1fr)] gap-2 border-b border-border py-4';
function useText() { const { locale } = useLocale(); const c = assignCopy[locale];
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: VENUE_TZ }).format(new Date(iso));
  const day = (date: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
  return { c, when, day, locale }; }
/** The context Today selected for this account (same request, same cache): what kind of screen applies and for which team or child. */
function useContext(ctx: string | undefined): { context: TodayContext | null; pending: boolean } {
  const { user } = useAuth(); const { locale } = useLocale(); const load = useServerFn(getToday);
  const q = useQuery({ queryKey: ['today', user?.id, ctx ?? '', locale], queryFn: () => load({ data: { locale, ...(ctx ? { context: ctx } : {}) } }), enabled: !!user && ASSIGNMENTS_BACKEND_READY });
  return { context: q.data?.contexts.find(x => x.key === q.data?.selectedKey) ?? null, pending: q.isPending };
}
const Chip = ({ state, children }: { state: string; children: ReactNode }) => <span className="shrink-0 rounded-md border border-border px-2 py-1 text-xs font-semibold" data-state={state}>{children}</span>;
function Items({ items, done, onToggle }: { items: WorkoutItem[]; done?: number[]; onToggle?: (i: number) => void }) {
  const { c } = useText();
  return <ol className="grid gap-2" data-testid="workout-items">{items.map((it, i) => { const dose = [it.sets && it.reps ? `${it.sets}×${it.reps}` : it.sets ? `${it.sets} ${c.sets}` : null, it.seconds ? `${it.seconds >= 120 ? Math.round(it.seconds / 60) : it.seconds} ${it.seconds >= 120 ? c.minutes : c.seconds}` : null, it.restSec ? `${c.rest} ${it.restSec}` : null].filter(Boolean).join(' · ');
    const body = <span className="grid min-w-0 gap-0.5"><span className="font-semibold">{it.name}</span>{dose && <span className="tnum text-sm text-muted-foreground">{dose}</span>}{it.instructions && <span className="text-sm leading-relaxed">{it.instructions}</span>}</span>;
    return <li key={i} className="border-b border-border pb-2">{onToggle ? <label className="flex min-h-11 items-start gap-3"><input type="checkbox" className="mt-1 size-6 shrink-0" checked={done?.includes(i) ?? false} onChange={() => onToggle(i)} />{body}</label> : <div className="flex items-start gap-3">{done && <CheckCircle2 aria-hidden className={`mt-1 size-5 shrink-0 ${done.includes(i) ? '' : 'opacity-20'}`} />}{body}</div>}</li>; })}</ol>;
}
function Meta({ w }: { w: MyWorkout }) { const { c, when, day } = useText(); const at = whenOf(w);
  return <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground"><span>{c.kind[w.kind]} · <bdi dir="ltr" className="tnum">{w.minutes}</bdi> {c.minutes}</span>
    {at ? <span data-testid="workout-when"><bdi>{when(at)}</bdi></span> : w.windowFrom && w.windowTo ? <span>{c.window.replace('{from}', day(w.windowFrom)).replace('{to}', day(w.windowTo))}</span> : null}{w.mode === 'session' && <span>{c.fixed}</span>}{w.self && <span>{c.ownBadge}</span>}</p>; }

/** One of the athlete's own workouts. Nothing is shown as saved, scheduled or completed until the server said so. */
function Workout({ w, sessions, now, refresh }: { w: MyWorkout; sessions: { startsAt: string; minutes: number }[]; now: number; refresh: () => Promise<unknown> }) {
  const { c } = useText(); const schedule = useServerFn(scheduleWorkout); const progress = useServerFn(progressWorkout);
  const step = nextStep(w); const [form, setForm] = useState(false); const today = venue(now).date; const from = w.windowFrom && w.windowFrom > today ? w.windowFrom : today;
  const [date, setDate] = useState(w.scheduledAt ? venue(w.scheduledAt).date : from); const [time, setTime] = useState(w.scheduledAt ? venue(w.scheduledAt).time : '17:30');
  const [done, setDone] = useState<number[]>([]); const [busy, setBusy] = useState(false); const guard = useRef(false); const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  // One key per attempted write, kept until it succeeds, so a retry or a double tap is the same operation on the server.
  const ops = useRef<Record<string, string>>({}); const op = (k: string) => (ops.current[k] ??= crypto.randomUUID());
  async function send(key: string, okText: string, run: (operationId: string) => Promise<{ ok: true } | { ok: false; reason: Refusal }>) {
    if (guard.current) return; guard.current = true; setBusy(true); setNote(null);
    try { const r = await run(op(key)); if (r.ok) { delete ops.current[key]; setForm(false); await refresh(); setNote({ ok: true, text: okText }); } else { if (r.reason === 'stale') { delete ops.current[key]; await refresh(); } setNote({ ok: false, text: c.refusal[r.reason] }); } }
    catch { setNote({ ok: false, text: c.refusal.failed }); } finally { guard.current = false; setBusy(false); }
  }
  const problem = form && w.windowFrom && w.windowTo ? scheduleProblem({ date, time, windowFrom: w.windowFrom, windowTo: w.windowTo, now, minutes: w.minutes, sessions }) : null;
  const saveTime = (e: FormEvent) => { e.preventDefault(); if (!problem) void send(`time|${date}|${time}|${w.revision}`, c.savedTime, operationId => schedule({ data: { operationId, recipientId: w.recipientId, date, time, revision: w.revision } })); };
  const act = (action: 'start' | 'complete') => void send(`${action}|${w.revision}`, action === 'complete' ? c.finished : c.saved, operationId => progress({ data: { operationId, recipientId: w.recipientId, action, done: action === 'complete' ? [...done].sort((a, b) => a - b) : [], revision: w.revision } }));
  return <article className={card} aria-label={w.title} data-testid="workout" data-state={w.state} data-step={step}>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><h3 className="min-w-0 break-words text-lg font-bold">{w.title}</h3><Chip state={w.state}>{c.state[w.state]}</Chip></div>
    <Meta w={w} />
    {step === 'cancelled' && <p className="notice text-sm" role="status">{c.assignmentCancelled}</p>}
    {step === 'sessionCancelled' && <p className="notice text-sm" role="status">{c.sessionCancelled}</p>}
    {step === 'done' ? <><p className="text-sm"><bdi>{c.doneOf.replace('{done}', String(w.done.length)).replace('{all}', String(w.items.length))}</bdi></p><details><summary className="min-h-11 cursor-pointer py-2 text-sm underline underline-offset-4">{w.title}</summary><Items items={w.items} done={w.done} /></details></>
      : step === 'continue' ? <><Items items={w.items} done={done} onToggle={i => setDone(d => (d.includes(i) ? d.filter(x => x !== i) : [...d, i]))} /><button type="button" className="sheet-action" disabled={busy} onClick={() => act('complete')}><span>{c.step.finish}</span><CheckCircle2 aria-hidden /></button></>
      : <details><summary className="min-h-11 cursor-pointer py-2 text-sm underline underline-offset-4"><bdi dir="ltr">{w.items.length}</bdi> · {w.items.map(i => i.name).slice(0, 2).join(', ')}{w.items.length > 2 ? '…' : ''}</summary><Items items={w.items} /></details>}
    {form && w.windowFrom && w.windowTo && <form className="grid gap-3 rounded-md border border-border p-3" onSubmit={saveTime} aria-label={c.pickTime} data-testid="time-form">
      <p className="font-semibold">{c.pickTime}</p>
      <div className="grid grid-cols-2 gap-3"><label className="grid min-w-0 gap-1 text-sm">{c.date}<input type="date" className={field} min={from} max={w.windowTo} value={date} onChange={e => setDate(e.target.value)} required /></label>
        <label className="grid min-w-0 gap-1 text-sm">{c.time}<input type="time" className={field} step={900} value={time} onChange={e => setTime(e.target.value)} required /></label></div>
      {problem && <p role="alert" className="text-sm" data-testid="time-problem" data-problem={problem}>{c.problem[problem]}</p>}
      <div className="flex flex-wrap gap-2"><Button type="submit" className="min-h-11" disabled={busy || !!problem}>{c.saveTime}</Button><Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={() => setForm(false)}>{c.cancel}</Button></div></form>}
    {!form && (step === 'schedule' || step === 'start') && <div className="flex flex-wrap items-center gap-2">
      {step === 'schedule' ? <button type="button" className="sheet-action" disabled={busy} onClick={() => setForm(true)}><span>{c.step.schedule}</span><CalendarClock aria-hidden /></button>
        : <><button type="button" className="sheet-action" disabled={busy} onClick={() => act('start')}><span>{c.step.start}</span><Dumbbell aria-hidden /></button>{w.mode === 'personal' && <Button variant="outline" className="mt-2 min-h-[52px]" disabled={busy} onClick={() => setForm(true)}>{c.step.reschedule}</Button>}</>}</div>}
    {note && <p role={note.ok ? 'status' : 'alert'} className={note.ok ? 'auth-feedback' : 'auth-error'} data-testid="workout-note">{note.text}</p>}
  </article>;
}
function Shell({ title, children }: { title: string; children: ReactNode }) { return <section className="grid grid-cols-[minmax(0,1fr)] gap-3" aria-label={title} data-testid="workouts"><h2 className="text-xl font-black">{title}</h2>{children}</section>; }
function Failed({ retry }: { retry: () => void }) { const { c } = useText(); return <div role="alert" className="grid gap-2"><p>{c.loadFailed}</p><Button variant="outline" className="min-h-11 justify-self-start" onClick={retry}>{c.retry}</Button></div>; }

/** The athlete: open workouts first with one obvious next action each, then what was completed. Read from the server on every visit. */
function MyWorkouts() {
  const { c, locale } = useText(); const { user } = useAuth(); const { t } = useLocale(); const client = useQueryClient(); const load = useServerFn(getMyWorkouts);
  const q = useQuery({ queryKey: ['my-workouts', user?.id, locale], enabled: !!user, gcTime: 0, refetchOnMount: 'always', queryFn: () => load({ data: { locale } }) });
  if (q.isPending) return <Shell title={c.title}><p role="status">{t('loading')}</p></Shell>;
  if (q.isError || !q.data) return <Shell title={c.title}><Failed retry={() => void q.refetch()} /></Shell>;
  if (!q.data.ready) return <Shell title={c.title}><p className="notice" role="status">{c.notReady}</p></Shell>;
  const refresh = () => client.invalidateQueries({ queryKey: ['my-workouts'] }); const now = Date.now(); const open = q.data.workouts.filter(w => nextStep(w) !== 'done'); const done = q.data.workouts.filter(w => nextStep(w) === 'done');
  return <Shell title={c.title}>
    {!q.data.workouts.length && <p className="text-muted-foreground">{c.none}</p>}
    {open.length > 0 && <div data-testid="workouts-open">{open.map(w => <Workout key={`${w.recipientId}:${w.revision}`} w={w} sessions={q.data.ready ? q.data.sessions : []} now={now} refresh={refresh} />)}</div>}
    {done.length > 0 && <section aria-label={c.history} data-testid="workouts-history"><h3 className="sheet-kicker">{c.history}</h3>{done.map(w => <Workout key={w.recipientId} w={w} sessions={[]} now={now} refresh={refresh} />)}</section>}
    {q.data.selfBuild && <OwnBuilder library={q.data.library} refresh={refresh} today={venue(now).date} />}
  </Shell>;
}
/** Only shown to an athlete the owner allowed: a personal draft from reviewed exercises, for themselves. */
function OwnBuilder({ library, refresh, today }: { library: { versionId: string; name: string }[]; refresh: () => Promise<unknown>; today: string }) {
  const { c, locale } = useText(); const build = useServerFn(buildOwnWorkout); const [title, setTitle] = useState(''); const [picked, setPicked] = useState<string[]>([]); const [busy, setBusy] = useState(false); const guard = useRef(false); const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null); const op = useRef<string | null>(null);
  async function submit(e: FormEvent) { e.preventDefault(); if (guard.current || !title.trim() || !picked.length) return; guard.current = true; setBusy(true); setNote(null);
    try { const r = await build({ data: { operationId: (op.current ??= crypto.randomUUID()), title: title.trim(), versionIds: picked, from: today, to: addDays(today, 14), locale } }); if (r.ok) { op.current = null; setTitle(''); setPicked([]); await refresh(); setNote({ ok: true, text: c.saved }); } else setNote({ ok: false, text: c.refusal[r.reason] }); } catch { setNote({ ok: false, text: c.refusal.failed }); } finally { guard.current = false; setBusy(false); } }
  return <details className="border-b border-border py-2" data-testid="own-builder"><summary className="min-h-11 cursor-pointer py-2 font-semibold">{c.ownTitle}</summary><form className="grid gap-3 py-2" onSubmit={e => void submit(e)}><p className="text-sm text-muted-foreground">{c.ownHint}</p>
    <label className="grid gap-1 text-sm">{c.ownName}<input className={field} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} /></label>
    <div className="grid gap-1">{library.map(x => <label key={x.versionId} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-6 shrink-0" checked={picked.includes(x.versionId)} onChange={e => setPicked(p => (e.target.checked ? [...p, x.versionId].slice(0, 12) : p.filter(v => v !== x.versionId)))} /><span>{x.name}</span></label>)}</div>
    <Button type="submit" className="min-h-11 justify-self-start" disabled={busy || !title.trim() || !picked.length}>{c.ownBuild}</Button>{note && <p role={note.ok ? 'status' : 'alert'} className={note.ok ? 'auth-feedback' : 'auth-error'}>{note.text}</p>}</form></details>;
}

/** A linked parent: the child's player-visible workouts, time and completion. No control here writes anything. */
function ChildWorkouts({ athleteId, name }: { athleteId: string; name: string }) {
  const { c } = useText(); const { user } = useAuth(); const { t } = useLocale(); const load = useServerFn(getChildWorkouts); const title = c.childTitle.replace('{name}', name);
  const q = useQuery({ queryKey: ['child-workouts', user?.id, athleteId], enabled: !!user, gcTime: 0, refetchOnMount: 'always', queryFn: () => load({ data: { athleteId } }) });
  if (q.isPending) return <Shell title={title}><p role="status">{t('loading')}</p></Shell>;
  if (q.isError || !q.data) return <Shell title={title}><Failed retry={() => void q.refetch()} /></Shell>;
  if (!q.data.ready) return <Shell title={title}><p className="notice" role="status">{c.notReady}</p></Shell>;
  return <Shell title={title}><p className="flex items-start gap-2 text-sm text-muted-foreground"><Lock aria-hidden className="mt-0.5 size-4 shrink-0" />{c.readOnly}</p>
    {!q.data.workouts.length ? <p className="text-muted-foreground">{c.noneChild}</p> : q.data.workouts.map(w => <article key={w.recipientId} className={card} aria-label={w.title} data-testid="child-workout" data-state={w.state}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><h3 className="min-w-0 break-words text-lg font-bold">{w.title}</h3><Chip state={w.state}>{c.state[w.state]}</Chip></div><Meta w={w} />
      {w.state === 'completed' && <p className="text-sm"><bdi>{c.doneOf.replace('{done}', String(w.done.length)).replace('{all}', String(w.items.length))}</bdi></p>}
      {(w.cancelled || w.session?.cancelled) && <p className="notice text-sm">{w.cancelled ? c.assignmentCancelled : c.sessionCancelled}</p>}
      <details><summary className="min-h-11 cursor-pointer py-2 text-sm underline underline-offset-4"><bdi dir="ltr">{w.items.length}</bdi> · {w.items[0]?.name}</summary><Items items={w.items} {...(w.state === 'completed' ? { done: w.done } : {})} /></details></article>)}</Shell>;
}

/** Team staff: pick a saved template, the recipients by roster id and the time rule, read the preview, confirm once. Then follow each athlete's state. */
function CoachAssign({ teamId, teamName, eventId }: { teamId: string; teamName: string; eventId?: string|undefined }) {
  const { c, when, day } = useText(); const { user } = useAuth(); const { t } = useLocale(); const client = useQueryClient(); const load = useServerFn(getTeamWorkouts); const assign = useServerFn(assignWorkout); const grant = useServerFn(setSelfBuild);
  const q = useQuery({ queryKey: ['team-workouts', user?.id, teamId], enabled: !!user, gcTime: 0, refetchOnMount: 'always', refetchInterval: 30000, queryFn: () => load({ data: { teamId } }) });
  const today = venue(Date.now()).date; const [key, setKey] = useState(''); const [who, setWho] = useState<'one' | 'some' | 'team'>('one'); const [ids, setIds] = useState<string[]>([]); const [mode, setMode] = useState<'personal' | 'session'>(eventId?'session':'personal');
  const [from, setFrom] = useState(today); const [to, setTo] = useState(addDays(today, 7)); const [session, setSession] = useState(eventId??''); const [staffNote, setStaffNote] = useState('');
  const [busy, setBusy] = useState(false); const guard = useRef(false); const op = useRef<{ id: string; sig: string } | null>(null); const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  if (q.isPending) return <Shell title={c.coachTitle}><p role="status">{t('loading')}</p></Shell>;
  if (q.isError || !q.data) return <Shell title={c.coachTitle}><Failed retry={() => void q.refetch()} /></Shell>;
  if (!q.data.ready) return <Shell title={c.coachTitle}><p className="notice" role="status">{c.notReady}</p></Shell>;
  const d = q.data; const template = d.templates.find(x => x.key === key); const targets = recipientsOf(d.roster, { whole: who === 'team', ids }); const name = (id: string) => d.roster.find(a => a.id === id)?.name ?? '—';
  const exactEvent=d.sessions.find(s=>s.id===session);
  const valid = !!template && targets.length > 0 && (eventId?mode==='session'&&session===eventId&&!!exactEvent:mode==='personal'?from<=to:!!exactEvent);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (guard.current || !valid || !template) return; guard.current = true; setBusy(true); setNote(null);
    const sig = JSON.stringify([key, who, [...ids].sort(), mode, from, to, session, staffNote]); if (op.current?.sig !== sig) op.current = { id: crypto.randomUUID(), sig };
    try { const r = await assign({ data: { operationId: op.current.id, teamId, templateKey: key, whole: who === 'team', athleteIds: who === 'team' ? [] : targets.map(a => a.id), schedule: mode === 'personal' ? { mode, from, to } : { mode, sessionId: session }, staffNote, confirmed: true } });
      if (r.ok) { await client.invalidateQueries({ queryKey: ['team-workouts'] }); setNote({ ok: true, text: r.replayed ? c.replayed : c.assigned.replace('{n}', String(r.recipients)) }); if (!r.replayed) { setIds([]); setStaffNote(''); } } else setNote({ ok: false, text: c.refusal[r.reason] }); }
    catch { setNote({ ok: false, text: c.refusal.failed }); } finally { guard.current = false; setBusy(false); }
  }
  const radio = (group: string, value: string, current: string, set: () => void, label: string) => <label className="flex min-h-11 items-center gap-2"><input type="radio" className="size-5 shrink-0" name={group} checked={current === value} disabled={group==='when'&&!!eventId} onChange={set} /><span>{label}</span></label>;
  if(eventId&&!d.sessions.some(s=>s.id===eventId))return <Shell title={c.coachTitle}><p role="alert">{c.noSessions}</p></Shell>;
  return <Shell title={`${c.coachTitle} · ${teamName}`}>
    <form className="grid grid-cols-[minmax(0,1fr)] gap-4" onSubmit={e => void submit(e)} data-testid="assign-form">
      <div className="grid gap-1"><label className="grid gap-1 text-sm font-semibold">{c.template}<select className={field} value={key} onChange={e => setKey(e.target.value)} data-testid="assign-template"><option value="">{c.chooseTemplate}</option>{d.templates.map(x => <option key={x.key} value={x.key}>{x.title} · {x.minutes} {c.minutes} · {c.kind[x.kind]}</option>)}</select></label>
        {!d.templates.length && <p className="text-sm text-muted-foreground">{c.noTemplates}</p>}{template && <p className="text-sm" data-testid="template-review" data-reviewed={template.reviewed}>{template.reviewed ? c.reviewed : c.unreviewed}</p>}
        <p className="flex flex-wrap gap-x-4 text-sm"><Link className="inline-flex min-h-11 items-center underline underline-offset-4" to="/training" search={{ mode: 'court', create: true }}>{c.buildCourt}</Link><Link className="inline-flex min-h-11 items-center underline underline-offset-4" to="/training" search={{ mode: 'strength' }}>{c.buildStrength}</Link></p></div>
      <fieldset className="grid gap-1"><legend className="text-sm font-semibold">{c.who}</legend><div className="flex flex-wrap gap-x-4">{radio('who', 'one', who, () => { setWho('one'); setIds(ids.slice(0, 1)); }, c.one)}{radio('who', 'some', who, () => setWho('some'), c.some)}{radio('who', 'team', who, () => setWho('team'), c.team)}</div>
        {who === 'one' && <select className={field} aria-label={c.chooseAthlete} value={ids[0] ?? ''} onChange={e => setIds(e.target.value ? [e.target.value] : [])} data-testid="assign-athlete"><option value="">{c.chooseAthlete}</option>{d.roster.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
        {who === 'some' && <div className="grid gap-0 sm:grid-cols-2">{d.roster.map(a => <label key={a.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-6 shrink-0" checked={ids.includes(a.id)} onChange={e => setIds(x => (e.target.checked ? [...x, a.id] : x.filter(i => i !== a.id)))} /><bdi>{a.name}</bdi></label>)}</div>}</fieldset>
      <fieldset className="grid gap-1"><legend className="text-sm font-semibold">{c.when}</legend><div className="flex flex-wrap gap-x-4">{radio('when', 'personal', mode, () => setMode('personal'), c.flexible)}{radio('when', 'session', mode, () => setMode('session'), c.fixedSession)}</div>
        {mode === 'personal' ? <div className="grid grid-cols-2 gap-3"><label className="grid min-w-0 gap-1 text-sm">{c.from}<input type="date" className={field} min={today} value={from} onChange={e => setFrom(e.target.value)} required /></label><label className="grid min-w-0 gap-1 text-sm">{c.to}<input type="date" className={field} min={from} max={addDays(from, 60)} value={to} onChange={e => setTo(e.target.value)} required /></label></div>
          : d.sessions.length ? <select className={field} aria-label={c.chooseSession} disabled={!!eventId} value={session} onChange={e => setSession(e.target.value)}><option value="">{c.chooseSession}</option>{d.sessions.map(s => <option key={s.id} value={s.id}>{s.title} · {when(s.startsAt)}</option>)}</select> : <p className="text-sm text-muted-foreground">{c.noSessions}</p>}</fieldset>
      <label className="grid gap-1 text-sm font-semibold">{c.note}<textarea className="min-h-20 w-full rounded-md border border-input bg-background p-2 font-normal" maxLength={2000} value={staffNote} onChange={e => setStaffNote(e.target.value)} /><span className="text-xs font-normal text-muted-foreground">{c.noteHint}</span></label>
      <div className="notice mt-0 grid gap-1 text-sm" role="status" data-testid="assign-preview" data-count={targets.length}><p className="font-semibold">{c.preview}: <bdi dir="ltr">{targets.length}</bdi></p><p className="break-words">{targets.length ? targets.map(a => a.name).join(', ') : c.nobody}</p>
        {template && <p className="text-muted-foreground">{template.title} · <bdi dir="ltr">{template.minutes}</bdi> {c.minutes}{mode === 'personal' ? ` · ${c.window.replace('{from}', day(from)).replace('{to}', day(to))}` : ''}</p>}</div>
      <button type="submit" className="sheet-action mt-0 disabled:opacity-60" disabled={busy || !valid}><span>{c.confirm.replace('{n}', String(targets.length))}</span><ClipboardList aria-hidden /></button>
      {note && <p role={note.ok ? 'status' : 'alert'} className={note.ok ? 'auth-feedback' : 'auth-error'} data-testid="assign-note">{note.text}</p>}
    </form>
    <section className="grid gap-1" aria-label={c.status} data-testid="assign-status"><h3 className="sheet-kicker">{c.status}</h3>
      {!d.assignments.length ? <p className="text-sm text-muted-foreground">{c.noAssignments}</p> : d.assignments.map(a => { const n = statusCounts(a.recipients);
        return <article key={a.id} className={card} aria-label={a.title} data-testid="assignment"><h4 className="break-words font-bold">{a.title}</h4>
          <p className="text-sm text-muted-foreground">{a.mode === 'session' ? c.fixedSession : a.windowFrom && a.windowTo ? c.window.replace('{from}', day(a.windowFrom)).replace('{to}', day(a.windowTo)) : ''}{a.cancelled ? ` · ${c.refusal.cancelled}` : ''}</p>
          <p className="flex flex-wrap gap-2">{WORKOUT_STATES.filter(s => n[s] > 0).map(s => <Chip key={s} state={s}>{c.state[s]} <bdi dir="ltr">{n[s]}</bdi></Chip>)}</p>
          <ul className="grid gap-1 text-sm">{a.recipients.map(r => <li key={r.athleteId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" data-state={r.state}><bdi className="min-w-0 break-words">{name(r.athleteId)}</bdi><span className="text-muted-foreground">{c.state[r.state]}{r.state === 'scheduled' && r.scheduledAt ? ` · ${when(r.scheduledAt)}` : r.completedAt ? ` · ${when(r.completedAt)}` : ''}</span></li>)}</ul>
          {a.note && <p className="text-sm" data-testid="staff-note"><span className="font-semibold">{c.staffNote}: </span>{a.note}</p>}</article>; })}</section>
    {d.owner && <details className="border-b border-border py-2" data-testid="self-build"><summary className="min-h-11 cursor-pointer py-2 font-semibold">{c.self}</summary><p className="text-sm text-muted-foreground">{c.selfHint}</p>
      <ul className="grid gap-1 py-2">{d.roster.map(a => <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><bdi className="min-w-0 break-words">{a.name}</bdi>{a.bound ? <Button size="sm" variant={a.selfBuild ? 'default' : 'outline'} className="min-h-11" aria-pressed={a.selfBuild} disabled={busy} onClick={() => { if (guard.current) return; guard.current = true; setBusy(true); void grant({ data: { athleteId: a.id, allowed: !a.selfBuild } }).then(r => { setNote(r.ok ? null : { ok: false, text: c.refusal[r.reason] }); return client.invalidateQueries({ queryKey: ['team-workouts'] }); }).catch(() => setNote({ ok: false, text: c.refusal.failed })).finally(() => { guard.current = false; setBusy(false); }); }}>{a.selfBuild ? c.revoke : c.allow}</Button> : <span className="text-xs text-muted-foreground">{c.notBound}</span>}</li>)}</ul></details>}
  </Shell>;
}

/** The workouts screen for the context chosen on Today. Offered only once the storage is installed; access is decided by the server on every read. */
export function WorkoutsPage({ ctx,eventId }: { ctx: string | undefined;eventId?:string|undefined }) {
  const { c } = useText(); const { t } = useLocale(); const { user } = useAuth(); const { context, pending } = useContext(ctx);
  if (!ASSIGNMENTS_BACKEND_READY) return <p className="notice" role="status" data-testid="workouts-not-ready">{c.notReady}</p>;
  if (!user || pending) return <p role="status">{t('loading')}</p>;
  if (eventId&&(!ctx||context?.key!==ctx||context.kind!=='staff'))return <p className='notice' role='alert'>{c.none}</p>;
  if (context?.kind === 'staff' && context.teamId) return <CoachAssign key={context.teamId+':'+(eventId??'')} teamId={context.teamId} teamName={context.teamName} eventId={eventId}/>;
  if (context?.kind === 'trainee') return <MyWorkouts />;
  if (context?.kind === 'guardian' && context.athleteId) return <ChildWorkouts key={context.athleteId} athleteId={context.athleteId} name={context.label} />;
  return <p className="notice" role="status">{context?.kind === 'adult' ? c.adult : c.none}</p>;
}
/**
 * The same workouts, as one line on Today, the team calendar and Training: the athlete's next personal workout with its
 * own time (a separate layer, never a team event), the coach's follow-up, or a parent's view. Nothing while not installed.
 */
export function WorkoutStrip({ ctx }: { ctx: string | undefined }) {
  const { c, when, locale } = useText(); const { user } = useAuth(); const { context } = useContext(ctx); const loadMine = useServerFn(getMyWorkouts); const loadChild = useServerFn(getChildWorkouts);
  const kind = context?.kind; const child = kind === 'guardian' ? context?.athleteId ?? null : null;
  const mine = useQuery({ queryKey: ['my-workouts', user?.id, locale], enabled: ASSIGNMENTS_BACKEND_READY && !!user && kind === 'trainee', gcTime: 0, queryFn: () => loadMine({ data: { locale } }) });
  const theirs = useQuery({ queryKey: ['child-workouts', user?.id, child], enabled: ASSIGNMENTS_BACKEND_READY && !!user && !!child, gcTime: 0, queryFn: () => loadChild({ data: { athleteId: child ?? '' } }) });
  if (!ASSIGNMENTS_BACKEND_READY || !user || !context || kind === 'adult') return null;
  const link = (label: string, body: ReactNode) => <section className="sheet" aria-label={label} data-testid="workout-strip"><p className="sheet-kicker">{label}</p>{body}<Link className="row-link" to="/assignments" search={ctx ? { ctx } : {}}><span>{kind === 'staff' ? c.coachTitle : kind === 'guardian' ? c.childTitle.replace('{name}', context.label) : c.todayOpen}</span><ClipboardList aria-hidden /></Link></section>;
  if (kind === 'staff') return link(c.todayCoach, null);
  const list = kind === 'trainee' ? (mine.data?.ready ? mine.data.workouts : null) : theirs.data?.ready ? theirs.data.workouts : null; if (!list) return null;
  const pick = todayPick(list, Date.now()); const at = pick ? whenOf(pick) : null;
  return link(kind === 'guardian' ? c.todayChild.replace('{name}', context.label) : c.todayTitle, pick ? <p className="grid gap-0.5" data-testid="strip-workout" data-state={pick.state}><span className="font-bold">{pick.title}</span><span className="text-sm text-muted-foreground">{c.state[pick.state]} · {at ? <bdi>{when(at)}</bdi> : c.needsTime}</span></p> : <p className="text-sm text-muted-foreground">{kind === 'guardian' ? c.noneChild : c.none}</p>);
}

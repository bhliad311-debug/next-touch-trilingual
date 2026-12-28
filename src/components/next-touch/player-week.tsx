import { DevelopmentHub } from "./development-hub";
import { metrics } from "@/lib/next-touch/athlete-card";
import { ExampleCard } from "./feature-examples";
import { Link } from "@tanstack/react-router";
import {
  BookOpenCheck,
  Volleyball,
  Dumbbell,
  Repeat2,
  Medal,
  Ruler,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import type { AthleteCardData } from "@/lib/next-touch/athlete-card";
import { playerWeek } from "@/lib/next-touch/player-week";
import { useLocale } from "./locale-provider";
import { useWeek } from "./week-clock";
import { academySummary, useLearn } from "./learn-workspace";

const text = {
  he: {
    title: "השבוע שלי",
    attendance: "נוכחות",
    workouts: "אימונים שהושלמו",
    tests: "מבדקי קפיצה",
    quizzes: "חידונים שונים",
    note: "נוכחות מתוך אימונים שסומנו בלבד. נספרים אימונים שהוקצו והושלמו ומבדקים שפורסמו.",
    badges: "הישגי השבוע",
    empty: "עדיין אין הישגים השבוע. נוכחות באימון קבוצתי תפתח את ההישג ״על המגרש״.",
    practice: ["על המגרש", "נוכחות באימון קבוצתי"],
    workout: ["עד הסוף", "השלמת אימון שהוקצה"],
    test: ["נקודת מדידה", "פורסם מבדק קפיצה מהשבוע"],
    regular: ["בהתמדה", "נוכחות בשני אימונים לפחות"],
    knowledge: ["קוראים את המשחק", "הושלם יעד החידונים השבועי"],
    combined: ["מהשיעור למגרש", "חידון ונוכחות באימון באותו שבוע"],
    learn: "יסודות הכדורעף",
    oneMore: "עוד חידון אחד להישג ״קוראים את המשחק״",
    next: "לשיעור הבא",
    review: "לחזרה",
    done: "כל השיעורים הזמינים הושלמו",
    all: "לכל השיעורים",
    goal: "יעד חידונים שבועי",
    error: "נתוני הלמידה לא זמינים כרגע.",
    retry: "ניסיון חוזר",
  },
  en: {
    title: "My week",
    attendance: "Attendance",
    workouts: "Workouts done",
    tests: "Jump tests",
    quizzes: "Distinct quizzes",
    note: "Attendance covers marked practices only. Counts include completed assignments and published tests.",
    badges: "This week’s achievements",
    empty: "No achievements yet this week. Recorded attendance unlocks “On court”.",
    practice: ["On court", "Attended a team practice"],
    workout: ["Follow-through", "Completed an assigned workout"],
    test: ["Benchmark", "A jump test from this week was published"],
    regular: ["Consistency", "Attended at least two practices"],
    knowledge: ["Game reader", "Reached the weekly quiz goal"],
    combined: ["Class to court", "Took a quiz and attended practice in the same week"],
    learn: "Volleyball basics",
    oneMore: "One more quiz unlocks “Game reader”",
    next: "Next lesson",
    review: "Review",
    done: "All available lessons complete",
    all: "All lessons",
    goal: "Weekly quiz goal",
    error: "Learning data is unavailable right now.",
    retry: "Try again",
  },
  ru: {
    title: "Моя неделя",
    attendance: "Посещения",
    workouts: "Выполненные задания",
    tests: "Прыжковые тесты",
    quizzes: "Разные тесты по теории",
    note: "Учитываются тренировки с отметкой посещаемости, выполненные задания и опубликованные замеры.",
    badges: "Достижения недели",
    empty: "Пока нет достижений за неделю. Отметка о посещении откроет достижение «На площадке».",
    practice: ["На площадке", "Посещение командной тренировки"],
    workout: ["До конца", "Задание тренера выполнено"],
    test: ["Ориентир", "Опубликован замер прыжка за эту неделю"],
    regular: ["Постоянство", "Две тренировки или больше"],
    knowledge: ["Чтение игры", "Цель недели по теории достигнута"],
    combined: ["От теории к игре", "Тест по теории и тренировка за одну неделю"],
    learn: "Основы волейбола",
    oneMore: "Ещё один тест до достижения «Чтение игры»",
    next: "Следующий урок",
    review: "Повторить",
    done: "Все доступные уроки пройдены",
    all: "Все уроки",
    goal: "Цель недели по теории",
    error: "Данные об обучении временно недоступны.",
    retry: "Повторить попытку",
  },
} as const;
const icons = {
  practice: Volleyball,
  workout: Dumbbell,
  test: Ruler,
  regular: Repeat2,
  knowledge: BookOpenCheck,
  combined: Sparkles,
};

// Mounted only inside the server-confirmed self view. No learning query for a spectator.
type WeekProps={data:AthleteCardData; user:string; athlete:string; metricNames:readonly string[]};
export function PlayerWeek({data,user,athlete,metricNames}:WeekProps) {
  if (!data.self) return null;
  return <PersonalWeek data={data} user={user} athlete={athlete} metricNames={metricNames} />;
}
function PersonalWeek({data,user,athlete,metricNames}:WeekProps) {
  const { locale } = useLocale(),
    w = text[locale],
    week = useWeek();
  const q = useLearn();
  const summary =
    !q.isError && q.data?.approved && q.data.userId === user && !q.data.author
      ? academySummary(q.data, locale, week)
      : null;
  const info = playerWeek(
    data,
    summary ? { week, count: summary.goal.count, target: summary.goal.target } : null,
  );
  const { attendance, knowledge, badges } = info;
  const dates = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jerusalem",
  });
  const date = (value: string) => dates.format(new Date(value + "T12:00:00Z"));
  const stats = [
    [w.attendance, attendance ? `${attendance.attended} / ${attendance.marked}` : "—"],
    [w.workouts, data.week.workouts],
    [w.tests, data.week.tests],
    ...(knowledge ? [[w.quizzes, knowledge.count]] : []),
  ];
  const path = summary?.path;
  const next = summary?.suggestion;
  const review = summary?.goal.missed;
  return (
    <>
      <DevelopmentHub key={week} user={user} athlete={athlete} week={week} data={data} quizCount={knowledge?.count??null} metric={data.goal?metricNames[metrics.indexOf(data.goal.metric)]!:""} />
      <section
        id="nt-playerWeek" data-testid="player-week"
        className="grid min-w-0 gap-3 rounded-2xl border bg-gradient-to-br from-primary/10 to-card p-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h4 className="text-lg font-bold">{w.title}</h4>
          <small className="text-muted-foreground">
            {date(data.week.from)} – {date(data.week.to)}
          </small>
        </div>
        <dl
          className={knowledge ? "grid grid-cols-2 gap-2 sm:grid-cols-4" : "grid grid-cols-3 gap-2"}
        >
          {stats.map(([label, value]) => (
            <div
              key={label}
              className="flex min-w-0 flex-col-reverse justify-end rounded-xl border bg-card p-2"
            >
              <dt className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{label}</dt>
              <dd className="text-xl font-black tabular-nums">
                <bdi dir="ltr">{value}</bdi>
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">{w.note}</p>
        <div className="flex items-center gap-2 border-t pt-3">
          <Medal size={20} aria-hidden />
          <h4 className="font-bold">{w.badges}</h4>
          {!!badges.length && (
            <bdi className="rounded-full bg-primary px-2 text-sm font-bold text-primary-foreground">
              {badges.length}
            </bdi>
          )}
        </div>
        {!badges.length && <p className="text-sm text-muted-foreground">{w.empty}</p>}
        {!badges.length && <ExampleCard id="playerWeek" compact/>}
        <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
          {badges.map((key) => {
            const Icon = icons[key];
            return (
              <li
                key={key}
                data-badge={key}
                className="flex min-w-0 items-center gap-3 rounded-xl bg-card p-2"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Icon size={21} aria-hidden />
                </span>
                <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                  <strong>{w[key][0]}</strong>
                  <p className="text-xs text-muted-foreground">{w[key][1]}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {q.isError && (
        <div role="status" className="text-sm">
          {w.error}{" "}
          <button className="min-h-11 underline" onClick={() => void q.refetch()}>
            {w.retry}
          </button>
        </div>
      )}
      {path && path.total > 0 && (
        <section
          data-testid="player-learning"
          className="grid min-w-0 gap-3 rounded-2xl border p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold">{w.learn}</h4>
            <bdi dir="ltr" className="shrink-0 font-bold tabular-nums">
              {path.completed} / {path.total}
            </bdi>
          </div>
          <div
            role="progressbar"
            aria-label={w.learn}
            aria-valuemin={0}
            aria-valuenow={path.completed}
            aria-valuemax={path.total}
            className="flex gap-1"
          >
            {path.steps.map((s) => (
              <span
                key={s.row.version.id}
                className={
                  "h-2 flex-1 rounded-full " + (s.done ? "bg-primary" : "bg-muted-foreground/25")
                }
              />
            ))}
          </div>
          {knowledge && (
            <p className="flex justify-between gap-2 text-sm">
              {w.goal}
              <bdi className="shrink-0" dir="ltr">
                {Math.min(knowledge.count, knowledge.target)} / {knowledge.target}
              </bdi>
            </p>
          )}
          {knowledge && knowledge.target - knowledge.count === 1 && (
            <p role="status" data-testid="quiz-near" className="text-sm font-semibold">
              {w.oneMore}
            </p>
          )}
          {path.finished && <p className="text-sm font-semibold">{w.done}</p>}
          {next && (
            <Link
              data-testid="player-next-lesson"
              className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-primary p-3 text-sm font-bold text-primary-foreground [overflow-wrap:anywhere]"
              to="/training"
              search={{ mode: "learn", lesson: next.item.slug }}
            >
              {path.next === next ? w.next : w.review} · {next.text?.title}
              <ArrowUpRight size={18} className="shrink-0" aria-hidden />
            </Link>
          )}
          {review && review !== next && (
            <Link
              className="flex min-h-11 items-center text-sm underline"
              to="/training"
              search={{ mode: "learn", lesson: review.item.slug }}
            >
              {w.review} · {review.text?.title}
            </Link>
          )}
          <Link
            className="flex min-h-11 items-center text-sm underline"
            to="/training"
            search={{ mode: "learn" }}
          >
            {w.all}
          </Link>
        </section>
      )}
    </>
  );
}

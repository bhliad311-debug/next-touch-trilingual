import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Bell,
  CalendarCheck,
  Dumbbell,
  Ruler,
  Target,
  Volleyball,
} from "lucide-react";
import { goalProgress, type AthleteCardData } from "@/lib/next-touch/athlete-card";
import { useLocale } from "./locale-provider";

const words = {
  he: [
    "נוכחות",
    "אימונים שהושלמו",
    "מבדקים",
    "הדרך ליעד",
    "מה עושים עכשיו?",
    "מתוך האימונים שסומנו",
  ],
  en: [
    "Attendance",
    "Workouts done",
    "Tests",
    "Goal progress",
    "What’s next?",
    "Of practices with attendance recorded",
  ],
  ru: [
    "Посещения",
    "Задания выполнены",
    "Тесты",
    "Путь к цели",
    "Что дальше?",
    "Из тренировок с отметкой о посещении",
  ],
} as const;

type Props = {
  data: AthleteCardData;
  athlete: string;
  accent: string;
  number: string;
  position: string;
  period: string;
  metric: string;
  method: string;
  due: string;
  step: string;
  labels: Record<
    | "cm"
    | "baseline"
    | "current"
    | "target"
    | "achieved"
    | "remaining"
    | "noGoal"
    | "noData"
    | "week"
    | "open"
    | "updates",
    string
  >;
};

export function PlayerHome({
  data,
  athlete,
  accent,
  number,
  position,
  period,
  metric,
  method,
  due,
  step,
  labels: c,
}: Props) {
  const { locale } = useLocale();
  const w = words[locale];
  const { week, goal: g } = data;
  const progress = goalProgress(g);
  const pct = progress?.percent;
  const unread = data.updates.filter((u) => !u.read).length;
  const stats = [
    [CalendarCheck, week.marked ? week.attended + "/" + week.marked : "—", w[0]],
    [Dumbbell, week.workouts, w[1]],
    [Ruler, week.tests, w[2]],
  ] as const;
  return (
    <section
      data-testid="player-preview"
      className="isolate min-w-0 overflow-hidden rounded-3xl border bg-card text-card-foreground shadow-sm [overflow-wrap:anywhere]"
    >
      <header
        className="relative isolate flex items-center gap-3 overflow-hidden px-4 py-5 text-white"
        style={{ backgroundColor: accent }}
      >
        <Volleyball
          className="absolute -end-5 -top-10 -z-10 size-44 -rotate-12 opacity-15"
          strokeWidth={1.25}
          aria-hidden
        />
        <bdi className="min-w-14 shrink-0 rounded-2xl border border-white/40 bg-white/15 p-2 text-center text-2xl font-black italic tabular-nums">
          {number}
        </bdi>
        <div className="min-w-0">
          <h3 className="text-xl font-black">{data.name}</h3>
          {position && <p className="text-sm font-semibold">{position}</p>}
        </div>
      </header>
      <div className="grid min-w-0 gap-4 p-3 sm:p-5">
        <section className="rounded-2xl bg-primary/[.07] p-3">
          {g?.active ? (
            <>
              <h4 className="flex items-center gap-2 font-bold">
                <Target aria-hidden size={18} className="shrink-0 text-primary" />
                {metric}
              </h4>
              <p className="mt-1 text-xs text-muted-foreground">{method}</p>
              <div className="my-3 flex flex-wrap items-center gap-3">
                {pct != null && (
                  <div
                    className="relative grid size-24 shrink-0 place-items-center"
                    role="progressbar"
                    aria-label={w[3]}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <svg
                      viewBox="0 0 100 100"
                      aria-hidden
                      className="absolute inset-0 size-full -rotate-90 fill-none stroke-current text-primary"
                      strokeWidth="9"
                    >
                      <circle cx="50" cy="50" r="44" opacity=".13" />
                      {pct > 0 && (
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          pathLength="100"
                          strokeDasharray={pct + " 100"}
                          strokeLinecap="round"
                        />
                      )}
                    </svg>
                    <bdi dir="ltr" className="text-xl font-black tabular-nums">
                      {pct}%
                    </bdi>
                  </div>
                )}
                <dl className="grid min-w-0 grow basis-28 gap-1 text-sm">
                  {(
                    [
                      [c.baseline, g.baseline],
                      [c.current, g.best],
                      [c.target, g.target],
                    ] as const
                  ).map(([title, value], i) => (
                    <div
                      key={title}
                      className={
                        "flex flex-wrap justify-between gap-x-1 " +
                        (i === 1 ? "font-black text-primary" : "")
                      }
                    >
                      <dt>{title}</dt>
                      <dd className="tabular-nums">{value == null ? "—" : value + " " + c.cm}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p className="text-sm font-bold">
                {progress
                  ? progress.reached
                    ? "✓ " + c.achieved
                    : c.remaining + " " + progress.remaining + " " + c.cm
                  : c.noData}
              </p>
              {due && <p className="mt-1 text-xs">{due}</p>}
            </>
          ) : (
            <h4 className="flex items-center gap-2 text-sm font-bold">
              <Target aria-hidden className="shrink-0" />
              {c.noGoal}
            </h4>
          )}
        </section>
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2">
            <h4 className="font-bold">{c.week}</h4>
            <small>{period}</small>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {stats.map(([Icon, value, label], i) => (
              <div
                key={label}
                className={
                  "flex min-w-0 flex-col items-center rounded-xl px-1 py-3 text-center " +
                  ["bg-primary text-primary-foreground", "bg-primary/10", "bg-muted"][i]
                }
              >
                <Icon size={18} aria-hidden />
                <bdi dir="ltr" className="my-1 text-xl font-black tabular-nums">
                  {value}
                </bdi>
                <span className="text-xs font-semibold">
                  {label}
                  {i === 0 && <span className="sr-only"> · {w[5]}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-sm">
          <strong className="block">{w[4]}</strong>
          {step}
        </p>
        <Link
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-3 py-2 text-center font-bold text-primary-foreground"
          to="/progress"
          search={{ profile: athlete, goal: false }}
        >
          {c.open}
          <ArrowUpRight aria-hidden size={18} />
          {unread > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-background px-2 text-sm text-foreground">
              <Bell aria-hidden size={15} />
              <span className="sr-only">{c.updates}</span>
              {unread}
            </span>
          )}
        </Link>
      </div>
    </section>
  );
}

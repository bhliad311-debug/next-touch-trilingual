import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Circle, Target, TrendingUp } from "lucide-react";
import { type AthleteCardData } from "@/lib/next-touch/athlete-card";
import { JUMP_TESTS_READY } from "@/lib/next-touch/jump-tests";
import { readJumpTests } from "@/lib/next-touch/jump-tests.functions";
import { weeklyChallenge, comparableHistory } from "@/lib/next-touch/development-hub";
import { developmentCopy } from "@/lib/next-touch/development-copy";
import { useLocale } from "./locale-provider";
import { RoleTrack } from "./role-track";

type Context = { data: AthleteCardData; user: string; athlete: string };
type Props = Context & { week: string; quizCount: number | null; metric: string };
function Trend({ data, user, athlete, metric }: Context & { metric: string }) {
  const { locale } = useLocale(),
    t = developmentCopy[locale];
  const read = useServerFn(readJumpTests);
  // Share the exact athlete-scoped cache already used by JumpTestsPanel.
  const q = useQuery({
    queryKey: ["jump-tests", user, athlete],
    queryFn: () => read({ data: { athlete } }),
    retry: false,
    gcTime: 0,
    staleTime: 30000,
  });
  const goal = data.goal;
  if (!goal?.active) return null;
  if (q.isError) return <small role="alert">{t.failed}</small>;
  if (q.isPending) return <small>{t.loading}</small>;
  const series = comparableHistory(goal, q.data).slice(-6);
  if (series.length < 2) return <small>{t.few}</small>;
  const first = series[0]!,
    last = series[series.length - 1]!;
  const delta = last.value - first.value;
  const values = [...series.map((s) => s.value), goal.target];
  const floor = Math.min(...values) - 2,
    ceil = Math.max(...values) + 2;
  const y = (v: number) => 100 - (90 * (v - floor)) / (ceil - floor);
  const x = (i: number) => 18 + (i * 244) / (series.length - 1);
  const date = new Intl.DateTimeFormat(locale, {
    month: "numeric",
    day: "numeric",
    year: "2-digit",
    timeZone: "UTC",
  });
  return (
    <div data-testid="goal-trend" className="grid gap-2 rounded-xl bg-card p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <strong>
          {t.series} · {metric}
        </strong>
        <bdi dir="ltr" className="font-bold">
          {delta > 0 ? "+" : ""}
          {delta} {t.cm}
        </bdi>
      </div>
      <div className="flex flex-wrap justify-between gap-1 text-xs">
        <span>
          {t.target} · {goal.target} {t.cm}
        </span>
        <span>
          {t.change} ·{" "}
          <bdi dir="ltr">
            {first.value} → {last.value}
          </bdi>
        </span>
      </div>
      <svg viewBox="0 0 280 115" direction="ltr" aria-hidden className="w-full text-primary">
        <path
          d={"M5 " + y(goal.target) + "H275"}
          className="stroke-muted-foreground"
          strokeDasharray="5 4"
          fill="none"
        />
        <polyline
          points={series.map((s, i) => x(i) + "," + y(s.value)).join(" ")}
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
          fill="none"
        />
        {series.map((s, i) => (
          <g key={i}>
            <circle
              cx={x(i)}
              cy={y(s.value)}
              r="5"
              className="fill-card stroke-primary"
              strokeWidth="3"
            />
            <text
              x={x(i)}
              y={y(s.value) + (y(s.value) < 27 ? 21 : -10)}
              textAnchor="middle"
              className="fill-foreground stroke-card"
              paintOrder="stroke"
              strokeWidth="3"
              fontSize="12"
              fontWeight="bold"
            >
              {s.value}
            </text>
          </g>
        ))}
      </svg>
      <div dir="ltr" className="flex justify-between gap-1 text-xs">
        <span>{date.format(new Date(first.date))}</span>
        <span>{date.format(new Date(last.date))}</span>
      </div>
      <small className="text-muted-foreground">{t.range}</small>
      <details>
        <summary className="cursor-pointer py-2">{t.series}</summary>
        <ol>
          {series.map((s, i) => (
            <li key={i} className="flex justify-between py-1">
              <time dateTime={s.date}>{date.format(new Date(s.date))}</time>
              <bdi>
                {s.value} {t.cm}
              </bdi>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
export function DevelopmentHub({ week, data, quizCount, user, athlete, metric }: Props) {
  const { locale } = useLocale(),
    t = developmentCopy[locale];
  const [selected, choose] = useState<number | null>(null);
  if (!data.self) return null;
  const marks = weeklyChallenge(data, week, quizCount);
  const list = marks ? [marks.court, marks.workout, marks.quiz] : [];
  const active =
    selected !== null && list[selected] != null ? selected : Math.max(0, list.indexOf(false));
  return (
    <section
      id="nt-development"
      data-testid="development-hub"
      className="grid min-w-0 gap-3 rounded-3xl border bg-gradient-to-br from-primary/15 to-card p-3 [overflow-wrap:anywhere]"
    >
      <div className="flex items-center gap-2">
        <TrendingUp aria-hidden className="shrink-0 text-primary" />
        <h3 className="text-lg font-black">{t.title}</h3>
      </div>
      <RoleTrack
        initial={data.profile.position ?? "learning"}
        key={data.profile.position ?? "learning"}
        context={{user,athlete}}
        personal
      />
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <strong>{t.focus}</strong>
          {marks && (
            <bdi
              dir="ltr"
              className="rounded-full bg-primary px-2 text-sm font-bold text-primary-foreground"
            >
              {list.filter(Boolean).length} / {list.filter((v) => v !== null).length}
            </bdi>
          )}
        </div>
        <small className="text-muted-foreground">{marks ? t.pick : t.updating}</small>
        {list.map((value, i) =>
          value === null ? null : (
            <button
              type="button"
              data-week-focus={i}
              key={i}
              aria-pressed={active === i}
              onClick={() => choose(i)}
              className="flex min-h-12 items-center gap-2 rounded-xl border border-transparent bg-card p-2 text-start text-sm aria-pressed:border-primary"
            >
              {value ? (
                <CheckCircle2 className="shrink-0 text-primary" size={20} aria-hidden />
              ) : (
                <Circle className="shrink-0 text-muted-foreground" size={20} aria-hidden />
              )}
              <span className="grid grow font-medium">
                {t.items[i]}
                <small className="text-muted-foreground">{value ? t.yes : t.pending}</small>
              </span>
              {active === i && (
                <Target className="shrink-0 text-primary" aria-label={t.selected} size={20} />
              )}
            </button>
          ),
        )}
        {marks && (
          <p data-focus-action className="rounded-xl bg-primary/10 p-3 text-sm">
            {t.actions[active]}
          </p>
        )}
      </div>
      {!data.goal?.active ? (
        <small>{t.tip}</small>
      ) : (
        JUMP_TESTS_READY && <Trend data={data} user={user} athlete={athlete} metric={metric} />
      )}
    </section>
  );
}

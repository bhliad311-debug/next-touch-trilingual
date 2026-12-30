import { WeeklyRecap } from "./weekly-recap";
import { useState } from "react";
import { ArrowUpRight, Check, ChevronRight, Volleyball, ClipboardCheck } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import type { playerDNA } from "@/lib/next-touch/player-dna";
import type { Skill } from "@/lib/next-touch/player-attempts";
import { recommend, steps, summarize, type Step } from "@/lib/next-touch/smart-training";
import { trainingText } from "@/lib/next-touch/smart-training-text";
import { insightText } from "@/lib/next-touch/insight-text";
import type { useTrainingHistory } from "./use-training-history";

export type Missions = { personal: boolean; together: boolean | null; go: () => void };
const words = {
  he: {
    title: "המסלול שלי",
    report: "מבט למשחקים",
    recent: "משחקים אחרונים",
    game: "משחק",
    all: "סיכום",
    prior: "שלושת המשחקים הקודמים",
    empty: "אין עדיין ניסיונות מתועדים. אפשר להתחיל במדידה באימון.",
    missing: "אין תיעוד למיומנות הזאת במשחק שנבחר.",
    practice: "תרגול השבוע",
    review: "לסיכום התרגול",
    next: "השלב הבא",
    missions: "משימות השבוע",
    personal: "אישי",
    team: "קבוצתי",
    sample: "דוגמה בלבד · תרגול זמני",
    temp: "תרגול זמני",
    pending: "טרם נשמר",
    suggest: "מומלץ",
    done: "בוצע",
    todo: "טרם סומן",
  },
  en: {
    title: "My game plan",
    report: "Match snapshot",
    recent: "Recent matches",
    game: "Match",
    all: "All",
    prior: "Previous three matches",
    empty: "No attempts recorded yet. Start with a baseline at practice.",
    missing: "No attempts recorded for this skill in this match.",
    practice: "This week’s practice",
    review: "Review practice",
    next: "Next step",
    missions: "Weekly missions",
    personal: "Individual",
    team: "Team",
    sample: "Example only · temporary practice",
    temp: "Temporary practice",
    pending: "Unsaved",
    suggest: "Suggested",
    done: "Done",
    todo: "Not marked",
  },
  ru: {
    title: "Мой план",
    report: "Обзор матчей",
    recent: "Последние матчи",
    game: "Матч",
    all: "Итог",
    prior: "Предыдущие три матча",
    empty: "Попыток пока нет. Начните с замера на тренировке.",
    missing: "В этом матче нет записей по выбранному навыку.",
    practice: "Тренировка недели",
    review: "Итоги тренировки",
    next: "Дальше",
    missions: "Задания недели",
    personal: "Личное",
    team: "Командное",
    sample: "Пример · без сохранения",
    temp: "Без сохранения",
    pending: "Не сохранено",
    suggest: "Рекомендация",
    done: "Выполнено",
    todo: "Нет отметки",
  },
};
type Profile = ReturnType<typeof playerDNA>;
type Props = {
  locale: Locale;
  profile: Profile;
  skill: Skill;
  state: ReturnType<typeof useTrainingHistory>;
  missions: Missions | undefined;
  choose: (s: Skill) => void;
  resume: (n: Step) => void;
};
function Flight() {
  return (
    <svg viewBox="0 0 136 82" className="w-[32%] max-w-36 shrink-0" aria-hidden>
      <path d="M6 60 76 31 132 47 62 80Z" fill="#2387a3" stroke="#66c2dc" />
      <path
        d="m27 51 58 18m-36-27 57 17m-71 11 70-31"
        fill="none"
        stroke="#b8f3ff"
        strokeOpacity=".65"
      />
      <path d="m41 47 57 16v-19L41 28Z" fill="#132e52" fillOpacity=".7" stroke="#afe1ff" />
      <path d="m41 50V25m57 41V41M41 29l57 16" stroke="#f5ffff" strokeWidth="2" />
      <ellipse cx="112" cy="50" rx="9" ry="3" fill="#bcfa75" opacity=".6" />
      <path
        d="M12 51Q67 -37 112 50"
        fill="none"
        stroke="#dbffab"
        strokeWidth="2"
        strokeDasharray="4 4"
        strokeLinecap="round"
      />
      <g transform="translate(72,11) rotate(22)">
        <circle r="10" fill="#d5ff71" />
        <path
          d="M0 0Q-8 -4 -5 -9M0 0Q7 -2 9 4M0 0Q1 7 -8 6M-9 -3Q-6 5 4 9M2 -10Q1 -7 8 -3"
          fill="none"
          stroke="#1e4c56"
          strokeWidth="1.25"
        />
      </g>
    </svg>
  );
}
function MatchStrip({ axis, locale }: { axis: Profile["axes"][number]; locale: Locale }) {
  const [game, setGame] = useState<number | null>(null);
  const t = words[locale],
    s = insightText[locale];
  const point = axis.recent.find((p) => p.id === game);
  const value = point ? point.value : axis.now;
  return (
    <div className="rounded-2xl bg-black/20 p-3" data-hub-match>
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-sky-100">
        <span>{s[axis.metric]}</span>
        <span>{point ? t.game + " " + point.id : t.recent + " · " + axis.recent.length}</span>
      </div>
      <div aria-live="polite" className="my-1.5 flex flex-wrap items-baseline gap-x-3">
        {value ? (
          <>
            <bdi dir="ltr" className="text-3xl font-black tracking-tight">
              {value.pct}%
            </bdi>
            <bdi dir="ltr" className="font-bold text-[#c3ff86]">
              {value.hits} / {value.total}
            </bdi>
          </>
        ) : (
          <p className="py-1.5 text-sm">{point ? t.missing : t.empty}</p>
        )}
      </div>
      {!point && axis.prior && axis.delta !== null && (
        <div
          data-hub-trend
          className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-sky-100"
        >
          <span>{t.prior}</span>
          <bdi dir="ltr">
            {axis.prior.hits} / {axis.prior.total} · {axis.prior.pct}%
          </bdi>
          <strong className="rounded-md bg-sky-100/10 px-1.5 py-1 text-white">
            <bdi dir="ltr">
              {axis.delta > 0 ? "+" : ""}
              {axis.delta}
            </bdi>{" "}
            {s.pp}
          </strong>
        </div>
      )}
      {axis.recent.length > 0 && (
        <div className="grid grid-flow-col auto-cols-fr gap-1">
          {[{ id: null, value: axis.now }, ...axis.recent].map((p) => (
            <button
              key={p.id ?? "all"}
              type="button"
              data-hub-game={p.id ?? "all"}
              aria-pressed={(point?.id ?? null) === p.id}
              onClick={() => setGame(p.id)}
              className="grid min-h-12 min-w-0 content-center gap-1 rounded-lg border border-transparent bg-white/5 px-0.5 py-1 text-xs aria-pressed:border-teal-200 aria-pressed:bg-teal-300/15"
            >
              <span>{p.id === null ? t.all : t.game + " " + p.id}</span>
              <span dir="ltr" className="font-bold whitespace-nowrap">
                {p.value ? p.value.pct + "%" : "—"}
              </span>
              <span className="block h-1 rounded-full bg-white/15">
                {p.value && (
                  <span
                    className="block h-full rounded-full bg-teal-200 motion-safe:transition-all"
                    style={{ width: p.value.pct + "%" }}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function PlayerHub({ locale, profile, skill, state, missions, choose, resume }: Props) {
  const t = words[locale],
    s = insightText[locale],
    w = trainingText[locale];
  const demo = state.scope === "example",
    locked = state.status === "saving" || state.status === "loading";
  const { rounds, done } = summarize(state.week);
  const next = rounds.find((r) => r.score === null)?.step;
  const axis = profile.axes.find((a) => a.skill === skill)!;
  const recommendation = recommend(profile),
    suggested = recommendation.reason === "starter" ? null : recommendation.skill;
  const marks = demo ? { personal: true, together: false } : missions;
  const badges = marks
    ? ([
        [t.personal, marks.personal],
        [t.team, marks.together],
      ] as const)
    : [];
  return (
    <section
      data-player-hub
      aria-label={t.title}
      className="@container isolate my-3 grid min-w-0 grid-cols-1 gap-3 rounded-3xl border border-sky-200/25 p-3 text-white tabular-nums shadow-md [overflow-wrap:anywhere] sm:p-5"
      style={{
        background:
          "radial-gradient(ellipse at 85% 0%,#16567a,transparent 58%),linear-gradient(145deg,#132d59,#081827 78%)",
      }}
    >
      <header className="flex items-center justify-between gap-1">
        <div className="min-w-0">
          <bdi
            dir="ltr"
            className="flex w-fit items-center gap-1.5 text-[11px] font-black tracking-[.14em] text-[#caff79]"
          >
            <Volleyball size={15} aria-hidden /> PLAYER HUB
          </bdi>
          <h3 className="text-xl font-black">{marks ? t.title : t.report}</h3>
          {demo && <p className="text-xs text-amber-200">{t.sample}</p>}
        </div>
        <Flight />
      </header>
      <div
        role="group"
        aria-label={w.choose}
        className={
          locale === "he"
            ? "flex flex-wrap gap-1 @max-[18rem]:[&>button]:basis-[28%]"
            : "flex flex-wrap gap-1 @max-[25rem]:[&>button]:basis-[28%]"
        }
      >
        {profile.axes.map((a) => (
          <button
            type="button"
            data-hub-skill={a.skill}
            aria-pressed={skill === a.skill}
            key={a.skill}
            disabled={locked}
            className="min-h-11 min-w-0 grow rounded-xl bg-white/10 px-2 text-sm font-bold aria-pressed:bg-[#caff79] aria-pressed:text-[#102237]"
            onClick={() => choose(a.skill)}
          >
            {s[a.skill]}
            {suggested === a.skill && <span aria-label={t.suggest}> ✦</span>}
          </button>
        ))}
      </div>
      <MatchStrip key={skill} axis={axis} locale={locale} />
      <WeeklyRecap state={state} locale={locale} skill={skill} />
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold">
        <span>
          {t.practice} · {s[skill]}
        </span>
        <span role="status" className="text-amber-200">
          {locked
            ? "…"
            : state.status === "error"
              ? t.pending
              : !state.data
                ? demo
                  ? null
                  : t.temp
                : state.changed || state.partial
                  ? t.pending
                  : null}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {rounds.map((r, i) => (
          <button
            type="button"
            key={i}
            disabled={locked}
            onClick={() => resume(r.step)}
            data-hub-stage={i}
            className="grid min-h-16 content-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1 text-xs"
            style={next === i ? { borderColor: "#caff79" } : undefined}
          >
            <span>{w.stages[i]}</span>
            <bdi dir="ltr" className="text-sm font-bold text-teal-100">
              {r.score !== null ? r.score + " / 10" : r.count ? r.count + " / 10 " + s.total : "—"}
            </bdi>
          </button>
        ))}
      </div>
      <button
        type="button"
        data-hub-next
        disabled={locked}
        onClick={() => resume(next ?? steps[2])}
        className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-[#caff79] px-3 py-2 text-sm font-black text-[#102237] disabled:opacity-60"
      >
        <span>{next === undefined ? t.review : t.next + " · " + w.stages[next]}</span>
        <bdi dir="ltr">{done} / 3</bdi>
        <ArrowUpRight size={18} className="shrink-0 rtl:-scale-x-100" aria-hidden />
      </button>
      {marks && (
        <div className="flex flex-wrap items-center gap-2 border-t border-white/15 pt-2 text-xs">
          {missions ? (
            <button
              type="button"
              data-hub-missions
              onClick={missions.go}
              className="flex min-h-11 items-center gap-1 font-bold text-teal-100"
            >
              <ClipboardCheck size={16} aria-hidden />
              {t.missions}
              <ChevronRight size={15} className="rtl:rotate-180" aria-hidden />
            </button>
          ) : (
            <strong>{t.missions}</strong>
          )}
          {badges.map(([name, value]) =>
            value === null ? null : (
              <span key={name} className="flex items-center gap-1">
                {value ? (
                  <Check size={16} color="#caff79" aria-hidden />
                ) : (
                  <i aria-hidden className="size-3 rounded-full border border-sky-100" />
                )}
                {name}
                <span className="sr-only"> · {value ? t.done : t.todo}</span>
              </span>
            ),
          )}
        </div>
      )}
    </section>
  );
}

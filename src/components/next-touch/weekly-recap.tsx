import { useId, useState } from "react";
import { ChartSpline, ChevronDown, ChevronLeft, ChevronRight, Crosshair } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import type { Skill } from "@/lib/next-touch/player-attempts";
import { weeklyRecap } from "@/lib/next-touch/weekly-recap";
import { demoHistory } from "@/lib/next-touch/training-history";
import { insightText } from "@/lib/next-touch/insight-text";
import { trainingText } from "@/lib/next-touch/smart-training-text";
import { addDays } from "@/lib/next-touch/session-flow";
import type { useTrainingHistory } from "./use-training-history";

const labels = {
  he: {
    title: "הסיכום השבועי שלי",
    saved: "שלבים שמורים בלבד",
    demo: "הדגמה · תוצאות מומצאות",
    prev: "לשבוע הקודם",
    next: "לשבוע הבא",
    now: "השבוע",
    miss: "אין תיעוד",
    versus: "שינוי בבדיקה החוזרת מול השבוע הקודם",
    start: "אחרי שמירת שלב ראשון יופיע כאן סיכום. אפשר לעבור לשבועות קודמים.",
    gap: "אין תוצאות שמורות לשבוע הזה.",
    need: "להשוואה צריך מדידה ובדיקה חוזרת באותו שבוע.",
    noPair: "אין שתי בדיקות חוזרות בשבועות סמוכים להשוואה.",
    trend: "בדיקות חוזרות · 8 שבועות",
    pending: "שינויים שטרם נשמרו אינם כלולים.",
  },
  en: {
    title: "My weekly recap",
    saved: "Saved stages only",
    demo: "Demo · fictional results",
    prev: "Previous week",
    next: "Next week",
    now: "This week",
    miss: "No record",
    versus: "Retest change from the previous week",
    start: "Save one stage to start your recap. You can also browse previous weeks.",
    gap: "No saved results this week.",
    need: "A comparison needs both a baseline and a retest in the same week.",
    noPair: "No consecutive retests to compare.",
    trend: "Retests · 8 weeks",
    pending: "Unsaved edits are excluded.",
  },
  ru: {
    title: "Итоги недели",
    saved: "Только сохранённые этапы",
    demo: "Пример · вымышленные результаты",
    prev: "Предыдущая неделя",
    next: "Следующая неделя",
    now: "Эта неделя",
    miss: "Нет данных",
    versus: "Изменение повтора за неделю",
    start: "Сохраните первый этап или выберите прошлую неделю.",
    gap: "За эту неделю нет результатов.",
    need: "Для сравнения нужны замер и повтор за одну неделю.",
    noPair: "Нет повторов за две соседние недели для сравнения.",
    trend: "Повторы за 8 недель",
    pending: "Несохранённые изменения не учтены.",
  },
};
type Props = { locale: Locale; skill: Skill; state: ReturnType<typeof useTrainingHistory> };
const date = (d: string) => d.slice(5).split("-").reverse().join(".");
const signed = (n: number) => (n > 0 ? "+" + n : String(n));

export function WeeklyRecap({ state, locale, skill }: Props) {
  const id = useId();
  const [expanded, toggle] = useState(false);
  const [index, select] = useState(7);
  const demo = state.scope === "example";
  const data = demo ? demoHistory(skill) : state.data;
  if (!data || state.status === "error" || state.status === "loading") return null;
  const t = labels[locale],
    w = trainingText[locale],
    s = insightText[locale];
  const weeks = weeklyRecap(data, skill),
    row = weeks[index]!,
    current = weeks[7]!;
  const scores = [row.base, row.practice, row.retest];
  return (
    <section
      data-weekly-recap
      className="min-w-0 rounded-2xl border border-teal-200/25 bg-teal-200/5 text-white"
    >
      <button
        data-recap-toggle
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => {
          toggle(!expanded);
          select(7);
        }}
        className="flex w-full min-h-14 items-center gap-2 p-3 text-start"
      >
        <ChartSpline aria-hidden className="shrink-0 text-teal-200" size={21} />
        <span className="min-w-0 grow">
          <strong className="block text-sm">
            {t.title} · {s[skill]}
          </strong>
          <span className="block text-xs text-sky-100">{demo ? t.demo : t.saved}</span>
        </span>
        {row.within !== null && (
          <span
            className="shrink-0 rounded-lg bg-black/25 px-2 py-1 text-sm font-bold text-teal-200"
            aria-label={w.comparison + " " + signed(row.within) + " / 10"}
          >
            <bdi dir="ltr">{signed(row.within)} / 10</bdi>
          </span>
        )}
        <ChevronDown
          size={16}
          aria-hidden
          className={expanded ? "shrink-0 rotate-180" : "shrink-0"}
        />
      </button>
      <div id={id} hidden={!expanded}>
        <div className="grid min-w-0 grid-cols-1 gap-3 border-t border-white/15 p-3 text-xs">
          <div className="flex items-center justify-between gap-1">
            <button
              data-recap-earlier
              type="button"
              disabled={index === 0}
              aria-label={t.prev}
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 disabled:opacity-30"
              onClick={() => select(index - 1)}
            >
              <ChevronLeft aria-hidden className="rtl:rotate-180" size={18} />
            </button>
            <div aria-live="polite" className="text-center">
              <strong className="block text-sm">
                <bdi dir="ltr">
                  {date(row.week)} – {date(addDays(row.week, 6))}
                </bdi>
              </strong>
              <span data-recap-volume className="text-teal-100">
                {index === 7 && !demo ? t.now + " · " : ""}
                {row.completed ? row.volume + " " + s.total : t.miss}
              </span>
            </div>
            <button
              data-recap-later
              type="button"
              disabled={index === 7}
              aria-label={t.next}
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 disabled:opacity-30"
              onClick={() => select(index + 1)}
            >
              <ChevronRight aria-hidden className="rtl:rotate-180" size={18} />
            </button>
          </div>
          {!demo &&
            index === 7 &&
            (state.changed || state.partial || state.status === "saving") && (
              <p role="status" className="text-amber-200">
                {t.pending}
              </p>
            )}
          {row.completed === 0 ? (
            <p className="text-sky-100">{index === 7 ? t.start : t.gap}</p>
          ) : (
            <>
              {scores.map((score, i) => (
                <div key={i} className="grid gap-1">
                  <div className="flex flex-wrap justify-between gap-1">
                    <span>{w.stages[i]}</span>
                    <bdi dir="ltr" data-recap-score={i} className="font-bold">
                      {score === null ? t.miss : score + " / 10"}
                    </bdi>
                  </div>
                  <div className="flex gap-1" aria-hidden>
                    {Array.from({ length: 10 }, (_, n) => (
                      <span
                        key={n}
                        className={
                          "h-2 flex-1 rounded-sm motion-safe:transition-colors " +
                          (score === null
                            ? "border border-dashed border-white/30"
                            : n >= score
                              ? "bg-white/15"
                              : i === 2
                                ? "bg-[#caff79]"
                                : i === 0
                                  ? "bg-teal-300"
                                  : "bg-sky-300")
                        }
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div className="grid gap-1.5 rounded-xl bg-black/20 p-2">
                {row.within === null ? (
                  <span>{t.need}</span>
                ) : (
                  <>
                    <div className="flex flex-wrap justify-between gap-1">
                      <span>{w.comparison}</span>
                      <strong data-recap-change dir="ltr" className="text-[#caff79]">
                        {signed(row.within)} / 10
                      </strong>
                    </div>
                    <div>
                      {w.goal} <bdi dir="ltr">{row.target} / 10</bdi> · {row.met ? w.met : w.again}
                    </div>
                  </>
                )}
                <p className="text-sky-100">{w.middle}</p>
              </div>
            </>
          )}
          <div className="grid gap-1">
            <strong>{t.trend}</strong>
            <div className="flex gap-1" aria-label={t.trend} role="list">
              {weeks.map((point, i) => (
                <div
                  role="listitem"
                  key={point.week}
                  aria-label={date(point.week) + " · " + (point.retest ?? t.miss)}
                  className={
                    "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1 " +
                    (i === index ? "bg-white/15 ring-1 ring-teal-200" : "")
                  }
                >
                  <div aria-hidden className="flex h-10 w-2 items-end rounded-full bg-white/10">
                    <span
                      className="w-full rounded-full bg-teal-200 motion-safe:transition-[height]"
                      style={{ height: (point.retest ?? 0) * 10 + "%" }}
                    />
                  </div>
                  <bdi aria-hidden>{point.retest ?? "–"}</bdi>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-sky-100">
              <bdi>{date(weeks[0]!.week)}</bdi>
              <bdi>{date(current.week)}</bdi>
            </div>
            {index === 0 ? null : row.between === null ? (
              <span className="text-sky-100">{t.noPair}</span>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span>{t.versus}</span>
                <strong dir="ltr" data-recap-pair>
                  {row.previous}/10 → {row.retest}/10 ({signed(row.between)})
                </strong>
              </div>
            )}
          </div>
          <div className="flex gap-2 border-t border-white/15 pt-2 text-sm">
            <Crosshair aria-hidden size={18} className="shrink-0 text-[#caff79]" />
            <p>
              <strong className="block text-[#caff79]">
                {w.tip} · {s[skill]}
              </strong>
              {w.cues[skill]}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

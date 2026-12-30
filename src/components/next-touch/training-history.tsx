import { useState } from "react";
import type { useTrainingHistory } from "./use-training-history";
import { CloudUpload, ChartNoAxesColumn } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import { trainingText } from "@/lib/next-touch/smart-training-text";
import { insightText } from "@/lib/next-touch/insight-text";
import type { Skill } from "@/lib/next-touch/player-attempts";
import { timeline, demoHistory } from "@/lib/next-touch/training-history";
const labels = {
  he: {
    reloadWarning: "טעינה מחדש תחליף שינויים מקומיים בכל המיומנויות.",
    history: "8 שבועות אחרונים",
    example: "דוגמה בלבד · נתונים מומצאים",
    week: "שבוע שמתחיל ב־",
    loading: "טוענים תוצאות אישיות…",
    off: "השמירה בענן אינה זמינה.",
    privacy:
      "רק בחשבון שלך. נשמרים ציוני שלבים שלמים בלחיצה על שמירה. השבוע מתחיל ביום ראשון לפי שעון ישראל.",
    save: "שמירת השבוע",
    clear: "שמירת מחיקת התוצאות לשבוע זה",
    saved: "תוצאות השבוע שמורות",
    busy: "שומרים…",
    pending: "השינויים טרם נשמרו",
    empty: "כאן יופיעו התוצאות אחרי השמירה הראשונה.",
    partial: "יש להשלים או לנקות את השלב החלקי לפני השמירה.",
    fail: "השמירה לא אושרה. ייתכן שהנתונים או השבוע השתנו. טעינה מחדש תחליף שינויים מקומיים.",
    retry: "טעינה מחדש מהענן",
    none: "ללא תיעוד",
    help: "בחירת שבוע מציגה את שלושת הציונים מתוך 10.",
  },
  en: {
    reloadWarning: "Reloading replaces local edits across all skills.",
    history: "Last 8 weeks",
    example: "Example only · fictional scores",
    week: "Week starting ",
    loading: "Loading your results…",
    off: "Cloud saving unavailable.",
    privacy:
      "Only in your account. Save completed stage totals with the save button. Weeks start Sunday, Israel time.",
    save: "Save this week",
    clear: "Save removal of this week’s scores",
    saved: "This week’s scores are saved",
    busy: "Saving…",
    pending: "Unsaved changes",
    empty: "Results appear after your first save.",
    partial: "Finish or clear the partial stage before saving.",
    fail: "Save unconfirmed. The data or week may have changed. Reloading replaces local edits.",
    retry: "Reload from cloud",
    none: "No data",
    help: "Select a week to see all three scores out of 10.",
  },
  ru: {
    reloadWarning: "Загрузка заменит местные изменения всех навыков.",
    history: "Последние 8 недель",
    example: "Пример · вымышленные результаты",
    week: "Неделя с ",
    loading: "Загрузка результатов…",
    off: "Сохранение в облаке недоступно.",
    privacy:
      "Только в вашем аккаунте. Кнопка сохранения записывает итоги завершённых этапов. Начало недели — воскресенье по времени Израиля.",
    save: "Сохранить неделю",
    clear: "Подтвердить удаление результатов недели",
    saved: "Результаты недели сохранены",
    busy: "Сохранение…",
    pending: "Изменения не сохранены",
    empty: "Результаты появятся после первого сохранения.",
    partial: "Завершите или очистите начатый этап перед сохранением.",
    fail: "Сохранение не подтверждено. Данные или неделя могли измениться. Повторная загрузка заменит местные изменения.",
    retry: "Загрузить из облака",
    none: "Нет данных",
    help: "Выберите неделю для просмотра трёх результатов из 10.",
  },
};
type State = ReturnType<typeof useTrainingHistory>;
type Props = { locale: Locale; state: State; skill: Skill };
const date = (v: string) => v.split("-").reverse().join(".");
export function HistoryNote({ locale, state }: { locale: Locale; state: State }) {
  const w = labels[locale];
  if (state.status === "loading") return <span role="status">{w.loading}</span>;
  if (state.data)
    return (
      <span>
        {w.privacy}{" "}
        <bdi>
          {w.week}
          {date(state.data.week)}
        </bdi>
      </span>
    );
  return (
    <span>
      {state.scope && state.scope !== "example" && w.off + " "}
      {trainingText[locale].temp}
    </span>
  );
}
export function SaveWeek({ locale, state }: Omit<Props, "skill">) {
  if (!state.data)
    return state.status === "error" ? (
      <div className="grid gap-2 text-xs" role="alert">
        {labels[locale].reloadWarning}
        <button type="button" data-history-reload onClick={state.refresh}>
          {labels[locale].retry}
        </button>
      </div>
    ) : null;
  const t = labels[locale],
    { status, partial, changed, scores } = state;
  return (
    <div className="grid gap-2">
      <span className="text-xs text-teal-100" role="status">
        {status === "error"
          ? t.fail
          : status === "saving"
            ? t.busy
            : partial
              ? t.partial
              : changed
                ? t.pending
                : scores.some((s) => s !== null)
                  ? t.saved
                  : null}
      </span>
      {status === "error" ? (
        <button
          type="button"
          data-history-reload
          style={{ background: "#903924" }}
          onClick={state.refresh}
        >
          {t.retry}
        </button>
      ) : (
        changed && (
          <button
            type="button"
            data-history-save
            disabled={partial || status !== "ready"}
            className="gap-2 disabled:opacity-50"
            style={{ background: "#caff79", color: "#102a3a", fontWeight: 750 }}
            onClick={() => void state.save()}
          >
            <CloudUpload size={17} aria-hidden />
            {scores.every((s) => s === null) ? t.clear : t.save}
          </button>
        )
      )}
    </div>
  );
}
export function TrainingHistory({ locale, skill, state }: Props) {
  const [index, choose] = useState(7);
  const example = state.scope === "example";
  const data = example ? demoHistory(skill) : state.data;
  if (!data || state.status === "error" || state.status === "loading") return null;
  const t = labels[locale],
    w = trainingText[locale],
    series = timeline(data, skill);
  const selected = series[index]!;
  const colors = ["#8cc9ff", "#caff79"];
  return (
    <section
      data-training-history
      className="min-w-0 [overflow-wrap:anywhere] rounded-2xl border border-white/15 bg-[#081a30] p-3 text-white"
    >
      <div className="flex flex-wrap items-center gap-1.5 font-bold">
        <ChartNoAxesColumn size={18} aria-hidden />
        {t.history} · {insightText[locale][skill]}
      </div>
      {example && <p className="mt-1 text-xs font-bold text-amber-200">{t.example}</p>}
      {!series.some((r) => r.base !== null || r.practice !== null || r.retest !== null) ? (
        <p className="mt-2 text-xs text-slate-200">{t.empty}</p>
      ) : (
        <>
          <div className="my-2 flex flex-wrap gap-x-3 text-xs">
            {[0, 2].map((k, i) => (
              <span className="flex items-center gap-1" key={k}>
                <i className="size-2 rounded-full" style={{ background: colors[i] }} />
                {w.stages[k]}
              </span>
            ))}
          </div>
          <div dir="ltr" className="grid grid-cols-8 gap-0.5">
            {series.map((r, i) => (
              <button
                type="button"
                data-history-week={i}
                key={r.week}
                aria-label={
                  t.week +
                  date(r.week) +
                  " · " +
                  [r.base, r.practice, r.retest]
                    .map((v, k) => w.stages[k] + " " + (v ?? t.none))
                    .join(", ")
                }
                aria-pressed={index === i}
                onClick={() => choose(i)}
                className="flex min-w-0 flex-col items-center gap-1"
                style={{
                  padding: "6px 0",
                  borderRadius: 7,
                  background: index === i ? "#304a69" : "#ffffff08",
                  fontSize: 11,
                  minWidth: 0,
                  color: "white",
                }}
              >
                <span aria-hidden className="flex h-20 w-full items-end justify-center gap-0.5">
                  {[r.base, r.retest].map((n, j) => (
                    <span
                      key={j}
                      className="w-1/4 max-w-3 rounded-sm"
                      style={{
                        background: n === null ? "transparent" : colors[j],
                        height: n === null ? "auto" : Math.max(2, n * 10) + "%",
                      }}
                    >
                      {n === null ? "–" : null}
                    </span>
                  ))}
                </span>
                <span>{r.week.slice(-2)}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-300">{t.help}</p>
          <div aria-live="polite" data-history-selection className="mt-2 text-xs">
            <strong>
              {t.week}
              <bdi dir="ltr">{date(selected.week)}</bdi>
            </strong>
            <div className="mt-2 grid grid-cols-3 gap-1">
              {[selected.base, selected.practice, selected.retest].map((n, i) => (
                <div key={i} className="rounded-lg bg-white/10 p-1 text-center">
                  {w.stages[i]}
                  <bdi className="block text-sm font-bold" dir="ltr">
                    {n === null ? "—" : n + " / 10"}
                  </bdi>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

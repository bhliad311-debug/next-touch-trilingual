import { useState } from "react";
import { BookOpen, BrainCircuit, ArrowRight, Search, Target, RotateCcw } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import type { Goal, studyPlan } from "@/lib/next-touch/academy-assistant";

const copy = {
  he: {
    title: "עוזר הלמידה שלי",
    weekly: "חידונים השבוע",
    review: "לחזק",
    next: "להתקדם",
    ask: "לשאול",
    search: "חיפוש בשיעורים",
    prompt: "איך לקבל הגשה?",
    open: "לשיעור המלא",
    why: "תוצאת החידון האחרון",
    reason: "לקראת יעד הידע השבועי",
    fresh: "שיעור שעדיין לא הושלם",
    source: "מתוך שיעור מאושר",
    empty: "עדיין אין שיעורים מאושרים בשפה הזו. אפשר להמשיך לתרגול במגרש.",
    none: "לא נמצאה התאמה בשיעורים המאושרים. אפשר לנסות נושא קצר כמו קבלה.",
    done: "כל השיעורים הזמינים הושלמו. אפשר לחפש נושא לחזרה.",
    clean: "כרגע אין חידון עם טעויות לחזרה בשפה הזו.",
    local: "ההתאמה נעשית במכשיר מתוך שיעורים מאושרים. השאלה לא נשמרת.",
    court: "לתרגול לפי תפקיד",
    more: "עוד מקורות",
    sample: "קבלה",
  },
  en: {
    title: "My study assistant",
    weekly: "Quizzes this week",
    review: "Review",
    next: "Next up",
    ask: "Ask",
    search: "Search lessons",
    prompt: "How do I receive a serve?",
    open: "Open full lesson",
    why: "Latest quiz",
    reason: "For your weekly quiz goal",
    fresh: "A lesson you haven't finished",
    source: "From an approved lesson",
    empty: "No approved lessons in this language yet. You can still practise on the court.",
    none: "No matching approved lesson. Try a shorter topic like reception.",
    done: "All available lessons completed. Search for a topic to revisit.",
    clean: "No missed quiz questions to review in this language right now.",
    local: "Matches come from approved lessons on this device. Your question isn’t saved.",
    court: "Practise by position",
    more: "More sources",
    sample: "Reception",
  },
  ru: {
    title: "Помощник в учёбе",
    weekly: "Тесты за неделю",
    review: "Повторить",
    next: "Дальше",
    ask: "Спросить",
    search: "Поиск по урокам",
    prompt: "Как принимать подачу?",
    open: "Открыть урок",
    why: "Последний тест",
    reason: "Для недельной цели по тестам",
    fresh: "Ещё не пройдено",
    source: "Из проверенного урока",
    empty: "На этом языке пока нет одобренных уроков. Можно перейти к практике.",
    none: "Подходящего урока нет. Попробуйте короткий запрос, например «приём».",
    done: "Все доступные уроки пройдены. Можно найти тему для повторения.",
    clean: "В тестах на этом языке пока нет ошибок для разбора.",
    local: "Поиск идёт на устройстве по одобренным урокам. Вопрос не сохраняется.",
    court: "Практика по амплуа",
    more: "Ещё источники",
    sample: "Приём",
  },
};
export function AcademyAssistant({
  plan,
  locale,
  open,
}: {
  plan: NonNullable<ReturnType<typeof studyPlan>>;
  locale: Locale;
  open: (slug: string) => void;
}) {
  const [mode, setMode] = useState<Goal>(plan.initial);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const t = copy[locale];
  const [hit, ...more] = plan.results(mode, query);
  const pct = plan.target ? Math.min(1, plan.count / plan.target) : 0;
  const reason =
    mode === "review"
      ? t.why
      : mode === "ask"
        ? t.source
        : plan.count < plan.target
          ? t.reason
          : t.fresh;
  return (
    <section
      id="nt-studyAssistant"
      aria-label={t.title}
      className="grid min-w-0 scroll-mt-24 gap-4 rounded-3xl border border-primary/30 bg-card bg-gradient-to-br from-primary/10 to-transparent p-4 text-card-foreground [overflow-wrap:anywhere]"
    >
      <div className="flex items-center gap-3">
        <BrainCircuit aria-hidden className="shrink-0 text-primary" size={30} />
        <div className="min-w-0 grow">
          <h2 className="text-lg font-bold leading-tight">{t.title}</h2>
          {!!plan.target && <span className="text-sm text-muted-foreground">{t.weekly}</span>}
        </div>
        {!!plan.target && (
          <div className="relative grid size-14 shrink-0 place-items-center">
            <svg
              viewBox="0 0 48 48"
              className="absolute inset-0 -rotate-90 text-primary"
              aria-hidden
            >
              <circle
                cx="24"
                cy="24"
                r="21"
                stroke="currentColor"
                fill="none"
                strokeWidth="4"
                opacity=".18"
              />
              <circle
                cx="24"
                cy="24"
                r="21"
                stroke="currentColor"
                fill="none"
                strokeWidth="4"
                pathLength="100"
                strokeDasharray={pct * 100 + " 100"}
              />
            </svg>
            <bdi dir="ltr" className="text-sm font-bold">
              {plan.count} / {plan.target}
            </bdi>
          </div>
        )}
      </div>
      {plan.total === 0 ? (
        <>
          <p>{t.empty}</p>
          <button
            type="button"
            className="min-h-12 rounded-xl bg-primary font-bold text-primary-foreground"
            onClick={() => {
              const el = document.getElementById("nt-roleTrack");
              if (el instanceof HTMLDetailsElement) el.open = true;
              el?.scrollIntoView({ block: "start" });
              el?.querySelector("summary")?.focus({ preventScroll: true });
            }}
          >
            {t.court}
          </button>
        </>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-background p-1">
            {(["review", "next", "ask"] as const).map((id) => {
              const Icon = { review: RotateCcw, next: Target, ask: Search }[id];
              return (
                <button
                  key={id}
                  type="button"
                  data-goal={id}
                  aria-pressed={mode === id}
                  className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl p-1 text-xs font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  onClick={() => {
                    setMode(id);
                    setInput("");
                    setQuery("");
                  }}
                >
                  <Icon size={16} aria-hidden />
                  {t[id]}
                </button>
              );
            })}
          </div>
          {mode === "ask" && (
            <form
              autoComplete="off"
              className="flex min-w-0 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(input.trim());
              }}
            >
              <input
                type="text"
                dir="auto"
                aria-label={t.search}
                autoComplete="off"
                spellCheck={false}
                autoCorrect="off"
                maxLength={160}
                value={input}
                placeholder={t.prompt}
                className="min-w-0 grow rounded-xl border bg-background px-3 text-base"
                onChange={(e) => {
                  setInput(e.target.value);
                  setQuery("");
                }}
              />
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label={t.search}
                className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50"
              >
                <Search aria-hidden size={20} />
              </button>
            </form>
          )}
          <div aria-live="polite" className="min-w-0">
            {hit ? (
              <div
                data-testid="study-result"
                className="grid gap-3 rounded-2xl border bg-background/80 p-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-primary">
                  <BookOpen size={17} aria-hidden />
                  {reason}
                  {mode === "review" && hit.lesson.score && (
                    <bdi dir="ltr">{hit.lesson.score.join(" / ")}</bdi>
                  )}
                </div>
                <h3 className="text-lg font-bold leading-tight">{hit.heading}</h3>
                <blockquote className="text-sm leading-relaxed">{hit.quote}</blockquote>
                <span className="text-xs text-muted-foreground">
                  {hit.lesson.title} · <bdi>v{hit.lesson.version}</bdi>
                </span>
                <button
                  type="button"
                  className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"
                  onClick={() => open(hit.lesson.slug)}
                >
                  {t.open}
                  <ArrowRight className="shrink-0 rtl:rotate-180" size={18} aria-hidden />
                </button>
                {more.length > 0 && (
                  <details key={query}>
                    <summary className="cursor-pointer py-3 text-sm">
                      {t.more} ({more.length})
                    </summary>
                    {more.map((m) => (
                      <button
                        key={m.lesson.slug}
                        type="button"
                        className="block min-h-12 text-start text-sm font-semibold text-primary"
                        onClick={() => open(m.lesson.slug)}
                      >
                        {m.lesson.title}
                      </button>
                    ))}
                  </details>
                )}
              </div>
            ) : mode === "ask" && !query ? (
              <button
                type="button"
                className="min-h-11 rounded-xl border px-3 text-sm"
                onClick={() => {
                  setQuery(t.sample);
                  setInput(t.sample);
                }}
              >
                {t.sample}
              </button>
            ) : (
              <p className="text-sm">
                {mode === "ask" ? t.none : mode === "next" ? t.done : t.clean}
              </p>
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{t.local}</p>
        </>
      )}
    </section>
  );
}

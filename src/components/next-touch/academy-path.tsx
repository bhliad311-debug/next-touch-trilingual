import { ArrowRight, Check, RotateCcw, Trophy } from "lucide-react";
import type { academyPath } from "@/lib/next-touch/academy-path";
import { useLocale } from "./locale-provider";

type Path = ReturnType<
  typeof academyPath<{
    item: { slug: string };
    version: { id: string };
    state: string;
    text: { title: string } | undefined;
  }>
>;
const copy = {
  he: {
    title: "יסודות הכדורעף",
    start: "מתחילים כאן",
    resume: "ממשיכים לשיעור הבא",
    done: "הושלם",
    finish: "כל השיעורים הזמינים הושלמו!",
    review: "כדאי לתרגל שוב",
    progress: "שיעורים שהושלמו",
    all: "לכל השיעורים",
    intro: "קוראים מהלך, עונים על שאלות ומתרגלים במגרש.",
  },
  en: {
    title: "Volleyball basics",
    start: "Start here",
    resume: "Continue to the next lesson",
    done: "Completed",
    finish: "All available lessons complete!",
    review: "Practise again",
    progress: "Lessons completed",
    all: "All lessons",
    intro: "Read a play, answer questions and practise on the court.",
  },
  ru: {
    title: "Основы волейбола",
    start: "Начните здесь",
    resume: "К следующему уроку",
    done: "Пройдено",
    finish: "Все доступные уроки пройдены!",
    review: "Стоит повторить",
    progress: "Пройдено уроков",
    all: "Все уроки",
    intro: "Разберите розыгрыш, ответьте на вопросы и потренируйтесь на площадке.",
  },
};
type Props = { path: Path; open: (slug: string) => void };

function Meter({ path }: { path: Path }) {
  const w = copy[useLocale().locale];
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>{w.progress}</span>
        <bdi className="font-bold tabular-nums" dir="ltr">
          {path.completed} / {path.total}
        </bdi>
      </div>
      <div
        role="progressbar"
        aria-label={w.progress}
        aria-valuemin={0}
        aria-valuenow={path.completed}
        aria-valuemax={path.total}
        className="flex gap-1.5"
      >
        {path.steps.map(({ row, done }) => (
          <span
            key={row.version.id}
            className={`h-2 flex-1 rounded-full ${done ? "bg-primary" : "bg-muted-foreground/25"}`}
          />
        ))}
      </div>
    </div>
  );
}

export function PathAction({ path, open, back }: { back?: () => void } & Props) {
  const w = copy[useLocale().locale];
  const target = path.next ?? path.revisit;
  if (!path.total) return null;
  return (
    <div className="grid min-w-0 gap-3" data-testid="academy-action">
      <Meter path={path} />
      {path.finished && (
        <p role="status" className="flex items-center gap-2 font-bold">
          <Trophy className="size-5 shrink-0 text-primary" aria-hidden />
          {w.finish}
        </p>
      )}
      {target && (
        <button
          type="button"
          data-testid="academy-next"
          onClick={() => open(target.item.slug)}
          className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-primary px-4 py-3 text-start text-primary-foreground"
        >
          <span className="min-w-0 break-words">
            <span className="block text-xs">
              {path.finished ? w.review : path.completed ? w.resume : w.start}
            </span>
            <strong>{target.text?.title}</strong>
          </span>
          {path.finished ? (
            <RotateCcw aria-hidden className="size-5 shrink-0" />
          ) : (
            <ArrowRight aria-hidden className="size-5 shrink-0 rtl:rotate-180" />
          )}
        </button>
      )}
      {back && (
        <button
          type="button"
          onClick={back}
          className="min-h-11 rounded-xl border text-sm font-semibold"
        >
          {w.all}
        </button>
      )}
    </div>
  );
}

export function BeginnerPath({ path, open, compact = false }: Props & { compact?: boolean }) {
  const w = copy[useLocale().locale];
  if (!path.total || (compact && path.finished && !path.revisit)) return null;
  return (
    <section
      aria-label={w.title}
      className="grid min-w-0 gap-4 rounded-3xl border bg-gradient-to-br from-primary/10 to-card p-4"
      data-testid={compact ? "academy-today" : "beginner-path"}
    >
      <div>
        <h2 className="text-xl font-bold">{w.title}</h2>
        {!compact && <p className="mt-1 text-sm text-muted-foreground">{w.intro}</p>}
      </div>
      <PathAction path={path} open={open} />
      {!compact && (
        <ol className="grid gap-2">
          {path.steps.map(({ row, done, review }, i) => (
            <li key={row.version.id}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card p-3 text-start hover:bg-muted"
                onClick={() => open(row.item.slug)}
              >
                <bdi
                  className={`grid size-9 shrink-0 place-items-center rounded-full font-bold ${done ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                >
                  {done ? <Check aria-hidden className="size-5" /> : i + 1}
                </bdi>
                <span className="min-w-0 break-words font-semibold">
                  {row.text?.title}
                  {done && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {w.done}
                      {review ? " · " + w.review : ""}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

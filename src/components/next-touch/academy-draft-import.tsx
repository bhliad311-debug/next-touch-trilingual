import type { QueueRow } from "@/lib/next-touch/review-queue";
import { useRef, useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale } from "./locale-provider";
import { useAuth } from "./auth-provider";
import { saveAcademyDraft } from "@/lib/next-touch/academy-drafts.functions";
const lessons = [
  {
    slug: "first_rally",
    title: { he: "הכדור הראשון", en: "The first rally", ru: "Первый розыгрыш" },
  },
  {
    slug: "rotation_basics",
    title: { he: "למה מסתובבים?", en: "Why rotate?", ru: "Зачем нужен переход?" },
  },
  {
    slug: "serve_receive",
    title: { he: "קבלת הגשה ביחד", en: "Serve receive together", ru: "Приём подачи вместе" },
  },
  {
    slug: "roles",
    title: { he: "תפקידים בכדורעף", en: "Volleyball roles", ru: "Амплуа в волейболе" },
  },
  {
    slug: "attack_foundations",
    title: { he: "מתחילים לתקוף", en: "Starting to attack", ru: "Начинаем атаковать" },
  },
] as const;
const wording = {
  he: {
    all: "שמירת כל הטיוטות החסרות",
    progress: "שיעורי יסוד במאגר",
    complete: "כל חמשת השיעורים במאגר. פרסום מחייב בדיקה נפרדת לכל שפה.",
    title: "הוספת טיוטות יסוד",
    info: "כל שיעור נשמר כטיוטה. לאחר השמירה בודק מורשה אחר בודק כל שפה בנפרד.",
    create: "שמירת טיוטה",
    exists: "כבר קיים",
    saved: "הטיוטה נשמרה וממתינה לבדיקה.",
    error: "השמירה לא אושרה. בדקו הרשאה ונסו שוב.",
    creating: "שומר…",
  },
  en: {
    all: "Save all missing drafts",
    progress: "Foundation lessons in library",
    complete:
      "All five lessons are in the library. Publishing requires a separate review for each language.",
    title: "Add foundation drafts",
    info: "Each lesson is saved as a draft. After saving, a different authorised reviewer reviews each language separately.",
    create: "Save draft",
    exists: "Already exists",
    saved: "Draft saved and awaiting review.",
    error: "Save was not confirmed. Check permissions and retry.",
    creating: "Saving…",
  },
  ru: {
    all: "Сохранить недостающие черновики",
    progress: "Базовые уроки в библиотеке",
    complete:
      "Все пять уроков в библиотеке. Для публикации нужна отдельная проверка на каждом языке.",
    title: "Добавить черновики основ",
    info: "Каждый урок сохраняется как черновик. Затем другой уполномоченный рецензент проверяет каждый язык отдельно.",
    create: "Сохранить черновик",
    exists: "Уже существует",
    saved: "Черновик сохранён и ожидает проверки.",
    error: "Сохранение не подтверждено. Проверьте права и повторите.",
    creating: "Сохранение…",
  },
} as const;
type Entry = (typeof lessons)[number];
export function AcademyDraftImport({
  existing,
  reviews = [],
}: {
  existing: string[];
  reviews?: Pick<QueueRow, "slug" | "locale" | "state">[];
}) {
  const { locale } = useLocale(),
    { user } = useAuth(),
    client = useQueryClient(),
    save = useServerFn(saveAcademyDraft);
  const w = wording[locale];
  const states = {
    he: {
      draft: "טיוטה",
      approved: "אושר",
      changes_requested: "לתיקון",
      rejected: "נדחה",
      missing: "חסר",
    },
    ru: {
      draft: "Черновик",
      approved: "Одобрено",
      changes_requested: "Правки",
      rejected: "Отклонено",
      missing: "Нет",
    },
    en: {
      draft: "Draft",
      approved: "Approved",
      changes_requested: "Revise",
      rejected: "Rejected",
      missing: "Missing",
    },
  }[locale];
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<Entry | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const pending = useRef(false),
    mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const known = new Set([...existing, ...saved]);
  const missing = lessons.filter((l) => !known.has(l.slug));
  async function add(entries: readonly Entry[]) {
    if (pending.current || !user || !entries.length) return;
    pending.current = true;
    setFailed(null);
    try {
      for (const lesson of entries) {
        if (!mounted.current || known.has(lesson.slug)) continue;
        setBusy(lesson.slug);
        try {
          const reply = await save({ data: { slug: lesson.slug } });
          if (!reply?.id) throw new Error("Missing draft id");
          if (mounted.current) setSaved((old) => [...old, lesson.slug]);
        } catch {
          if (mounted.current) setFailed(lesson);
          break;
        }
      }
    } finally {
      await client.invalidateQueries({ queryKey: ["learn", user.id] });
      pending.current = false;
      if (mounted.current) setBusy(null);
    }
  }
  return (
    <details
      id="nt-academyImport"
      className="min-w-0 rounded-2xl border bg-card p-4"
      data-testid="academy-draft-import"
    >
      <summary className="min-h-11 cursor-pointer font-semibold">{w.title}</summary>
      <p className="mb-3 text-sm text-muted-foreground">{w.info}</p>
      <div className="mb-3 flex items-center justify-between gap-2 text-sm">
        <span>{w.progress}</span>
        <bdi dir="ltr">
          {lessons.length - missing.length} / {lessons.length}
        </bdi>
      </div>
      <button
        type="button"
        data-testid="academy-save-all"
        className="min-h-11 w-full rounded-xl bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50"
        disabled={!!busy || !missing.length}
        onClick={() => void add(missing)}
      >
        {w.all}
      </button>
      <p role="status" className="my-2 text-sm">
        {busy ? w.creating : !missing.length ? w.complete : saved.length ? w.saved : ""}
      </p>
      {failed && !known.has(failed.slug) && (
        <p role="alert">
          {failed.title[locale]} · {w.error}
        </p>
      )}
      <ul className="divide-y">
        {lessons.map((l) => (
          <li key={l.slug} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{l.title[locale]}</span>
            <button
              type="button"
              className="min-h-11 rounded-lg border px-3 disabled:opacity-60"
              disabled={!!busy || known.has(l.slug)}
              onClick={() => void add([l])}
            >
              {known.has(l.slug) ? w.exists : busy === l.slug ? w.creating : w.create}
            </button>
            {known.has(l.slug) && (
              <div className="flex w-full flex-wrap gap-1 text-xs" data-testid="draft-languages">
                {reviews
                  .filter((r) => r.slug === l.slug)
                  .map((r) => (
                    <span key={r.locale} className="rounded-md border px-2 py-1">
                      <bdi>{r.locale.toUpperCase()}</bdi> · {states[r.state]}
                    </span>
                  ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

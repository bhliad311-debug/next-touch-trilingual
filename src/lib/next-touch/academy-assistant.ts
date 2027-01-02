import type { Locale } from "./locales";
import type { LocaleLesson } from "./learn-model";
import { academyPath } from "./academy-path";
import { weeklyKnowledge } from "./weekly-knowledge";

type Lesson = {
  item: { slug: string };
  version: { id: string; version: number };
  state: string;
  text: Pick<LocaleLesson, "summary" | "title" | "sections" | "steps" | "quiz"> | undefined;
};
type Result = {
  user_id: string;
  locale: string;
  version_id: string;
  completed_at: string;
  quiz_correct: number;
  quiz_total: number;
};
export type StudyScope = { userId: string; approved: boolean; progress: Result[] };
export type Goal = "review" | "next" | "ask";

// Index only learner-facing passages. No prompt, quiz, answer, notes or account data in the index.
const vocabulary = [
  "receive reception receiving pass passing קבלה בקבלה קבלת לקבל מקבלים прием приема приеме принимать",
  "serve serving service serves סרב סרבים הגשה בהגשה ההגשה подача подачу подачи подачей",
  "attack attacking hit spike hitting התקפה לתקוף הנחתה בהתקפה атака атаку атаке удар нападение",
  "rotation rotations rotate סבב סבבים רוטציה רוטציות הסבב переход переходы ротация расстановка",
  "block blocking חסימה לחסום החסימה блок блоке блоком",
  "setter setting מוסר מוסרת המוסר связующий связующего",
  "libero ליברו הליברו либеро",
  "platform forearms אמות האמות предплечья предплечий платформа",
  "roles role position positions תפקיד תפקידים התפקיד роль роли амплуа",
];
const aliases = new Map(
  vocabulary.flatMap((line) => line.split(" ").map((word) => [word, line.split(" ")[0]!] as const)),
);
const skip = new Set(
  "a an is how what where my do can to i for who should the and in on of with you ball volleyball איך כיצד את של על מה מי אני אפשר צריך או זה עם את הכדור כדור כדורעף מתי לי правильно как что в на и я мне кто при мяч волейбол".split(
    " ",
  ),
);
function terms(value: string) {
  return (
    value
      .toLowerCase()
      .normalize("NFC")
      .replace(/ё/g, "е")
      .replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu, "")
      .match(/[\p{L}]+/gu) ?? []
  )
    .filter((w) => w.length > 1 && !skip.has(w))
    .map((w) => aliases.get(w) ?? w);
}

// TF-IDF cosine similarity with a minimum overlap. Progress can break ties, never create a hit.
function search<
  T extends {
    title: string;
    summary: string;
    sections?: { h: string; b: string }[] | undefined;
    steps?: string[] | undefined;
    missed: boolean;
  },
>(lessons: T[], question: string) {
  const query = new Set(terms(question.slice(0, 160)));
  if (!query.size) return [];
  const documents = lessons.flatMap((lesson) =>
    [
      { heading: lesson.title, quote: lesson.summary },
      ...(lesson.sections ?? []).map((s) => ({ heading: s.h, quote: s.b })),
      ...(lesson.steps ?? []).map((quote) => ({ heading: lesson.title, quote })),
    ].map((part) => ({
      lesson,
      ...part,
      words: new Set(terms([lesson.title, part.heading, part.quote].join(" "))),
    })),
  );
  const df = new Map<string, number>();
  for (const d of documents) for (const word of d.words) df.set(word, (df.get(word) ?? 0) + 1);
  const weight = (word: string) =>
    (1 + Math.log((documents.length + 1) / ((df.get(word) ?? 0) + 1))) ** 2;
  const sum = (set: Set<string>) => Array.from(set).reduce((total, w) => total + weight(w), 0);
  const norm = sum(query);
  const hits = documents
    .flatMap(({ words, lesson, heading, quote }) => {
      const overlap = new Set([...query].filter((w) => words.has(w)));
      if (!overlap.size || overlap.size / query.size < 0.34) return [];
      const similarity = sum(overlap) / Math.sqrt(norm * sum(words));
      const detail = quote !== lesson.summary && terms(quote).some((w) => query.has(w)) ? 1.5 : 1;
      return [{ lesson, heading, quote, score: similarity * detail * (lesson.missed ? 1.08 : 1) }];
    })
    .sort((a, b) => b.score - a.score);
  return hits.filter((hit, i) => hits.findIndex((h) => h.lesson === hit.lesson) === i).slice(0, 3);
}

// Rows are already resolved by pickVersion / learnState for this exact locale.
export function studyPlan(
  scope: StudyScope,
  user: string,
  locale: Locale,
  rows: Lesson[],
  week: string,
) {
  if (!scope.approved || !user || scope.userId !== user) return null;
  const approved = rows.filter((r) => r.state === "approved" && r.text);
  const own = scope.progress.filter(
    (p) =>
      p.user_id === user &&
      p.locale === locale &&
      Number.isInteger(p.quiz_total) &&
      Number.isInteger(p.quiz_correct) &&
      p.quiz_correct >= 0 &&
      p.quiz_correct <= p.quiz_total,
  );
  const path = academyPath(approved, own);
  const goal = weeklyKnowledge(path.steps, own, week);
  const lessons = approved.map((row) => {
    const { title, summary, sections, steps } = row.text!;
    const result = own.find((p) => p.version_id === row.version.id);
    return {
      title,
      summary,
      sections,
      steps,
      slug: row.item.slug,
      version: row.version.version,
      score:
        result && result.quiz_total > 0
          ? ([result.quiz_correct, result.quiz_total] as const)
          : null,
      missed: !!result && result.quiz_correct < result.quiz_total,
      done: !!result,
    };
  });
  const nextSlug = goal.done ? undefined : goal.next?.item.slug;
  const next = lessons.find((l) => l.slug === nextSlug) ?? lessons.find((l) => !l.done);
  const review = lessons
    .filter((l) => l.missed)
    .sort((a, b) => a.score![0] / a.score![1] - b.score![0] / b.score![1])[0];
  return {
    count: goal.count,
    target: goal.target,
    total: lessons.length,
    initial: review ? ("review" as const) : ("next" as const),
    results(mode: Goal, input: string) {
      if (mode === "ask") return search(lessons, input);
      const lesson = mode === "review" ? review : next;
      if (!lesson) return [];
      const part = mode === "review" ? lesson.sections?.[0] : undefined;
      return [{ lesson, heading: lesson.title, quote: part?.b ?? lesson.summary }];
    },
  };
}

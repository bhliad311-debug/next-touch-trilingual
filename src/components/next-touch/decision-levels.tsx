import {
  Check,
  RotateCcw,
  Zap,
  Volleyball,
  Hand,
  Target,
  Shield,
  RotateCw,
  Lightbulb,
} from "lucide-react";
import { type Difficulty, skillResult } from "@/lib/next-touch/decision-levels";
import type { Round } from "@/lib/next-touch/decision-game";
import { useLocale } from "./locale-provider";

const words = {
  he: {
    modes: ["עם רמז", "רגיל", "מתקדם"],
    choose: "רמת האתגר",
    reset: "שינוי רמה מתחיל סבב חדש",
    title: "מפת המיומנויות שלי",
    sub: "חמש החלטות בסבב הזה",
    first: "בניסיון הראשון",
    corrected: "תוקן בתרגול",
    retry: "לתרגול חוזר",
    tips: [
      "מול הרשת, 5 ו־1 נמצאים בקצוות. 6 באמצע.",
      "בודקים אם המוסר נגע בכדור הראשון. אם כן, מחפשים את הגיבוי.",
      "מחפשים אזור קדמי בלי פס חסימה.",
      "בקו נשארים באותו צד. באלכסון עוברים לצד השני.",
      "מתקדמים מספר אחד למטה. אחרי 1 מגיעים ל־6.",
    ],
  },
  en: {
    modes: ["Guided", "Standard", "Advanced"],
    choose: "Difficulty",
    reset: "Changing level starts a new round",
    title: "My skill map",
    sub: "Five decisions this round",
    first: "First try",
    corrected: "Corrected",
    retry: "Try again",
    tips: [
      "Facing the net, 5 and 1 are on the sides. 6 is in the middle.",
      "Did the setter pass? If so, find the backup.",
      "Find a front zone without a blocking bar.",
      "Line stays on the same side. Cross-court switches sides.",
      "Count down one zone. After 1 comes 6.",
    ],
  },
  ru: {
    modes: ["Подсказки", "Обычно", "Сложно"],
    choose: "Сложность",
    reset: "Смена уровня начнёт новый раунд",
    title: "Карта навыков",
    sub: "Пять решений этого раунда",
    first: "Сразу верно",
    corrected: "Исправлено",
    retry: "Повторить",
    tips: [
      "Лицом к сетке зоны 5 и 1 по краям, 6 в центре.",
      "Связующий принял подачу? Тогда ищите замену.",
      "Найдите зону у сетки без полосы блока.",
      "Линия идёт по той же стороне, диагональ — на другую.",
      "Уменьшите номер на один. После 1 идёт 6.",
    ],
  },
} as const;

export function Levels({
  mode,
  change,
  index,
  hint,
}: {
  mode: Difficulty;
  change: (m: Difficulty) => void;
  index: number;
  hint: boolean;
}) {
  const { locale } = useLocale();
  const w = words[locale];
  return (
    <div className="grid gap-2">
      <div
        role="group"
        aria-label={w.choose}
        className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1"
      >
        {(["guided", "standard", "advanced"] as const).map((m, i) => (
          <button
            type="button"
            key={m}
            onClick={() => change(m)}
            data-mode={m}
            aria-pressed={mode === m}
            className="min-h-11 rounded-xl px-1 text-xs font-bold [overflow-wrap:anywhere] aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {w.modes[i]}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{w.reset}</p>
      {mode === "guided" && hint && (
        <p data-testid="decision-tip" className="flex gap-2 rounded-xl bg-primary/10 p-3 text-sm">
          <Lightbulb size={18} className="shrink-0" aria-hidden />
          {w.tips[index]}
        </p>
      )}
    </div>
  );
}

export function SkillMap({
  round,
  stages,
  mode,
}: {
  round: Round;
  stages: readonly string[];
  mode: Difficulty;
}) {
  const { locale } = useLocale();
  const w = words[locale];
  return (
    <section
      data-testid="skills-map"
      className="overflow-hidden rounded-3xl border bg-card text-start text-card-foreground"
    >
      <header className="relative isolate overflow-hidden bg-primary p-4 text-primary-foreground">
        <Volleyball aria-hidden className="absolute -end-5 -top-8 -z-10 size-40 opacity-15" />
        <h4 className="text-xl font-black">{w.title}</h4>
        <p className="text-sm">
          {w.sub} · {w.modes[mode === "guided" ? 0 : mode === "standard" ? 1 : 2]}
        </p>
      </header>
      <ol className="grid gap-2 p-3">
        {[Volleyball, Hand, Target, Shield, RotateCw].map((Icon, i) => {
          const state = skillResult(round, i);
          if (state === "pending") return null;
          const Mark = state === "first" ? Zap : state === "corrected" ? Check : RotateCcw;
          return (
            <li
              data-skill={state}
              key={i}
              className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/50 p-2 text-sm"
            >
              <span
                className={
                  "grid size-10 place-items-center rounded-xl text-white " +
                  (state === "first"
                    ? "bg-[#006555]"
                    : state === "corrected"
                      ? "bg-[#2748aa]"
                      : "bg-[#9b420e]")
                }
              >
                <Icon aria-hidden size={21} />
              </span>
              <b className="grow">{stages[i]}</b>
              <span className="flex items-center gap-1 text-xs font-semibold">
                <Mark aria-hidden size={15} />
                {w[state]}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

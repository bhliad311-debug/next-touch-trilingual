import { useState, useRef, useEffect } from "react";
import { GraduationCap, BookOpen, RotateCcw, ArrowRight } from "lucide-react";
import { zonesFor, type Read } from "@/lib/next-touch/development-hub";
import { trackNames } from "@/lib/next-touch/role-reads";
import {
  companion,
  coordinate,
  course,
  roles,
  type Level,
  type Role,
  type Cue,
} from "@/lib/next-touch/academy-journey";
import type { Locale } from "@/lib/next-touch/locales";
import "./academy-journey.css";

const copy = {
  he: {
    title: "המסלול שלי במגרש",
    role: "תפקיד לתרגול",
    levels: ["יסודות", "קריאת משחק", "הגנה להתקפה", "שינוי מצב"],
    side: { own: "הצד שלנו", far: "הצד של היריבה" },
    start: "כתום מסמן את נקודת המוצא",
    tap: "בחירת אזור",
    hit: "בדיוק!",
    miss: "עוד ניסיון",
    next: "להחלטה הבאה",
    done: "סיימנו את השלב",
    advance: "לשלב הבא",
    again: "סיבוב נוסף",
    private: "הבחירות בתרגול הזה לא נשמרות.",
    study: "שיעור מלווה",
    review: "חזרה על שיעור",
    demo: "דוגמה מהמסלול · התקפה משמאל לאלכסון העמוק",
    location: [
      "שמאל עמוק",
      "מרכז עמוק",
      "ימין עמוק",
      "שמאל ליד הרשת",
      "מרכז ליד הרשת",
      "ימין ליד הרשת",
    ],
  },
  en: {
    title: "My court path",
    role: "Practice position",
    levels: ["Basics", "Read the play", "Transition", "Switch play"],
    side: { own: "Our side", far: "Their side" },
    start: "Orange marks the starting point",
    tap: "Pick a zone",
    hit: "Exactly!",
    miss: "Try again",
    next: "Next decision",
    done: "Stage complete",
    advance: "Next stage",
    again: "Play again",
    private: "Your choices here are not saved.",
    study: "Related lesson",
    review: "Review lesson",
    demo: "Example · deep cross-court attack from the left",
    location: [
      "Deep left",
      "Deep middle",
      "Deep right",
      "Left at the net",
      "Middle at the net",
      "Right at the net",
    ],
  },
  ru: {
    title: "Мой путь на площадке",
    role: "Амплуа для тренировки",
    levels: ["Основы", "Чтение игры", "Переход в атаку", "Смена ситуации"],
    side: { own: "Наша сторона", far: "Сторона соперника" },
    start: "Оранжевый — начало действия",
    tap: "Выберите зону",
    hit: "Верно!",
    miss: "Ещё попытка",
    next: "Дальше",
    done: "Этап пройден",
    advance: "Следующий этап",
    again: "Повторить",
    private: "Ответы в этом упражнении не сохраняются.",
    study: "Урок по теме",
    review: "Повторить урок",
    demo: "Пример · атака слева по длинной диагонали",
    location: [
      "Слева в глубине",
      "По центру в глубине",
      "Справа в глубине",
      "Слева у сетки",
      "В центре у сетки",
      "Справа у сетки",
    ],
  },
};
function locationOf(p: Read, locale: Locale) {
  const i = zonesFor(p.side).indexOf(p.target);
  return copy[locale].location[p.side === "own" ? (i + 3) % 6 : i];
}
function Diagram({ cue, show }: { cue: Cue; show: boolean }) {
  const from = cue.from && coordinate(cue.from),
    to = coordinate(cue);
  return (
    <svg
      viewBox="0 0 300 264"
      aria-hidden="true"
      width="300"
      height="264"
      className="h-auto w-full"
    >
      <rect width="300" height="264" fill="#163967" />
      <rect y="132" width="300" height="132" fill="#075f66" />
      <rect
        y={cue.side === "own" ? 0 : 132}
        width="300"
        height="132"
        fill="#061227"
        fillOpacity=".56"
      />
      <path d="M0 88H300M0 176H300" stroke="#fff" opacity=".32" />
      <path
        d="M100 0V264M200 0V264M0 66H300M0 198H300"
        stroke="#fff"
        strokeDasharray="2 5"
        opacity=".2"
      />
      <path d="M0 132H300" stroke="white" strokeWidth="3" />
      <path d="M0 132H300" stroke="#416697" strokeWidth="2" strokeDasharray="1 3" />
      <rect x="1" y="1" width="298" height="262" fill="none" stroke="#e1f1ff" opacity=".5" />
      {from && (
        <>
          <circle
            cx={from.x}
            cy={from.y}
            r="28"
            stroke="#ffb454"
            strokeWidth="3"
            fill="#ffa73a"
            fillOpacity=".25"
          />
          <circle cx={from.x} cy={from.y} r="9" fill="#ffc051" />
          {show && (
            <path
              className="aj-trace"
              d={`M${from.x} ${from.y} Q150 ${Math.min(from.y, to.y) - 25} ${to.x} ${to.y}`}
              fill="none"
              stroke="#ffca6a"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
          )}
        </>
      )}
    </svg>
  );
}
export function AcademyExample({ locale }: { locale: Locale }) {
  const cue = course("outside", 2, locale)[2]!;
  return (
    <div className="aj-example" role="img" aria-label={copy[locale].demo}>
      <div className="aj-board" dir="ltr">
        <Diagram cue={cue} show />
        {zonesFor("far").map((target) => {
          const { x, y } = coordinate({ side: "far", target });
          return (
            <b
              key={target}
              style={{ left: x / 3 + "%", top: y / 2.64 + "%" }}
              data-goal={target === cue.target}
            >
              {target}
            </b>
          );
        })}
      </div>
      <span>{copy[locale].demo}</span>
    </div>
  );
}
type Props = {
  locale: Locale;
  steps: Parameters<typeof companion>[0];
  open: (slug: string) => void;
};
export function AcademyJourney({ locale, steps, open }: Props) {
  const [role, setRole] = useState<Role>("outside"),
    [level, setLevel] = useState<Level>(0);
  const section = useRef<HTMLElement>(null);
  const advancing = useRef(false);
  useEffect(() => {
    if (advancing.current) {
      advancing.current = false;
      section.current?.querySelector("h3")?.focus();
    }
  }, [level]);
  const t = copy[locale],
    lesson = companion(steps, role, level);
  return (
    <section ref={section} id="nt-academyPractice" className="aj-shell" aria-label={t.title}>
      <div className="aj-top">
        <h2>
          <GraduationCap aria-hidden />
          {t.title}
        </h2>
        <select aria-label={t.role} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {roles.map((r) => (
            <option key={r} value={r}>
              {trackNames[locale][r]}
            </option>
          ))}
        </select>
      </div>
      <div className="aj-levels">
        {t.levels.map((name, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={i === level}
            onClick={() => setLevel(i as Level)}
          >
            <b>{i + 1}</b> {name}
          </button>
        ))}
      </div>
      <Round
        key={[locale, role, level].join("/")}
        locale={locale}
        role={role}
        level={level}
        advance={() => {
          advancing.current = true;
          setLevel(Math.min(3, level + 1) as Level);
        }}
      />
      {lesson && (
        <button type="button" className="aj-lesson" onClick={() => open(lesson.row.item.slug)}>
          <BookOpen size={18} aria-hidden />
          {lesson.done ? t.review : t.study} · {lesson.row.text?.title}
        </button>
      )}
    </section>
  );
}
function Round({
  locale,
  role,
  level,
  advance,
}: {
  locale: Locale;
  role: Role;
  level: Level;
  advance: () => void;
}) {
  const [i, step] = useState(0),
    [guess, pick] = useState<Read["target"] | null>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const t = copy[locale],
    round = course(role, level, locale),
    cue = round[i]!,
    hit = guess === cue.target,
    last = i === round.length - 1;
  function change(n: number) {
    pick(null);
    step(n);
    question.current?.focus();
  }
  return (
    <div className="aj-round">
      <div className="aj-prompt">
        <div className="flex items-center justify-between gap-2">
          <bdi dir="ltr" className="font-bold text-cyan-200">
            {i + 1} / {round.length}
          </bdi>
          <div className="flex gap-1" aria-hidden>
            {round.map((_, j) => (
              <span
                key={j}
                className={
                  "h-1.5 w-6 rounded-full " +
                  (j < i || (j === i && hit)
                    ? "bg-lime-300"
                    : j === i
                      ? "bg-cyan-300"
                      : "bg-white/20")
                }
              />
            ))}
          </div>
        </div>
        <h3 ref={question} tabIndex={-1} aria-live="polite">
          {cue.question}
        </h3>
        <p className="text-sm text-cyan-100">
          {t.tap} · {t.side[cue.side]}
        </p>
        {cue.from && (
          <p className="text-xs text-orange-200">
            {t.start} · {t.side[cue.from.side]} {cue.from.target}
          </p>
        )}
      </div>
      <div className="aj-board" dir="ltr">
        <Diagram cue={cue} show={hit} />
        <div
          className="aj-zones"
          style={{ top: cue.side === "own" ? "50%" : "0" }}
          role="group"
          aria-label={t.side[cue.side]}
        >
          {zonesFor(cue.side).map((n) => (
            <button
              type="button"
              key={n}
              aria-disabled={hit}
              tabIndex={hit ? -1 : 0}
              aria-label={t.tap + " " + n}
              data-zone={n}
              data-result={guess === n ? (hit ? "yes" : "no") : undefined}
              onClick={() => {
                if (!hit) pick(n);
              }}
            >
              <b>{n}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="aj-feedback">
        <div role="status">
          {guess !== null && (
            <p className={hit ? "text-lime-200" : "text-orange-200"}>
              {hit ? (last ? t.done : t.hit) : t.miss} · {guess} ·{" "}
              {locationOf({ side: cue.side, target: guess }, locale)}
            </p>
          )}
        </div>
        {guess !== null && cue.reason && (
          <p className="rounded-xl bg-white/10 p-3 text-sm text-cyan-100" data-explanation>
            {cue.reason}
          </p>
        )}
        <div className="aj-actions">
          {hit && (!last || level !== 3) && (
            <button type="button" onClick={() => (last ? advance() : change(i + 1))}>
              {last ? t.advance : t.next}
              <ArrowRight aria-hidden size={18} className="rtl:rotate-180" />
            </button>
          )}
          {hit && last && (
            <button type="button" onClick={() => change(0)}>
              <RotateCcw size={16} aria-hidden />
              {t.again}
            </button>
          )}
        </div>
        <p className="text-xs text-slate-300">{t.private}</p>
      </div>
    </div>
  );
}

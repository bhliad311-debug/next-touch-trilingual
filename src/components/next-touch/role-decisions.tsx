import { useState } from "react";
import { ChevronDown, ScanEye } from "lucide-react";
import type { Track } from "@/lib/next-touch/development-hub";
import type { Locale } from "@/lib/next-touch/locales";
import { trackNames } from "@/lib/next-touch/role-reads";

type Role = Exclude<Track, "learning">;
type Side = 0 | 1;
const words = {
  he: {
    title: "קוראים את המהלך",
    ours: "הצד שלנו",
    left: "שמאל",
    right: "ימין",
    next: "למצב הבא",
    again: "סיבוב נוסף",
    correct: "נכון",
    miss: "ננסה שוב",
    score: "בחירות נכונות בניסיון הראשון",
    retry: "בחירה מחדש",
    hint: "תרגיל לדוגמה בלבד. התשובות לא נשמרות.",
    zones: "אזור",
    outside: [
      "מתקיפים משמאל. המגן הכתום כבר מכסה פינה עמוקה. לאן לכוון?",
      "מגן בפינה",
      "כשהמגן נשאר בקו, האלכסון פנוי. כשהוא זז לאלכסון, הקו נפתח.",
    ],
    opposite: [
      "מתקיפים מימין. איזה מסלול עוקף את החסימה הכתומה?",
      "חסימה",
      "חסימה מול הכתף סוגרת קו. כשהיא זזה פנימה, אפשר לתקוף לאורך הקו.",
    ],
    setter: [
      "הקבלה מדויקת ושתי הכנפיים מוכנות. לאיזו כנף להרים מול החסימה הכפולה?",
      "שני חוסמים",
      "מסירה לכנף הרחוקה משני החוסמים משאירה להם פחות זמן לסגור.",
    ],
    middle: [
      "המסירה של היריבה יצאה לכנף המסומנת בכתום. לאן להצטרף לחסימה?",
      "יעד המסירה",
      "סוגרים מול הכדור, באותו צד של התרשים. מספרי העמדות של היריבה הפוכים משלנו.",
    ],
    libero: [
      "התקפה ממול מימין. בתרגיל הזה הליברו מכסה את הנתיב שהחסימה הכתומה משאירה פתוח. לאן לזוז?",
      "חסימה שלנו",
      "כשהחסימה סוגרת קו מגינים באלכסון. כשהיא סוגרת אלכסון מגינים בקו.",
    ],
    line: "קו",
    cross: "אלכסון",
    inward: "פנימה",
    edge: "ליד הקו",
  },
  en: {
    title: "Read the play",
    ours: "Our side",
    left: "Left",
    right: "Right",
    next: "Next play",
    again: "Another round",
    correct: "Correct",
    miss: "Try again",
    score: "Correct first choices",
    retry: "Choose again",
    hint: "Illustrative drill. Answers are not saved.",
    zones: "Zone",
    outside: [
      "You attack from the left. The orange defender covers one deep corner. Where do you aim?",
      "Deep defender",
      "With the defender down the line, hit cross-court. When they move across, the line opens.",
    ],
    opposite: [
      "You attack from the right. Which shot avoids the orange block?",
      "Block",
      "A block straight ahead seals the line. When it moves inside, hit down the line.",
    ],
    setter: [
      "Good pass, both wings ready. Where do you set against this double block?",
      "Two blockers",
      "Setting away from the two blockers gives them less time to close.",
    ],
    middle: [
      "The opponent sets to the orange pin. Where do you join the block?",
      "Set target",
      "Close on the same side of the diagram as the ball. The opposing zones are reversed.",
    ],
    libero: [
      "The attack comes from the right of the diagram. In this drill you defend the lane left open by the orange block. Where do you move?",
      "Our block",
      "Defend cross-court behind a line block. Cover the line when the block takes the diagonal.",
    ],
    line: "Line",
    cross: "Cross-court",
    inward: "Inside",
    edge: "By the sideline",
  },
  ru: {
    title: "Читаем розыгрыш",
    ours: "Наша сторона",
    left: "Слева",
    right: "Справа",
    next: "Дальше",
    again: "Ещё раунд",
    correct: "Верно",
    miss: "Попробуйте ещё раз",
    score: "Верно с первой попытки",
    retry: "Выбрать заново",
    hint: "Учебный пример. Ответы не сохраняются.",
    zones: "Зона",
    outside: [
      "Атака слева. Оранжевый защитник закрывает дальний угол. Куда бить?",
      "Защитник",
      "Если защитник на линии, открыта диагональ. Когда он смещается на диагональ, открывается линия.",
    ],
    opposite: [
      "Атака справа. Как обойти оранжевый блок?",
      "Блок",
      "Блок прямо перед вами закрывает линию. Если он сместился к центру, бейте по линии.",
    ],
    setter: [
      "Точный приём, оба края готовы. Куда отдать пас против двойного блока?",
      "Два блокирующих",
      "Передача на дальний от блока край оставляет соперникам меньше времени на перемещение.",
    ],
    middle: [
      "Передача соперника направлена на оранжевый край. Куда сместиться на блок?",
      "Цель передачи",
      "Закройте блок на стороне мяча на схеме. Зоны соперника расположены зеркально.",
    ],
    libero: [
      "Атака справа на схеме. В этом упражнении либеро защищает направление, которое оставил открытым оранжевый блок. Куда двигаться?",
      "Наш блок",
      "Если блок закрывает линию, защищайте диагональ. Если он закрывает диагональ, защищайте линию.",
    ],
    line: "Линия",
    cross: "Диагональ",
    inward: "Ближе к центру",
    edge: "У боковой линии",
  },
} as const;

export function RoleDecisions({ track, locale }: { track: Role; locale: Locale }) {
  const t = words[locale],
    [question, legend, why] = t[track];
  const [step, advance] = useState(0),
    [choice, pick] = useState<Side | null>(null),
    [first, record] = useState<boolean[]>([]);
  const [reverse, flip] = useState(false);
  const middle = track === "middle",
    setter = track === "setter",
    libero = track === "libero",
    outside = track === "outside";
  const angled = libero || track === "opposite";
  const cue: Side = (step + Number(reverse) + Number(outside || libero)) % 2 === 0 ? 0 : 1;
  const correct = middle ? cue : 1 - cue;
  const hit = choice === correct;
  const sx = outside ? 18 : angled ? 102 : 60,
    sy = libero ? 69 : middle ? 94 : setter ? 89 : 85;
  const ty = libero ? 138 : middle || setter ? 89 : 19;
  const edge = (i: number) => (i === 0 ? 18 : 102);
  // Place the block on the selected ray at the net, in fixed physical coordinates.
  const cy = outside ? 19 : libero ? 80 : 70;
  const cx = angled ? sx + ((edge(cue) - sx) * (cy - sy)) / (ty - sy) : edge(cue);
  const clue =
    legend + " · " + (angled ? (cue === 0 ? t.inward : t.edge) : cue === 0 ? t.left : t.right);
  const names = outside
    ? [t.line, t.cross]
    : track === "opposite"
      ? [t.cross, t.line]
      : [t.zones + " " + (libero ? 5 : 4), t.zones + " " + (libero ? 1 : 2)];
  const button =
    "min-h-12 rounded-xl px-2 py-2 font-semibold text-sm break-words focus-visible:outline-2 focus-visible:outline-yellow-300";
  function reset() {
    advance(0);
    pick(null);
    record([]);
    flip(!reverse);
  }
  return (
    <details className="my-3 rounded-2xl bg-[#102343] text-white" data-role-decisions={track}>
      <summary className="flex items-center gap-2 p-3 font-bold cursor-pointer">
        <ScanEye aria-hidden className="text-[#88ead1]" />
        {t.title}
        <ChevronDown aria-hidden className="ms-auto" />
      </summary>
      <div className="grid gap-3 px-3 pb-3">
        <div className="flex justify-between text-sm text-cyan-100">
          <strong>{trackNames[locale][track]}</strong>
          <bdi dir="ltr">{step + 1} / 2</bdi>
        </div>
        <p>{question}</p>
        <svg
          viewBox="0 0 120 158"
          style={{ direction: "ltr" }}
          role="img"
          aria-label={clue + " · A " + names[0] + " · B " + names[1]}
          className="mx-auto w-full max-h-[42vh]"
        >
          <rect x="5" y="3" width="110" height="144" fill="#224667" stroke="#a1cce1" rx="2" />
          <path d="M5 75H115V147H5Z" fill="#0c676d" stroke="#a1cce1" />
          <path d="M5 51H115M5 99H115" stroke="#b2dbe0" strokeWidth=".6" />
          <path d="M2 75H118" stroke="white" strokeWidth="1.6" />
          {middle && (
            <path
              d={"M60 63 L" + cx + " " + cy}
              stroke="#ffac52"
              strokeWidth="1.4"
              strokeDasharray="3 1"
            />
          )}
          {([0, 1] as const).map((i) => (
            <g key={i}>
              <line
                x1={sx}
                y1={sy}
                x2={edge(i)}
                y2={ty}
                stroke={choice === i ? (hit ? "#baff43" : "#ff96a8") : "#cde7f6"}
                strokeWidth={choice === i ? 2 : 0.7}
                strokeDasharray={choice === i ? undefined : "2 2"}
              />
              <circle
                cx={edge(i)}
                cy={ty}
                r="8"
                fill={choice === i ? (hit ? "#baff43" : "#ff96a8") : "#fff"}
              />
              <text
                x={edge(i)}
                y={ty}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#11213b"
                fontSize="8"
                fontWeight="bold"
              >
                {i === 0 ? "A" : "B"}
              </text>
            </g>
          ))}
          <circle cx={sx} cy={sy} r="4" fill="#ffdf57" stroke="#122135" />
          {outside ? (
            <circle cx={cx} cy={cy} r="10" stroke="#ff993b" strokeWidth="3" fill="none" />
          ) : (
            <rect x={cx - 6} y={cy - 2.5} width="12" height="5" rx="2" fill="#ff993b" />
          )}
          {setter && (
            <rect
              x={cx + (cue === 0 ? 7 : -19)}
              y={cy - 2.5}
              width="12"
              height="5"
              rx="2"
              fill="#ff993b"
            />
          )}
          <text x="60" y="155" fontSize="5" fill="#cde7f6" textAnchor="middle">
            {t.ours}
          </text>
        </svg>
        <div className="text-center text-sm text-orange-200">{clue}</div>
        <div className="grid grid-cols-2 gap-2" dir="ltr">
          {([0, 1] as const).map((i) => (
            <button
              type="button"
              key={i}
              data-option={i}
              disabled={choice !== null}
              className={
                button +
                (choice === i
                  ? hit
                    ? " bg-lime-300 text-slate-950"
                    : " bg-rose-200 text-slate-950"
                  : " bg-white/15")
              }
              onClick={() => {
                pick(i);
                if (first.length === step) record([...first, i === correct]);
              }}
            >
              {i === 0 ? "A" : "B"} · <bdi>{names[i]}</bdi>
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {choice !== null && (
            <>
              <p className="text-sm">
                <strong>{hit ? t.correct : t.miss}</strong> · {why}
              </p>
              {hit && step === 1 && (
                <strong>
                  {t.score} · <bdi dir="ltr">{first.filter(Boolean).length} / 2</bdi>
                </strong>
              )}
            </>
          )}
        </div>
        {choice !== null && (
          <button
            type="button"
            className={button + " bg-cyan-200 text-slate-950"}
            onClick={() => {
              if (hit && step === 1) reset();
              else {
                pick(null);
                if (hit) advance(1);
              }
            }}
          >
            {!hit ? t.retry : step === 0 ? t.next : t.again}
          </button>
        )}
        <small className="text-slate-300">{t.hint}</small>
      </div>
    </details>
  );
}

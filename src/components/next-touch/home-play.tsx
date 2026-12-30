import type { ContextKind } from "@/lib/next-touch/today-model";
import { ArrowRight, RotateCw, ClipboardList, ShieldCheck, Dumbbell, Target } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import "./home-play.css";

const labels = {
  he: [
    "אתגר יומי",
    "מי יגיש אחרי הסיבוב?",
    "שלוש החלטות קצרות על המגרש. בוחרים אזור ומקבלים משוב מיד.",
    "לפתיחת האתגר",
    "דוגמה לשחקנים",
  ],
  en: [
    "Daily challenge",
    "Who serves after rotation?",
    "Make three court decisions. Pick a zone and get instant feedback.",
    "Open challenge",
    "Player example",
  ],
  ru: [
    "Задача дня",
    "Кто подаёт после перехода?",
    "Три решения на площадке. Выбери зону и сразу проверь ответ.",
    "Открыть задание",
    "Пример для игрока",
  ],
};

// The six spots are schematic, never roster positions or performance data.
export function RotationArt() {
  return (
    <svg className="nt-rotation-art" aria-hidden="true" viewBox="0 0 208 174" direction="ltr">
      <path d="M4 155 41 14H167L204 155Z" fill="#081945" opacity=".62" />
      <path d="M6 145 42 9H166L202 145Z" fill="#1678b9" stroke="#adf3ff" strokeWidth="2" />
      <path d="M42 10H166L176 47H32Z" fill="#44c4d5" />
      <path d="M31 48H177M29 9H179" stroke="white" strokeWidth="3" />
      <path
        d="M58 39H150L167 110H41Z"
        stroke="#e3f9ff"
        fill="none"
        strokeDasharray="5 4"
        strokeWidth="2"
      />
      {[
        [58, 39, 4],
        [104, 39, 3],
        [150, 39, 2],
        [167, 110, 1],
        [104, 110, 6],
        [41, 110, 5],
      ].map(([x, y, n]) => (
        <g key={n} transform={`translate(${x} ${y})`}>
          <circle r="14" fill="#0d2153" stroke="white" strokeWidth="2" />
          <text y="5" textAnchor="middle" fill="white" fontSize="15" fontWeight="800">
            {n}
          </text>
        </g>
      ))}
      <g stroke="#ecff62" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M91 65Q112 51 122 77L113 73M122 77L126 67M117 86Q96 100 86 74L95 78M86 74L82 84" />
      </g>
      <g className="nt-serve-ball" transform="translate(180 150)">
        <circle r="18" fill="#ecff62" />
        <path
          d="M0 0Q-6-7 0-18M0 0Q10-2 16 8M0 0Q-4 10-15 9M-16-7Q6-6 4 17"
          stroke="#0b2045"
          fill="none"
          strokeWidth="2.5"
        />
      </g>
    </svg>
  );
}

export function HomePlay({ locale, onPlay }: { locale: Locale; onPlay?: () => void }) {
  const [tag, title, help, action, example] = labels[locale];
  const sample = !onPlay;
  return (
    <div
      className={sample ? "nt-play nt-play-preview" : "nt-play"}
      {...(sample ? { role: "img", "aria-label": example + " · " + title } : {})}
    >
      <div className="nt-play-top">
        <div>
          <span className="nt-play-tag">
            <RotateCw size={16} aria-hidden />
            {sample ? example : tag}
          </span>
          {sample ? <strong>{title}</strong> : <h2>{title}</h2>}
        </div>
        <RotationArt />
      </div>
      {!sample && <p>{help}</p>}
      {sample ? (
        <span className="nt-play-sample">{action}</span>
      ) : (
        <button
          className="stage-action"
          type="button"
          aria-controls="nt-dailyRound"
          onClick={onPlay}
        >
          {action}
          <ArrowRight aria-hidden className="rtl:rotate-180" />
        </button>
      )}
    </div>
  );
}

export function RoleArt({ kind }: { kind: ContextKind }) {
  const SymbolIcon = {
    staff: ClipboardList,
    guardian: ShieldCheck,
    adult: Dumbbell,
    trainee: Target,
  }[kind];
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="nt-role-art">
      <circle
        cx="50"
        cy="50"
        r="47"
        stroke="currentColor"
        strokeDasharray="2 5"
        fill="none"
        opacity=".6"
      />
      <circle cx="50" cy="50" r="39" fill="var(--highlight)" />
      <SymbolIcon
        x={26}
        y={26}
        width={48}
        height={48}
        color="var(--highlight-foreground)"
        strokeWidth={1.7}
      />
      <path d="M81 1 84 10 93 13 84 16 81 25 78 16 69 13 78 10Z" fill="currentColor" />
    </svg>
  );
}

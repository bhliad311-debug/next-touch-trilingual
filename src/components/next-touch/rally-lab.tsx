import { useState } from "react";
import { ChevronDown, RotateCcw, Volleyball } from "lucide-react";
import { useLocale } from "./locale-provider";

const labels = {
  he: {
    title: "שלוש נגיעות על המגרש",
    intro: "דוגמה למהלך מהקבלה ועד להתקפה מעמדה 4.",
    line: "לאורך הקו",
    cross: "אלכסון",
    target: "כיוון ההתקפה",
    step: ["קבלה", "מסירה", "התקפה"],
    read: [
      "הכדור מגיע לשורה האחורית. הקבלה מכוונת לאזור המסירה ליד הרשת.",
      "מרימים את הכדור שמאלה, לעמדה 4 ליד הרשת.",
      "ההתקפה עוברת מעל הרשת לכיוון עמדה 1, בצד של היריבה.",
      "ההתקפה חוצה את המגרש באלכסון לכיוון עמדה 5 של היריבה.",
    ],
    next: "לנגיעה הבאה",
    reset: "להתחלה",
    team: "אנחנו",
    rival: "היריבה",
    net: "רשת",
  },
  en: {
    title: "Three touches on court",
    intro: "Follow a pass all the way to an attack from zone 4.",
    line: "Down the line",
    cross: "Cross-court",
    target: "Attack direction",
    step: ["Pass", "Set", "Attack"],
    read: [
      "A back-row player passes the ball towards the setter near the net.",
      "The setter sends a high ball left to the front row in zone 4.",
      "The hitter sends the ball over the net down the line towards the opponent’s zone 1.",
      "The hitter sends the ball diagonally towards the opponent’s zone 5.",
    ],
    next: "Next touch",
    reset: "Replay",
    team: "Us",
    rival: "Opponents",
    net: "Net",
  },
  ru: {
    title: "Три касания на площадке",
    intro: "От приёма до атаки из зоны 4.",
    line: "По линии",
    cross: "По диагонали",
    target: "Направление атаки",
    step: ["Приём", "Передача", "Атака"],
    read: [
      "Игрок задней линии направляет мяч к связующему у сетки.",
      "Связующий отдаёт высокую передачу налево, в зону 4.",
      "Удар по линии через сетку в сторону зоны 1 соперника.",
      "Удар по диагонали в сторону зоны 5 соперника.",
    ],
    next: "Дальше",
    reset: "Сначала",
    team: "Мы",
    rival: "Соперник",
    net: "Сетка",
  },
};

// From our baseline, the far team's right back (1) is on the viewer's left.
// The same physical court is used in every language.
const routes = [
  { d: "M150 303 Q239 281 206 203", x: 206, y: 203 },
  { d: "M206 203 Q149 171 65 201", x: 65, y: 201 },
  { d: "M65 201 L54 52", x: 54, y: 52 },
  { d: "M65 201 L246 52", x: 246, y: 52 },
];

export function RallyLab() {
  const w = labels[useLocale().locale];
  const [step, go] = useState(0);
  const [cross, setCross] = useState(false);
  const index = step === 2 && cross ? 3 : step;
  const ball = routes[index]!;
  const restart = () => {
    go(0);
    setCross(false);
  };
  return (
    <details id="nt-rallyLab" className="my-4 scroll-mb-28 min-w-0 rounded-3xl border bg-card open:pb-4 group">
      <summary className="flex cursor-pointer items-center gap-3 p-3">
        <Volleyball className="size-7 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <strong className="block text-lg">{w.title}</strong>
          <span className="block text-sm text-muted-foreground">{w.intro}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="grid min-w-0 gap-2 px-3 sm:grid-cols-2 sm:items-center">
        <svg
          direction="ltr"
          viewBox="0 0 300 360"
          className="mx-auto w-full max-w-[min(14rem,30svh)] sm:max-w-[17rem]"
          role="img"
          aria-label={w.read[index]}
          data-testid="rally-court"
        >
          <rect
            x="28"
            y="2"
            width="244"
            height="356"
            rx="9"
            fill="var(--primary)"
            fillOpacity=".09"
            stroke="currentColor"
            strokeOpacity=".5"
          />
          <path
            d="M28 120H272M28 240H272"
            stroke="currentColor"
            strokeOpacity=".32"
            strokeDasharray="6 3"
          />
          <path d="M28 180H272" stroke="currentColor" strokeWidth="4" />
          <g textAnchor="middle" fontSize="14" fontWeight="bold" fill="currentColor">
            <text x="150" y="25">
              {w.rival}
            </text>
            <text x="150" y="344">
              {w.team}
            </text>
            <rect x="119" y="168" width="62" height="22" rx="7" fill="var(--card)" />
            <text x="150" y="184">
              {w.net}
            </text>
            <text x="54" y="84">
              1
            </text>
            <text x="246" y="84">
              5
            </text>
            <text x="65" y="234">
              4
            </text>
          </g>
          {[routes[2]!, routes[3]!].map((p) => (
            <circle
              key={p.x}
              cx={p.x}
              cy={p.y}
              r="21"
              fill="var(--primary)"
              fillOpacity={step === 2 && ball === p ? 0.36 : 0.06}
              stroke="currentColor"
              strokeDasharray="3 3"
            />
          ))}
          {[
            [150, 303],
            [206, 203],
            [65, 201],
          ].map(([x, y], i) => (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r="11"
                fill="var(--card)"
                stroke="currentColor"
                strokeWidth="2"
              />
              {step === i && (
                <circle cx={x} cy={y} r="16" stroke="var(--primary)" fill="none" strokeWidth="3" />
              )}
            </g>
          ))}
          {routes.slice(0, step).map((p) => (
            <path
              key={p.d}
              d={p.d}
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              strokeDasharray="4 4"
              opacity=".55"
            />
          ))}
          <path
            d={ball.d}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <g transform={`translate(${ball.x},${ball.y})`} data-testid="rally-ball">
            <circle r="11" fill="var(--primary)" stroke="var(--card)" strokeWidth="2" />
            <path
              d="M-2 -9Q5 -5 1 1Q-6 1 -8 5M1 1Q6 4 6 7"
              fill="none"
              stroke="var(--primary-foreground)"
              strokeWidth="1.8"
            />
          </g>
        </svg>
        <div className="grid gap-2">
          <div className="grid grid-cols-3 gap-1">
            {w.step.map((label, i) => (
              <button
                type="button"
                key={label}
                data-touch={i}
                aria-pressed={i === step}
                onClick={() => go(i)}
                className="min-h-12 rounded-xl border p-1 text-sm font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {label}
              </button>
            ))}
          </div>
          {step === 2 && (
            <div role="group" aria-label={w.target} className="grid grid-cols-2 gap-1">
              {[w.line, w.cross].map((label, i) => (
                <button
                  type="button"
                  key={label}
                  data-shot={i}
                  aria-pressed={cross === (i === 1)}
                  onClick={() => setCross(i === 1)}
                  className="min-h-12 rounded-xl border p-1 text-sm font-bold aria-pressed:border-primary aria-pressed:bg-primary/15"
                >
                  {label} · {i ? 5 : 1}
                </button>
              ))}
            </div>
          )}
          <p aria-live="polite" aria-atomic="true" className="min-h-12 text-sm">
            <bdi dir="ltr" className="font-bold">
              {step + 1} / 3
            </bdi>{" "}
            · {w.read[index]}
          </p>
          <button
            type="button"
            data-testid="rally-next"
            onClick={() => (step === 2 ? restart() : go(step + 1))}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-3 font-bold text-primary-foreground"
          >
            {step === 2 ? (
              <>
                <RotateCcw className="size-4" aria-hidden />
                {w.reset}
              </>
            ) : (
              w.next
            )}
          </button>
        </div>
      </div>
    </details>
  );
}

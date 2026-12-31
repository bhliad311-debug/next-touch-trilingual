import { useId, useState } from "react";
import type { Diagram } from "@/lib/next-touch/exercise-model";
import { copy } from "@/lib/next-touch/drill-shelf";
import { useLocale } from "./locale-provider";
import "./drill-shelf.css";
const colors = { move: "#6dffdb", toss: "#ffcc65", pass: "#f7fbff" };
const kinds = { move: "arrowMove", pass: "arrowPass", toss: "arrowToss" } as const;
const sample: Diagram = {
  court: "half",
  items: [
    { role: "player", label: "A", x: 24, y: 74 },
    { role: "player", label: "B", x: 32, y: 23 },
    { role: "player", label: "C", x: 79, y: 37 },
    { role: "ball", label: "", x: 40, y: 23 },
  ],
  arrows: [
    { step: 1, kind: "toss", from: [32, 23], to: [24, 74] },
    { step: 2, kind: "pass", from: [24, 74], to: [79, 37] },
    { step: 3, kind: "pass", from: [79, 37], to: [32, 23] },
  ],
};
export function DrillExample({ locale }: { locale: keyof typeof copy.sample }) {
  return (
    <div className="nt33-demo">
      <b>{copy.sample[locale]}</b>
      <DrillArt language={locale} diagram={sample} title={copy.sample[locale]} />
    </div>
  );
}
// Use the stored coordinates as-is. The visual step number belongs to the arrow, not the written instructions.
export function DrillArt({
  diagram,
  title,
  active,
  language,
}: {
  language?: keyof typeof copy.sample;
  diagram: Diagram;
  title: string;
  active?: number | undefined;
}) {
  const he = language === "he";
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  // Keep target rings underneath players and offset the ball glyph only when it covers a label.
  const layer = { target: 0, cone: 1, coach: 2, player: 2, ball: 3 };
  const pieces = diagram.items
    .filter(
      (it) =>
        it.role !== "ball" || !diagram.arrows.some((a) => a.step === active && a.kind !== "move"),
    )
    .sort((a, b) => layer[a.role] - layer[b.role]);
  function position(it: Diagram["items"][number]) {
    const person =
      it.role === "ball" &&
      pieces.find(
        (p) =>
          (p.role === "player" || p.role === "coach") && Math.hypot(p.x - it.x, p.y - it.y) < 7,
      );
    return person
      ? [person.x + (person.x > 50 ? -6 : 6), person.y + (person.y > 50 ? -4 : 4)]
      : [it.x, it.y];
  }
  const full = diagram.court === "full";
  return (
    <svg
      role="img"
      className="nt33-art"
      aria-label={title}
      viewBox="-10 -9 120 118"
      style={{ direction: "ltr" }}
    >
      <defs>
        <linearGradient id={id + "c"} x2="1" y2="1">
          <stop stopColor="#184e83" />
          <stop offset="1" stopColor="#103252" />
        </linearGradient>
      </defs>
      <rect x="-10" y="-9" width="120" height="118" rx="7" fill="#0c253e" />
      <rect
        width="100"
        height="100"
        rx="1"
        fill={`url(#${id}c)`}
        stroke="#82ccea"
        strokeWidth=".65"
      />
      <path
        d={full ? "M0 33H100M0 67H100" : "M0 33H100"}
        stroke="#87cfff"
        opacity=".48"
        strokeWidth=".6"
      />
      <g transform={full ? "translate(0 50)" : "translate(0 0)"}>
        <path d="M-4 0H104" stroke="#b1e5fb" strokeWidth="1.2" strokeDasharray="2 .85" />
        {[-4, 104].map((x) => (
          <circle key={x} cx={x} r="1.8" fill="#fff" />
        ))}
      </g>
      {diagram.arrows.map(({ kind, from: [x, y], to: [u, v], step }, i) => {
        const dx = u - x,
          dy = v - y,
          length = Math.hypot(dx, dy),
          end = Math.max(length - 6, length * 0.68);
        const selected = step === active;
        return (
          <g key={i} opacity={active === undefined || selected ? 1 : 0.13} data-step={step}>
            <g transform={`translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}>
              <path
                d={`M0 0H${end}`}
                stroke={colors[kind]}
                strokeWidth={selected ? 1.65 : 1.05}
                strokeDasharray={kind === "move" ? "1.4 1.8" : kind === "toss" ? "4 2" : undefined}
              />
              <path d={`M${end} 0l-4 -2.3v4.6Z`} fill={colors[kind]} />
              {selected && (
                <circle
                  r="2.25"
                  fill={kind === "move" ? colors.move : colors.toss}
                  stroke="#0d2035"
                  strokeWidth=".5"
                  className="nt33-trace"
                  style={{ transform: `translateX(${end}px)` }}
                />
              )}
            </g>
            {length > 18 && (
              <g
                transform={`translate(${(x + u) / 2 - (dy / length) * 4.2} ${(y + v) / 2 + (dx / length) * 4.2})`}
              >
                <circle r="4.1" fill="#09213c" stroke={colors[kind]} strokeWidth=".45" />
                <text
                  y="1.6"
                  fill={colors[kind]}
                  textAnchor="middle"
                  fontWeight="bold"
                  fontSize="4.7"
                >
                  {step}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {pieces.map((it, i) => (
        <g transform={`translate(${position(it).join(" ")})`} key={i}>
          {it.role === "ball" ? (
            <circle r="2.25" fill="#ffcf61" stroke="#2b3043" strokeWidth=".55" />
          ) : it.role === "target" ? (
            <g fill="none" stroke="#bcff70" strokeWidth="1.3">
              <circle r="6" />
              <circle r="2.5" />
            </g>
          ) : it.role === "cone" ? (
            <path d="M0 -4L3 3H-3z" fill="#ff9b70" />
          ) : (
            <>
              {it.role === "coach" ? (
                <rect x="-5" y="-5" width="10" height="10" rx="2" fill="#adffd5" />
              ) : (
                <circle r="5.3" fill="#d3edff" stroke="#072248" strokeWidth=".7" />
              )}
              <text
                fontSize={it.label.length > 2 ? 3.5 : 5}
                fontWeight="800"
                textAnchor="middle"
                y="1.7"
                fill="#071e37"
              >
                {it.role === "coach"
                  ? { he: "מ", en: "C", ru: "Т" }[language ?? "en"]
                  : he && /^[A-F]$/.test(it.label)
                    ? "אבגדהו"[it.label.charCodeAt(0) - 65]
                    : it.label}
              </text>
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
export function ExerciseDiagram({
  diagram,
  language,
}: {
  diagram: Diagram;
  language?: keyof typeof copy.sample;
}) {
  const { t, locale: l } = useLocale();
  const [choice, set] = useState<number>();
  const steps = [...new Set(diagram.arrows.map((a) => a.step))].sort((a, b) => a - b);
  const current = steps.find((step) => step === choice);
  const legends = {
    player: "legendPlayer",
    ball: "legendBall",
    target: "legendTarget",
    coach: "legendCoach",
    cone: "legendCone",
  } as const;
  const shapes = { player: "●", ball: "•", target: "◎", coach: "■", cone: "▲" };
  return (
    <figure className="nt33-figure">
      <DrillArt
        diagram={diagram}
        title={t("diagramLabel")}
        language={language ?? l}
        active={current}
      />
      <figcaption>
        {steps.length > 0 && (
          <div role="group" aria-label={copy.sequence[l]} className="nt33-tabs">
            <button
              type="button"
              aria-pressed={current === undefined}
              onClick={() => set(undefined)}
            >
              {t("allFilter")}
            </button>
            {steps.map((n) => (
              <button
                type="button"
                key={n}
                aria-label={copy.next[l] + " " + n}
                aria-pressed={current === n}
                onClick={() => set(n)}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        <div className="nt33-legend" aria-live="polite">
          {[
            ...new Set(
              diagram.arrows
                .filter((a) => current === undefined || current === a.step)
                .map((a) => a.kind),
            ),
          ].map((k) => (
            <span key={k} style={{ color: colors[k] }}>
              <bdi dir="ltr">{k === "toss" ? "– – ➤" : k === "move" ? "··· ➤" : "━━➤"}</bdi>{" "}
              {t(kinds[k])}
            </span>
          ))}
        </div>
        <div className="nt33-legend">
          {[...new Set(diagram.items.map((a) => a.role))].map((k) => (
            <span key={k}>
              {shapes[k]} {t(legends[k])}
            </span>
          ))}
          <span>┄ {t("net")}</span>
        </div>
      </figcaption>
    </figure>
  );
}

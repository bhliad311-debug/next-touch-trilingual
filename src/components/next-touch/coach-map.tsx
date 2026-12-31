import { useState } from "react";
import { Eye, Timer, UsersRound, Volleyball } from "lucide-react";
import { coachWords as w, type Goal } from "@/lib/next-touch/session-focus";
import type { Locale } from "@/lib/next-touch/locales";
import type { quickCourt } from "@/lib/next-touch/quick-court";
import "./coach-map.css";

type Plan = Extract<ReturnType<typeof quickCourt>, { blocks: unknown }>;
const points = [
  [27, 0],
  [-17, -19],
  [-17, 19],
  [14, 22],
] as const;
function MapArt({
  groups,
  active,
  net,
  locale: l,
}: {
  groups: readonly number[];
  active: number[];
  net: boolean;
  locale: Locale;
}) {
  const title = groups.map((n, i) => w.group[l] + " " + (i + 1) + " · " + n).join(", ");
  return (
    <svg
      className="nt-planner-map"
      role="img"
      aria-label={title}
      viewBox="0 0 336 178"
      direction="ltr"
      style={{ direction: "ltr" }}
    >
      <rect x="4" y="4" width="328" height="170" rx="13" fill="#103d59" stroke="#6cbed0" />
      <path d="M113 5V173 M223 5V173" stroke="#d4f2ff" opacity=".25" />
      <path
        d="M168 2V176"
        stroke="#d4f2ff"
        strokeWidth={net ? 3 : 1}
        strokeDasharray={net ? "none" : "4 5"}
      />
      {groups.map((n, i) => {
        const on = active.includes(i + 1);
        const x = i % 2 === 0 ? 86 : 250,
          y =
            groups.length === 1 || groups.length === 2 || (groups.length === 3 && i === 1)
              ? 89
              : i < 2
                ? 47
                : 131;
        return (
          <g key={i} transform={`translate(${x} ${y})`} data-group={i + 1} data-observed={on}>
            <rect
              x="-72"
              y="-36"
              width="144"
              height="72"
              rx="12"
              fill={on ? "#12605f" : "#112d48"}
              stroke={on ? "#cfff73" : "#305976"}
              strokeWidth="1.6"
            />
            <circle cx="-49" r="13" fill={on ? "#cfff73" : "#305976"} />
            <text
              x="-49"
              y="5"
              fontWeight="800"
              fontSize="15"
              fill={on ? "#102c43" : "#deedfa"}
              textAnchor="middle"
            >
              {i + 1}
            </text>
            <g transform="translate(14 0)">
              <path
                d={n === 2 ? "M-18 0H27" : "M-17 -19L27 0L-17 19Z"}
                stroke="#9adeff"
                strokeDasharray="3 3"
                fill="none"
              />
              {points.slice(0, n).map(([px, py], j) => (
                <circle
                  key={j}
                  data-player=""
                  cx={px}
                  cy={n === 2 ? 0 : py}
                  r="8"
                  stroke="#d6f2ff"
                  fill={j === 0 ? "#30b9db" : "#3485ed"}
                  strokeWidth="2"
                />
              ))}
              <circle cx="12" cy={n === 2 ? 0 : -6} r="4.5" fill="#ffcb70" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
export function CoachExample({ locale }: { locale: Locale }) {
  return (
    <div className="nt-plan-demo">
      <div className="flex items-center justify-between gap-2">
        <strong>{w.sample[locale]}</strong>
        <bdi dir="ltr">60′ · 12</bdi>
      </div>
      <MapArt groups={[3, 3, 3, 3]} active={[1]} net locale={locale} />
    </div>
  );
}
export function CoachMap({
  plan,
  locale: l,
  goal,
  net,
  balls,
}: {
  plan: Plan;
  locale: Locale;
  goal: Goal;
  net: boolean;
  balls: number;
}) {
  const [selected, set] = useState(0);
  const window = plan.windows[selected] ?? plan.windows[0]!;
  const count = plan.groups.reduce((a, b) => a + b, 0);
  return (
    <div className="nt-plan-summary">
      <div className="nt-plan-header">
        <div>
          <strong>{w[goal][l]}</strong>
          <div className="flex flex-wrap items-center gap-2 text-sm text-cyan-100">
            <UsersRound size={16} aria-hidden />
            {count} {w.count[l]} <Volleyball aria-hidden size={15} />
            <bdi dir="ltr">
              {plan.groups.length} / {balls}
            </bdi>
          </div>
        </div>
        <span dir="ltr">
          <Timer size={16} aria-hidden />
          {plan.timeline.at(-1)!.to}′
        </span>
      </div>
      <div className="nt-plan-chart">
        <div>
          <MapArt
            groups={plan.groups}
            active={window.assignments.map((a) => a.group)}
            locale={l}
            net={net}
          />
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-cyan-100">
            <b>{w.groups[l]}</b>
            <bdi dir="ltr" data-testid="quick-groups">
              {plan.groups.join(" + ")} = {count}
            </bdi>
          </div>
          <p className="mt-1 text-xs text-slate-300">
            {w.each[l]} · {w.extra[l]} {balls - plan.groups.length}
          </p>
        </div>
        <div className="grid min-w-0 content-center gap-2">
          <strong className="flex items-center gap-2 text-sm">
            <Eye size={17} aria-hidden />
            {w.watch[l]}
          </strong>
          <p className="text-xs text-slate-300">{w.key[l]}</p>
          <div className="nt-plan-waves">
            {plan.windows.map((wave, i) => (
              <button type="button" key={i} aria-pressed={wave === window} onClick={() => set(i)}>
                <bdi dir="ltr">
                  {wave.from}–{wave.to}′
                </bdi>
                <span>
                  {wave.assignments.map((a) => (
                    <span key={a.coach}>
                      {w.coach[l]} {a.coach} · {w.group[l]} {a.group}
                    </span>
                  ))}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="nt-plan-focus">
        <strong>{plan.observation}</strong>
        <p>{w.instruction[l]}</p>
      </div>
      <p className="text-xs text-slate-300">{w.session[l]}</p>
    </div>
  );
}

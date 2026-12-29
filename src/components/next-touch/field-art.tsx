import {
  Volleyball,
  MoonStar,
  Droplets,
  Apple,
  Wind,
  Backpack,
  type LucideIcon,
} from "lucide-react";
import type { Habit } from "@/lib/next-touch/habits-model";

const icons: Record<Habit, LucideIcon> = {
  sleep_routine: MoonStar,
  hydration: Droplets,
  meal_timing: Apple,
  preparation: Backpack,
  recovery: Wind,
};
export function TopicIcon({ topic }: { topic: string }) {
  const Icon = icons[topic as Habit] ?? Volleyball;
  return (
    <span className="field-badge" aria-hidden="true">
      <Icon strokeWidth={1.8} />
    </span>
  );
}

// Court lines and trajectories stay in physical coordinates in both writing directions.
export function CourtMark() {
  return (
    <svg className="field-art" aria-hidden="true" viewBox="0 0 172 140" fill="none">
      <g stroke="currentColor" strokeWidth="1.2" opacity=".38">
        <path d="m-16 114 107-40 99 40-106 43zM-6 129l118-47m-64 64 117-44M35 95l102 43" />
        <path d="m35 95 0-27 102 41v29M35 80l102 41m-102-35 102 41" />
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d={`M${i * 6 + 41} ${i * 2.42 + 70.4}v18`} />
        ))}
      </g>
      <path d="M35 68l102 41" stroke="currentColor" strokeWidth="3" />
      <path
        d="M35 61v37m102 4v37"
        stroke="var(--highlight)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M-8 74Q81-43 155 83"
        stroke="currentColor"
        strokeDasharray="4 5"
        opacity=".7"
        strokeWidth="1.5"
      />
      <g className="field-ball">
        <circle cx="93" cy="24" r="20" fill="var(--highlight)" />
        <Volleyball
          x="71"
          y="2"
          width="44"
          height="44"
          color="var(--highlight-foreground)"
          strokeWidth={1}
        />
      </g>
      <ellipse cx="152" cy="91" rx="10" ry="4" stroke="var(--highlight)" />
      <ellipse cx="152" cy="91" rx="4" ry="1.7" fill="var(--highlight)" />
    </svg>
  );
}

export function EmptyFilm({ label }: { label: string }) {
  return (
    <div className="film-empty field-panel">
      <svg viewBox="0 0 140 88" fill="none" aria-hidden="true">
        <rect
          x="8"
          y="10"
          width="124"
          height="68"
          rx="11"
          stroke="currentColor"
          strokeOpacity=".55"
          strokeDasharray="6 4"
        />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${i * 38 + 16},19)`}>
            <rect
              width="32"
              height="50"
              rx="5"
              fill="currentColor"
              opacity={i === 1 ? 0.19 : 0.08}
            />
            <Volleyball x="7" y={[23, 4, 14][i]} width="18" height="18" strokeWidth="1.6" />
          </g>
        ))}
      </svg>
      <p>{label}</p>
    </div>
  );
}

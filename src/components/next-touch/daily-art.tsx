import { useId } from "react";

// Orientation is fixed to the physical court, including in Hebrew.
export function RotationMark() {
  return (
    <svg
      className="daily-court"
      viewBox="0 0 146 108"
      direction="ltr"
      aria-hidden
      focusable="false"
    >
      <path
        d="M9 12H137V99H9Z"
        fill="white"
        fillOpacity=".09"
        stroke="white"
        strokeOpacity=".68"
        strokeWidth="1.5"
      />
      <path d="M9 51H137" stroke="white" opacity=".5" strokeDasharray="4 3" />
      <path d="M4 11H142" stroke="var(--highlight)" strokeWidth="3" />
      <path d="M4 7v9m138-9v9" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <g stroke="white" fill="none" opacity=".75" strokeWidth="1.6">
        <path d="M27 32H119V75H27Z" />
        <path d="m52 29 4 3-4 3m43 37-4 3 4 3m-71-22 3-4 3 4m86-2 3 4 3-4" />
      </g>
      {[4, 3, 2, 5, 6, 1].map((n, i) => (
        <g key={n} transform={`translate(${27 + 46 * (i % 3)} ${i < 3 ? 32 : 75})`}>
          <circle r="12" fill={n === 1 ? "var(--highlight)" : "white"} />
          <text textAnchor="middle" fontSize="14" fontWeight="900" fill="#0a1838" y="5">
            {n}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function Flight() {
  const id = useId();
  return (
    <svg className="daily-flight" viewBox="0 0 150 190" aria-hidden focusable="false">
      <defs>
        <radialGradient id={id} cx=".35" cy=".23" r=".8">
          <stop stopColor="#ffffdf" />
          <stop offset=".48" stopColor="var(--highlight)" />
          <stop offset="1" stopColor="var(--highlight)" stopOpacity=".65" />
        </radialGradient>
      </defs>
      <g transform="rotate(-34 72 93)">
        <path
          d="M30 119v35m21-26v53m24-42v27m20-46v50"
          stroke="white"
          strokeOpacity=".5"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle
          cx="73"
          cy="80"
          r="66"
          stroke="white"
          fill="none"
          strokeOpacity=".21"
          strokeDasharray="2 6"
          strokeWidth="2"
        />
        <circle cx="73" cy="80" r="53" fill={`url(#${id})`} />
        <g fill="none" stroke="var(--court)" strokeWidth="3.6" strokeLinejoin="round">
          {[0, 120, 240].map((a) => (
            <path
              key={a}
              transform={`rotate(${a} 73 80)`}
              d="M73 80Q96 58 73 27M46.25 82.2Q72 58 50 32.25"
            />
          ))}
        </g>
      </g>
      <path fill="white" d="M125 23l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" />
    </svg>
  );
}

export function GoalRing({ value, label }: { value: number; label: string }) {
  return (
    <div className="daily-ring" role="progressbar" aria-label={label} aria-valuenow={value}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="42" opacity=".12" />
        {value > 0 && (
          <circle
            cx="50"
            cy="50"
            r="42"
            transform="rotate(-90 50 50)"
            pathLength="100"
            strokeDasharray="100"
            strokeLinecap="round"
            strokeDashoffset={100 - value}
          />
        )}
      </svg>
      <bdi dir="ltr" aria-hidden>
        {value}%
      </bdi>
    </div>
  );
}

import {
  BookOpen,
  Dumbbell,
  HeartPulse,
  Route,
  Volleyball,
  RotateCw,
  UsersRound,
  Shield,
  Target,
} from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";

export const arenaCopy = {
  he: {
    open: "פתיחת שיעור",
    recent: "נקודות אחרונות",
    latest: "אחרונה",
    waiting: "הרצף יופיע כאן אחרי הנקודה הראשונה",
    jump: "לספריית השיעורים",
    results: "תוצאות",
    none: "לא נמצאו שיעורים מתאימים",
    reset: "ניקוי מסננים",
    matches: "פניות שנמצאו",
    heat: "צבע חזק יותר מציין יותר מגעים מתועדים במפת המגרש הזו.",
    profile: "מצב החשבון",
    advanced: "סינון נוסף",
    noZones: "עדיין לא נרשמו מגעים עם אזור במגרש",
  },
  en: {
    open: "Open lesson",
    recent: "Recent points",
    latest: "Latest",
    waiting: "The sequence starts with the first point",
    jump: "Go to lesson library",
    results: "Results",
    none: "No lessons match these filters",
    reset: "Clear filters",
    matches: "Reports found",
    heat: "Stronger shading means more recorded contacts on this court map.",
    profile: "Account status",
    advanced: "More filters",
    noZones: "No contacts with a court zone recorded yet",
  },
  ru: {
    open: "Открыть урок",
    recent: "Последние очки",
    latest: "Последнее",
    waiting: "Здесь появится серия после первого очка",
    jump: "К библиотеке уроков",
    results: "Результаты",
    none: "По этим фильтрам уроков нет",
    reset: "Сбросить фильтры",
    matches: "Найдено обращений",
    heat: "Чем насыщеннее цвет, тем больше касаний отмечено на этой карте.",
    profile: "Статус аккаунта",
    advanced: "Другие фильтры",
    noZones: "Касаний с указанием зоны пока нет",
  },
} as const;

type Rally = {
  id: string;
  set_id: string;
  sequence: number;
  kind: string;
  winner_side: number | null;
  voided_at: string | null;
};
export function RallyRun({
  events,
  setId,
  locale,
}: {
  events: readonly Rally[];
  setId: string;
  locale: Locale;
}) {
  const w = arenaCopy[locale];
  const points = events
    .filter(
      (e) =>
        e.set_id === setId &&
        !e.voided_at &&
        e.kind === "rally" &&
        (e.winner_side === 0 || e.winner_side === 1),
    )
    .sort((a, b) => a.sequence - b.sequence)
    .slice(-10);
  return (
    <section className="nt-run" aria-label={w.recent}>
      <div>
        <strong>{w.recent}</strong>
        {points.length > 0 && <span>{w.latest}</span>}
      </div>
      {points.length ? (
        <ol>
          {points.map((e) => (
            <li key={e.id} data-side={e.winner_side} dir="ltr">
              {e.winner_side === 0 ? "A" : "B"}
            </li>
          ))}
        </ol>
      ) : (
        <p>{w.waiting}</p>
      )}
    </section>
  );
}

export function CompareRow({
  a,
  b,
  name,
  scale = 1,
}: {
  scale?: number;
  a: number;
  b: number;
  name: string;
}) {
  const max = Math.max(1, a, b, scale);
  return (
    <div role="row" dir="ltr" className="nt-comparison">
      <b role="cell">{a}</b>
      <span role="rowheader" dir="auto">
        {name}
      </span>
      <b role="cell">{b}</b>
      <div aria-hidden="true">
        <span>
          <i style={{ width: (100 * a) / max + "%" }} />
        </span>
        <span>
          <i style={{ width: (100 * b) / max + "%" }} />
        </span>
      </div>
    </div>
  );
}

const icons = {
  court: Volleyball,
  strength: Dumbbell,
  path: Route,
  lesson: BookOpen,
  physiology: HeartPulse,
};
const topics = new Map([
  ["first_rally", Volleyball],
  ["rotation_basics", RotateCw],
  ["serve_receive", Shield],
  ["roles", UsersRound],
  ["attack_foundations", Target],
]);
export function SubjectIcon({ kind, slug }: { kind: keyof typeof icons; slug?: string }) {
  const Icon = topics.get(slug ?? "") ?? icons[kind];
  return (
    <span aria-hidden="true" className="nt-subject" data-kind={kind}>
      <Icon />
    </span>
  );
}

// Decorative only. No sample scores, identities or training results.
export function FlightArt() {
  return (
    <svg
      className="nt-flight"
      viewBox="0 0 140 106"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <g transform="rotate(-21 70 53)">
        <path
          d="M-12 90H146M-12 80H146M0 80v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10m9-10v10"
          opacity=".38"
          strokeWidth="1.5"
        />
        <path d="M-8 80Q16 6 90 45" strokeDasharray="4 5" strokeWidth="2" strokeLinecap="round" />
        <circle cx="92" cy="45" r="38" opacity=".15" strokeWidth="9" />
        <Volleyball x="61" y="14" width="62" height="62" strokeWidth="1.35" />
      </g>
    </svg>
  );
}

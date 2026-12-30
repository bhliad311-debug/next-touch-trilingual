import { TrainingScope } from "./use-training-history";
import { type FamilyCounts } from "@/lib/next-touch/family-stat-counts";
import { MatchInsights } from "./match-insights";
import { countsFromLog, type Landing } from "@/lib/next-touch/match-insights";
import { useState, useMemo } from "react";
import { ArrowUpRight, Activity, X } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import { type Attempt } from "@/lib/next-touch/player-attempts";
import {
  exampleIds,
  exampleLog,
  exampleMeasurements,
  jumpReport,
} from "@/lib/next-touch/performance-profile";

const labels = {
  he: {
    demo: "פרופיל לדוגמה · נתונים מומצאים",
    practice: "ניסיונות שנרשמו בתרגול בלבד",
    name: "מיה לוי",
    back: "חזרה",
    jump: "קפיצת התקפה",
    touch: "שיא נגיעה",
    height: "שיא קפיצה",
    goal: "יעד נגיעה",
    left: "נותרו ליעד",
    unit: "ס״מ",
    reach: "גובה נגיעה בעמידה",
    data: "מדידה אחרונה · קיר, עם נעליים",
    empty: "אין מדידות תואמות בתרגול הזה",
    note: "היעד זמני ומתאפס ביציאה",
    hint: "המספרים מציינים סדר משחקים",
  },
  en: {
    demo: "Sample profile · fictional data",
    practice: "Recorded practice attempts only",
    name: "Maya Levi",
    back: "Back",
    jump: "Approach jump",
    touch: "Best touch",
    height: "Best jump",
    goal: "Touch goal",
    left: "To goal",
    unit: "cm",
    reach: "Standing reach",
    data: "Last measurement · wall, shoes on",
    empty: "No paired measurements in this practice",
    note: "Temporary goal resets on exit",
    hint: "Numbers show match order",
  },
  ru: {
    demo: "Демопрофиль · вымышленные данные",
    practice: "Только записанные попытки",
    name: "Майя Леви",
    back: "Назад",
    jump: "Прыжок с разбега",
    touch: "Лучшее касание",
    height: "Лучший прыжок",
    goal: "Цель касания",
    left: "До цели",
    unit: "см",
    reach: "Досягаемость стоя",
    data: "Последний замер · у стены, в обуви",
    empty: "Нет парных измерений",
    note: "При выходе цель сбрасывается",
    hint: "Цифры показывают порядок матчей",
  },
};
const samples = exampleLog();
// The example has 34 fictional kills, of which 30 have a destination.
const exampleLandings = [7, 2, 1, 3, 9, 8].map((attempts, i) => ({ area: i + 1, attempts }));
type Practice = {
  recorded?: boolean;
  team: string;
  athlete: string;
  name: string;
  ids: string[];
  log: Attempt[];
};
export function PerformanceProfile({
  locale,
  practice,
  close,
}: {
  locale: Locale;
  practice?: Practice;
  close: () => void;
}) {
  return (
    <TrainingScope.Provider value={practice ? null : "example"}>
      <ProfileView
        locale={locale}
        close={close}
        mode={practice ? "practice" : "example"}
        data={
          practice ?? {
            log: samples,
            ids: exampleIds,
            team: "demo",
            athlete: "demo-7",
            name: labels[locale].name,
          }
        }
      />
    </TrainingScope.Provider>
  );
}

// Render only after an authorized response. Unmount on scope change, denial or sign-out.
export function FamilyPerformanceProfile({
  locale,
  counts,
  landings,
  close,
}: {
  locale: Locale;
  counts: FamilyCounts;
  landings?: Landing[];
  close: () => void;
}) {
  return (
    <ProfileView locale={locale} close={close} mode="family" counts={counts} landings={landings} />
  );
}
type ViewProps = { locale: Locale; close: () => void } & (
  | { mode: "family"; counts: FamilyCounts; landings?: Landing[] | undefined }
  | { mode: "practice" | "example"; data: Practice }
);
function ProfileView(props: ViewProps) {
  const { locale, close } = props;
  const l = labels[locale];
  const [goal, setGoal] = useState(285);
  const practice = props.mode === "family" ? null : props.data;
  const log = useMemo(
    () =>
      practice ? countsFromLog(practice.log, practice.team, practice.athlete, practice.ids) : [],
    [practice],
  );
  const rows = props.mode === "family" ? props.counts : log;
  const jump = jumpReport(
    props.mode === "example" ? exampleMeasurements : [],
    props.mode === "family" ? "" : props.data.athlete,
    goal,
  );
  const last = jump.pairs.at(-1);
  return (
    <section className="ntp w-full min-w-0 [overflow-wrap:anywhere]" data-profile>
      <div className="ntp-head">
        <span>
          <Activity size={18} />
          {props.mode === "family"
            ? { he: "צפייה בלבד", en: "Read only", ru: "Только просмотр" }[locale]
            : props.mode === "practice"
              ? props.data.recorded
                ? {
                    he: "נתוני משחק מתועדים",
                    en: "Recorded match samples",
                    ru: "Записанные данные матчей",
                  }[locale]
                : l.practice
              : l.demo}
        </span>
        <button aria-label={l.back} onClick={close}>
          <X size={20} />
        </button>
      </div>
      <h2>
        {props.mode === "family"
          ? { he: "ביצועי משחק", en: "Match performance", ru: "Результаты матчей" }[locale]
          : props.data.name}{" "}
        {props.mode === "example" && <small dir="ltr">#07</small>}
      </h2>
      <MatchInsights
        key={rows.reduce((n, r) => Math.max(n, r.game), 0)}
        locale={locale}
        rows={rows}
        landings={
          props.mode === "family"
            ? props.landings
            : props.mode === "example"
              ? exampleLandings
              : undefined
        }
      />
      {props.mode === "example" && (
        <>
          <h3>
            {l.jump} <ArrowUpRight size={20} />
          </h3>
          {last ? (
            <div className="ntp-jump">
              <div className="ntp-space">
                {[
                  [l.touch, jump.best],
                  [l.height, jump.jump],
                  [l.left, jump.gap],
                ].map(([k, v]) => (
                  <span key={k}>
                    {k}
                    <strong>
                      {v} <small>{l.unit}</small>
                    </strong>
                  </span>
                ))}
              </div>
              <p>
                {l.data} · <bdi>{last.observedOn}</bdi>
                <br />
                {l.reach} ·{" "}
                <bdi>
                  {last.reach} {l.unit}
                </bdi>
                <br />
                <bdi dir="ltr">
                  {last.touch} − {last.reach} = {last.value}
                </bdi>{" "}
                {l.unit}
              </p>
              <label>
                {l.goal} ·{" "}
                <bdi>
                  {goal} {l.unit}
                </bdi>
                <input
                  data-target
                  type="range"
                  min={jump.best ?? 0}
                  max={320}
                  value={goal}
                  onChange={(e) => setGoal(Number(e.target.value))}
                />
              </label>
              <small>{l.note}</small>
            </div>
          ) : (
            <p>{l.empty}</p>
          )}
        </>
      )}
    </section>
  );
}

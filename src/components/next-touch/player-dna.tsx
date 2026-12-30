import { SmartTraining } from "./smart-training";
import { useId, useMemo } from "react";
import { ChevronRight, Fingerprint, Target, TrendingUp } from "lucide-react";
import { playerDNA } from "@/lib/next-touch/player-dna";
import { minContacts } from "@/lib/next-touch/practice-focus";
import { insightText } from "@/lib/next-touch/insight-text";
import type { FamilyCounts } from "@/lib/next-touch/family-stat-counts";
import type { Locale } from "@/lib/next-touch/locales";
import type { Skill } from "@/lib/next-touch/player-attempts";

const copy = {
  he: {
    recent: "משחקים אחרונים עם תיעוד",
    prior: "3 קודמים",
    up: "במגמת שיפור",
    focus: "כדאי לתרגל",
    go: "לתרגול",
    hint: "בחירת שורה פותחת את פירוט הניסיונות.",
    method: "איך קוראים את הגרף?",
    about:
      "כל ציר מציג תוצאה אחרת מתוך הניסיונות שתועדו. המרכז הוא 0% והקצה 100%. מקף מציין שאין נתונים. משווים כל מיומנות לעצמה בשלושת המשחקים האחרונים מול שלושת הקודמים. שינויים מודגשים רק עם 5 ניסיונות לפחות בכל תקופה.",
    none: "אחרי תיעוד הניסיון הראשון במשחק יופיע כאן פרופיל הביצועים.",
    small: "מדגם קטן",
  },
  en: {
    recent: "Latest recorded matches",
    prior: "Previous 3",
    up: "Improving",
    focus: "Practice focus",
    go: "Open drill",
    hint: "Choose a row to explore the attempts.",
    method: "How to read the chart",
    about:
      "Each axis measures a different outcome among recorded attempts. The centre is 0% and the edge is 100%. A dash means no data. Each skill is compared to itself over the latest three matches versus the previous three. Changes are highlighted only with at least 5 attempts in each period.",
    none: "Your profile will appear after the first recorded match attempt.",
    small: "Small sample",
  },
  ru: {
    recent: "Последние матчи с записями",
    prior: "Предыдущие 3",
    up: "Есть прогресс",
    focus: "Стоит отработать",
    go: "К упражнению",
    hint: "Выберите строку, чтобы разобрать попытки.",
    method: "Как читать график",
    about:
      "Каждая ось показывает долю отдельного результата среди записанных попыток. В центре 0%, по краям 100%. Прочерк означает отсутствие данных. Для каждого навыка сравниваем три последних матча с тремя предыдущими. Выделяем изменения только при наличии хотя бы 5 попыток в каждом периоде.",
    none: "Профиль появится после первой записанной попытки в матче.",
    small: "Мало данных",
  },
};
type Axes = ReturnType<typeof playerDNA>["axes"];
function point(i: number, pct: number) {
  const a = (i * 2 * Math.PI) / 5;
  return [160 + Math.sin(a) * pct, 145 - Math.cos(a) * pct] as const;
}
function Radar({ axes, locale }: { axes: Axes; locale: Locale }) {
  const id = useId();
  const labels = insightText[locale];
  const positions = [
    [160, 15],
    [278, 82],
    [242, 248],
    [78, 248],
    [42, 82],
  ] as const;
  const outline = (p: number) => axes.map((_, i) => point(i, p).join(",")).join(" ");
  return (
    <svg
      aria-hidden="true"
      style={{ direction: "ltr" }}
      viewBox="0 0 320 273"
      className="mx-auto block w-full max-w-[355px]"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#caff69" stopOpacity=".56" />
          <stop offset="1" stopColor="#0adcc9" stopOpacity=".25" />
        </linearGradient>
      </defs>
      {[100, 75, 50, 25].map((p) => (
        <polygon
          key={p}
          points={outline(p)}
          stroke="#b2d2ff"
          strokeOpacity={p === 100 ? 0.5 : 0.22}
          fill="#88baff"
          fillOpacity=".04"
        />
      ))}
      {axes.map((a, i) => (
        <line
          key={a.skill}
          x1="160"
          y1="145"
          x2={point(i, 100)[0]}
          y2={point(i, 100)[1]}
          stroke="#c2d8ff"
          opacity=".28"
        />
      ))}
      {(["prior", "now"] as const).map((k) => {
        const current = k === "now",
          color = current ? "#baff79" : "#b1bdff";
        return (
          <g key={k}>
            {axes.every((a) => a[k]) && (
              <polygon
                data-dna-shape={k}
                points={axes.map((a, i) => point(i, a[k]!.pct).join(",")).join(" ")}
                fill={current ? "url(#" + id + ")" : "none"}
                stroke={color}
                strokeDasharray={current ? undefined : "4 4"}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            )}
            {axes.map((a, i) => {
              const rate = a[k];
              if (!rate) return null;
              const [x, y] = point(i, rate.pct);
              return (
                <circle
                  key={a.skill}
                  cx={x}
                  cy={y}
                  r={current ? 4 : 5}
                  stroke={current ? "#092537" : color}
                  strokeWidth="2"
                  fill={current ? color : "#1e3157"}
                />
              );
            })}
          </g>
        );
      })}
      {axes.map((a, i) => {
        const [x, y] = positions[i]!;
        return (
          <text
            key={a.skill}
            x={x}
            y={y}
            textAnchor="middle"
            fontSize="12"
            fill="#d9e4ff"
            fontWeight="600"
          >
            <tspan direction={locale === "he" ? "rtl" : "ltr"}>{labels[a.skill]}</tspan>
            <tspan
              x={x}
              dy="17"
              fill={a.now ? "#baff79" : "#b8c7db"}
              fontSize="16"
              fontWeight="800"
            >
              {a.now ? a.now.pct + "%" : "—"}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}
export function PlayerDNA({
  locale,
  rows,
  open,
}: {
  locale: Locale;
  rows: FamilyCounts;
  open: (skill: Skill, drill: boolean) => void;
}) {
  const profile = useMemo(() => playerDNA(rows), [rows]);
  const { axes, games, rising, falling } = profile;
  const t = copy[locale],
    w = insightText[locale];
  const previous = axes.some((a) => a.prior);
  return (
    <section
      aria-label="Player DNA"
      className="mb-5 rounded-3xl border border-sky-300/20 p-3 text-sm text-white sm:p-5"
      style={{
        background:
          "radial-gradient(ellipse at 14% 5%,#23457d,transparent 55%),linear-gradient(160deg,#101b38,#091b29)",
      }}
    >
      <div className="flex items-center gap-2 text-xl font-black italic tracking-tight" dir="ltr">
        <Fingerprint aria-hidden color="#baff79" size={25} />
        PLAYER DNA
      </div>
      <SmartTraining locale={locale} profile={profile} />
      {!games ? (
        <p className="mt-3 text-slate-200">{t.none}</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1">
              <i className="h-0.5 w-4 bg-[#baff79]" />
              {t.recent} · {Math.min(3, games)}
            </span>
            {previous && (
              <span className="inline-flex items-center gap-1">
                <i className="w-4 border-t-2 border-dashed border-[#b1bdff]" />
                {t.prior}
              </span>
            )}
          </div>
          <Radar axes={axes} locale={locale} />
          <div className="grid gap-2">
            {[rising, falling].map(
              (a, i) =>
                a && (
                  <div
                    key={a.skill}
                    className="flex flex-wrap items-center justify-between gap-1 rounded-2xl bg-white/10 p-2.5"
                  >
                    <div>
                      <div
                        className="flex items-center gap-1 text-xs font-semibold"
                        style={{ color: i ? "#ffce9d" : "#baff79" }}
                      >
                        {i ? (
                          <Target size={15} aria-hidden />
                        ) : (
                          <TrendingUp size={15} aria-hidden />
                        )}
                        {i ? t.focus : t.up}
                      </div>
                      <strong>
                        {w[a.skill]} ·{" "}
                        <bdi dir="ltr">
                          {i ? "" : "+"}
                          {a.delta}
                        </bdi>{" "}
                        {w.pp}
                      </strong>
                      <div className="text-xs text-slate-200">
                        <bdi dir="ltr">
                          {a.now!.hits}/{a.now!.total}
                        </bdi>{" "}
                        {w.vs}{" "}
                        <bdi dir="ltr">
                          {a.prior!.hits}/{a.prior!.total}
                        </bdi>
                      </div>
                    </div>
                    {i === 1 && (
                      <button
                        type="button"
                        data-dna-drill={a.skill}
                        style={{ background: "#caff79", color: "#0c2440", fontWeight: 750 }}
                        onClick={() => open(a.skill, true)}
                      >
                        {t.go}
                      </button>
                    )}
                  </div>
                ),
            )}
          </div>
          <p className="my-2 text-xs text-slate-200">{t.hint}</p>
          <div className="grid gap-1">
            {axes.map((a) => (
              <button
                type="button"
                data-dna-skill={a.skill}
                key={a.skill}
                disabled={!a.now}
                onClick={() => open(a.skill, false)}
                className="w-full gap-2 text-start enabled:hover:brightness-125"
                style={{
                  background: "#ffffff0d",
                  justifyContent: "space-between",
                  cursor: a.now ? "pointer" : "default",
                }}
              >
                <span className="min-w-0">
                  <strong>{w[a.skill]}</strong>
                  <span className="block text-xs text-slate-300">{w[a.metric]}</span>
                </span>
                <span className="ms-auto shrink-0 text-end">
                  <bdi dir="ltr" className="font-bold">
                    {a.now ? a.now.hits + " / " + a.now.total : "—"}
                  </bdi>
                  <span className="sr-only">
                    {a.now && " · " + a.now.pct + "%"}
                    {a.prior &&
                      " · " +
                        t.prior +
                        " · " +
                        a.prior.hits +
                        "/" +
                        a.prior.total +
                        " · " +
                        a.prior.pct +
                        "%"}
                  </span>
                  {a.now && a.now.total < minContacts && (
                    <small className="block text-amber-200">{t.small}</small>
                  )}
                </span>
                {a.now && (
                  <ChevronRight size={16} aria-hidden className="shrink-0 rtl:rotate-180" />
                )}
              </button>
            ))}
          </div>
          <details className="mt-2 text-xs text-slate-200">
            <summary className="cursor-pointer py-2 font-semibold">{t.method}</summary>
            {t.about}
          </details>
        </>
      )}
    </section>
  );
}

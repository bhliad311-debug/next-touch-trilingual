import { useState } from "react";
import { Target, Undo2, RotateCcw, Check, Minus } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import type { Skill, aggregate } from "@/lib/next-touch/player-attempts";
import { insightText } from "@/lib/next-touch/insight-text";
import { practiceFocus } from "@/lib/next-touch/practice-focus";
import { focusText } from "@/lib/next-touch/practice-focus-text";

function Round({ locale }: { locale: Locale }) {
  const w = focusText[locale];
  const [shots, setShots] = useState<boolean[] | null>(null);
  const start = () => setShots([]);
  const add = (hit: boolean) => setShots((s) => (s && s.length < 10 ? [...s, hit] : s));
  if (!shots)
    return (
      <button
        type="button"
        data-round-start
        className="mt-3 w-full gap-2"
        style={{ background: "#ccfb67", color: "#123326", fontWeight: 750 }}
        onClick={start}
      >
        <Target size={18} aria-hidden />
        {w.start}
      </button>
    );
  const done = shots.length === 10;
  return (
    <div className="mt-3 grid gap-2 border-t border-white/20 pt-3">
      <div className="flex flex-wrap justify-between gap-1" aria-live="polite">
        <strong>{done ? w.done : w.results}</strong>
        <bdi data-round-score dir="ltr">
          {shots.filter(Boolean).length} / {shots.length}
          {done && " · " + shots.filter(Boolean).length * 10 + "%"}
        </bdi>
      </div>
      <div className="grid grid-cols-10 gap-1" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className="grid h-6 place-items-center rounded-md bg-white/15"
            style={
              i < shots.length
                ? { background: shots[i] ? "#ccfb67" : "#ffc6a1", color: "#11263b" }
                : undefined
            }
          >
            {i < shots.length && (shots[i] ? <Check size={14} /> : <Minus size={14} />)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {!done && (
          <>
            <button
              type="button"
              data-round-hit
              style={{ background: "#ccfb67", color: "#123326", fontWeight: 750 }}
              onClick={() => add(true)}
            >
              {w.goal}
            </button>
            <button
              type="button"
              data-round-miss
              style={{ background: "#ffffff22" }}
              onClick={() => add(false)}
            >
              {w.other}
            </button>
          </>
        )}
        <button
          type="button"
          data-round-undo
          className="gap-1 disabled:opacity-40"
          disabled={!shots.length}
          onClick={() => setShots(shots.slice(0, -1))}
        >
          <Undo2 size={16} aria-hidden />
          {w.undo}
        </button>
        <button
          type="button"
          data-round-reset
          className="gap-1 disabled:opacity-40"
          disabled={!shots.length}
          onClick={start}
        >
          <RotateCcw size={16} aria-hidden />
          {w.reset}
        </button>
      </div>
      <small className="text-slate-200">{w.temporary}</small>
    </div>
  );
}

export function PracticeFocus({
  locale,
  skill,
  view,
  scope,
}: {
  locale: Locale;
  skill: Skill;
  view: ReturnType<typeof aggregate>;
  scope: string;
}) {
  const data = practiceFocus(skill, view);
  if (!data) return null;
  const { compare, small, metric, rate, control, errors } = data;
  const t = insightText[locale],
    w = focusText[locale];
  const miss = skill === "block" || skill === "dig" ? "missed" : "error";
  return (
    <section
      data-testid="practice-focus"
      className="mt-4 rounded-3xl p-4 text-sm text-white"
      style={{ background: "radial-gradient(ellipse at 95% 0%,#126966,transparent 70%),#0d2339" }}
    >
      <div className="flex items-center justify-between gap-2 text-[#cbff89]">
        <strong className="text-lg">{w.title}</strong>
        <Target size={23} aria-hidden className="shrink-0" />
      </div>
      <div className="mb-3 text-slate-200">
        {t[skill]} · {scope}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <strong>{t[metric]}</strong>
        <bdi data-focus-rate dir="ltr">
          {rate.hits} / {rate.total} · {rate.pct}%
        </bdi>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15" dir="ltr" aria-hidden>
        <div className="h-full rounded-full bg-[#cbff89]" style={{ width: rate.pct + "%" }} />
      </div>
      {errors && (
        <div className="mt-2 flex flex-wrap justify-between gap-1 text-slate-100">
          <span>{t[miss]}</span>
          <bdi dir="ltr">
            {errors.hits} / {errors.total}
          </bdi>
        </div>
      )}
      {skill === "block" && <small className="text-slate-200">{w.blockNote}</small>}
      {small && (
        <p data-focus-small className="mt-2 text-sm">
          {w.early}
        </p>
      )}
      {compare && (
        <div className="mt-3">
          <div className="grid grid-cols-2 gap-2" data-focus-zones>
            {[compare.first, compare.last].map((z, i) => (
              <div className="grid gap-1 rounded-2xl bg-black/25 p-2" key={z.area}>
                <span className="font-semibold" style={{ color: i ? "#ffcea6" : "#97f4d6" }}>
                  {i ? w.low : w.high}
                </span>
                <strong>
                  {t.zone} {z.area}
                </strong>
                <bdi dir="ltr">
                  {z.hits} / {z.total} · {z.pct}%
                </bdi>
              </div>
            ))}
          </div>
          <small className="mt-1 block text-slate-200">{w.note}</small>
        </div>
      )}
      <div className="mt-3 border-t border-white/25 pt-3">
        <strong className="text-[#cbff89]">
          {control ? w.control : w.challenge}
          {compare && " · " + w.from + " " + compare.last.area}
        </strong>
        <p className="mt-1 leading-relaxed">{w.drill[skill][control ? 0 : 1]}</p>
      </div>
      <Round locale={locale} />
    </section>
  );
}

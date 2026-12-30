import { useTrainingHistory } from "./use-training-history";
import { HistoryNote, SaveWeek, TrainingHistory } from "./training-history";
import { PlayerHub, type Missions } from "./player-hub";
import { useRef, useState } from "react";
import { ChevronDown, Check, Minus, Target, Undo2, Flag, Lightbulb, Trophy } from "lucide-react";
import { focusText } from "@/lib/next-touch/practice-focus-text";
import { insightText } from "@/lib/next-touch/insight-text";
import type { Locale } from "@/lib/next-touch/locales";
import { skills, type Skill } from "@/lib/next-touch/player-attempts";
import {
  change,
  recommend,
  summarize,
  steps,
  attempts,
  type Event,
  type Step,
} from "@/lib/next-touch/smart-training";
import { trainingText } from "@/lib/next-touch/smart-training-text";

const accent = { background: "#caff79", color: "#092c32", fontWeight: 750 };
const quiet = { background: "#ffffff14" };
type Selection = { skill: Skill; stage: Step };
export function SmartTraining({
  locale,
  profile,
  missions,
}: {
  missions?: Missions;
  locale: Locale;
  profile: Parameters<typeof recommend>[0];
}) {
  const t = trainingText[locale],
    w = focusText[locale],
    s = insightText[locale];
  const training = useRef<HTMLDetailsElement>(null);
  const suggestion = recommend(profile);
  const [selection, select] = useState<Selection | null>(null);
  const { skill, stage } = selection ?? { skill: suggestion.skill, stage: 0 };
  const state = useTrainingHistory(skill);
  const { week } = state;
  const { rounds, done, base, repeat, delta, target } = summarize(week);
  const round = rounds[stage]!;
  function update(event: Event) {
    select({ skill, stage });
    state.update((w) => change(w, stage, event));
  }
  const current = profile.axes.find((a) => a.skill === skill)!;
  const sequence = week[stage];
  const recommended = skill === suggestion.skill;
  const drill = w.drill[skill][stage === 1 ? 1 : 0];
  return (
    <>
      {(missions || state.scope === "example" || profile.games > 0) && (
        <PlayerHub
          locale={locale}
          profile={profile}
          skill={skill}
          state={state}
          missions={missions}
          choose={(next) => select({ skill: next, stage: 0 })}
          resume={(next) => {
            select({ skill, stage: next });
            if (training.current) {
              training.current.open = true;
              training.current.querySelector("summary")?.focus({ preventScroll: true });
              training.current.scrollIntoView?.({ block: "start" });
            }
          }}
        />
      )}
      <details
        ref={training}
        data-smart-training
        className="group scroll-mt-24 my-3 rounded-2xl border border-teal-200/25 text-white"
        style={{ background: "linear-gradient(128deg,#114750,#10243b 75%)" }}
      >
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-2 p-3 [&::-webkit-details-marker]:hidden">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#caff79] text-[#113844]">
            <Target size={22} aria-hidden />
          </span>
          <span className="min-w-0 grow">
            <bdi dir="ltr" className="block text-[11px] font-black tracking-widest text-[#caff79]">
              SMART TRAINING
            </bdi>
            <strong>
              {t.title} · {s[skill]}
            </strong>
          </span>
          <bdi dir="ltr" className="text-xs font-semibold">
            {done} / 3
          </bdi>
          <ChevronDown
            size={18}
            aria-hidden
            className="shrink-0 motion-safe:transition-transform group-open:rotate-180"
          />
        </summary>
        <fieldset
          disabled={state.status === "loading" || state.status === "saving"}
          className="grid min-w-0 gap-3 border-t border-white/15 p-3"
        >
          <label className="grid gap-1 text-xs font-semibold">
            {t.choose}
            <select
              data-training-skill
              className="w-full min-w-0 rounded-xl border border-slate-500 bg-[#0a2434] px-3 text-base text-white"
              style={{ minHeight: 44 }}
              value={skill}
              onChange={(e) => select({ skill: e.currentTarget.value as Skill, stage: 0 })}
            >
              {skills.map((k) => (
                <option key={k} value={k}>
                  {s[k]}
                  {k === suggestion.skill && suggestion.reason !== "starter"
                    ? " · " + t.suggested
                    : ""}
                </option>
              ))}
            </select>
          </label>
          <div
            className="text-sm text-slate-100"
            data-training-reason={recommended ? suggestion.reason : "custom"}
          >
            {recommended ? t[suggestion.reason] : t.custom}
            {current.now && (
              <div className="mt-1 text-xs font-semibold text-teal-200">
                {s[current.metric]} ·{" "}
                <bdi dir="ltr">
                  {current.now.hits}/{current.now.total}
                </bdi>
                {recommended && suggestion.reason === "trend" && current.prior && (
                  <>
                    {" "}
                    {s.vs}{" "}
                    <bdi dir="ltr">
                      {current.prior.hits}/{current.prior.total}
                    </bdi>
                  </>
                )}
              </div>
            )}
          </div>
          <p className="text-xs text-slate-200">
            {t.intro} <HistoryNote locale={locale} state={state} />
          </p>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={t.title}>
            {rounds.map((r) => (
              <button
                key={r.step}
                type="button"
                data-training-stage={r.step}
                aria-pressed={stage === r.step}
                className="flex-col gap-1"
                style={{
                  background: stage === r.step ? "#defff4" : "#ffffff12",
                  color: stage === r.step ? "#123642" : "white",
                  fontSize: 12,
                  padding: "9px 3px",
                }}
                onClick={() => select({ skill, stage: r.step })}
              >
                <span className="font-bold">
                  {r.step + 1} · {t.stages[r.step]}
                </span>
                <bdi className="text-base font-black" dir="ltr">
                  {r.score === null ? "—" : r.score + " / 10"}
                </bdi>
                <span
                  aria-hidden
                  className="h-1.5 w-4/5 overflow-hidden rounded-full bg-slate-500/40"
                >
                  <span
                    className="block h-full rounded-full motion-safe:transition-all"
                    style={{
                      width: r.hits * 10 + "%",
                      background: r.step === stage ? "#00655e" : "#caff79",
                    }}
                  />
                </span>
              </button>
            ))}
          </div>
          <div
            className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#caff79]"
            data-training-target
          >
            <Flag size={15} aria-hidden />
            {target === null ? (
              t.first
            ) : (
              <>
                {t.goal} <bdi dir="ltr">{target} / 10</bdi>
                {base === 10 && " · " + t.keep}
              </>
            )}
          </div>
          <div className="grid gap-2 rounded-xl bg-[#061c2b]/70 p-3" aria-live="polite">
            <strong className="text-base">{t.when[stage]}</strong>
            {stage === 2 && <span className="text-teal-200">{t.repeat}</span>}
            <p data-training-drill>{drill}</p>
            {stage === 1 && (
              <p className="text-sm text-[#caff79]">
                <Lightbulb className="inline" size={15} aria-hidden /> <strong>{t.tip} · </strong>
                {t.cues[skill]}
              </p>
            )}
          </div>
          <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-1">
            <strong>{round.score === null ? w.results : w.done}</strong>
            <bdi dir="ltr" data-training-score>
              {round.hits} / {round.count}
            </bdi>
          </div>
          {!round.manual && (
            <div className="grid grid-cols-10 gap-1" aria-hidden>
              {Array.from({ length: attempts }, (_, i) => {
                const hit = Array.isArray(sequence) ? sequence[i] : undefined;
                return (
                  <span
                    key={i}
                    className="grid h-6 place-items-center rounded-md"
                    style={
                      hit === undefined
                        ? quiet
                        : hit
                          ? accent
                          : { background: "#ffc6a1", color: "#11263b" }
                    }
                  >
                    {hit === undefined ? null : hit ? <Check size={13} /> : <Minus size={13} />}
                  </span>
                );
              })}
            </div>
          )}
          {round.score === null && (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" data-training-hit style={accent} onClick={() => update(true)}>
                {w.goal}
              </button>
              <button type="button" data-training-miss style={quiet} onClick={() => update(false)}>
                {w.other}
              </button>
            </div>
          )}
          {round.count > 0 && (
            <div className="flex flex-wrap gap-1">
              {!round.manual && (
                <button
                  type="button"
                  data-training-undo
                  className="grow gap-1"
                  style={quiet}
                  onClick={() => update("undo")}
                >
                  <Undo2 size={14} aria-hidden />
                  {w.undo}
                </button>
              )}
              <button
                type="button"
                data-training-reset
                className="grow"
                style={quiet}
                onClick={() => update("clear")}
              >
                {t.reset}
              </button>
            </div>
          )}
          {(!round.count || round.manual) && (
            <label className="grid gap-1 text-xs text-slate-200">
              {t.manual}
              <select
                data-training-manual
                className="w-full min-w-0 rounded-xl border border-slate-500 bg-[#0a2434] px-3 text-base text-white"
                style={{ minHeight: 44 }}
                value={round.score ?? ""}
                onChange={(e) => update(Number(e.currentTarget.value))}
              >
                <option disabled value="">
                  {t.enter}
                </option>
                {Array.from({ length: attempts + 1 }, (_, i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </label>
          )}
          <SaveWeek locale={locale} state={state} />
          {round.score !== null && done < 3 && (
            <button
              type="button"
              data-training-next
              style={accent}
              onClick={() =>
                select({ skill, stage: steps.find((k) => rounds[k]!.score === null)! })
              }
            >
              {t.next}
            </button>
          )}
          {delta !== null && repeat !== null && target !== null && (
            <div
              data-training-recap
              role="status"
              className="grid gap-2 rounded-2xl bg-white/10 p-3"
            >
              <strong className="flex items-center gap-2 text-[#caff79]">
                {repeat >= target && <Trophy aria-hidden size={18} />}
                {done === 3 ? t.summary : t.comparison}
              </strong>
              {([0, 2] as const).map((k) => (
                <div key={k} className="grid gap-1">
                  <div className="flex flex-wrap justify-between gap-1 text-xs">
                    <span>{t.when[k]}</span>
                    <bdi dir="ltr">{rounds[k]!.score} / 10</bdi>
                  </div>
                  <span aria-hidden className="h-2 rounded-lg bg-white/10">
                    <span
                      className="block h-full rounded-lg"
                      style={{
                        background: k === 0 ? "#89cdfa" : "#caff79",
                        width: rounds[k]!.hits * 10 + "%",
                      }}
                    />
                  </span>
                </div>
              ))}
              <strong>
                <bdi dir="ltr">
                  {delta > 0 ? "+" : ""}
                  {delta}
                </bdi>{" "}
                {t.unit} · {repeat >= target ? t.met : t.again}
              </strong>
              <small className="text-slate-200">{t.middle}</small>
            </div>
          )}
          <TrainingHistory key={skill} locale={locale} skill={skill} state={state} />
        </fieldset>
      </details>
    </>
  );
}

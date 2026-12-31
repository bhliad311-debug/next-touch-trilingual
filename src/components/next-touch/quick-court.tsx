import { useEffect, useState } from "react";
import { Timer, ChevronDown, Target, Shield, Volleyball, ArrowUpFromLine } from "lucide-react";
import { CoachMap } from "./coach-map";
import {
  goals,
  balances,
  coachWords as labels,
  type Goal,
  type Balance,
} from "@/lib/next-touch/session-focus";
import { useLocale } from "./locale-provider";
import { quickCopy } from "@/lib/next-touch/quick-court-copy";
import { editableBlocks, quickCourt, type QuickInput } from "@/lib/next-touch/quick-court";
import type { CourtBlock, Logistics } from "@/lib/next-touch/court-model";
import { LogisticsFields } from "./court-advanced";

type Props = Pick<QuickInput, "minutes" | "participants" | "logistics"> & {
  apply: (blocks: CourtBlock[]) => void;
  setLogistics: (next: Logistics) => void;
};
export function QuickCourt({ minutes, participants, logistics, apply, setLogistics }: Props) {
  const { locale } = useLocale();
  const w = quickCopy[locale];
  const [level, choose] = useState<QuickInput["level"]>("mixed");
  const [goal, selectGoal] = useState<Goal>("rally");
  const [balance, setBalance] = useState<Balance>("balanced");
  const [net, setNet] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState("");
  const input = { minutes, participants, logistics, level, net, locale, goal, balance };
  const key = JSON.stringify(input);
  const result = quickCourt(input);
  useEffect(() => {
    setConfirm("");
    setDone("");
  }, [key]);
  const btn = "min-h-12 rounded-xl border px-3 py-2 text-sm font-bold whitespace-normal";
  return (
    <details
      id="nt-quickPlan"
      data-testid="quick-plan"
      className="group min-w-0 rounded-2xl border bg-card p-4"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          setConfirm("");
          setDone("");
        }
      }}
    >
      <summary className="flex min-h-12 cursor-pointer items-center gap-3">
        <Timer aria-hidden className="shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <strong className="block text-lg">{labels.title[locale]}</strong>
          <span className="block text-sm text-muted-foreground">{w.info}</span>
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
      </summary>
      <div
        className="mt-4 grid min-w-0 gap-3"
        onChange={() => {
          setConfirm("");
          setDone("");
        }}
      >
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 font-bold">{labels.goal[locale]}</legend>
          <div className="nt-choices">
            {goals.map((g) => {
              const Icon = {
                rally: Volleyball,
                receive: Target,
                set: ArrowUpFromLine,
                defend: Shield,
              }[g];
              return (
                <button
                  type="button"
                  key={g}
                  data-goal={g}
                  aria-pressed={goal === g}
                  onClick={() => selectGoal(g)}
                >
                  <Icon size={17} aria-hidden />
                  {labels[g][locale]}
                </button>
              );
            })}
          </div>
        </fieldset>
        <LogisticsFields value={logistics} onChange={setLogistics} />
        <label className="grid min-w-0 gap-1 text-sm">
          {w.level}
          <select
            className="admin-select"
            data-testid="quick-level"
            value={level}
            onChange={(e) => choose(e.target.value as QuickInput["level"])}
          >
            {(["start", "mixed", "challenge"] as const).map((l) => (
              <option key={l} value={l}>
                {w[l]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            className="size-5"
            data-testid="quick-net"
            checked={net}
            onChange={(e) => setNet(e.target.checked)}
          />
          {w.net}
        </label>
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 font-bold">{labels.balance[locale]}</legend>
          <div className="nt-choices">
            {balances.map((b) => (
              <button
                type="button"
                key={b}
                data-balance={b}
                aria-pressed={balance === b}
                onClick={() => setBalance(b)}
              >
                {labels[b][locale]}
              </button>
            ))}
          </div>
        </fieldset>
        {result.error ? (
          <p role="alert" className="notice">
            {result.error}
          </p>
        ) : (
          result.timeline && (
            <>
              <CoachMap
                key={key}
                plan={result}
                locale={locale}
                goal={goal}
                net={net}
                balls={logistics.balls}
              />
              <div className="min-w-0 rounded-xl bg-primary/10 p-3">
                <div className="flex flex-wrap justify-between gap-2 text-sm font-bold">
                  {(
                    [
                      ["touch", result.control],
                      ["connect", result.connect],
                      ["finish", result.play],
                    ] as const
                  ).map(([label, value]) => (
                    <span key={label}>
                      {labels[label][locale]} · {value}′
                    </span>
                  ))}
                </div>
                <div className="my-3 flex h-3 gap-0.5" aria-hidden>
                  {result.timeline.map((b, i) => (
                    <span
                      key={i}
                      style={{ flex: b.minutes }}
                      className={
                        "rounded-sm " +
                        (i === 2
                          ? "bg-cyan-500"
                          : i === 4
                            ? "bg-teal-500"
                            : i === 7
                              ? "bg-lime-500"
                              : "bg-muted-foreground/40")
                      }
                    />
                  ))}
                </div>
                <ol className="grid gap-2">
                  {result.timeline.map((b, i) => {
                    const row = (
                      <>
                        <bdi dir="ltr" className="w-14 shrink-0 text-xs tabular-nums">
                          {b.from}–{b.to}
                        </bdi>
                        <span className="flex-1">{b.name}</span>
                      </>
                    );
                    return (
                      <li key={i} data-plan-row={b.kind} className="min-w-0 text-sm">
                        {"instructions" in b ? (
                          <details className="rounded-lg bg-card p-2">
                            <summary className="flex min-h-11 cursor-pointer items-center gap-1 font-bold">
                              {row}
                              <ChevronDown className="size-4 shrink-0" aria-hidden />
                            </summary>
                            <div className="grid gap-2 py-2">
                              <p className="whitespace-pre-line">{b.setup}</p>
                              <p>{b.instructions}</p>
                              <p className="font-bold">{b.cue}</p>
                              {level === "mixed" && (
                                <>
                                  <p>
                                    <strong>{w.start}</strong> · {b.easier}
                                  </p>
                                  <p>
                                    <strong>{w.challenge}</strong> · {b.harder}
                                  </p>
                                </>
                              )}
                            </div>
                          </details>
                        ) : (
                          <div className="flex items-center gap-1 px-2 text-muted-foreground">
                            {row}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
              {confirm === key ? (
                <div className="grid gap-2">
                  <p>{w.warn}</p>
                  <button
                    type="button"
                    data-testid="quick-confirm"
                    className={btn + " bg-primary text-primary-foreground"}
                    onClick={() => {
                      apply(editableBlocks(result));
                      setConfirm("");
                      setDone(key);
                    }}
                  >
                    {w.confirm}
                  </button>
                  <button
                    type="button"
                    data-testid="quick-cancel"
                    className={btn}
                    onClick={() => setConfirm("")}
                  >
                    {w.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="quick-apply"
                  className={btn + " bg-primary text-primary-foreground"}
                  onClick={() => {
                    setDone("");
                    setConfirm(key);
                  }}
                >
                  {w.apply}
                </button>
              )}
              {done === key && <p role="status">{w.done}</p>}
            </>
          )
        )}
      </div>
    </details>
  );
}

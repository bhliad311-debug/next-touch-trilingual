import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Skill } from "@/lib/next-touch/player-attempts";
import {
  type HistoryPort,
  type HistoryData,
  type Scores,
  storedWeek,
  confirms,
} from "@/lib/next-touch/training-history";
import { summarize, steps, type Week } from "@/lib/next-touch/smart-training";

export const TrainingScope = createContext<HistoryPort | "example" | null>(null);
export function useTrainingHistory(skill: Skill) {
  const scope = useContext(TrainingScope);
  const port = scope === "example" ? null : scope;
  const [data, setData] = useState<HistoryData | null>(null);
  const [status, setStatus] = useState<"loading" | "off" | "ready" | "saving" | "error">(
    port ? "loading" : "off",
  );
  const [reload, setReload] = useState(0);
  const [plans, setPlans] = useState<Partial<Record<Skill, Week>>>({});
  const saving = useRef(false);
  useEffect(() => {
    if (!port) return;
    let live = true;
    port
      .load()
      .then((result) => {
        if (!live) return;
        setData(result);
        setPlans({});
        setStatus(result ? "ready" : "off");
      })
      .catch(() => {
        if (live) {
          setData(null);
          setStatus("error");
        }
      });
    return () => {
      live = false;
    };
  }, [port, reload]);
  const current = data?.rows.find((r) => r.skill === skill && r.week === data.week);
  const week = plans[skill] ?? storedWeek(current);
  const { rounds } = summarize(week);
  const partial = rounds.some((r) => r.count > 0 && r.score === null);
  const scores: Scores = [rounds[0]!.score, rounds[1]!.score, rounds[2]!.score];
  const changed = steps.some((i) => scores[i] !== (current?.scores[i] ?? null));
  function refresh() {
    setStatus("loading");
    setReload((i) => i + 1);
  }
  async function save() {
    if (!data || !port || status !== "ready" || saving.current || partial || !changed) return;
    saving.current = true;
    setStatus("saving");
    const row = { week: data.week, skill, scores, revision: current?.revision ?? 0 };
    try {
      const result = await port.save(row);
      if (!confirms(result, row)) throw Error();
      // Keep other skills' optimistic versions paired with their own drafts.
      setData({
        ...data,
        rows: [
          ...data.rows.filter((r) => r.skill !== skill),
          ...result.rows.filter((r) => r.skill === skill),
        ],
      });
      setStatus("ready");
    } catch {
      setStatus("error");
    } finally {
      saving.current = false;
    }
  }
  return {
    week,
    status,
    data,
    save,
    refresh,
    partial,
    changed,
    scope,
    scores,
    update: (fn: (w: Week) => Week) =>
      setPlans((p) => ({ ...p, [skill]: fn(p[skill] ?? storedWeek(current)) })),
  };
}

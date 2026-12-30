import { useMemo, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { loadHistory, saveHistory } from "@/lib/next-touch/training-history.functions";
import type { HistoryPort } from "@/lib/next-touch/training-history";
import { TrainingScope } from "./use-training-history";

export function TrainingCloud({
  athlete,
  children,
}: {
  athlete: string | null;
  children: ReactNode;
}) {
  const load = useServerFn(loadHistory),
    save = useServerFn(saveHistory);
  const port = useMemo<HistoryPort | null>(
    () =>
      athlete
        ? {
            load: () => load({ data: { athlete } }),
            save: (row) => save({ data: { athlete, row } }),
          }
        : null,
    [athlete, load, save],
  );
  return <TrainingScope.Provider value={port}>{children}</TrainingScope.Provider>;
}

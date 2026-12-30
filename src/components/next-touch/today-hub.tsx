import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { readPersonalMatchStats } from "@/lib/next-touch/youth-match.functions";
import { playerDNA } from "@/lib/next-touch/player-dna";
import { TrainingCloud } from "./training-cloud";
import { useLocale } from "./locale-provider";
import { SmartTraining } from "./smart-training";
import type { Missions } from "./player-hub";

// Only mounted for the active trainee with a verified weekly self record.
// Drop the entire private view on a failed check, including any local edits.
export function TodayHub({
  athlete,
  user,
  missions,
}: {
  athlete: string;
  user: string;
  missions: Missions;
}) {
  const { locale } = useLocale();
  const read = useServerFn(readPersonalMatchStats);
  const q = useQuery({
    queryKey: ["personal-match-stats", user, athlete],
    queryFn: () => read({ data: { athlete } }),
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchInterval: 15000,
  });
  const profile = useMemo(
    () => (q.data && !q.isError ? playerDNA(q.data.counts) : null),
    [q.data, q.isError],
  );
  if (q.isPending)
    return (
      <p role="status" className="text-sm">
        …
      </p>
    );
  if (!profile)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {
          {
            he: "ביצועי המשחק אינם זמינים כרגע. אפשר להמשיך למשימות השבוע.",
            en: "Match data unavailable. You can still use weekly missions.",
            ru: "Данные матчей недоступны. Задания недели остаются открыты.",
          }[locale]
        }
      </p>
    );
  return (
    <TrainingCloud athlete={athlete}>
      <SmartTraining profile={profile} locale={locale} missions={missions} />
    </TrainingCloud>
  );
}

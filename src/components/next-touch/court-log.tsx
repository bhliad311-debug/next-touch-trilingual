import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LockKeyhole, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { historyReport, type Attempt, type WeeklyRead } from "@/lib/next-touch/court-history";
import {
  getCourtHistory,
  saveCourtRead,
  setCourtSharing,
} from "@/lib/next-touch/court-history.functions";
import { reviewCopy } from "@/lib/next-touch/court-review-copy";
import { weeklyReads, type Track } from "@/lib/next-touch/development-hub";
import { positions } from "@/lib/next-touch/athlete-card";
import { situations, trackNames } from "@/lib/next-touch/role-reads";
import { useLocale } from "./locale-provider";
import { useWeek } from "./week-clock";

export type RecordContext = { user: string; athlete: string };
type Props = RecordContext & {
  track: Track;
  answers?: Attempt | undefined;
  onPractice?: (i: number) => void;
};
export function CourtLog({ user, athlete, track, answers, onPractice }: Props) {
  const { locale } = useLocale(),
    t = reviewCopy[locale],
    week = useWeek();
  const self = !!onPractice;
  const queryKey = ["court-history", user, athlete, self, week] as const;
  const client = useQueryClient(),
    load = useServerFn(getCourtHistory),
    save = useServerFn(saveCourtRead),
    share = useServerFn(setCourtSharing);
  const q = useQuery({
    queryKey,
    queryFn: () => load({ data: { athlete } }),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: "always",
    refetchInterval: self ? false : 30000,
  });
  const m = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (action: WeeklyRead | Attempt) => {
      if (!self) throw new Error("Read only");
      return Array.isArray(action)
        ? save({ data: { athlete, week, track, answers: action } })
        : share({
            data: {
              athlete,
              week: action.week,
              track: action.track,
              revision: action.revision,
              shared: !action.shared,
            },
          });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey });
    },
  });
  if (q.isPending) return <progress className="w-full" aria-label={t.history} />;
  if (q.isError || q.data.self !== self || q.data.week !== week || m.isError)
    return (
      <div role="alert">
        {t.fail}{" "}
        <Button
          variant="outline"
          onClick={() => {
            m.reset();
            void q.refetch();
          }}
        >
          {t.reload}
        </Button>
      </div>
    );
  const { entries, correct, total, repeat } = historyReport(q.data.rows, track);
  const recorded = entries.some((e) => e.week === week);
  const fmt = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
  const percent = total ? Math.round((correct * 100) / total) : null;
  return (
    <section
      data-testid="court-log"
      className="mt-3 grid min-w-0 gap-3 rounded-2xl border bg-card p-3 text-sm [overflow-wrap:anywhere]"
    >
      <h4 className="font-bold">
        {t.history} · {trackNames[locale][track]}
      </h4>
      <small>{self ? t.personal : t.office}</small>
      {self &&
        (recorded ? (
          <p role="status" className="text-primary">
            {t.saved}
          </p>
        ) : (
          answers && (
            <>
              <p>
                {t.now}{" "}
                <bdi dir="ltr" className="whitespace-nowrap font-bold">
                  {weeklyReads(track, week).filter((r, i) => r.target === answers[i]).length} / 3
                </bdi>
              </p>
              <Button
                data-save-read
                className="h-auto min-h-11 whitespace-normal"
                disabled={m.isPending || q.isFetching}
                onClick={() => m.mutate(answers)}
              >
                <LockKeyhole size={16} />
                {t.save}
              </Button>
            </>
          )
        ))}
      {percent === null ? (
        <p>{t.empty}</p>
      ) : (
        <>
          <div className="flex flex-wrap justify-between gap-1 font-bold">
            <span>{t.percent}</span>
            <bdi data-history-total dir="ltr">
              {correct} / {total} · {percent}%
            </bdi>
          </div>
          {repeat && (
            <div className="grid gap-2 rounded-xl bg-primary/10 p-3" data-history-focus>
              <strong>{t.repeat}</strong>
              <p>{situations[locale][track][repeat.index]}</p>
              <small>
                {t.misses} ·{" "}
                <bdi dir="ltr">
                  {repeat.missed} / {repeat.tries}
                </bdi>
              </small>
              {onPractice && (
                <Button
                  className="h-auto min-h-11 whitespace-normal"
                  data-history-retry
                  onClick={() => onPractice(repeat.index)}
                >
                  {t.practice}
                </Button>
              )}
            </div>
          )}
          <strong>{t.weeks}</strong>
          <ol className="grid gap-2">
            {entries.map((r) => (
              <li key={r.week} className="grid gap-1 border-t pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <time dateTime={r.week}>{fmt.format(new Date(r.week))}</time>
                  <div aria-hidden className="flex gap-1" dir="ltr">
                    {r.hits.map((hit, i) => (
                      <span
                        key={i}
                        className={
                          "grid h-6 w-8 place-items-center rounded-lg " +
                          (hit ? "bg-primary text-primary-foreground" : "bg-muted border")
                        }
                      >
                        {hit ? "✓" : "×"}
                      </span>
                    ))}
                  </div>
                  <bdi dir="ltr">{r.hits.filter(Boolean).length} / 3</bdi>
                </div>
                {self && (
                  <Button
                    size="sm"
                    className="h-auto min-h-11 whitespace-normal"
                    variant="outline"
                    data-share-read={r.week}
                    disabled={m.isPending || q.isFetching}
                    onClick={() => m.mutate(r)}
                  >
                    {r.shared ? <UsersRound size={15} /> : <LockKeyhole size={15} />}
                    {r.shared ? t.stop : t.share}
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
export function StaffCourtLog({ user, athlete, initial }: RecordContext & { initial: Track }) {
  const { locale } = useLocale(),
    [track, pick] = useState(initial),
    [open, toggle] = useState(false);
  return (
    <details
      data-staff-history
      onToggle={(e) => toggle(e.currentTarget.open)}
      className="rounded-xl border bg-card p-3"
    >
      <summary className="cursor-pointer py-2 font-bold">{reviewCopy[locale].history}</summary>
      <select
        className="admin-select w-full"
        value={track}
        aria-label={reviewCopy[locale].history}
        onChange={(e) => pick(e.target.value as Track)}
      >
        {positions.map((p) => (
          <option key={p} value={p}>
            {trackNames[locale][p]}
          </option>
        ))}
      </select>
      {open && <CourtLog user={user} athlete={athlete} track={track} />}
    </details>
  );
}

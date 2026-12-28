import { useState } from "react";
import { Check, X, Volleyball, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { positions } from "@/lib/next-touch/athlete-card";
import { weeklyReads, zonesFor, type Track } from "@/lib/next-touch/development-hub";
import { situations, trackNames } from "@/lib/next-touch/role-reads";
import { developmentCopy } from "@/lib/next-touch/development-copy";
import { useLocale } from "./locale-provider";
import { useWeek } from "./week-clock";

export function RoleTrack({
  initial = "learning",
  personal = false,
}: {
  initial?: Track;
  personal?: boolean;
}) {
  const { locale } = useLocale(),
    t = developmentCopy[locale],
    week = useWeek();
  const [track, choose] = useState(initial);
  return (
    <details
      id={personal ? undefined : "nt-roleTrack"}
      data-testid="role-track"
      className="min-w-0 rounded-2xl border bg-card p-3"
    >
      <summary className="cursor-pointer py-2 font-bold">
        {personal ? t.role : t.track} · {trackNames[locale][track]}
      </summary>
      <label className="mt-2 grid min-w-0 gap-1 text-xs font-medium">
        {t.choose}
        <select
          data-track-choice
          className="admin-select w-full min-w-0 text-base"
          value={track}
          onChange={(e) => choose(e.target.value as Track)}
        >
          {positions.map((p) => (
            <option key={p} value={p}>
              {trackNames[locale][p]}
            </option>
          ))}
        </select>
      </label>
      <Round key={week + track} week={week} track={track} />
      <p className="mt-2 text-xs text-muted-foreground">{t.session}</p>
    </details>
  );
}
function Round({ track, week }: { track: Track; week: string }) {
  const { locale } = useLocale(),
    t = developmentCopy[locale],
    order = weeklyReads(track, week);
  const [queue, update] = useState(order),
    [step, index] = useState(0),
    [guess, pick] = useState<number | null>(null),
    [misses, setMisses] = useState<number[]>([]),
    [review, setReview] = useState(false);
  const read = queue[step];
  function begin(repeat: boolean) {
    update(repeat ? queue.filter((r) => misses.includes(r.index)) : order);
    setReview(repeat);
    index(0);
    pick(null);
    setMisses([]);
  }
  if (!read)
    return (
      <div className="mt-3 grid gap-3 rounded-xl bg-primary/10 p-3" data-track-summary>
        <strong role="status">
          {t.score} ·{" "}
          <bdi dir="ltr">
            {queue.length - misses.length} / {queue.length}
          </bdi>
        </strong>
        {misses.length > 0 ? (
          <>
            <ul className="grid gap-2 text-sm">
              {queue
                .filter((r) => misses.includes(r.index))
                .map((r) => (
                  <li key={r.index}>
                    {situations[locale][track][r.index]}{" "}
                    <strong>
                      {t.zone} {r.target}
                    </strong>
                  </li>
                ))}
            </ul>
            <Button data-retry-track onClick={() => begin(true)}>
              {t.review}
            </Button>
          </>
        ) : (
          !review && <p>{t.perfect}</p>
        )}
        <Button variant="outline" onClick={() => begin(false)}>
          <RotateCcw size={16} aria-hidden />
          {t.again}
        </Button>
      </div>
    );
  const ready = guess === read.target,
    far = read.side === "far",
    zones = zonesFor(read.side);
  const slot = zones.findIndex((z) => z === read.target);
  const row = read.target >= 2 && read.target <= 4 ? t.near : t.deep;
  const net = (
    <div className="my-1 border-y-2 border-dashed border-primary-foreground/70 text-center text-[11px] font-semibold uppercase">
      {t.net}
    </div>
  );
  return (
    <div
      className="mt-3 grid min-w-0 gap-2"
      data-track-side={read.side}
      data-read-index={read.index}
    >
      <div className="flex items-center justify-between gap-2 text-sm font-semibold text-primary">
        <span>{review ? t.repeat : t.weekly}</span>
        <bdi dir="ltr">
          {step + 1} / {queue.length}
        </bdi>
      </div>
      <p className="font-semibold" aria-live="polite">
        {situations[locale][track][read.index]}
      </p>
      <small className="text-muted-foreground">{t.prompt}</small>
      <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/85 p-2 text-primary-foreground shadow-sm">
        <div className="mb-1 flex items-center justify-center gap-2 text-sm font-semibold">
          <Volleyball size={16} aria-hidden />
          {far ? t.far : t.own}
        </div>
        {!far && net}
        <div
          className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border-2 border-primary-foreground/80 bg-primary-foreground/60"
          dir="ltr"
        >
          {zones.map((z) => (
            <button
              key={z}
              data-track-zone={z}
              aria-label={t.zone + " " + z}
              aria-pressed={guess === z}
              type="button"
              disabled={ready}
              onClick={() => {
                if (guess === null && z !== read.target) setMisses((prev) => [...prev, read.index]);
                pick(z);
              }}
              className={
                "relative flex min-h-16 items-center justify-center gap-1 text-xl font-black focus-visible:ring-inset focus-visible:ring-2 focus-visible:ring-ring " +
                (guess === z
                  ? ready
                    ? "bg-card text-primary"
                    : "border-destructive text-destructive bg-card"
                  : "bg-primary text-primary-foreground hover:bg-primary/90")
              }
            >
              <span className="grid size-10 place-items-center rounded-full border border-current/40 bg-current/10">
                {z}
              </span>
              {guess === z &&
                (ready ? <Check aria-hidden size={18} /> : <X aria-hidden size={18} />)}
            </button>
          ))}
        </div>
        {far && net}
      </div>
      <p className="text-sm font-semibold" role="status">
        {guess !== null && (
          <>
            {ready ? t.correct : t.miss} · {row} {[t.left, t.center, t.right][slot % 3]}
          </>
        )}
      </p>
      {ready && (
        <Button
          data-track-next
          onClick={() => {
            index(step + 1);
            pick(null);
          }}
        >
          {step === queue.length - 1 ? t.finish : t.next}
        </Button>
      )}
    </div>
  );
}

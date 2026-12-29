import { RoleDecisions } from "./role-decisions";
import { COURT_HISTORY_READY } from "@/lib/next-touch/court-history-ready";
import { CourtLog, type RecordContext } from "./court-log";
import { correction, type Attempt } from "@/lib/next-touch/court-history";
import { reviewCopy } from "@/lib/next-touch/court-review-copy";
import { reads } from "@/lib/next-touch/development-hub";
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
  context,
}: {
  initial?: Track;
  personal?: boolean;
  context?: RecordContext | undefined;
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
      {track === "learning" && <p className="mt-2 text-sm text-muted-foreground">{{he:"לבחירה בין שני מהלכים על המגרש, בוחרים תפקיד ברשימה למעלה.",en:"Select a playing position above to practise choosing between two paths.",ru:"Выберите игровую позицию выше, чтобы потренировать выбор между двумя направлениями."}[locale]}</p>}
      {track !== "learning" && <RoleDecisions key={[context?.user, context?.athlete, week, track].join(":")} track={track} locale={locale}/>}
      <Practice
        key={[context?.user, context?.athlete, week, track].join(":")}
        track={track}
        week={week}
        context={context}
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {context && COURT_HISTORY_READY ? reviewCopy[locale].control : t.session}
      </p>
    </details>
  );
}

function Practice({
  track,
  week,
  context,
}: {
  track: Track;
  week: string;
  context?: RecordContext | undefined;
}) {
  const [answers, record] = useState<Attempt>(),
    [practice, pick] = useState<number | null>(null);
  const { locale } = useLocale();
  return (
    <>
      {practice !== null && (
        <>
          <Round key={practice} track={track} week={week} single={practice} />
          <Button variant="outline" onClick={() => pick(null)}>
            {reviewCopy[locale].back}
          </Button>
        </>
      )}
      <div hidden={practice !== null}>
        <Round track={track} week={week} finish={record} />
        {context && COURT_HISTORY_READY && (
          <CourtLog {...context} track={track} answers={answers} onPractice={pick} />
        )}
      </div>
    </>
  );
}
function Round({
  track,
  week,
  finish,
  single,
}: {
  track: Track;
  week: string;
  finish?: (a: Attempt) => void;
  single?: number;
}) {
  const { locale } = useLocale(),
    t = developmentCopy[locale],
    tips = reviewCopy[locale],
    order =
      single === undefined
        ? weeklyReads(track, week)
        : [{ ...reads[track][single]!, index: single }];
  const [first, setFirst] = useState<number[]>([]);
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
    setFirst([]);
    setMisses([]);
  }
  if (!read)
    return (
      <div className="mt-3 grid gap-3 rounded-xl bg-primary/10 p-3" data-track-summary>
        <div role="status" className="flex items-center gap-3 rounded-xl bg-card p-3">
          <div className="relative grid size-16 shrink-0 place-items-center text-primary">
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              className="absolute inset-0 size-full -rotate-90"
              fill="none"
              strokeWidth="5"
            >
              <circle cx="32" cy="32" r="28" className="stroke-primary/15" />
              <circle
                cx="32"
                cy="32"
                r="28"
                pathLength="100"
                stroke="currentColor"
                strokeLinecap="round"
                strokeDasharray={`${(100 * (queue.length - misses.length)) / queue.length} 100`}
              />
            </svg>
            <bdi dir="ltr" className="text-sm font-black tabular-nums">
              {Math.round((100 * (queue.length - misses.length)) / queue.length)}%
            </bdi>
          </div>
          <div className="grid min-w-0 gap-1">
            <strong className="text-sm">
              {review || single !== undefined ? tips.done : tips.percent}
            </strong>
            <bdi
              dir="ltr"
              data-score-fraction
              className="w-fit whitespace-nowrap text-xl font-black tabular-nums"
            >
              {queue.length - misses.length} / {queue.length}
            </bdi>
          </div>
        </div>
        {misses.length > 0 ? (
          <>
            <ul className="grid gap-2 text-sm">
              {queue
                .filter((r) => misses.includes(r.index))
                .map((r) => {
                  const chosen = first[queue.indexOf(r)]!;
                  const hint = correction(r, chosen);
                  return (
                    <li
                      key={r.index}
                      className="grid min-w-0 gap-2 rounded-xl border bg-card p-3"
                      data-miss-review
                    >
                      <p>{situations[locale][track][r.index]}</p>
                      <div className="grid grid-cols-2 gap-2 text-center text-xs">
                        <span className="rounded-xl border p-1">
                          {tips.first} <bdi className="block text-lg font-black">{chosen} ×</bdi>
                        </span>
                        <span className="rounded-xl bg-primary p-1 text-primary-foreground">
                          {tips.target} <bdi className="block text-lg font-black">{r.target} ✓</bdi>
                        </span>
                      </div>
                      <strong>{r.side === "own" ? t.own : t.far}</strong>
                      <div
                        dir="ltr"
                        aria-hidden
                        className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
                      >
                        {r.side === "own" && (
                          <small className="col-span-3 text-center">{t.net}</small>
                        )}
                        {zonesFor(r.side).map((z) => (
                          <span
                            key={z}
                            data-review-zone={z}
                            className={
                              "rounded-lg py-2 text-center font-bold " +
                              (z === r.target
                                ? "bg-primary text-primary-foreground"
                                : z === chosen
                                  ? "bg-card ring-1 ring-destructive"
                                  : "text-muted-foreground")
                            }
                          >
                            {z}
                            {z === chosen ? " ×" : z === r.target ? " ✓" : ""}
                          </span>
                        ))}
                        {r.side === "far" && (
                          <small className="col-span-3 text-center">{t.net}</small>
                        )}
                      </div>
                      {hint && <p>{tips[hint]}</p>}
                    </li>
                  );
                })}
            </ul>
            <Button data-retry-track onClick={() => begin(true)}>
              {t.review}
            </Button>
          </>
        ) : !review && single === undefined ? (
          <p>{t.perfect}</p>
        ) : (
          <p>{t.correct}</p>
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
                if (guess === null) setFirst((prev) => [...prev, z]);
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
            if (step === queue.length - 1 && !review && first.length === 3)
              finish?.([first[0]!, first[1]!, first[2]!]);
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

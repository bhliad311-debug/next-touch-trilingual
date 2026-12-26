import { useEffect, useState } from "react";
import { Crosshair, ChevronDown, Trophy, Users } from "lucide-react";
import { useLocale } from "./locale-provider";
import { practiceDay } from "@/lib/next-touch/court-round";
import { plays, readCourt, targets, playText } from "@/lib/next-touch/read-court";
export function ReadCourt() {
  const { locale } = useLocale();
  const w = playText[locale];
  const [{ first }] = useState(() => readCourt(practiceDay(Date.now())));
  const [day, setDay] = useState(() => practiceDay(Date.now()));
  useEffect(() => {
    const refresh = () => setDay(practiceDay(Date.now()));
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const { week } = readCourt(day);
  const [open, toggle] = useState(false);
  const [answers, set] = useState<number[]>([]);
  const [i, go] = useState(0);
  const k = (first + i) % plays.length,
    p = plays[k]!,
    a = answers[i],
    answered = a !== undefined;
  const score = answers.filter((v, j) => plays[(first + j) % plays.length]!.open === v).length;
  const done = i === plays.length;
  return (
    <div className="mt-4 grid gap-3" data-testid="play-lab">
      <section className="rounded-3xl border bg-card p-4 text-card-foreground">
        <button
          type="button"
          className="flex min-h-14 w-full items-center gap-3 text-start"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <Crosshair
            className="size-11 shrink-0 rounded-2xl bg-primary p-2 text-primary-foreground"
            aria-hidden
          />
          <span className="grow">
            <b className="block text-xl">{w.title}</b>
            <span className="text-sm">{w.sub}</span>
          </span>
          <ChevronDown aria-hidden className={open ? "rotate-180" : ""} />
        </button>
        {open && (
          <div className="mx-auto mt-4 grid max-w-sm gap-3">
            {done ? (
              <div role="status" className="grid justify-items-center gap-2">
                <b>{w.summary}</b>
                <bdi dir="ltr" className="text-4xl font-bold">
                  {score} / 6
                </bdi>
                {score === 6 && (
                  <span className="inline-flex gap-2">
                    <Trophy aria-hidden />
                    {w.badge}
                  </span>
                )}
                <small>{w.note}</small>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-3">
                  <bdi
                    dir="ltr"
                    className="shrink-0 rounded-lg bg-primary px-2 py-1 font-bold text-primary-foreground"
                  >
                    {i + 1} / 6
                  </bdi>
                  <p className="text-sm">{w.hint}</p>
                </div>
                <div
                  dir="ltr"
                  className="relative aspect-[90/106] rounded-xl border-2 border-foreground bg-primary/10"
                >
                  <svg
                    aria-hidden="true"
                    className="absolute inset-0 size-full"
                    viewBox="0 0 90 106"
                    preserveAspectRatio="none"
                  >
                    <path d="M0 60H90" stroke="currentColor" opacity=".4" strokeDasharray="2 2" />
                    <path d="M0 90H90" stroke="currentColor" strokeWidth="1.5" />
                    {p.block.map((x) => (
                      <rect
                        key={x}
                        x={x - 5}
                        y="84"
                        width="10"
                        height="3"
                        rx="1"
                        fill="currentColor"
                      />
                    ))}
                    {targets.map(
                      ([x, y], j) =>
                        j !== p.open && (
                          <circle
                            key={j}
                            cx={x}
                            cy={y === 75 ? 61 : 29}
                            r="3.5"
                            fill="currentColor"
                          />
                        ),
                    )}
                    {answered && (
                      <path
                        d={`M${p.from} 99 L${targets[p.open].join(" ")}`}
                        stroke="var(--primary)"
                        strokeWidth="1.4"
                        strokeDasharray="3 1"
                      />
                    )}
                    <circle
                      cx={p.from}
                      cy="99"
                      r="4.3"
                      fill="var(--primary)"
                      stroke="currentColor"
                    />
                  </svg>
                  <span
                    className="absolute bottom-2 text-xs font-bold"
                    style={{
                      left: p.from === 12 ? "auto" : "5%",
                      right: p.from === 12 ? "5%" : "auto",
                    }}
                  >
                    {w.net}
                  </span>
                  {targets.map(([x, y], j) => (
                    <button
                      type="button"
                      key={j}
                      aria-label={w.zones[j]}
                      data-target={j}
                      disabled={answered}
                      onClick={() => set((old) => (old.length === i ? [...old, j] : old))}
                      style={{
                        left: (x / 90) * 100 + "%",
                        top: ((y === 75 ? 74 : 14) / 106) * 100 + "%",
                      }}
                      className={
                        "absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 text-lg font-bold disabled:opacity-100 " +
                        (answered && j === p.open
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-foreground bg-card text-card-foreground")
                      }
                    >
                      {answered && j === p.open ? "✓" : a === j ? "×" : "ABCDEF"[j]}
                    </button>
                  ))}
                </div>
                <div aria-live="polite">
                  {answered && (
                    <>
                      <b>
                        {a === p.open ? w.yes : w.no} {w.zones[p.open]}
                      </b>
                      <p>{w.why[k]}</p>
                    </>
                  )}
                </div>
              </>
            )}
            {(answered || done) && (
              <button
                className="min-h-12 rounded-xl bg-primary px-3 font-bold text-primary-foreground"
                onClick={() => {
                  if (done) {
                    go(0);
                    set([]);
                  } else go(i + 1);
                }}
                type="button"
              >
                {done ? w.again : i === 5 ? w.summary : w.next}
              </button>
            )}
          </div>
        )}
      </section>
      <section className="rounded-3xl border bg-primary/10 p-4">
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <Users aria-hidden />
          {w.mission}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{{he:"רעיונות לתרגול השבוע. ההשלמה אינה נשמרת עדיין.",en:"Practice ideas for this week. Completion is not saved yet.",ru:"Идеи для практики на эту неделю. Выполнение пока не сохраняется."}[locale]}</p>
        <h4 className="mt-3 font-bold">{w.me}</h4>
        <p>{w.weeks[week]![0]}</p>
        <h4 className="mt-3 font-bold">{w.team}</h4>
        <p>{w.weeks[week]![1]}</p>
      </section>
    </div>
  );
}

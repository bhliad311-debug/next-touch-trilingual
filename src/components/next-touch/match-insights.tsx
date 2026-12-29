import { PlayerDNA } from "./player-dna";
import { PracticeFocus } from "./practice-focus";
import { useMemo, useRef, useState } from "react";
import { ChartNoAxesColumn, MapPin } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import { type FamilyCounts } from "@/lib/next-touch/family-stat-counts";
import { skills, type Area, type Skill } from "@/lib/next-touch/player-attempts";
import { farCourt } from "@/lib/next-touch/guided-rally";
import {
  insights,
  measure,
  metricsFor,
  type Metric,
  type Period,
  type Landing,
} from "@/lib/next-touch/match-insights";
import { insightText } from "@/lib/next-touch/insight-text";

type Text = (typeof insightText)[Locale];
type Report = ReturnType<typeof insights>;
const fraction = (r: ReturnType<typeof measure>) => (r ? `${r.hits} / ${r.total}` : "—");
const rate = (r: ReturnType<typeof measure>) => (r ? r.pct + "%" : "—");
const range = (from: number, to: number) => (from === to ? String(to) : from + "–" + to);
const tint = (pct: number | null) =>
  pct === null ? "#475569" : `hsl(218 76% ${16 + 0.28 * pct}%)`;

function Comparison({ report: r, w }: { report: Report; w: Text }) {
  const { change, first, end, length, now, prior } = r.compare;
  if (change === null || !now || !prior) return null;
  return (
    <div data-testid="trend-comparison" className="mt-3 grid gap-1 border-t border-white/25 py-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span>
          {length === 1 ? w.match : w.games} <bdi dir="ltr">{range(first, end)}</bdi> {w.vs}{" "}
          <bdi dir="ltr">{range(first - length, first - 1)}</bdi>
        </span>
        <strong>
          <bdi dir="ltr">
            {change > 0 ? "+" : ""}
            {change}
          </bdi>{" "}
          {w.pp}
        </strong>
      </div>
      <small>
        <bdi dir="ltr">
          {fraction(now)} · {rate(now)}
        </bdi>{" "}
        {w.vs}{" "}
        <bdi dir="ltr">
          {fraction(prior)} · {rate(prior)}
        </bdi>
      </small>
      {(now.total < 5 || prior.total < 5) && <small>{w.sample}</small>}
    </div>
  );
}

function Trend({
  report: r,
  w,
  choose,
  page,
}: {
  report: Report;
  w: Text;
  choose: (n: number | null) => void;
  page: (p: number) => void;
}) {
  if (!r.total) return null;
  return (
    <>
      <div className="ntp-space flex-wrap">
        <strong>{w.trend}</strong>
        {r.focus !== null && (
          <button type="button" data-reset-game onClick={() => choose(null)}>
            {w.back}
          </button>
        )}
      </div>
      <div
        dir="ltr"
        className="mt-2 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${r.points.length}, minmax(0,1fr))` }}
      >
        {r.points.map(({ id, value }) => (
          <button
            type="button"
            key={id}
            data-game={id - 1}
            aria-label={w.match + " " + id + " · " + fraction(value) + " · " + rate(value)}
            aria-pressed={id === r.focus}
            onClick={() => choose(id === r.focus ? null : id)}
            className="flex-col gap-1 aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-white"
            style={{ padding: "6px 1px" }}
          >
            <bdi className="text-xs font-bold">{rate(value)}</bdi>
            <span
              aria-hidden
              className="relative flex h-16 w-5 items-end overflow-hidden rounded-md bg-white/10"
            >
              {value && (
                <span
                  className="block w-full rounded-md"
                  style={{
                    height: value.pct + "%",
                    background: id === r.focus ? "white" : "#dfff62",
                  }}
                />
              )}
            </span>
            <bdi className="text-xs font-semibold">#{id}</bdi>
          </button>
        ))}
      </div>
      {r.pages > 1 && (
        <div className="ntp-space mt-2 flex-wrap">
          <button
            data-older
            type="button"
            disabled={r.page + 1 >= r.pages}
            className="disabled:opacity-40"
            onClick={() => page(r.page + 1)}
          >
            {w.older}
          </button>
          <bdi dir="ltr">
            {r.pages - r.page} / {r.pages}
          </bdi>
          <button
            data-newer
            type="button"
            disabled={!r.page}
            className="disabled:opacity-40"
            onClick={() => page(r.page - 1)}
          >
            {w.newer}
          </button>
        </div>
      )}
      <p className="pt-1 text-xs text-white/85">{w.sort}</p>
      {(r.page === 0 || r.focus !== null) && <Comparison report={r} w={w} />}
    </>
  );
}

function LandingMap({ rows, w }: { rows: Landing[]; w: Text }) {
  const total = rows.reduce((n, r) => n + r.attempts, 0);
  return (
    <section data-testid="landing-map">
      <h3>
        {w.target}
        <MapPin size={18} aria-hidden />
      </h3>
      {total ? (
        <>
          <p className="text-sm text-muted-foreground">{w.landings}</p>
          <div className="mt-3 grid grid-cols-3 gap-1 border-b-4 border-double pb-1" dir="ltr">
            {farCourt.map((z) => {
              const n = rows.find((r) => r.area === z)?.attempts ?? 0;
              const pct = Math.round((n * 100) / total);
              return (
                <div
                  data-landing={z}
                  key={z}
                  className="grid place-items-center rounded-lg py-2 text-white"
                  style={{ backgroundColor: tint(pct) }}
                >
                  <small>{z}</small>
                  <strong className="text-lg">{pct}%</strong>
                  <small>
                    {n}/{total}
                  </small>
                </div>
              );
            })}
          </div>
          <p className="text-center text-xs font-bold">{w.net}</p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{w.unmapped}</p>
      )}
    </section>
  );
}

export function MatchInsights({
  locale,
  rows,
  landings,
}: {
  locale: Locale;
  rows: FamilyCounts;
  landings?: Landing[] | undefined;
}) {
  const w = insightText[locale];
  const detailRef = useRef<HTMLDivElement>(null);
  const drillRef = useRef<HTMLDivElement>(null);
  const [skill, setSkill] = useState<Skill>(
    () => skills.find((s) => rows.some((r) => r.skill === s)) ?? "attack",
  );
  const [metric, select] = useState<Metric>(() => metricsFor(skill)[0]!);
  const [period, setPeriod] = useState<Period>(0);
  const [game, setGame] = useState<number | null>(null);
  const [zone, setZone] = useState<Area | null>(null);
  const [volume, setVolume] = useState(false);
  const [page, setPage] = useState(0);
  const report = useMemo(
    () => insights(rows, skill, metric, period, game, page),
    [rows, skill, metric, period, game, page],
  );
  const { view, rate: main, focus, total } = report;
  const selected = view.zones.find((cell) => cell.area === zone);
  function chooseGame(id: number | null) {
    setGame(id);
    setZone(null);
  }
  function choosePeriod(p: Period) {
    setPeriod(p);
    setPage(0);
    chooseGame(null);
  }
  const scope =
    focus !== null
      ? w.match + " " + focus
      : period
        ? locale === "he"
          ? period + " " + w.last
          : w.last + " " + period
        : w.all;
  return (
    <div data-testid="match-insights">
      <PlayerDNA locale={locale} rows={rows} open={(k, drill) => {
        choosePeriod(total > 3 ? 3 : 0);
        setSkill(k);
        select(metricsFor(k)[0]!);
        setVolume(false);
        const ref = drill ? drillRef : detailRef;
        requestAnimationFrame(() => {
          ref.current?.focus({ preventScroll: true });
          ref.current?.scrollIntoView?.({ block: "start" });
        });
      }} />
      <div className="ntp-tabs scroll-mt-24" ref={detailRef} tabIndex={-1}>
        {skills.map((k) => (
          <button
            type="button"
            key={k}
            data-skill={k}
            aria-pressed={k === skill}
            onClick={() => {
              setSkill(k);
              select(metricsFor(k)[0]!);
              setZone(null);
              setVolume(false);
            }}
          >
            {w[k]}
          </button>
        ))}
      </div>
      {total > 3 && (
        <div className="ntp-tabs" role="group" aria-label={w.games}>
          {([0, 3, 5] as const)
            .filter((n) => n < total)
            .map((n) => (
              <button
                type="button"
                key={n}
                data-period={n}
                aria-pressed={n === period}
                onClick={() => choosePeriod(n)}
              >
                {n ? (locale === "he" ? n + " " + w.last : w.last + " " + n) : w.all}
              </button>
            ))}
        </div>
      )}
      <section className="ntp-hero">
        <div className="ntp-space flex-wrap">
          <strong>{w[metric]}</strong>
          <span>
            {focus !== null || period ? (
              scope
            ) : total === 1 ? (
              w.single
            ) : (
              <>
                {w.games} · <bdi>{total}</bdi>
              </>
            )}
          </span>
        </div>
        <div className="ntp-value" aria-live="polite">
          <bdi dir="ltr" data-profile-rate>
            {rate(main)}
          </bdi>
          <bdi dir={main ? "ltr" : "auto"} data-testid="match-fraction">
            {main ? fraction(main) : w.empty}
          </bdi>
        </div>
        <Trend
          w={w}
          report={report}
          choose={chooseGame}
          page={(n) => {
            setPage(n);
            chooseGame(null);
          }}
        />
      </section>
      <div className="scroll-mt-24" ref={drillRef} tabIndex={-1}>
        <PracticeFocus key={[skill, period, focus].join("-")} locale={locale} skill={skill} view={view} scope={scope} />
      </div>
      {view.n > 0 && (
        <>
          {view.n < 5 && report.compare.change === null && (
            <p className="mt-2 text-sm text-muted-foreground">{w.sample}</p>
          )}
          <h3>
            {w.outcomes}
            <ChartNoAxesColumn aria-hidden size={20} />
          </h3>
          <p className="mb-2 text-sm text-muted-foreground">{w.select}</p>
          <div className="grid gap-1">
            {metricsFor(skill).map((k) => {
              const row = measure(view, k)!;
              return (
                <button
                  type="button"
                  key={k}
                  data-metric={k}
                  aria-pressed={metric === k}
                  className="w-full flex-col gap-2 text-start aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-primary"
                  onClick={() => {
                    select(k);
                    setVolume(false);
                  }}
                >
                  <span className="flex w-full flex-wrap items-center justify-between gap-1 text-sm">
                    <span>{w[k]}</span>
                    <bdi className="font-bold" dir="ltr">
                      {fraction(row)} · {rate(row)}
                    </bdi>
                  </span>
                  <span
                    aria-hidden
                    className="block h-1.5 w-full overflow-hidden rounded-full bg-muted-foreground/20"
                  >
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: row.pct + "%" }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          {skill === "attack" && (
            <div data-efficiency className="mt-2 rounded-2xl bg-muted p-3">
              <div className="flex justify-between gap-2 font-bold">
                {w.eff}
                <bdi dir="ltr">{view.efficiency}%</bdi>
              </div>
              <p className="mt-1 text-xs">{w.formula}</p>
            </div>
          )}
          {skill === "serve" ? (
            <p className="py-3 text-sm text-muted-foreground">{w.service}</p>
          ) : (
            <section data-testid="contact-map">
              <h3>{w.contact}</h3>
              <div className="ntp-tabs">
                {[false, true].map((v) => (
                  <button
                    type="button"
                    key={String(v)}
                    data-volume={String(v)}
                    aria-pressed={v === volume}
                    onClick={() => setVolume(v)}
                  >
                    {v ? w.volume : w.rate + " · " + w[metric]}
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">{volume ? w.distribution : w.detail}</p>
              <p className="mt-2 text-center text-xs font-bold">{w.net}</p>
              <div className="ntp-court" dir="ltr">
                {view.zones.slice(0, 6).map((z) => {
                  const m = measure(z, metric),
                    share = Math.round((100 * z.n) / view.n);
                  return (
                    <button
                      type="button"
                      key={z.area}
                      data-area={z.area}
                      aria-pressed={zone === z.area}
                      aria-label={
                        w.zone +
                        " " +
                        z.area +
                        " · " +
                        (volume
                          ? z.n + " / " + view.n + " · " + share + "%"
                          : fraction(m) + " · " + rate(m))
                      }
                      onClick={() => setZone(z.area === zone ? null : z.area)}
                      style={{ backgroundColor: tint(volume ? share : (m?.pct ?? null)) }}
                    >
                      <small>{z.area}</small>
                      <strong>{volume ? z.n : rate(m)}</strong>
                      <span>{volume ? share + "%" : fraction(m)}</span>
                    </button>
                  );
                })}
              </div>
              {!!view.zones[6]?.n && (
                <button
                  type="button"
                  data-unknown
                  aria-pressed={zone === "unknown"}
                  className="w-full gap-2 aria-pressed:ring-2 aria-pressed:ring-primary"
                  onClick={() => setZone(zone === "unknown" ? null : "unknown")}
                >
                  {w.unknown} ·{" "}
                  <bdi dir="ltr">
                    {view.zones[6].n} / {view.n}
                  </bdi>
                </button>
              )}
              <div data-zone-info aria-live="polite">
                {selected && (
                  <div className="ntp-rows rounded-2xl bg-muted p-3">
                    <strong>
                      {zone === "unknown" ? w.unknown : w.zone + " " + zone} ·{" "}
                      {selected.n ? w.total + " " + selected.n : w.empty}
                    </strong>
                    {selected.n > 0 &&
                      selected.breakdown.map((x) => (
                        <p key={x.result}>
                          {w[x.result]}
                          <bdi dir="ltr">
                            {x.value} / {selected.n} · {x.percent}%
                          </bdi>
                        </p>
                      ))}
                    {selected.n > 0 && selected.n < 5 && <small>{w.sample}</small>}
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}
      {skill === "attack" && focus === null && !period && landings && (
        <LandingMap rows={landings} w={w} />
      )}
      <p className="mt-3 text-xs text-muted-foreground">{w.recorded}</p>
    </div>
  );
}

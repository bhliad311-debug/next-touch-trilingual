import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ClipboardList, Target } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import type { MatchSummary, MatchPort } from "@/lib/next-touch/match-center-model";
import { finished, percent } from "@/lib/next-touch/match-compare";
import {
  fictionalGames,
  readGame,
  summarizeGames,
  minimum,
  type GameLog,
  type reportSkills,
} from "@/lib/next-touch/coach-reports";
import { reportCopy } from "@/lib/next-touch/coach-report-copy";
import "./coach-reports.css";

type Props = {
  locale: Locale;
  staff?: undefined | { games: MatchSummary[]; team: string; scope: string; port: MatchPort };
};
export function CoachReports({ locale, staff }: Props) {
  const [open, set] = useState(false);
  const w = reportCopy[locale];
  return (
    <details className="cr36" onToggle={(e) => set(e.currentTarget.open)}>
      <summary>
        <ClipboardList aria-hidden />
        <span>
          {w.title}
          <small>{staff ? "Coach Intelligence · 3.6" : w.demo}</small>
        </span>
        <ChevronDown aria-hidden />
      </summary>
      {open && (
        <Board key={JSON.stringify([staff?.scope, staff?.team])} locale={locale} staff={staff} />
      )}
    </details>
  );
}

function Board({ locale, staff }: Props) {
  const w = reportCopy[locale];
  const [anchor, setAnchor] = useState(0);
  const [count, setCount] = useState(3);
  const [sides, setSides] = useState<Record<string, 0 | 1>>({});
  const samples = staff ? [] : fictionalGames();
  const games = staff
    ? finished(staff.games).map((g) => ({
        id: g.id,
        internal: g.kind === "internal",
        name:
          new Intl.DateTimeFormat(locale, {
            dateStyle: "short",
            timeStyle: "short",
            timeZone: "Asia/Jerusalem",
          }).format(new Date(g.started_at!)) +
          " · " +
          (g.kind === "internal" ? w.internal : g.away_label),
      }))
    : samples.map((g, i) => ({ id: g.id, internal: false, name: "#0" + (samples.length - i) }));
  const max = Math.min(5, games.length - anchor);
  const windowGames = games.slice(anchor, anchor + count);
  const picks = windowGames.map((g) => ({
    id: g.id,
    side: g.internal ? (sides[g.id] ?? 0) : (0 as const),
  }));
  const query = useQuery({
    queryKey: ["matches-ui", staff?.scope, staff?.team, "coach-reports", picks],
    enabled: !!staff && !!picks.length,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: "always",
    refetchInterval: staff ? 15000 : false,
    queryFn: async () =>
      Promise.all(
        picks.map(async (p) => readGame(await staff!.port.match(p.id), staff!.team, p.id, p.side)),
      ),
  });
  if (!games.length) return <p>{w.empty}</p>;
  const logs = staff ? query.data : samples.slice(anchor, anchor + count);
  return (
    <div className="cr36-in">
      <div className="cr36-picks">
        <label>
          {w.end}
          <select value={anchor} onChange={(e) => setAnchor(Number(e.target.value))}>
            {games.map((g, i) => (
              <option key={g.id} value={i}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {w.period}
          <select value={Math.min(max, count)} onChange={(e) => setCount(Number(e.target.value))}>
            {Array.from({ length: max }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      {windowGames.map(
        (g) =>
          g.internal && (
            <label key={g.id}>
              {w.side} · <bdi>{g.name}</bdi>
              <select
                value={sides[g.id] ?? 0}
                onChange={(e) => setSides({ ...sides, [g.id]: e.target.value === "1" ? 1 : 0 })}
              >
                <option value="0">A</option>
                <option value="1">B</option>
              </select>
            </label>
          ),
      )}
      {query.isError ? (
        <div role="alert">
          {w.error}{" "}
          <button type="button" onClick={() => void query.refetch()}>
            {w.retry}
          </button>
        </div>
      ) : !logs ? (
        <div role="status">{w.load}</div>
      ) : (
        <Panel
          key={JSON.stringify(picks)}
          locale={locale}
          logs={logs}
          demo={!staff}
          labels={windowGames.map((g) => g.name)}
        />
      )}
    </div>
  );
}

function Panel({
  locale,
  logs,
  demo,
  labels,
}: {
  locale: Locale;
  logs: GameLog[];
  demo: boolean;
  labels: string[];
}) {
  const w = reportCopy[locale];
  const [who, setWho] = useState("");
  const [skill, setSkill] = useState<(typeof reportSkills)[number] | null>(null);
  const players = new Map(
    logs
      .slice()
      .reverse()
      .flatMap((g) => g.players.map((p) => [p.id, p.label] as const)),
  );
  if (who && !players.has(who))
    return (
      <div role="alert">
        {w.error}
        <button type="button" onClick={() => setWho("")}>
          {w.team}
        </button>
      </div>
    );
  const { metrics, focus, recorded, n } = summarizeGames(logs, who || null);
  const m = metrics.find((row) => row.skill === skill) ?? focus;
  const [title, key, drill] = w.names[m.skill];
  return (
    <>
      <label>
        {w.scope}
        <select
          value={who}
          onChange={(e) => {
            setWho(e.target.value);
            setSkill(null);
          }}
        >
          <option value="">{w.team}</option>
          {[...players].map(([id, name]) => (
            <option value={id} key={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="cr36-panel">
        <div className="cr36-head">
          <small>{demo ? w.demo : "NEXT TOUCH · 3.6"}</small>
          <strong>
            <bdi>{who ? players.get(who) : w.team}</bdi>
          </strong>
          <span>
            {w.coverage}{" "}
            <bdi>
              {recorded}/{logs.length}
            </bdi>{" "}
            · {n} {w.attempts}
          </span>
        </div>
        <small>{w.choose}</small>
        <div className="cr36-metrics">
          {metrics.map((row) => (
            <button
              key={row.skill}
              type="button"
              aria-pressed={row.skill === m.skill}
              onClick={() => setSkill(row.skill)}
            >
              <span>
                {w.names[row.skill][0]}
                <small>
                  {row.n} {w.attempts}
                </small>
              </span>
              <bdi>{percent(row.rate)}</bdi>
              <i aria-hidden>
                <i
                  style={{
                    width: Math.abs(row.rate ?? 0) * 100 + "%",
                    background: (row.rate ?? 0) < 0 ? "#ff9c91" : undefined,
                  }}
                />
              </i>
            </button>
          ))}
        </div>
        <section aria-live="polite">
          <strong>
            {title} · <bdi>{percent(m.rate)}</bdi>
          </strong>
          <small>{key}</small>
          <bdi dir={locale === "he" ? "rtl" : "ltr"}>
            {m.counts.map((v, i) => (
              <span key={i}>
                {i > 0 ? " · " : ""}
                <bdi>{v}</bdi>
              </span>
            ))}
          </bdi>
          <div className="cr36-stats">
            {[m.series[0]!, m.prior].map((s, i) => (
              <div key={i}>
                <small>{i ? w.prior : w.latest}</small>
                <bdi>{percent(s.rate)}</bdi>
                <small>
                  {s.n} {w.attempts}
                </small>
              </div>
            ))}
            <div>
              <small>{w.change}</small>
              <bdi>{m.change === null ? "—" : (m.change > 0 ? "+" : "") + m.change}</bdi>
              <small>{w.units}</small>
            </div>
          </div>
          <div className="cr36-goal">
            <strong>
              <Target size={18} aria-hidden />
              {w.goal}
            </strong>
            {m.n >= minimum && m === focus && (
              <small>{m.change !== null && m.change < 0 ? w.drop : w.volume}</small>
            )}
            <div>{m.n >= minimum ? drill : w.small}</div>
          </div>
        </section>
      </div>
      <small>{w.hint}</small>
      <details className="cr36-list">
        <summary>
          {w.games} · {title}
        </summary>
        {m.series.map((s, i) => (
          <div key={i}>
            <bdi>{labels[i]}</bdi>
            <bdi>
              {percent(s.rate)} · n={s.n}
            </bdi>
          </div>
        ))}
      </details>
    </>
  );
}

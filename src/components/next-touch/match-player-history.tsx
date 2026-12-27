import { orderedGames } from "@/lib/next-touch/match-insights";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerformanceProfile } from "./performance-profile";
import { rallySamples } from "@/lib/next-touch/guided-rally";
import {
  detailInTeam,
  type MatchPort,
  type MatchDetail,
} from "@/lib/next-touch/match-center-model";
import type { Locale } from "@/lib/next-touch/locales";
export function MatchPlayerHistory({
  d,
  port,
  ids,
  locale,
  scope,
}: {
  d: MatchDetail;
  port: MatchPort;
  ids: string[];
  locale: Locale;
  scope: string;
}) {
  const [athlete, choose] = useState("");
  const [open, show] = useState(false);
  const team = d.match!.team_id;
  const messages = {
    he: [
      "היסטוריית שחקן",
      "בחירת שחקן",
      "טעינת משחקים",
      "עד 20 משחקים זמינים · לפי זמן התחלה, כולל משחק פעיל",
      "הטעינה לא הושלמה. נסה לרענן.",
    ],
    en: [
      "Player history",
      "Select player",
      "Loading matches",
      "Up to 20 available matches by start time, including live play",
      "History incomplete. Refresh and retry.",
    ],
    ru: [
      "История игрока",
      "Выбрать игрока",
      "Загрузка матчей",
      "До 20 доступных матчей по времени начала, включая текущий",
      "История не загружена. Обновите страницу.",
    ],
  }[locale];
  const recent = Array.from(new Set([d.match!.id, ...ids])).slice(0, 20);
  const history = useQuery({
    queryKey: ["matches-ui", scope, team, "player-history", recent],
    enabled: open && !!athlete,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const rows = [],
        games = [];
      for (const id of recent) {
        const m = await port.match(id);
        if (!detailInTeam(m, team) || !m.match || m.match.id !== id || m.events.length >= 2000)
          throw new Error("History incomplete");
        if (!["live", "completed"].includes(m.match.status)) continue;
        games.push(m.match);
        if (!m.observations) throw new Error("History unavailable");
        rows.push(...rallySamples(m, m.observations), ...(m.samples ?? []));
      }
      return { rows, ids: orderedGames(games) };
    },
  });
  const player = d.participants.find((p) => p.athlete_id === athlete);
  return (
    <details className="rc-map" onToggle={(e) => show(e.currentTarget.open)}>
      <summary>{messages[0]}</summary>
      <small>{messages[3]}</small>
      <select className="rc-setter w-full" value={athlete} onChange={(e) => choose(e.target.value)}>
        <option value="">{messages[1]}</option>
        {d.participants.map((p) => (
          <option key={p.id} value={p.athlete_id}>
            {p.name}
          </option>
        ))}
      </select>
      {open &&
        athlete &&
        (history.isError ? (
          <button onClick={() => void history.refetch()}>{messages[4]}</button>
        ) : history.isPending ? (
          <p role="status">{messages[2]}</p>
        ) : (
          player && (
            <PerformanceProfile
              key={athlete}
              locale={locale}
              close={() => choose("")}
              practice={{
                team,
                athlete,
                name: player.name,
                ids: history.data.ids,
                log: history.data.rows,
                recorded: true,
              }}
            />
          )
        ))}
    </details>
  );
}

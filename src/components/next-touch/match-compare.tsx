import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ChartNoAxesCombined, ChevronDown, RefreshCw } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import type { MatchPort, MatchSummary } from "@/lib/next-touch/match-center-model";
import {
  delta,
  finished,
  percent,
  report,
  sampleReport,
  type Report,
  type Mode,
} from "@/lib/next-touch/match-compare";
import "./match-compare.css";

const copy = {
  he: {
    title: "השוואת משחקים",
    demo: "הדגמה · נתונים מומצאים",
    compare: "משחק להשוואה",
    base: "משחק בסיס",
    swap: "החלפת משחקים",
    empty: "כאן יופיע ניתוח אחרי סיום המשחק הראשון. בינתיים אפשר לפתוח דוגמה בהדגמת המשחק.",
    one: "אחרי סיום משחק נוסף תיפתח ההשוואה.",
    side: "צד",
    internal: "פנימי",
    load: "טוען נתונים",
    fault: "הנתונים חסרים או שהגישה השתנתה. נסו שוב.",
    retry: "רענון",
    receive: "קבלה חיובית",
    attack: "יעילות התקפה",
    rot: "רוטציות",
    zone: "אזור מגע",
    all: "כל המגרש",
    unknown: "ללא אזור",
    small: "פחות מ־5 ניסיונות. המדגם קטן.",
    receiveKey: "אחוז הקבלות החיוביות מכל הקבלות שתועדו.",
    attackKey: "התקפות מנצחות פחות טעויות, חלקי כל ההתקפות שתועדו.",
    no: "אין תיעוד",
    units: "נק׳ אחוז",
    receiveStats: ["חיובית", "ניתנת למשחק", "טעות"],
    attackStats: ["מנצחת", "המשחק נמשך", "טעות"],
    serve: "בהגשה",
    pass: "בקבלה",
    rotationKey:
      "נקודות שזכינו בהן מתוך כלל המהלכים במצב הנבחר. R1 היא רוטציית הפתיחה בכל מערכה. ההרכבים עשויים להשתנות.",
    touchKey:
      "המפה מציגה את שיעור ההצלחה בכל אזור מגע מול הרשת. בחרו אזור לפירוט. תיעוד חלקי עלול להטות את התוצאה.",
    skipped: "נקודות ללא רוטציה",
    count: "ניסיונות",
    net: "רשת",
    tip: "מתחילים משני המשחקים האחרונים שהסתיימו. במשחק פנימי אפשר לבחור צד בכל משחק בנפרד.",
    rotationSmall: "כוכבית מסמנת פחות מ־5 מהלכים.",
    difference: "שינוי מול B",
    pick: "בחירת משחק",
    sample: "משחק",
  },
  en: {
    title: "Match comparison",
    demo: "Demo · fictional data",
    compare: "Focus match",
    base: "Reference match",
    swap: "Swap matches",
    empty: "Finish a match to see the breakdown. Explore a sample in the match demo.",
    one: "Finish another match to compare.",
    side: "Side",
    internal: "Internal",
    load: "Loading matches",
    fault: "Incomplete data or access changed. Try again.",
    retry: "Refresh",
    receive: "Positive reception",
    attack: "Attack efficiency",
    rot: "Rotations",
    zone: "Contact zone",
    all: "Full court",
    unknown: "No zone",
    small: "Fewer than 5 attempts. Small sample.",
    receiveKey: "Positive passes divided by all recorded receptions.",
    attackKey: "Kills minus errors, divided by all recorded attacks.",
    no: "No data",
    units: "pp",
    receiveStats: ["Positive", "Playable", "Error"],
    attackStats: ["Kill", "In play", "Error"],
    serve: "Serving",
    pass: "Receiving",
    rotationKey:
      "Points won out of rallies in this phase. R1 is the starting rotation of each set. Lineups may vary.",
    touchKey:
      "Each zone shows the metric at contact, facing the net. Select a zone for details. Partial tracking can bias results.",
    skipped: "Rallies without rotation",
    count: "Attempts",
    net: "Net",
    tip: "Starts with the two most recent finished matches. Pick a side separately for each internal game.",
    rotationSmall: "An asterisk marks fewer than 5 rallies.",
    difference: "Change vs B",
    pick: "Select match",
    sample: "Match",
  },
  ru: {
    title: "Сравнение матчей",
    demo: "Демо · вымышленные данные",
    compare: "Основной матч",
    base: "Для сравнения",
    swap: "Поменять матчи",
    empty: "Завершите первый матч для анализа. Пример доступен в демо.",
    one: "Для сравнения завершите ещё один матч.",
    side: "Сторона",
    internal: "Внутренний",
    load: "Загрузка матчей",
    fault: "Данные неполные или доступ изменился. Попробуйте снова.",
    retry: "Обновить",
    receive: "Позитивный приём",
    attack: "Эффективность атаки",
    rot: "Расстановки",
    zone: "Зона касания",
    all: "Вся площадка",
    unknown: "Без зоны",
    small: "Меньше 5 попыток. Мало данных.",
    receiveKey: "Доля позитивных приёмов среди всех отмеченных.",
    attackKey: "Выигранные атаки минус ошибки, делённые на все отмеченные атаки.",
    no: "Нет данных",
    units: "п. п.",
    receiveStats: ["Позитивный", "В игре", "Ошибка"],
    attackStats: ["Выигрыш", "В игре", "Ошибка"],
    serve: "На подаче",
    pass: "На приёме",
    rotationKey:
      "Выигранные розыгрыши из всех в выбранной фазе. R1 — стартовая расстановка каждой партии. Составы могут различаться.",
    touchKey:
      "На карте показан результат по зонам касания лицом к сетке. Выберите зону для деталей. Неполные записи могут исказить результат.",
    skipped: "Без расстановки",
    count: "Попытки",
    net: "Сетка",
    tip: "Сначала показаны два последних завершённых матча. Во внутренних матчах выберите сторону отдельно.",
    rotationSmall: "Звёздочка означает меньше 5 розыгрышей.",
    difference: "Разница с B",
    pick: "Выбор матча",
    sample: "Матч",
  },
};
type Staff = { games: MatchSummary[]; team: string; port: MatchPort; scope: string };
type Pick = { id: string; side: 0 | 1 };
export function MatchCompare({ locale, staff }: { locale: Locale; staff?: Staff }) {
  const [open, set] = useState(false);
  const w = copy[locale];
  return (
    <details className="mb35" onToggle={(e) => set(e.currentTarget.open)}>
      <summary>
        <ChartNoAxesCombined aria-hidden />
        <span>
          {w.title}
          <small>{staff ? "NEXT TOUCH · 3.5" : w.demo}</small>
        </span>
        <ChevronDown aria-hidden />
      </summary>
      {open && <Board locale={locale} staff={staff} />}
    </details>
  );
}
function Board({ locale, staff }: { locale: Locale; staff: Staff | undefined }) {
  const w = copy[locale];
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
    : [3, 2, 1].map((i) => ({ id: String(i), internal: false, name: w.sample + " 0" + i }));
  const [picks, pick] = useState<Pick[]>(() =>
    games.slice(0, 2).map((g) => ({ id: g.id, side: 0 })),
  );
  const [mode, choose] = useState<Mode | "rot">("receive");
  const [zone, focus] = useState<number | null>(null);
  const [phase, setPhase] = useState<"serve" | "receive">("receive");
  const valid = picks.every((p) =>
    games.some((g) => g.id === p.id && (g.internal || p.side === 0)),
  );
  const data = useQuery({
    queryKey: ["matches-ui", staff?.scope, staff?.team, "match-compare", picks],
    enabled: !!staff && valid && !!picks.length,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: "always",
    refetchInterval: staff ? 15000 : false,
    queryFn: async () =>
      Promise.all(
        picks.map(async (p) => report(await staff!.port.match(p.id), staff!.team, p.id, p.side)),
      ),
  });
  if (!games.length) return <p>{w.empty}</p>;
  const reports = staff ? data.data : picks.map((p) => sampleReport(3 - Number(p.id)));
  const swap = () => pick([...picks].reverse());
  const wMode = { receive: w.receive, attack: w.attack, rot: w.rot };
  return (
    <div className="mb35-inner">
      <div className="mb35-pick">
        {picks.map((p, i) => (
          <div key={i}>
            <label>
              <bdi>{i ? "B" : "A"}</bdi> · {i ? w.base : w.compare}
              <select
                value={p.id}
                onChange={(e) => {
                  const id = e.target.value;
                  if (picks.some((q, j) => j !== i && q.id === id)) swap();
                  else pick(picks.map((q, j) => (i === j ? { id, side: 0 } : q)));
                }}
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            {games.find((g) => g.id === p.id)?.internal && (
              <label>
                {w.side}
                <select
                  value={p.side}
                  onChange={(e) =>
                    pick(
                      picks.map((q, j) =>
                        i === j ? { ...q, side: e.target.value === "0" ? 0 : 1 } : q,
                      ),
                    )
                  }
                >
                  <option value={0}>A</option>
                  <option value={1}>B</option>
                </select>
              </label>
            )}
          </div>
        ))}
        {picks.length > 1 && (
          <button type="button" aria-label={w.swap} onClick={swap}>
            <ArrowLeftRight size={19} />
          </button>
        )}
      </div>
      <small>{picks.length === 1 ? w.one : w.tip}</small>
      {!valid || data.isError ? (
        <div role="alert">
          {w.fault}{" "}
          {valid && (
            <button type="button" onClick={() => void data.refetch()}>
              <RefreshCw size={16} />
              {w.retry}
            </button>
          )}
        </div>
      ) : !reports ? (
        <p role="status">{w.load}</p>
      ) : (
        <>
          <div className="mb35-tabs">
            {(["receive", "attack", "rot"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={mode === k}
                onClick={() => {
                  choose(k);
                  focus(null);
                }}
              >
                {wMode[k]}
              </button>
            ))}
          </div>
          {mode === "rot" ? (
            <>
              <div className="mb35-tabs">
                {(["receive", "serve"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={phase === k}
                    onClick={() => setPhase(k)}
                  >
                    {k === "serve" ? w.serve : w.pass}
                  </button>
                ))}
              </div>
              <small>
                {w.rotationKey} {w.rotationSmall}
              </small>
              <div className="mb35-rot" dir="ltr">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i}>
                    <strong>R{i + 1}</strong>
                    <div>
                      {reports.map((r, j) => {
                        const v = r.rotations[i]![phase];
                        return (
                          <div className="mb35-line" key={j}>
                            <b>{j ? "B" : "A"}</b>
                            <span>
                              <i style={{ width: percent(v.rate ?? 0) }} />
                            </span>
                            <bdi>
                              {v.wins}/{v.n}
                            </bdi>
                            <b>
                              {percent(v.rate)}
                              {v.n > 0 && v.n < 5 ? "*" : ""}
                            </b>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {reports.some((r) => r.unmapped > 0) && (
                <small>
                  {w.skipped} ·{" "}
                  {reports.map((r, i) => (i ? "B" : "A") + " " + r.unmapped).join(" · ")}
                </small>
              )}
            </>
          ) : (
            <Courts reports={reports} locale={locale} mode={mode} zone={zone} focus={focus} />
          )}
        </>
      )}
    </div>
  );
}
function Courts({
  reports,
  locale,
  mode,
  zone,
  focus,
}: {
  reports: Report[];
  locale: Locale;
  mode: Mode;
  zone: number | null;
  focus: (zone: number | null) => void;
}) {
  const w = copy[locale];
  const values = reports.map((r) => (zone ? r[mode].zones.find((z) => z.zone === zone)! : r[mode]));
  const diff = delta(values[0]!.rate, values[1]?.rate ?? null);
  return (
    <div className="mb35-data">
      <div className="mb35-row">
        <strong>{zone ? w.zone + " " + zone : w.all}</strong>
        {zone && (
          <button type="button" onClick={() => focus(null)}>
            {w.all}
          </button>
        )}
      </div>
      <div className="mb35-courts">
        {reports.map((r, i) => {
          const v = values[i]!;
          return (
            <article key={i}>
              <div className="mb35-value" dir="ltr">
                <b>{i ? "B" : "A"}</b>
                <strong>{percent(v.rate)}</strong>
              </div>
              <small>{v.n ? w.count + " · " + v.n : w.no}</small>
              <div className="mb35-net">{w.net}</div>
              <div className="mb35-zones" dir="ltr">
                {r[mode].zones.map((z) => (
                  <button
                    type="button"
                    key={z.zone}
                    aria-label={
                      w.zone + " " + z.zone + " · " + percent(z.rate) + " · " + w.count + " " + z.n
                    }
                    aria-pressed={zone === z.zone}
                    onClick={() => focus(zone === z.zone ? null : z.zone)}
                    style={{
                      background:
                        z.rate === null
                          ? "#1b283b"
                          : z.rate < 0
                            ? "#913951"
                            : "hsl(" + (218 - 48 * z.rate) + " 66% " + (26 + 9 * z.rate) + "%)",
                    }}
                  >
                    <b>{z.zone}</b>
                    <span>{z.rate === null ? "—" : Math.round(z.rate * 100) + "%"}</span>
                    <small>n={z.n}</small>
                  </button>
                ))}
              </div>
              <small>
                {w.unknown} · {r[mode].unknown}
              </small>
              <dl>
                {w[mode === "attack" ? "attackStats" : "receiveStats"].map((s, j) => (
                  <div key={s}>
                    <dt>{s}</dt>
                    <dd>{[v.hits, v.other, v.errors][j]}</dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
      </div>
      {diff !== null && (
        <div className="mb35-change">
          {w.difference}{" "}
          <bdi dir="ltr">
            {diff > 0 ? "+" : ""}
            {diff}
          </bdi>{" "}
          {w.units}
        </div>
      )}
      {values.some((v) => v.n > 0 && v.n < 5) && <small>{w.small}</small>}
      <small>
        {mode === "receive" ? w.receiveKey : w.attackKey} {w.touchKey}
      </small>
    </div>
  );
}

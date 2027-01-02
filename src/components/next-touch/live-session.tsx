import {useOffline} from "./use-offline";
import {networkText} from "@/lib/next-touch/connection-copy";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Check,
  ChevronDown,
  ClipboardList,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Undo2,
  X,
} from "lucide-react";
import { useLocale } from "./locale-provider";
import { clock } from "@/lib/next-touch/court-model";
import { coachWords, focusCopy, goals, type Goal } from "@/lib/next-touch/session-focus";
import { liveWords as w } from "@/lib/next-touch/live-copy";
import {
  coverage,
  eligibleRoster,
  remaining,
  rounds,
  seasonWeeks,
  type Attempt,
  type MarkRow,
  type Timer,
} from "@/lib/next-touch/live-session";
import { venue, weekStart, type SessionLike } from "@/lib/next-touch/session-flow";
import type { SessionTools } from "@/lib/next-touch/session-tools";
import "./live-session.css";
import { period, labels, noteText } from "@/lib/next-touch/circuit";
import "./circuit.css";

type Write = (sessionId: string, body: string) => Promise<boolean>;
export type CourtSide = {
  sessionId: string;
  startsAt: string;
  active: { id: string }[];
  marks: MarkRow[];
  attend: (id: string) => Promise<boolean>;
  write: Write;
};
function StaffNote({
  sessionId,
  prefix,
  write,
  weekly = false,
}: {
  sessionId: string;
  prefix: string;
  write: Write;
  weekly?: boolean;
}) {
  const { locale: l } = useLocale();
  const [note, setNote] = useState("");
  const [state, setState] = useState<"ready" | "busy" | "failed" | "saved">("ready");
  const [saved, setSaved] = useState("");
  const lock = useRef(false);
  const body = [prefix, note.trim()].filter(Boolean).join("\n");
  async function save() {
    if (lock.current || body === saved || (!note.trim() && weekly)) return;
    lock.current = true;
    setState("busy");
    try {
      if (await write(sessionId, body)) {
        setSaved(body);
        setState("saved");
      } else setState("failed");
    } catch {
      setState("failed");
    } finally {
      lock.current = false;
    }
  }
  return (
    <div className="ls34-note">
      <label>
        {weekly ? w.goal[l] : w.note[l]}
        <textarea
          value={note}
          disabled={state === "busy"}
          maxLength={400}
          rows={2}
          onChange={(e) => {
            setNote(e.target.value);
            setState("ready");
          }}
        />
      </label>
      <button
        type="button"
        className="ls34-main"
        disabled={state === "busy" || body === saved || (weekly && !note.trim())}
        onClick={() => void save()}
      >
        <ClipboardList />
        {weekly ? w.plan[l] : w.send[l]}
      </button>
      {state === "saved" && body === saved && <span role="status">{w.sent[l]}</span>}
      {state === "failed" && <span role="alert">{w.fail[l]}</span>}
    </div>
  );
}

export function Season({
  teamId,
  date,
  sessions,
  entries,
  write,
}: {
  teamId: string;
  date: string;
  sessions: SessionLike[];
  entries: { id: string; session_id: string; body: string }[];
  write: Write;
}) {
  const { locale: l } = useLocale();
  const weeks = seasonWeeks(sessions, teamId);
  const [picked, pick] = useState("");
  const week =
    weeks.find((x) => x.date === picked) ??
    weeks.find((x) => x.date >= weekStart(date)) ??
    weeks.at(-1);
  const [target, choose] = useState("");
  const event = week?.items.find((s) => s.id === target) ?? week?.items[0];
  if (!week || !event) return null;
  const fmt = (d: string) =>
    new Intl.DateTimeFormat(l, { dateStyle: "medium", timeZone: "UTC" }).format(
      new Date(d + "T12:00:00Z"),
    );
  const scope = period(weeks, week.date, entries);
  const notes = entries.filter((n) => n.session_id === event.id);
  return (
    <details className="ls34 ls34-season">
      <summary>
        <ClipboardList />
        {w.week[l]}
        <ChevronDown />
      </summary>
      <div className="ls34-inner">
        <div className="ls34-between">
          <span>
            {w.weeks[l]} · {weeks.length}
          </span>
          <b>
            {w.planned[l]} · {week.minutes}
          </b>
        </div>
        <label>
          {w.choose[l]}
          <select
            value={week.date}
            onChange={(e) => {
              pick(e.target.value);
              choose("");
            }}
          >
            {weeks.map((x) => (
              <option key={x.date} value={x.date}>
                {fmt(x.date)} · {x.minutes}′
              </option>
            ))}
          </select>
        </label>
        <div className="nt341">
          <div className="nt341-hero">
            <strong>
              {
                {
                  he: "ארבעה שבועות מהשבוע הנבחר",
                  en: "Four weeks from selected week",
                  ru: "Четыре недели с выбранной даты",
                }[l]
              }
            </strong>
            <b>
              {{ he: "אימונים", en: "Practices", ru: "Тренировки" }[l]} · {scope.count} ·{" "}
              {scope.minutes}′
            </b>
            {scope.rows.map((row) => (
              <div key={row.date} className="nt341-week">
                <span>{fmt(row.date)}</span>
                <span className="nt341-rail">
                  <i
                    style={{
                      width:
                        (100 * row.minutes) / Math.max(1, ...scope.rows.map((x) => x.minutes)) +
                        "%",
                    }}
                  />
                </span>
                <bdi>{row.minutes}′</bdi>
              </div>
            ))}
          </div>
          {scope.rows.flatMap((row) =>
            row.goals.map((g) => (
              <GoalRow key={g.id} goal={g} date={fmt(row.date)} write={write} />
            )),
          )}
        </div>
        {week.items.map((s) => (
          <button
            type="button"
            key={s.id}
            aria-pressed={s.id === event.id}
            onClick={() => choose(s.id)}
          >
            <bdi>
              {fmt(venue(s.starts_at).date)} · {venue(s.starts_at).time}
            </bdi>{" "}
            {s.title} · {s.minutes}′
          </button>
        ))}
        <StaffNote weekly key={event.id} sessionId={event.id} prefix={w.goal[l]} write={write} />
        {notes.length > 0 && (
          <details>
            <summary>
              {w.log[l]} · {notes.length}
            </summary>
            {notes.map((n, i) => (
              <p key={i} className="whitespace-pre-wrap border-t border-border py-2">
                {noteText(n.body)}
              </p>
            ))}
          </details>
        )}
      </div>
    </details>
  );
}

export function LiveSession({ tools, side }: { tools: SessionTools; side: CourtSide }) {
  if (!tools.staff || Date.parse(tools.eventStart) !== Date.parse(side.startsAt)) return null;
  const players = eligibleRoster(side.sessionId, tools, side.active, side.marks);
  return (
    <Board
      key={side.sessionId + tools.eventStart + ":" + tools.eventMinutes}
      players={players}
      side={side}
    />
  );
}
function Board({ players, side }: { players: ReturnType<typeof eligibleRoster>; side: CourtSide }) {
  const { locale: l, t } = useLocale();
  const offline=useOffline();
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, select] = useState<"check" | "observe" | "recap">("check");
  const [chosen, setChosen] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(()=>{
    if (!saving) {setSlow(false);return;}
    const timer=setTimeout(()=>setSlow(true),3500);
    return ()=>clearTimeout(timer);
  },[saving]);
  const [events, record] = useState<Attempt[]>([]);
  const [goal, setGoal] = useState<Goal>("receive");
  const [size, setSize] = useState(4);
  const [index, setIndex] = useState(0);
  const [duration, setDuration] = useState(2);
  const [timer, setTimer] = useState<Timer>({ left: 120000, deadline: null });
  const [now, setNow] = useState(() => Date.now());
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const left = remaining(timer, now);
  const ticking = timer.deadline !== null && left > 0;
  useEffect(() => {
    if (!ticking) return;
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 300);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ticking]);
  const unmarked = players.filter((a) => a.state === "not_marked");
  const selected = unmarked.filter((a) => chosen.includes(a.id));
  const total = coverage(players, events);
  const stats = coverage(players, events, goal);
  const groups = rounds(total.present, size);
  const at = Math.min(index, Math.max(0, groups.length - 1));
  const group = groups[at] ?? [];
  const last = total.log.at(-1);
  const names = new Map(players.map((p) => [p.id, p.name]));
  const allowed = players.filter((p) => p.state === "attended").map((p) => p.id);
  const ids = JSON.stringify(allowed);
  // Drop attempts if the player disappears from either authorized set.
  useEffect(() => {
    const inScope = new Set<string>(JSON.parse(ids));
    record((log) => log.filter((e) => inScope.has(e.athlete)));
  }, [ids]);
  const reset = (min = duration) => setTimer({ left: min * 60000, deadline: null });
  function changeGroup(i: number) {
    setIndex(i);
    reset();
  }
  function toggle() {
    const n = Date.now();
    setNow(n);
    const ms = remaining(timer, n) || duration * 60000;
    setTimer({ left: ms, deadline: ticking ? null : n + ms });
  }
  const pending = useRef(new Set<string>());
  useEffect(() => {
    pending.current = new Set(selected.map((p) => p.id));
  }, [selected]);
  async function attend() {
    if (lock.current || !selected.length) return;
    lock.current = true;
    setSaving(true);
    setFailed(false);
    try {
      for (const a of selected) {
        if (!alive.current) return;
        if (!pending.current.has(a.id)) continue;
        if (!(await side.attend(a.id))) {
          setFailed(true);
          return;
        }
        setChosen((ids) => ids.filter((id) => id !== a.id));
      }
      if (alive.current) select("observe");
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  const lines = goals.flatMap((g) => {
    const track = coverage(players, events, g);
    return track.log.length
      ? [coachWords[g][l] + " · " + track.hits + " / " + track.log.length]
      : [];
  });
  const summary = [
    w.group[l],
    w.seen[l] + " · " + total.seen + " / " + total.present.length,
    ...(lines.length ? [w.attempts[l], ...lines] : []),
  ].join("\n");
  return (
    <section className="ls34" data-testid="live-practice">
      <button
        className="ls34-head"
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Activity />
        <strong>{w.title[l]}</strong>
        <span>
          {t("attended")} · {total.present.length}
        </span>
        <ChevronDown />
      </button>
      <dialog ref={dialog} className="ls34-modal" aria-label={w.title[l]}>
        <div className="ls34-top">
          <Activity />
          <strong>{w.title[l]}</strong>
          <span>
            {t("attended")} · {total.present.length}
          </span>
          <button type="button" aria-label={t("wfClose")} onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <div className="ls34-inner">
          <div className="ls34-tabs">
            {(["check", "observe", "recap"] as const).map((k) => (
              <button
                key={k}
                type="button"
                disabled={saving}
                aria-pressed={tab === k}
                onClick={() => select(k)}
              >
                {w[k][l]}
              </button>
            ))}
          </div>
          {!players.length ? (
            <p>{w.none[l]}</p>
          ) : tab === "check" ? (
            <>
              <p>{w.intro[l]}</p>
              {!!unmarked.length && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    setChosen(selected.length === unmarked.length ? [] : unmarked.map((p) => p.id))
                  }
                >
                  {selected.length === unmarked.length ? w.clear[l] : w.all[l]}
                </button>
              )}
              <div className="ls34-grid" lang={l}>
                {players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={saving || p.state !== "not_marked"}
                    aria-pressed={p.state === "attended" || (p.state === "not_marked" && chosen.includes(p.id))}
                    onClick={() =>
                      setChosen((prev) =>
                        prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id],
                      )
                    }
                  >
                    <bdi>{p.name}</bdi>
                    <small>
                      {p.state === "not_marked" && chosen.includes(p.id) ? "✓" : t(p.state)}
                    </small>
                  </button>
                ))}
              </div>
              {!!unmarked.length && (
                <button
                  type="button"
                  className="ls34-main"
                  disabled={offline || saving || !selected.length}
                  onClick={() => void attend()}
                >
                  {saving ? t("atSaving") : w.save[l]} · {selected.length}
                </button>
              )}
              {offline ? <p role="alert" className="nt-net-warn">{networkText[l].stop}</p> :
               failed ? <p role="alert" className="nt-net-warn">{networkText[l].batch}</p> :
               saving && slow && <p role="status">{networkText[l].slow}</p>}
              <small>{w.eligible[l]}</small>
            </>
          ) : !total.present.length ? (
            <p>{w.ready[l]}</p>
          ) : tab === "observe" ? (
            <>
              <div className="ls34-clock ls34-dial">
                <div className="ls34-between">
                  <div>
                    <small>{w.timer[l]}</small>
                    <b dir="ltr" role="timer">
                      {clock(Math.ceil(left / 1000))}
                    </b>
                  </div>
                  <button type="button" className="ls34-main" onClick={toggle}>
                    {ticking ? <Pause /> : <Play />}
                    {ticking ? w.pause[l] : w.start[l]}
                  </button>
                  <button type="button" aria-label={w.reset[l]} onClick={() => reset()}>
                    <RotateCcw />
                  </button>
                </div>
                {!left && <strong role="status">{w.switch[l]}</strong>}
                <details>
                  <summary>
                    {duration}′ · {w.size[l]} · {size}
                    <ChevronDown />
                  </summary>
                  <div className="ls34-split">
                    <label>
                      {w.duration[l]}
                      <select
                        disabled={ticking}
                        value={duration}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          setDuration(n);
                          reset(n);
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {w.size[l]}
                      <select
                        disabled={ticking}
                        value={size}
                        onChange={(e) => {
                          setSize(Number(e.target.value));
                          changeGroup(0);
                        }}
                      >
                        {[3, 4, 5].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </details>
              </div>
              <label className="ls34-focus">
                {w.focus[l]}
                <select value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
                  {goals.map((g) => (
                    <option key={g} value={g}>
                      {coachWords[g][l]}
                    </option>
                  ))}
                </select>
              </label>
              <strong>{focusCopy(goal, l).metric}</strong>
              <div className="ls34-between">
                <b>
                  {t("round")}{" "}
                  <bdi dir="ltr">
                    {at + 1} / {groups.length}
                  </bdi>
                </b>
                <span>
                  {w.seen[l]} ·{" "}
                  <bdi dir="ltr">
                    {stats.seen} / {total.present.length}
                  </bdi>
                </span>
              </div>
              <div className="ls34-track" aria-hidden>
                {total.present.map((p) => (
                  <i key={p.id} data-on={!stats.unseen.includes(p)} />
                ))}
              </div>
              <div className="ls34-list">
                {group.map((p) => {
                  const logs = stats.log.filter((e) => e.athlete === p.id);
                  return (
                    <div className="ls34-person" role="group" aria-label={p.name} key={p.id}>
                      <div className="ls34-name">
                        <i aria-hidden data-on={!!logs.length}>
                          {total.present.indexOf(p) + 1}
                        </i>
                        <div>
                          <bdi>{p.name}</bdi>
                          <small>
                            {logs.length ? (
                              <bdi dir="ltr">
                                {logs.filter((e) => e.hit).length} / {logs.length}
                              </bdi>
                            ) : (
                              w.unseen[l]
                            )}
                          </small>
                        </div>
                      </div>
                      {[true, false].map((hit) => (
                        <button
                          key={String(hit)}
                          data-hit={hit}
                          type="button"
                          onClick={() => {
                            const event: Attempt = {
                              at: Date.now(),
                              goal,
                              athlete: p.id,
                              source: "coach",
                              round: at + 1,
                              hit,
                            };
                            record((prev) => [...prev, event]);
                          }}
                        >
                          {hit ? <Check /> : <X />}
                          {hit ? w.hit[l] : w.miss[l]}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
              <small className="ls34-last" role="status">
                {last && (
                  <>
                    {names.get(last.athlete)} · {coachWords[last.goal][l]} ·{" "}
                    {last.hit ? w.hit[l] : w.miss[l]} · {venue(last.at).time}
                  </>
                )}
              </small>
              <div className="ls34-split">
                <button
                  type="button"
                  disabled={!last}
                  onClick={() => record((prev) => prev.filter((e) => e !== last))}
                >
                  <Undo2 />
                  {w.undo[l]}
                </button>
                <button
                  type="button"
                  className="ls34-main"
                  disabled={groups.length < 2}
                  onClick={() => changeGroup((at + 1) % groups.length)}
                >
                  {w.next[l]}
                </button>
              </div>
              <small>
                {w.current[l]} · {w.unseen[l]} ·{" "}
                {stats.unseen.map((p) => p.name).join(" · ") || "—"}
              </small>
            </>
          ) : (
            <>
              <div className="ls34-clock">
                <b className="whitespace-pre-line">{summary}</b>
              </div>
              <strong>{total.unseen.length ? w.unseen[l] : w.covered[l]}</strong>
              {total.unseen.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => {
                    changeGroup(groups.findIndex((g) => g.includes(p)));
                    select("observe");
                  }}
                >
                  <Eye />
                  {p.name}
                </button>
              ))}
              <details>
                <summary>
                  {w.last[l]} · {total.log.length}
                </summary>
                {total.log
                  .slice()
                  .reverse()
                  .map((e, i) => (
                    <p key={i} className="border-t border-border py-2">
                      {venue(e.at).time} · {t("round")} {e.round} · {names.get(e.athlete)} ·{" "}
                      {coachWords[e.goal][l]} · {e.hit ? w.hit[l] : w.miss[l]}
                    </p>
                  ))}
              </details>
            </>
          )}
          <small>{w.temporary[l]}</small>
        </div>
        <div hidden={tab !== "recap" || !total.present.length} className="px-3 pb-3">
          <StaffNote sessionId={side.sessionId} prefix={summary} write={side.write} />
        </div>
      </dialog>
    </section>
  );
}

function GoalRow({
  goal,
  date,
  write,
}: {
  goal: ReturnType<typeof period>["rows"][number]["goals"][number];
  date: string;
  write: Write;
}) {
  const { locale: l } = useLocale();
  const [pending, setPending] = useState(false);
  const [error, fail] = useState(false);
  const lock = useRef(false);
  async function save(n: 1 | 2) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    fail(false);
    try {
      if (
        !(await write(goal.session, labels[l][n] + "\n" + goal.text + "\n[goal:" + goal.id + "]"))
      )
        fail(true);
    } catch {
      fail(true);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <article className="nt341-goal">
      <small>
        {w.goal[l]} · {date}
      </small>
      <strong>{goal.text}</strong>
      <div className="nt341-pair">
        {([1, 2] as const).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={goal.status === n}
            disabled={pending || goal.status === n}
            onClick={() => void save(n)}
          >
            {labels[l][n]}
          </button>
        ))}
      </div>
      <small>
        {w.send[l]} ·{" "}
        {
          {
            he: "כל בחירה מוסיפה רישום לצוות",
            en: "Each choice adds a staff record",
            ru: "Каждый выбор добавляет запись",
          }[l]
        }
      </small>
      {error && <p role="alert">{w.fail[l]}</p>}
    </article>
  );
}

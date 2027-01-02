import { useEffect, useRef, useState, useReducer } from "react";
import { Play, Pause, StepForward, StepBack, RotateCcw, Volleyball } from "lucide-react";
import { useLocale } from "./locale-provider";
import {
  PLAYERS,
  ROTATIONS,
  benchInfo,
  type Player,
  type Mode,
  type Rotation,
  type Point,
} from "@/lib/next-touch/tactics-model";
import { TACTICS_UI } from "@/lib/next-touch/tactics-locales";
import { labels as w, reads } from "@/lib/next-touch/set-words";
import {
  scene,
  challenge,
  play,
  score,
  exchange,
  finished,
  startSet,
  initial,
  reduceDrill,
  servingPlayer,
  type SetState,
  type Phase,
} from "@/lib/next-touch/set-simulator";
import "./set-simulator.css";

const xy = (p: Point) => [18 + p.x * 284, 190 + p.y * 151] as const;
const move = (p: Point) => ({ transform: "translate(" + xy(p)[0] + "px," + xy(p)[1] + "px)" });
function Court({
  set,
  phase,
  player,
  won,
}: {
  set: SetState;
  phase: Phase;
  player: Player;
  won: boolean | null;
}) {
  const { locale: l } = useLocale();
  const { own, other, ball, block } = scene(set, phase, won ?? undefined);
  const path = Array.from({ length: phase + 1 }, (_, i) =>
    xy(scene(set, i as Phase, won ?? undefined).ball),
  );
  if (phase === 4 && won !== (set.mode === "receive")) path.splice(4, 0, xy(block));
  const lead =
    phase === 0
      ? servingPlayer(set)
      : phase === 1
        ? play(set).passer
        : phase === 2
          ? "S"
          : play(set).frontOH;
  return (
    <svg
      className="sim-court"
      style={{ direction: "ltr" }}
      viewBox="0 0 320 380"
      role="img"
      aria-label={w.title[l] + " · R" + set.rotation + " · " + lead}
    >
      <rect x="18" y="39" width="284" height="302" fill="#123b64" />
      <rect x="18" y="139.7" width="284" height="100.6" fill="#22527c" />
      <path
        d="M18 39H302V341H18Z M18 139.7H302 M18 240.3H302"
        stroke="#a1d8fa"
        strokeWidth="1.6"
        fill="none"
      />
      <path d="M112.7 39V341 M207.3 39V341" stroke="#a4e2ff" strokeDasharray="3 6" opacity=".35" />
      <path d="M8 190H312" stroke="#fff" strokeWidth="3" />
      {[8, 312].map((x) => (
        <circle key={x} cx={x} cy={190} r={4} fill="#b6d8fc" />
      ))}
      {phase > 0 && (
        <polyline
          points={path.map((p) => p.join(",")).join(" ")}
          stroke="#ffed81"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="4 5"
          fill="none"
        />
      )}
      {phase >= 3 && (
        <rect
          x={xy(block)[0] - 26}
          y={xy(block)[1] - 4}
          width={52}
          height={8}
          rx={4}
          fill="#ff8d49"
          stroke="#51230f"
        />
      )}
      {[own, other].map((side, i) =>
        side.map(({ player: p, point, zone }) => {
          const mine = i === 0 && p === player;
          return (
            <g
              key={i + "-" + p}
              data-team={i}
              data-sim-role={p}
              data-start-zone={zone}
              style={move(i ? { x: 1 - point.x, y: -point.y } : point)}
            >
              {mine && <circle r={18} stroke="#e2ff4c" strokeWidth={2} fill="none" />}
              <circle
                r={14.5}
                fill={mine ? "#e2ff4c" : p === "L" ? "#74f5d5" : i ? "#ffbdab" : "#e2efff"}
                stroke="#0c233f"
                strokeWidth={1.7}
              />
              <text
                y="4"
                fontSize={p.length === 3 ? 10.2 : 12}
                textAnchor="middle"
                fontWeight="900"
                fill="#091930"
              >
                {p}
              </text>
            </g>
          );
        }),
      )}
      <g style={move(ball)}>
        <g transform={phase === 4 ? "" : "translate(-10,-10)"}>
          <circle r={7} fill="#ffde4a" stroke="#091b38" strokeWidth={1.6} />
          <path
            d="M-6 -2Q1 -4 4 5 M0 -3L3 -6 M1 0L-4 5"
            stroke="#163261"
            fill="none"
            strokeWidth={1.6}
          />
        </g>
      </g>
      <text x={297} y={23} textAnchor="end" fontSize="12" fill="#ffbdab" fontWeight="800">
        {w.them[l]} · R{set.opponent}
      </text>
      <text x={20} y={365} fontSize="12" fill="#c7e6ff" fontWeight="800">
        {w.us[l]} · R{set.rotation}
      </text>
    </svg>
  );
}
export function SetSimulator({
  rotation,
  mode,
  player,
  onExit,
}: {
  rotation: Rotation;
  mode: Mode;
  player: Player;
  onExit: () => void;
}) {
  const { locale: l, t } = useLocale();
  const [r, setR] = useState(rotation),
    [m, setM] = useState(mode),
    [role, setRole] = useState(player),
    [target, setTarget] = useState<7 | 25>(7);
  const [game, start] = useState<SetState | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const focus = () => anchor.current?.scrollIntoView?.({ block: "start" });
  useEffect(focus, [game]);
  return (
    <div className="sim" ref={anchor} data-testid="set-sim">
      <header>
        <h2>
          <Volleyball size={20} />
          {w.title[l]}
        </h2>
        <button type="button" onClick={onExit}>
          {w.exit[l]}
        </button>
      </header>
      {game ? (
        <Rally start={game} player={role} reset={() => start(null)} focus={focus} />
      ) : (
        <>
          <p>{w.rules[l]}</p>
          <label>
            {w.role[l]}
            <select value={role} onChange={(e) => setRole(e.target.value as Player)}>
              {PLAYERS.map((p) => (
                <option key={p} value={p}>
                  {p} · {TACTICS_UI[l].roles[p]}
                </option>
              ))}
            </select>
          </label>
          <div className="sim-pair">
            {(["receive", "serve"] as const).map((k) => (
              <button type="button" key={k} aria-pressed={k === m} onClick={() => setM(k)}>
                {w[k][l]}
              </button>
            ))}
          </div>
          <div dir="ltr" className="sim-rot" role="group" aria-label={t("tbRotation")}>
            {ROTATIONS.map((k) => (
              <button type="button" key={k} aria-pressed={k === r} onClick={() => setR(k)}>
                R{k}
              </button>
            ))}
          </div>
          <div className="sim-pair">
            {([7, 25] as const).map((k) => (
              <button
                type="button"
                key={k}
                aria-pressed={target === k}
                onClick={() => setTarget(k)}
              >
                {w[k === 7 ? "short" : "full"][l]}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-sim="start"
            className="sim-go"
            onClick={() => start(startSet(r, m, target))}
          >
            <Play size={16} />
            {w.start[l]}
          </button>
          <Court set={startSet(r, m, target)} player={role} phase={0} won={null} />
        </>
      )}
    </div>
  );
}
function Rally({
  start,
  player,
  reset,
  focus,
}: {
  start: SetState;
  player: Player;
  reset: () => void;
  focus: () => void;
}) {
  const { locale: l } = useLocale();
  const [{ set, phase, running, won }, send] = useReducer(reduceDrill, start, initial);
  const next = won === null ? set : score(set, won);
  const swap = exchange(set, next),
    end = finished(next),
    bench = benchInfo(set.rotation, set.mode).off;
  const [prompt, yes, no, why] = reads[challenge(set, player)];
  const choices = [yes, no];
  if ((set.us * 3 + set.them + set.rotation + set.opponent) % 5 < 2) choices.reverse();
  const active = phase === 3 && won === null;
  const { frontOH, passer, lineClosed, left } = play(set);
  const stages = [w.serveStep, w.passStep, w.setStep, w.hitStep];
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => send("next"), 1050);
    return () => clearTimeout(timer);
  }, [running, phase]);
  return (
    <section className="sim-game" data-testid="sim-game" data-phase={phase}>
      <div className="sim-score" dir="ltr">
        <span>{w.us[l]}</span>
        <b>
          {next.us} : {next.them}
        </b>
        <span>{w.them[l]}</span>
      </div>
      <div className="sim-tags">
        <strong dir="ltr">
          R{set.rotation} · {player}
        </strong>
        <span>{w[set.mode][l]}</span>
        <span>
          {w.off[l]} · <bdi>{bench}</bdi>
        </span>
      </div>
      <div className="sim-progress">
        {stages.map((item, i) => (
          <span key={i} data-on={i <= phase}>
            {item[l]}
          </span>
        ))}
      </div>
      <Court set={set} player={player} phase={phase} won={won} />
      <div aria-live="polite" className="sim-prompt">
        {phase < 4 && (
          <small>
            <bdi>{[servingPlayer(set), passer, "S", frontOH][phase]}</bdi>{" "}
            {phase < 3 && <>· {stages[phase]![l]}</>}{" "}
            {phase === 3 && (
              <>
                · {w[left === (set.mode === "receive") ? "left" : "right"][l]} ·{" "}
                {w[lineClosed ? "closedLine" : "closedCross"][l]}
              </>
            )}
          </small>
        )}
        {active && (
          <>
            <h3>
              <bdi>{player}</bdi> · {prompt[l]}
            </h3>
            <div className="sim-pair">
              {choices.map((choice) => (
                <button
                  key={choice.en}
                  type="button"
                  data-sim="choice"
                  onClick={() => send({ won: choice === yes })}
                >
                  {choice[l]}
                </button>
              ))}
            </div>
            <small>{w.block[l]}</small>
          </>
        )}
        {phase === 4 && (
          <>
            <h3 data-sim="feedback" data-win={won}>
              {w[end ? (won ? "win" : "loss") : won ? "correct" : "miss"][l]} · {yes[l]}
            </h3>
            <p>{why[l]}</p>
            {!end && (
              <>
                <p>{w[next.rotation !== set.rotation ? "turn" : "stay"][l]}</p>
                <strong>
                  {w.nextServer[l]} · {w[next.mode][l]} ·{" "}
                  <bdi dir="ltr">
                    R{next.mode === "serve" ? next.rotation : next.opponent} · {servingPlayer(next)}
                  </bdi>
                </strong>
                {swap && (
                  <p data-sim="swap">
                    {w.out[l]} <bdi>{swap.out}</bdi> · {w.in[l]} <bdi>{swap.into}</bdi>
                  </p>
                )}
              </>
            )}
            <button
              type="button"
              data-sim="advance"
              className="sim-go"
              onClick={() => {
                if (end) reset();
                else {
                  send("advance");
                  focus();
                }
              }}
            >
              {end ? w.again[l] : w.next[l]}
            </button>
            <button type="button" onClick={() => send("replay")}>
              <RotateCcw size={15} />
              {w.review[l]}
            </button>
          </>
        )}
      </div>
      {phase !== 4 && (
        <div className="sim-controls">
          <button
            type="button"
            aria-label={w.back[l]}
            disabled={phase === 0}
            onClick={() => send("back")}
          >
            <StepBack size={18} />
          </button>
          {active ? (
            <button
              type="button"
              onClick={() => {
                send("replay");
              }}
            >
              {w.review[l]}
            </button>
          ) : (
            <button type="button" data-sim="run" className="sim-go" onClick={() => send("run")}>
              {running ? <Pause size={16} /> : <Play size={16} />}
              {w[running ? "pause" : "play"][l]}
            </button>
          )}
          <button
            type="button"
            data-sim="step"
            disabled={running || active}
            aria-label={w.step[l]}
            onClick={() => send("next")}
          >
            <StepForward size={18} />
          </button>
        </div>
      )}
      {won !== null && phase !== 4 && (
        <button type="button" data-sim="result" onClick={() => send("result")}>
          {w.result[l]}
        </button>
      )}
      <button className="sim-reset" type="button" onClick={reset}>
        {w.reset[l]}
      </button>
    </section>
  );
}

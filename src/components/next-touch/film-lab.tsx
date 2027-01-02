import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Play,
  Pause,
  StepBack,
  StepForward,
  Undo2,
  Slash,
  Triangle,
  Film,
  Columns2,
  X,
} from "lucide-react";
import { useLocale } from "./locale-provider";
import { loadClip } from "@/lib/next-touch/media-playback";
import {
  angle,
  clamp,
  timeLabel,
  labWords,
  type Point,
  type Shape,
} from "@/lib/next-touch/film-lab";
import "./film-lab.css";

type Player = RefObject<HTMLVideoElement | null>;
type Option = { id: string; title: string };
function Screen({
  url,
  slot,
  player,
  fail,
  update,
}: {
  url: string;
  slot: string;
  player: Player;
  fail: () => void;
  update: () => void;
}) {
  const { locale } = useLocale(),
    w = labWords[locale];
  const [size, resize] = useState({ ratio: 16 / 9, duration: 0 });
  const [time, tick] = useState(0),
    [playing, show] = useState(false),
    [fps, frequency] = useState(30),
    [speed, rate] = useState(1);
  const [mode, tool] = useState(0),
    [points, draft] = useState<Point[]>([]),
    [marks, set] = useState<Shape[]>([]);
  const [invalid, warn] = useState(false),
    [cursor, move] = useState<Point | null>(null);
  const ready = size.duration > 0;
  const width = 600,
    height = width / size.ratio;
  function choose(n: number) {
    player.current?.pause();
    tool(n);
    draft([]);
    warn(false);
    move(null);
  }
  function seek(seconds: number) {
    const el = player.current;
    if (!el || !ready) return;
    choose(0);
    el.currentTime = clamp(seconds, size.duration);
    tick(el.currentTime);
  }
  function mark(point: Point) {
    const el = player.current;
    if (!mode || !el || !el.paused || el.seeking) return;
    warn(false);
    const next = [...points, point];
    if (next.length < mode) {
      draft(next);
      return;
    }
    if (mode === 3 && angle(next, size.ratio) === null) {
      draft([]);
      warn(true);
      return;
    }
    set((old) => [...old.slice(-39), { points: next, at: el.currentTime }]);
    tick(el.currentTime);
    choose(0);
  }
  function drawing(ps: Point[], key: number) {
    const deg = angle(ps, size.ratio),
      mid = ps[1];
    const x = (p: Point) => p.x * width,
      y = (p: Point) => p.y * height;
    return (
      <g key={key}>
        <polyline
          points={ps.map((p) => x(p) + "," + y(p)).join(" ")}
          stroke="#092448"
          strokeWidth={10}
          fill="none"
        />
        <polyline
          points={ps.map((p) => x(p) + "," + y(p)).join(" ")}
          stroke="#e5ff61"
          strokeWidth={5}
          fill="none"
        />
        {ps.map((p, i) => (
          <circle
            key={i}
            cx={x(p)}
            cy={y(p)}
            r={8}
            stroke="#0d2650"
            strokeWidth={4}
            fill="#eeff8d"
          />
        ))}
        {mid && deg !== null && (
          <text
            x={Math.max(48, clamp(x(mid), width - 48))}
            y={y(mid) > 55 ? y(mid) - 18 : y(mid) + 44}
            direction="ltr"
            textAnchor="middle"
            fontSize={32}
            fontWeight={800}
            stroke="#071a36"
            paintOrder="stroke"
            strokeWidth={8}
            fill="white"
          >
            {deg}°
          </text>
        )}
      </g>
    );
  }
  return (
    <section className="fl-screen" data-testid={"lab-" + slot} aria-label={w.name + " " + slot}>
      <div className="fl-clock" dir="ltr">
        <b>{slot}</b>
        <output>{timeLabel(time)}</output>
        <span>/ {timeLabel(size.duration)}</span>
      </div>
      <div
        className="fl-stage"
        style={{ maxWidth: ready ? "min(100%, " + size.ratio * 54 + "svh)" : "100%" }}
      >
        <video
          aria-label={w.name + " " + slot}
          ref={player}
          playsInline
          src={url}
          preload="auto"
          controls={playing && !mode}
          muted={slot === "B"}
          onError={fail}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (!Number.isFinite(v.duration) || !v.duration || !v.videoWidth || !v.videoHeight) {
              fail();
              return;
            }
            resize({ duration: v.duration, ratio: v.videoWidth / v.videoHeight });
            v.playbackRate = speed;
            update();
          }}
          onTimeUpdate={(e) => tick(e.currentTarget.currentTime)}
          onSeeked={(e) => tick(e.currentTarget.currentTime)}
          onSeeking={() => {
            draft([]);
            warn(false);
          }}
          onPlay={() => {
            tool(0);
            draft([]);
            show(true);
            update();
          }}
          onRateChange={(e) => rate(e.currentTarget.playbackRate)}
          onPause={(e) => {
            tick(e.currentTarget.currentTime);
            show(false);
            update();
          }}
        />
        {!playing && ready && (
          <svg
            className="fl-draw"
            viewBox={"0 0 " + width + " " + height}
            preserveAspectRatio="none"
            aria-hidden
          >
            {marks.map((m, i) => (Math.abs(m.at - time) < 0.5 / fps ? drawing(m.points, i) : null))}
            {drawing(points, -1)}
            {cursor && mode > 0 && (
              <circle
                cx={cursor.x * width}
                cy={cursor.y * height}
                r="15"
                fill="none"
                stroke="white"
                strokeWidth="4"
              />
            )}
          </svg>
        )}
        {mode > 0 && (
          <button
            type="button"
            className="fl-tap"
            aria-label={(mode === 2 ? w.points : w.vertex) + " " + w.keys}
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              mark(
                e.detail === 0
                  ? (cursor ?? { x: 0.5, y: 0.5 })
                  : {
                      x: clamp((e.clientX - b.left) / b.width),
                      y: clamp((e.clientY - b.top) / b.height),
                    },
              );
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                choose(0);
                return;
              }
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
              e.preventDefault();
              const d = e.shiftKey ? 0.05 : 0.01;
              move((c) => ({
                x: clamp(
                  (c?.x ?? 0.5) + (e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0),
                ),
                y: clamp(
                  (c?.y ?? 0.5) + (e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0),
                ),
              }));
            }}
          />
        )}
      </div>
      {!ready ? (
        <p role="status">{w.wait}</p>
      ) : (
        <>
          <input
            type="range"
            dir="ltr"
            aria-label={w.seek}
            aria-valuetext={timeLabel(time)}
            min={0}
            max={size.duration}
            step={0.001}
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
          />
          <div className="fl-controls" dir="ltr">
            <button
              type="button"
              aria-label={w.prev}
              onClick={() => seek((player.current?.currentTime ?? time) - 1 / fps)}
            >
              <StepBack />
            </button>
            <button
              className="fl-go"
              type="button"
              aria-label={playing ? w.pause : w.play}
              onClick={() => {
                const v = player.current;
                if (!v) return;
                if (!v.paused) v.pause();
                else
                  void v.play().catch((e) => {
                    if (e.name !== "AbortError") fail();
                  });
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              type="button"
              aria-label={w.next}
              onClick={() => seek((player.current?.currentTime ?? time) + 1 / fps)}
            >
              <StepForward />
            </button>
            <select
              aria-label={w.rate}
              value={speed}
              onChange={(e) => {
                if (player.current) player.current.playbackRate = Number(e.target.value);
              }}
            >
              {Array.from(new Set([0.25, 0.5, 0.75, 1, 1.5, 2, speed])).map((n) => (
                <option value={n} key={n}>
                  {n}×
                </option>
              ))}
            </select>
          </div>
          <label className="fl-fps">
            {w.step}
            <select dir="ltr" value={fps} onChange={(e) => frequency(Number(e.target.value))}>
              {[24, 25, 30, 50, 60, 120].map((n) => (
                <option key={n} value={n}>
                  {n} fps
                </option>
              ))}
            </select>
          </label>
          <div className="fl-tools">
            <button
              type="button"
              aria-pressed={mode === 2}
              onClick={() => choose(mode === 2 ? 0 : 2)}
            >
              <Slash />
              {w.line}
            </button>
            <button
              type="button"
              aria-pressed={mode === 3}
              onClick={() => choose(mode === 3 ? 0 : 3)}
            >
              <Triangle />
              {w.angle}
            </button>
            <button
              type="button"
              disabled={!points.length && !marks.length}
              onClick={() => {
                if (points.length) draft(points.slice(0, -1));
                else set(marks.slice(0, -1));
              }}
            >
              <Undo2 />
              {w.undo}
            </button>
          </div>
          {mode > 0 && (
            <p role="status">
              {invalid ? w.bad : mode === 2 ? w.points : w.vertex}{" "}
              <bdi>
                {points.length}/{mode}
              </bdi>
            </p>
          )}
          {!!marks.length && (
            <div className="fl-marks">
              {marks.map((m, i) => {
                const deg = angle(m.points, size.ratio);
                return (
                  <button type="button" key={i} dir="ltr" onClick={() => seek(m.at)}>
                    <span className="sr-only">{w.marks}</span>
                    {deg === null ? <Slash /> : deg + "°"} · {timeLabel(m.at)}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function FilmLab({
  url,
  player,
  options,
  demo = false,
  onError,
}: {
  url: string;
  player: Player;
  options: Option[];
  demo?: boolean;
  onError: () => void;
}) {
  const { locale } = useLocale(),
    w = labWords[locale];
  const second = useRef<HTMLVideoElement>(null);
  const [pick, select] = useState(""),
    [source, loaded] = useState<{ id: string; url: string } | null>(null),
    [failed, deny] = useState(false);
  const [both, ready] = useState(false),
    [playing, started] = useState(false);
  const id = options.some((o) => o.id === pick) ? pick : "";
  const secondUrl = id && id === source?.id ? source.url : null;
  function update() {
    const a = player.current,
      b = second.current;
    ready(!!a && !!b && a.readyState >= 1 && b.readyState >= 1);
    started((!!a && !a.paused) || (!!b && !b.paused));
  }
  useEffect(() => {
    let active = true,
      owned: string | undefined;
    ready(false);
    loaded(null);
    deny(false);
    if (!id) select("");
    if (id) {
      if (demo) loaded({ id, url: "/examples/flight-1.webm" });
      else
        loadClip(id)
          .then((u) => {
            if (!active) {
              URL.revokeObjectURL(u);
              return;
            }
            owned = u;
            loaded({ id, url: u });
          })
          .catch(() => {
            if (active) deny(true);
          });
    }
    return () => {
      active = false;
      if (owned) URL.revokeObjectURL(owned);
    };
  }, [id, demo]);
  return (
    <div className="fl-lab" data-testid="film-lab">
      <header>
        <Film aria-hidden />
        <strong>{w.name}</strong>
        {demo && <small>{w.demo}</small>}
      </header>
      {options.length ? (
        <label className="fl-select">
          <span>
            <Columns2 aria-hidden />
            {w.choose}
          </span>
          <select
            value={id}
            onChange={(e) => {
              player.current?.pause();
              second.current?.pause();
              select(e.target.value);
            }}
          >
            <option value="">{w.solo}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>{w.none}</p>
      )}
      {secondUrl && !failed && (
        <div className="fl-sync">
          <p>{w.sync}</p>
          <button
            type="button"
            disabled={!both}
            onClick={() => {
              const a = player.current,
                b = second.current;
              if (!a || !b) return;
              if (!a.paused || !b.paused) {
                a.pause();
                b.pause();
                return;
              }
              b.playbackRate = a.playbackRate;
              void Promise.all([a.play(), b.play()]).catch((e) => {
                if (second.current !== b || e.name === "AbortError") return;
                a.pause();
                b.pause();
                deny(true);
              });
            }}
          >
            {playing ? w.stop : w.together}
          </button>
        </div>
      )}
      <div className="fl-panes" data-pair={!!id}>
        <Screen slot="A" url={url} player={player} fail={onError} update={update} />
        {id &&
          (failed ? (
            <p role="alert">{w.error}</p>
          ) : secondUrl ? (
            <Screen
              key={id}
              slot="B"
              url={secondUrl}
              player={second}
              fail={() => deny(true)}
              update={update}
            />
          ) : (
            <p role="status">{w.wait}</p>
          ))}
      </div>
      <p>{w.temp}</p>
    </div>
  );
}

export function DemoLab() {
  const { locale } = useLocale(),
    w = labWords[locale];
  const [visible, toggle] = useState(false),
    [error, deny] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  return (
    <section className="fl-example">
      <div>
        <strong>{w.name}</strong>
        <p>{w.hint}</p>
        <button
          type="button"
          aria-expanded={visible}
          onClick={() => {
            toggle(!visible);
            deny(false);
          }}
        >
          {visible ? <X /> : <Play />}
          {visible ? w.close : w.try}
        </button>
      </div>
      {!visible && <img alt="" src={"/examples/clips-" + locale + ".webp"} />}
      {visible && (
        <>
          <p>{w.no}</p>
          {error ? (
            <p role="alert">{w.error}</p>
          ) : (
            <FilmLab
              player={ref}
              url="/examples/flight-0.webm"
              options={[{ id: "demo-b", title: w.demo + " · B" }]}
              demo
              onError={() => deny(true)}
            />
          )}
        </>
      )}
    </section>
  );
}

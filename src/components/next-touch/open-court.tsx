import { useEffect, useReducer, useRef, useState } from "react";
import { Check, ChevronDown, Crosshair, RotateCcw, Shield, Volleyball, X } from "lucide-react";
import { venue } from "@/lib/next-touch/session-flow";
import {
  dailyOpenings,
  destination,
  missed,
  newRound,
  opening,
  play,
  shots,
  type Shot,
} from "@/lib/next-touch/open-court";
import type { Locale } from "@/lib/next-touch/locales";

const words = {
  he: {
    title: "איפה השטח הפנוי?",
    tag: "אתגר התקפה יומי",
    intro: "שלושה מצבים מהכנפיים. מסתכלים על החסימה ועל ההגנה ובוחרים לאן לתקוף.",
    wing: "התקפה מעמדה",
    zone: "אזור",
    line: "קו",
    cross: "אלכסון",
    tip: "כדור קצר",
    block: "חסימה",
    cover: "הגנה",
    hint: "הצגת רמז",
    hide: "הסתרת הרמז",
    open: "פנוי בתרגיל",
    hit: "מצאת את השטח הפנוי",
    blocked: "החסימה סוגרת את הכיוון הזה",
    covered: "ההגנה כבר שם",
    next: "למהלך הבא",
    end: "לסיכום",
    score: "זיהוי נכון בבחירה הראשונה",
    review: "תרגול חוזר",
    retry: "חזרה על הטעויות",
    again: "סיבוב חדש",
    fixed: "כל הטעויות תוקנו",
    try: "אפשר לבחור שוב",
    reset: "התרגול מתחלף בכל יום. התשובות לא נשמרות אחרי יציאה.",
    you: "הבחירה שלך",
    cue: "רק החסימה וההגנה המסומנות נחשבות בתרגיל.",
  },
  en: {
    title: "Find the gap",
    tag: "Daily attack challenge",
    intro: "Three wing attacks. Read the block and the defender, then aim for the open space.",
    wing: "Attack from zone",
    zone: "Zone",
    line: "Line",
    cross: "Cross-court",
    tip: "Short tip",
    block: "Block",
    cover: "Defender",
    hint: "Show hint",
    hide: "Hide hint",
    open: "Open in this drill",
    hit: "You found the gap",
    blocked: "The block closes this lane",
    covered: "The defender is already there",
    next: "Next play",
    end: "See results",
    score: "Right on the first try",
    review: "Practice",
    retry: "Retry missed plays",
    again: "New round",
    fixed: "All misses corrected",
    try: "Try another target",
    reset: "New plays each day. Answers clear when you leave.",
    you: "Your pick",
    cue: "Only the marked block and defender count in this drill.",
  },
  ru: {
    title: "Где свободная зона?",
    tag: "Атака дня",
    intro: "Три атаки с краёв сетки. Оцените блок и защиту и выберите свободное место.",
    wing: "Атака из зоны",
    zone: "Зона",
    line: "По линии",
    cross: "Диагональ",
    tip: "Скидка",
    block: "Блок",
    cover: "Защита",
    hint: "Подсказка",
    hide: "Скрыть подсказку",
    open: "Свободно в упражнении",
    hit: "Вы нашли свободную зону",
    blocked: "Блок закрывает это направление",
    covered: "Здесь уже есть защитник",
    next: "Дальше",
    end: "К итогам",
    score: "Верно с первой попытки",
    review: "Повторение",
    retry: "Разобрать ошибки",
    again: "Новый раунд",
    fixed: "Все ошибки исправлены",
    try: "Попробуйте другую зону",
    reset: "Задания меняются каждый день. При выходе ответы сбрасываются.",
    you: "Ваш выбор",
    cue: "Учитывайте только отмеченный блок и защитника.",
  },
};
type Scene = ReturnType<typeof dailyOpenings>[number];

function Diagram({
  scene,
  choice,
  choose,
  locked,
  locale,
}: {
  scene: Scene;
  choice: Shot | null;
  choose: (s: Shot) => void;
  locked: boolean;
  locale: Locale;
}) {
  const t = words[locale];
  const { wing, cover, block } = scene;
  const start = wing === 4 ? 43 : 257;
  const defender = destination(wing, cover);
  const wall = destination(wing, block);
  const bx = start + (wall.x - start) * ((200 - 158) / (200 - wall.y));
  const correct = opening(scene);
  const target = choice && destination(wing, choice);
  const success = choice === correct;
  const stop = choice === block ? { x: bx, y: 163 } : target;
  return (
    <div className="oc-court" dir="ltr">
      <svg aria-hidden="true" viewBox="0 0 300 224">
        <rect width="300" height="224" rx="15" fill="#0f265e" />
        <path d="M10 9H290V215H10Z" fill="#1549bf" />
        <path d="M10 117H290V170H10Z" fill="#2b60d5" />
        <path d="M10 9H290V215H10ZM10 117H290" stroke="#dcefff" strokeWidth="1.7" fill="none" />
        <path
          d="M103 9V169M197 9V169M10 91H290"
          stroke="#c8eaff"
          strokeDasharray="3 5"
          opacity=".32"
        />
        <path d="M5 170H295" stroke="white" strokeWidth="5" />
        <path d="M5 170H295" stroke="#0f265e" strokeWidth="2" strokeDasharray="1 4" />
        <path d="M7 163v14M293 163v14" stroke="#ff925e" strokeWidth="5" />
        <path
          d={`M${bx - 18} 161 L${wall.x - 29} 12 h58 L${bx + 18} 161Z`}
          fill="#ff9461"
          opacity=".23"
        />
        <path
          d={`M${bx} 161 L${wall.x} ${wall.y}`}
          stroke="#ffb993"
          strokeWidth="2.5"
          strokeDasharray="5 4"
        />
        <g transform={`translate(${bx},158)`}>
          <rect
            x="-21"
            y="-6"
            width="42"
            height="12"
            rx="4"
            fill="#ff9866"
            stroke="#411128"
            strokeWidth="1.8"
          />
          <path d="M-11 -4V4M0 -4V4M11 -4V4" stroke="#541b27" strokeWidth="2" />
        </g>
        <g transform={`translate(${defender.x},${defender.y})`}>
          <circle r="27" fill="#0c2464" stroke="#68eeff" strokeWidth="2" strokeDasharray="4 3" />
          <Shield
            x={defender.x === 257 || defender.x === 121 ? -41 : 20}
            y="-15"
            width="22"
            height="24"
            stroke="#08255b"
            fill="#68eeff"
            strokeWidth="1.8"
          />
        </g>
        {stop && (
          <path
            key={choice}
            className="oc-flight"
            pathLength="1"
            d={`M${start} 200L${stop.x} ${stop.y}`}
            stroke={success ? "#ddff4e" : "#ffb09a"}
            strokeLinecap="round"
            strokeWidth="4"
            fill="none"
          />
        )}
        <circle cx={start} cy="200" r="17" fill="#ddff4e" stroke="#081b3c" strokeWidth="2" />
        <text x={start} y="206" textAnchor="middle" fill="#081b3c" fontSize="17" fontWeight="900">
          {wing}
        </text>
        <Volleyball x={start === 43 ? 63 : 213} y="185" width="23" height="23" stroke="#ddff4e" />
      </svg>
      {shots.map((s) => {
        const { x, y, zone } = destination(wing, s);
        return (
          <button
            key={s}
            type="button"
            data-aim={s}
            aria-disabled={locked}
            aria-label={t[s] + " · " + t.zone + " " + zone}
            data-result={
              choice === s
                ? success
                  ? "hit"
                  : "miss"
                : choice && s === correct
                  ? "open"
                  : undefined
            }
            style={{ left: x / 3 + "%", top: (y / 224) * 100 + "%" }}
            onClick={() => {
              if (!locked) choose(s);
            }}
          >
            <span>{zone}</span>
          </button>
        );
      })}
    </div>
  );
}

function Challenge({ date, locale }: { date: string; locale: Locale }) {
  const t = words[locale];
  const [round, send] = useReducer(play, date, newRound);
  const [hint, setHint] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(false);
  const advance = useRef<HTMLButtonElement>(null);
  const { scenes, first, review, choice, queue } = round;
  const errors = missed(round);
  const scene = scenes[queue[0] ?? -1];
  const count = review ? errors.length : scenes.length;
  const step = count - queue.length;
  useEffect(() => {
    if (nextFocus.current) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
      nextFocus.current = false;
    }
  }, [queue]);
  useEffect(() => {
    const button = advance.current;
    if (!button || !choice) return;
    const margin = parseFloat(getComputedStyle(button).scrollMarginBottom);
    if (button.getBoundingClientRect().bottom > window.innerHeight - margin) {
      button.scrollIntoView({ block: "end", behavior: "instant" });
    }
  }, [choice]);
  const progress = (action: "next" | "review") => {
    setHint(false);
    nextFocus.current = true;
    send(action);
  };
  if (!scene)
    return (
      <div className="oc-play">
        <div ref={heading} tabIndex={-1} className="oc-total" role="status">
          <bdi dir="ltr">
            {first.length - errors.length} / {scenes.length}
          </bdi>
          {t.score}
        </div>
        {scenes.map((r, i) => {
          const right = opening(r);
          const good = first[i] === right;
          return (
            <div key={i} className="oc-row">
              {good ? <Check aria-label={t.hit} /> : <X aria-label={t.you} />}
              <div>
                <strong>
                  {t.wing} {r.wing}
                </strong>
                <div>
                  {t.you} · {t[first[i]!]}
                </div>
              </div>
              <strong>
                {t[right]} · {t.zone} {destination(r.wing, right).zone}
              </strong>
            </div>
          );
        })}
        {review ? (
          <strong>{t.fixed}</strong>
        ) : (
          errors.length > 0 && (
            <button type="button" className="oc-cta" data-retry onClick={() => progress("review")}>
              {t.retry} ({errors.length})
            </button>
          )
        )}
        <button
          className="oc-back"
          type="button"
          data-replay
          onClick={() => {
            setHint(false);
            nextFocus.current = true;
            send("restart");
          }}
        >
          <RotateCcw aria-hidden size={16} />
          {t.again}
        </button>
      </div>
    );
  const right = opening(scene);
  const locked = !!choice && (!review || choice === right);
  const clue = t.block + " · " + t[scene.block] + " / " + t.cover + " · " + t[scene.cover];
  return (
    <div className="oc-play">
      <div className="oc-top" ref={heading} tabIndex={-1}>
        <strong>
          {review && t.review + " · "}
          {t.wing} {scene.wing}
        </strong>
        <bdi dir="ltr">
          {step + 1} / {count}
        </bdi>
      </div>
      <div dir="ltr" className="oc-steps" aria-hidden>
        {Array.from({ length: count }, (_, i) => (
          <i key={i} data-state={i < step ? "done" : i === step ? "now" : "later"} />
        ))}
      </div>
      <span className="sr-only">{clue}</span>
      <Diagram locale={locale} scene={scene} locked={locked} choice={choice} choose={send} />
      <div className="oc-key">
        <span>
          <i />
          {t.block}
        </span>
        <span>
          <Shield size={15} aria-hidden />
          {t.cover}
        </span>
        {!choice && (
          <button type="button" aria-expanded={hint} data-hint onClick={() => setHint(!hint)}>
            {hint ? t.hide : t.hint}
          </button>
        )}
      </div>
      {hint && !choice && <div className="oc-clue">{clue}</div>}
      <div className="oc-choices">
        {shots.map((s) => (
          <button
            key={s}
            type="button"
            data-shot-choice={s}
            aria-pressed={choice === s}
            aria-disabled={locked}
            data-result={choice && s === right ? "hit" : choice === s ? "miss" : undefined}
            onClick={() => {
              if (!locked) send(s);
            }}
          >
            <span>{t[s]}</span>
            <small>
              {t.zone} {destination(scene.wing, s).zone}
            </small>
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {choice ? (
          <div className="oc-result">
            <strong>
              {choice === right
                ? "✓ " + t.hit
                : "× " + (choice === scene.block ? t.blocked : t.covered)}
            </strong>
            <div>{clue}</div>
            {choice !== right && (
              <div>
                {t.open} · {t[right]}
                {!locked && " · " + t.try}
              </div>
            )}
          </div>
        ) : (
          <div className="oc-sub">{t.cue}</div>
        )}
      </div>
      {locked && (
        <button
          type="button"
          className="oc-cta"
          ref={advance}
          data-advance
          onClick={() => progress("next")}
        >
          {queue.length === 1 ? t.end : t.next}
        </button>
      )}
    </div>
  );
}

export function OpenCourt({ locale, preview = false }: { locale: Locale; preview?: boolean }) {
  const t = words[locale];
  const [date, setDate] = useState(() => venue(Date.now()).date);
  return (
    <details
      id={preview ? undefined : "nt-openCourt"}
      className="nt-open-court"
      data-testid="open-court"
      onToggle={(e) => {
        if (e.currentTarget.open) setDate(venue(Date.now()).date);
      }}
    >
      <summary>
        <span className="oc-badge">
          <Crosshair aria-hidden size={25} />
        </span>
        <span>
          <small>{t.tag}</small>
          <strong>{t.title}</strong>
        </span>
        <ChevronDown aria-hidden />
      </summary>
      <div className="oc-body">
        <div className="oc-intro">{t.intro}</div>
        <Challenge key={date} date={date} locale={locale} />
        <div className="oc-sub">{t.reset}</div>
      </div>
    </details>
  );
}

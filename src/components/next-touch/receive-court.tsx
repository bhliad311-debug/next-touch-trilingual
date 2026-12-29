import { useEffect, useReducer, useRef, useState } from "react";
import { ChevronDown, RotateCcw, Volleyball, Check, X } from "lucide-react";
import { venue } from "@/lib/next-touch/session-flow";
import {
  receivers,
  targets,
  receiverX,
  landing,
  targetPoint,
  newReceiveRound,
  receivePlay,
  receiveScore,
  missedReceive,
  type Scene,
  type Receiver,
  type Target,
} from "@/lib/next-touch/receive-court";
import type { Locale } from "@/lib/next-touch/locales";

const words = {
  he: {
    title: "מי לוקח את ההגשה?",
    tag: "אתגר קבלה",
    intro: "קוראים את מסלול ההגשה, בוחרים מי מקבל ואז מכוונים את הכדור למוסר.",
    short: "קצרה",
    deep: "עמוקה",
    serve: "הגשה",
    receive: "מי מקבל?",
    aim: "לאן מכוונים את הקבלה?",
    zone: "אזור",
    setter: "למוסר",
    net: "צמוד לרשת",
    back: "לעומק",
    clue: "בתרגיל הזה כל מקבל אחראי לנתיב המסומן שלו. במשחק אמיתי מתאמים אחריות גם על כדורים בין שחקנים.",
    receiverRight: "נכון! הכדור מגיע לנתיב הזה.",
    receiverWrong: "הכדור מסומן בנתיב אחר. במגרש קוראים בקול ומתאמים מראש.",
    targetRight: "נכון! קבלה נשלטת לאזור המוסר, במרחק מהרשת, מאפשרת בניית התקפה.",
    targetWrong: "כדאי לכוון לאזור המוסר במרחק מהרשת. הכדור המסומן אינו יעד הקבלה הרצוי בתרגיל.",
    next: "להגשה הבאה",
    end: "לסיכום",
    review: "תרגול חוזר",
    retry: "חזרה על הטעויות",
    reset: "סיבוב חדש",
    fixed: "כל הטעויות תוקנו",
    score: "החלטות נכונות בבחירה הראשונה",
    your: "הבחירות שלך",
    correct: "הפתרון",
    privacy: "שלוש הגשות ביום. התשובות נשארות בתרגול בלבד ומתאפסות ביציאה.",
    try: "נסו שוב",
  },
  en: {
    title: "Who takes the serve?",
    tag: "Serve receive challenge",
    intro: "Read the serve, choose the receiver, then direct the pass to the setter.",
    short: "Short",
    deep: "Deep",
    serve: "Serve",
    receive: "Who receives?",
    aim: "Where should the pass go?",
    zone: "Zone",
    setter: "To setter",
    net: "Tight to net",
    back: "Backcourt",
    clue: "Each receiver covers their marked lane in this drill. In a real match, agree on seam responsibilities too.",
    receiverRight: "Correct! The serve enters that lane.",
    receiverWrong:
      "The ball is marked in another lane. On court, call early and agree on coverage.",
    targetRight:
      "Correct! A controlled pass to the setter area off the net helps build the attack.",
    targetWrong:
      "Aim for the setter area off the net. The marked choice is not the ideal target in this drill.",
    next: "Next serve",
    end: "See results",
    review: "Practice",
    retry: "Retry missed plays",
    reset: "New round",
    fixed: "All misses corrected",
    score: "Correct decisions on the first try",
    your: "Your choices",
    correct: "Solution",
    privacy: "Three serves each day. Answers stay in this practice and clear on exit.",
    try: "Try again",
  },
  ru: {
    title: "Кто принимает подачу?",
    tag: "Тренировка приёма",
    intro: "Оцените траекторию подачи, выберите принимающего и направьте доводку связующему.",
    short: "Короткая",
    deep: "Глубокая",
    serve: "Подача",
    receive: "Кто принимает?",
    aim: "Куда направить приём?",
    zone: "Зона",
    setter: "Связующему",
    net: "Вплотную к сетке",
    back: "В глубину",
    clue: "В упражнении каждый отвечает за свою отмеченную полосу. В игре заранее распределяйте мячи между принимающими.",
    receiverRight: "Верно! Мяч летит в эту полосу.",
    receiverWrong:
      "Мяч отмечен в другой полосе. На площадке заранее распределяйте зоны и зовите мяч.",
    targetRight:
      "Верно! Контролируемая доводка связующему в стороне от сетки помогает организовать атаку.",
    targetWrong:
      "Цель — зона связующего на расстоянии от сетки. Выбранная точка не является оптимальной в этом упражнении.",
    next: "Следующая подача",
    end: "К итогам",
    review: "Повторение",
    retry: "Разобрать ошибки",
    reset: "Новый раунд",
    fixed: "Все ошибки исправлены",
    score: "Верные решения с первой попытки",
    your: "Ваш выбор",
    correct: "Решение",
    privacy:
      "Три подачи каждый день. Ответы действуют только в текущем упражнении и сбрасываются при выходе.",
    try: "Попробуйте ещё",
  },
};

function Court({
  scene,
  receiver,
  target,
  locale,
  pickReceiver,
  pickTarget,
  canReceiver,
  canTarget,
}: {
  scene: Scene;
  receiver: Receiver | null;
  target: Target | null;
  locale: Locale;
  pickReceiver: (z: Receiver) => void;
  pickTarget: (t: Target) => void;
  canReceiver: boolean;
  canTarget: boolean;
}) {
  const t = words[locale],
    end = landing(scene),
    dest = target && targetPoint(target);
  return (
    <div className="oc-court rc-court" dir="ltr">
      <svg viewBox="0 0 300 286" aria-hidden="true">
        <rect width="300" height="286" rx="15" fill="#0c2145" />
        <path d="M12 10H288V274H12Z" fill="#1450a7" stroke="#dcefff" strokeWidth="2" />
        <path d="M12 84H288V137H12Z" fill="#255eae" />
        <path d="M12 84H288M12 137H288" stroke="#dcefff" strokeWidth="2" />
        <path d="M5 84H295" stroke="white" strokeWidth="5" />
        <path d="M104 137V274M196 137V274" stroke="#8bbce8" strokeDasharray="4 4" />
        <rect
          x={receiverX(scene.receiver) - 45}
          y="138"
          width="90"
          height="135"
          fill={receiver === null ? "#6dd9ff" : "#dfff59"}
          opacity={receiver === null ? ".08" : ".16"}
        />
        <circle cx={scene.origin} cy="23" r="11" fill="#ffad77" stroke="#562e25" strokeWidth="2" />
        <path
          key={scene.receiver + ":" + scene.short}
          className="rc-serve"
          pathLength="1"
          d={`M${scene.origin} 23 Q${(scene.origin + end.x) / 2} 61 ${end.x} ${end.y}`}
          stroke="#ffce83"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
          strokeDasharray="6 4"
        />
        <circle
          cx={end.x}
          cy={end.y}
          r="12"
          fill="#0b2146"
          stroke="#ffce83"
          strokeWidth="2"
          strokeDasharray="3 2"
        />
        <Volleyball x={end.x - 8} y={end.y - 8} width="16" height="16" stroke="#ffce83" />
        {receiver !== null && (
          <path
            d={`M${receiverX(scene.receiver)} 204 L${end.x} ${end.y}`}
            stroke="#a2e9ff"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        )}
        {dest && (
          <path
            key={target}
            className="oc-flight"
            pathLength="1"
            d={`M${end.x} ${end.y} Q${(end.x + dest.x) / 2 + 28} ${Math.min(end.y, dest.y) - 28} ${dest.x} ${dest.y}`}
            stroke={target === "setter" ? "#ddff4e" : "#ffaf94"}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
        )}
        {receivers.map((z) => (
          <g key={z}>
            <circle
              cx={receiverX(z)}
              cy="204"
              r="16"
              fill={receiver === z ? (z === scene.receiver ? "#ddff4e" : "#ffaf94") : "#102a5a"}
              stroke="white"
              strokeWidth="2"
            />
            <text
              x={receiverX(z)}
              y="210"
              textAnchor="middle"
              fontSize="16"
              fontWeight="900"
              fill={receiver === z ? "#09182f" : "white"}
            >
              {z}
            </text>
          </g>
        ))}
        {receiver !== null && (
          <g>
            <circle cx="193" cy="116" r="12" fill="#0d2449" stroke="#ddff4e" strokeWidth="2" />
            <circle cx="193" cy="116" r="4" fill="#ddff4e" />
          </g>
        )}
      </svg>
      {receiver === null || canReceiver
        ? receivers.map((z) => (
            <button
              key={z}
              type="button"
              data-receiver-aim={z}
              aria-label={t.zone + " " + z}
              aria-pressed={receiver === z}
              style={{ left: receiverX(z) / 3 + "%", top: (204 / 286) * 100 + "%" }}
              onClick={() => pickReceiver(z)}
            >
              <span>{z}</span>
            </button>
          ))
        : null}
      {receiver !== null &&
        !canReceiver &&
        targets.map((v) => {
          const p = targetPoint(v);
          return (
            <button
              key={v}
              type="button"
              className="rc-target"
              data-target-aim={v}
              aria-label={t[v]}
              aria-disabled={!canTarget}
              data-result={target === v ? (v === "setter" ? "hit" : "miss") : undefined}
              style={{ left: p.x / 3 + "%", top: (p.y / 286) * 100 + "%" }}
              onClick={() => canTarget && pickTarget(v)}
            >
              <span>{v === "setter" ? "◎" : v === "net" ? "↑" : "↓"}</span>
            </button>
          );
        })}
    </div>
  );
}
function RoundView({ date, locale }: { date: string; locale: Locale }) {
  const t = words[locale];
  const [round, send] = useReducer(receivePlay, date, newReceiveRound);
  const { scenes, queue, receiver, target, review, first } = round;
  const scene = scenes[queue[0] ?? -1],
    errors = missedReceive(round);
  const next = useRef<HTMLButtonElement>(null),
    heading = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
      moved.current = false;
    }
  }, [queue]);
  useEffect(() => {
    if (target && next.current) {
      const el = next.current;
      if (
        el.getBoundingClientRect().bottom >
        window.innerHeight - parseFloat(getComputedStyle(el).scrollMarginBottom)
      )
        el.scrollIntoView({ block: "end", behavior: "instant" });
    }
  }, [target]);
  const advance = (action: "next" | "review" | "restart") => {
    moved.current = true;
    send(action);
  };
  if (!scene)
    return (
      <div className="oc-play">
        <div className="oc-total" tabIndex={-1} ref={heading} role="status">
          <bdi dir="ltr">{receiveScore(round)} / 6</bdi>
          {t.score}
        </div>
        {scenes.map((s, i) => {
          const a = first[i];
          const good = a?.receiver === s.receiver && a?.target === "setter";
          return (
            <div className="oc-row" key={i}>
              {good ? <Check aria-label={t.correct} /> : <X aria-label={t.your} />}
              <div>
                <strong>
                  {t.serve} {i + 1} · {s.short ? t.short : t.deep}
                </strong>
                <div>
                  {t.your} · {t.zone} {a?.receiver} · {a?.target && t[a.target]}
                </div>
                <strong>
                  {t.correct} · {t.zone} {s.receiver} · {t.setter}
                </strong>
              </div>
            </div>
          );
        })}
        {review ? (
          <strong>{t.fixed}</strong>
        ) : (
          errors.length > 0 && (
            <button
              data-receive-retry
              className="oc-cta"
              type="button"
              onClick={() => advance("review")}
            >
              {t.retry} ({errors.length})
            </button>
          )
        )}
        <button
          type="button"
          data-receive-restart
          className="oc-back"
          onClick={() => advance("restart")}
        >
          <RotateCcw size={16} aria-hidden />
          {t.reset}
        </button>
      </div>
    );
  const canReceiver = receiver === null || (review && receiver !== scene.receiver);
  const canTarget = !canReceiver && (target === null || (review && target !== "setter"));
  const canNext = target !== null && (!review || target === "setter");
  const count = review ? errors.length : scenes.length;
  const step = count - queue.length + 1;
  return (
    <div className="oc-play">
      <div className="oc-top" ref={heading} tabIndex={-1}>
        <strong>
          {review && t.review + " · "}
          {t.serve} · {scene.short ? t.short : t.deep}
        </strong>
        <bdi dir="ltr">
          {step} / {count}
        </bdi>
      </div>
      <div className="oc-steps" aria-hidden>
        {Array.from({ length: count }, (_, i) => (
          <i key={i} data-state={i + 1 < step ? "done" : i + 1 === step ? "now" : "later"} />
        ))}
      </div>
      <span className="sr-only">
        {t.serve} · {t.zone} {scene.receiver} · {scene.short ? t.short : t.deep}
      </span>
      <Court
        {...{ scene, receiver, target, locale, canReceiver, canTarget }}
        pickReceiver={(z) => send({ receiver: z })}
        pickTarget={(v) => send({ target: v })}
      />
      <div className="rc-prompt">
        <strong>{t.receive}</strong>
        <div className="oc-choices">
          {receivers.map((z) => (
            <button
              type="button"
              key={z}
              data-receiver={z}
              aria-disabled={!canReceiver}
              aria-pressed={receiver === z}
              data-result={receiver === z ? (z === scene.receiver ? "hit" : "miss") : undefined}
              onClick={() => canReceiver && send({ receiver: z })}
            >
              {t.zone} {z}
            </button>
          ))}
        </div>
      </div>
      {receiver !== null && (
        <div className="oc-result" role="status">
          {receiver === scene.receiver ? t.receiverRight : t.receiverWrong}
          {receiver !== scene.receiver && (
            <div>
              {t.correct} · {t.zone} {scene.receiver}
              {review && " · " + t.try}
            </div>
          )}
        </div>
      )}
      {!canReceiver && (
        <div className="rc-prompt">
          <strong>{t.aim}</strong>
          <div className="oc-choices">
            {targets.map((v) => (
              <button
                type="button"
                key={v}
                data-pass-target={v}
                aria-disabled={!canTarget}
                aria-pressed={target === v}
                data-result={target === v ? (v === "setter" ? "hit" : "miss") : undefined}
                onClick={() => canTarget && send({ target: v })}
              >
                {t[v]}
              </button>
            ))}
          </div>
        </div>
      )}
      {target && (
        <div className="oc-result" role="status">
          {target === "setter" ? t.targetRight : t.targetWrong}
          {review && target !== "setter" && <div>{t.try}</div>}
        </div>
      )}
      {canNext && (
        <button
          ref={next}
          data-advance
          type="button"
          className="oc-cta"
          onClick={() => advance("next")}
        >
          {queue.length === 1 ? t.end : t.next}
        </button>
      )}
      {receiver === null && <div className="oc-sub">{t.clue}</div>}
    </div>
  );
}
export function ReceiveCourt({ locale, preview = false }: { locale: Locale; preview?: boolean }) {
  const t = words[locale],
    [date, setDate] = useState(() => venue(Date.now()).date);
  return (
    <details
      id={preview ? undefined : "nt-receiveCourt"}
      className="nt-open-court nt-receive-court"
      data-testid="receive-court"
      onToggle={(e) => {
        if (e.currentTarget.open) setDate(venue(Date.now()).date);
      }}
    >
      <summary>
        <span className="oc-badge">
          <Volleyball aria-hidden size={25} />
        </span>
        <span>
          <small>{t.tag}</small>
          <strong>{t.title}</strong>
        </span>
        <ChevronDown aria-hidden />
      </summary>
      <div className="oc-body">
        <div className="oc-intro">{t.intro}</div>
        <RoundView key={date} {...{ date, locale }} />
        <div className="oc-sub">{t.privacy}</div>
      </div>
    </details>
  );
}

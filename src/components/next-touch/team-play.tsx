import { useState, useEffect } from "react";
import { ChevronDown, Volleyball } from "lucide-react";
import {
  positions,
  backMiddle,
  ROLES,
  isFront,
  zoneOf,
  type Rotation,
} from "@/lib/next-touch/tactics-model";
import type { Locale } from "@/lib/next-touch/locales";
const labels = {
  he: {
    title: "שלוש נגיעות",
    steps: ["קבלה", "מסירה", "התקפה"],
    pass: "הליברו מקבל. בזמן שהכדור עולה למוסר, שחקני הכנף נפתחים לגישה.",
    set: "המוסר מרים לקצה. עקבו אחרי הקבלן הקדמי שמתקרב לרשת.",
    read: "הפס הכתום מסמן את החסימה. איזה נתיב פתוח?",
    line: "קו",
    cross: "אלכסון",
    block: "חסום בתרגיל",
    hit: "הכדור עבר לצד הפנוי. עכשיו מתכוננים לכיסוי.",
    miss: "הכדור פגש את החסימה. נסו לעבור מהצד השני שלה.",
    start: "הפעלת המהלך",
    pause: "עצירה",
    again: "החלפת חסימה",
    retry: "ניסיון נוסף",
    hint: "דוגמה בקבלה לפי הסבב שנבחר. אפשר לעבור בין הנגיעות בלחיצה.",
    path: "מסלול הכדור",
  },
  en: {
    title: "Three touches",
    steps: ["Pass", "Set", "Attack"],
    pass: "The libero passes. As the ball rises to the setter, the wings move out for their approach.",
    set: "The setter sends the ball to the pin. Follow the front-row outside hitter toward the net.",
    read: "The orange bar marks the block. Which lane is open?",
    line: "Line",
    cross: "Cross-court",
    block: "Blocked in this drill",
    hit: "You found the open lane. Get ready to cover.",
    miss: "The ball hit the block. Try the other side of it.",
    start: "Run play",
    pause: "Stop play",
    again: "Switch block",
    retry: "Try again",
    hint: "A serve-receive example for this rotation. Tap any touch to review it.",
    path: "Ball path",
  },
  ru: {
    title: "Три касания",
    steps: ["Приём", "Передача", "Атака"],
    pass: "Либеро принимает мяч. Пока он летит к связующему, крайние нападающие отходят на разбег.",
    set: "Связующий отдаёт пас на край. Следите за выходом доигровщика передней линии к сетке.",
    read: "Оранжевая полоска обозначает блок. Куда бить?",
    line: "По линии",
    cross: "По диагонали",
    block: "Блок закрывает",
    hit: "Мяч прошёл мимо блока. Готовимся к страховке.",
    miss: "Мяч попал в блок. Попробуйте обойти его с другой стороны.",
    start: "Розыгрыш",
    pause: "Остановить",
    again: "Сменить блок",
    retry: "Ещё раз",
    hint: "Пример приёма в выбранной расстановке. Нажмите на этап, чтобы повторить его.",
    path: "Путь мяча",
  },
};
type Shot = "line" | "cross";
export function TeamPlay({
  rotation,
  locale,
  reduced,
  stopBoard,
}: {
  rotation: Rotation;
  locale: Locale;
  reduced: boolean;
  stopBoard: () => void;
}) {
  const t = labels[locale];
  const [open, expand] = useState(false);
  const [step, seek] = useState(0);
  const [running, run] = useState(false);
  const [shot, choose] = useState<Shot | null>(null);
  const [block, change] = useState<Shot>("line");
  useEffect(() => {
    if (!running || reduced || step >= 2 || !open) return;
    const timer = setTimeout(() => {
      seek(step + 1);
      if (step === 1) run(false);
    }, 1900);
    return () => clearTimeout(timer);
  }, [running, reduced, step, open]);
  useEffect(() => {
    if (reduced) run(false);
  }, [reduced]);
  const middle = backMiddle(rotation);
  const outside = isFront(zoneOf(rotation, "OH1")) ? "OH1" : "OH2";
  const receive = positions(rotation, "receive", "reception");
  const transition = positions(rotation, "receive", "transition");
  const side = transition[outside].x < 0.5 ? 1 : -1;
  const x = (n: number) => 10 + 100 * n,
    y = (n: number) => 47 + 100 * n;
  const wing = side === 1 ? 22 : 98;
  const blockedX = wing + (block === "line" ? 0 : side * 18);
  const contact = [
    { x: x(receive[middle].x), y: y(receive[middle].y) },
    { x: x(receive.S.x), y: y(receive.S.y) },
    { x: wing, y: 56 },
  ];
  const ball = contact[step]!;
  const from = contact[step - 1] ?? { x: 60, y: 6 };
  const destination =
    shot === block ? { x: blockedX, y: 44 } : { x: shot === "line" ? wing : 120 - wing, y: 6 };
  const end = shot ? destination : ball,
    origin = shot ? ball : from;
  const action = (n: number) => {
    run(false);
    choose(null);
    seek(n);
  };
  const btn =
    "min-h-11 min-w-0 rounded-xl px-2 py-2 font-semibold text-sm break-words bg-white/10 focus-visible:outline-2 focus-visible:outline-yellow-300";
  return (
    <details
      className="rounded-2xl bg-[#102343] text-white"
      onToggle={(e) => {
        const visible = e.currentTarget.open;
        expand(visible);
        if (visible) stopBoard();
        else action(0);
      }}
    >
      <summary className="flex cursor-pointer items-center gap-3 p-4 font-bold">
        <Volleyball className="text-[#baff43]" aria-hidden />
        {t.title}
        <bdi className="text-cyan-200">R{rotation}</bdi>
        <ChevronDown className="ms-auto" aria-hidden />
      </summary>
      {open && (
        <div className="grid gap-3 px-3 pb-4" data-team-play="">
          <p className="text-sm text-slate-200">{t.hint}</p>
          <div className="grid grid-cols-3 gap-1">
            {t.steps.map((name, i) => (
              <button
                key={i}
                type="button"
                className={btn + " aria-pressed:bg-[#baff43] aria-pressed:text-slate-950"}
                aria-pressed={step === i}
                onClick={() => action(i)}
              >
                {i + 1} · {name}
              </button>
            ))}
          </div>
          <svg
            role="img"
            aria-label={
              t.path +
              " · " +
              ["L", "S", outside][step] +
              (step === 2 ? " · " + t.block + " " + t[block] : "")
            }
            viewBox="0 0 120 154"
            style={{direction:"ltr"}}
            className="mx-auto block max-h-[48vh] w-full"
          >
            <rect
              x="10"
              y="2"
              width="100"
              height="145"
              fill="#11697a"
              stroke="#9ad5de"
              strokeWidth=".6"
            />
            <rect x="10" y="2" width="100" height="45" fill="#17385a" />
            <path d="M10 80H110 M10 14H110" stroke="#a9d8eb" strokeWidth=".5" />
            <path d="M7 47H113" stroke="white" strokeWidth="1.5" />
            {step === 2 && (
              <rect
                data-block={block}
                x={blockedX - 5}
                y="42"
                width="10"
                height="4"
                rx="1"
                fill="#ff9238"
              />
            )}
            <line
              x1={origin.x}
              y1={origin.y}
              x2={end.x}
              y2={end.y}
              stroke="#ffdf57"
              strokeDasharray="2 1.6"
              strokeWidth="1.2"
            />
            {ROLES.map((role) => {
              const pos = (step === 0 ? receive : transition)[role];
              const attacking = role === outside && step === 2;
              const id = role === middle ? "L" : role;
              const active = role === [middle, "S", outside][step];
              return (
                <g
                  key={role}
                  data-player={id}
                  style={{
                    transform:
                      "translate(" +
                      (attacking ? wing : x(pos.x)) +
                      "px," +
                      (attacking ? 56 : y(pos.y)) +
                      "px)",
                    transition: reduced ? "none" : "transform 650ms ease-in-out",
                  }}
                >
                  <circle
                    r="6.1"
                    fill={active ? "#baff43" : "#102343"}
                    stroke="white"
                    strokeWidth=".5"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="4.4"
                    fontWeight="800"
                    fill={active ? "#102343" : "white"}
                  >
                    {id}
                  </text>
                </g>
              );
            })}
            <circle
              r="2.7"
              fill="#ffdf57"
              stroke="#14203b"
              strokeWidth=".6"
              style={{
                transform:
                  "translate(" +
                  (end.x + (shot ? 0 : 5)) +
                  "px," +
                  (end.y - (shot ? 0 : 4)) +
                  "px)",
                transition: reduced ? "none" : "transform 700ms ease-in-out",
              }}
            />
          </svg>
          <div aria-live="polite" className="text-sm leading-relaxed">
            <bdi className="font-bold text-[#baff43]">L → S → {outside}</bdi> ·{" "}
            {shot
              ? shot === block
                ? t.miss
                : t.hit
              : step === 0
                ? t.pass
                : step === 1
                  ? t.set
                  : t.read}
            {step === 2 && (
              <span className="sr-only">
                {t.block} {t[block]}
              </span>
            )}
          </div>
          {step < 2 && !reduced && (
            <button
              type="button"
              className={btn}
              onClick={() => {
                stopBoard();
                run(!running);
              }}
            >
              {running ? t.pause : t.start}
            </button>
          )}
          {step === 2 &&
            (!shot ? (
              <div className="grid grid-cols-2 gap-2">
                {(["line", "cross"] as const).map((s) => (
                  <button
                    type="button"
                    className={btn}
                    key={s}
                    data-shot={s}
                    onClick={() => choose(s)}
                  >
                    {t[s]}
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                className={btn}
                onClick={() => {
                  if (shot !== block) {
                    change(block === "line" ? "cross" : "line");
                    action(0);
                  } else action(2);
                }}
              >
                {shot === block ? t.retry : t.again}
              </button>
            ))}
        </div>
      )}
    </details>
  );
}

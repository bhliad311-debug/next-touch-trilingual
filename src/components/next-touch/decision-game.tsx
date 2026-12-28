import { Levels, SkillMap } from "./decision-levels";
import { challenge, type Difficulty } from "@/lib/next-touch/decision-levels";
import { ExampleCard } from "./feature-examples";
import { useEffect, useState, useRef } from "react";
import {
  Check,
  ChevronDown,
  Medal,
  RotateCcw,
  RotateCw,
  Hand,
  Trophy,
  Volleyball,
  X,
  Sparkles,
  Users,
  Target,
  CalendarCheck,
} from "lucide-react";
import { courtZones, practiceDay } from "@/lib/next-touch/court-round";
import {
  decisionScenes,
  decide,
  initialRound,
  missionAwards,
} from "@/lib/next-touch/decision-game";
import { useLocale } from "./locale-provider";

const copy = {
  he: {
    title: "חמש החלטות על המגרש",
    blurb: "אתגר יומי · בוחרים אזור ומקבלים הסבר",
    stages: ["קבלה", "נגיעה שנייה", "התקפה", "הגנה", "סיבוב"],
    net: "רשת",
    zone: "אזור",
    board: "הצד שלנו במגרש. בוחרים אזור אחד",
    marks: { setter: "מוסר", backup: "גיבוי", first: "קבלה", hitter: "מול התוקף", start: "מוצא" },
    yes: "בדיוק!",
    no: "התשובה בתרגיל",
    next: "למהלך הבא",
    result: "לסיכום",
    retry: "תרגול הטעויות",
    again: "סיבוב חוזר",
    perfect: "חמש מחמש!",
    corrected: "כל הטעויות תוקנו!",
    end: "סיכום האתגר",
    score: "בניסיון הראשון",
    left: "כדאי לנסות שוב",
    note: "התרגול מתחלף בכל יום. התוצאה נשארת במסך הזה בלבד.",
    medals: "ההישגים שלי השבוע",
    tips: ["יעד אישי", "אישי וקבוצתי", "שבועיים ברצף"],
    hint: [
      "סימון המשימה האישית",
      "סימון שתי המשימות השבוע",
      "סימון המשימה האישית השבוע ובשבוע הקודם",
    ],
    earned: "הושג",
    waiting: "עוד לא הושג",
  },
  en: {
    title: "Five court decisions",
    blurb: "Daily challenge · Pick a zone and see why",
    stages: ["Receive", "Second touch", "Attack", "Defence", "Rotation"],
    net: "Net",
    zone: "Zone",
    board: "Our side of the court. Pick one zone",
    marks: {
      setter: "Setter",
      backup: "Backup",
      first: "Pass",
      hitter: "Facing hitter",
      start: "Start",
    },
    yes: "Exactly!",
    no: "Target zone",
    next: "Next play",
    result: "See results",
    retry: "Retry mistakes",
    again: "Play again",
    perfect: "Five for five!",
    corrected: "All mistakes fixed!",
    end: "Round complete",
    score: "First attempt",
    left: "Try these again",
    note: "New challenge every day. Your score stays on this screen only.",
    medals: "My weekly badges",
    tips: ["Personal goal", "Both missions", "Two in a row"],
    hint: [
      "Mark your personal mission",
      "Mark both missions this week",
      "Mark your personal mission this week and last week",
    ],
    earned: "Earned",
    waiting: "Not yet earned",
  },
  ru: {
    title: "Пять решений на площадке",
    blurb: "Задание дня · Выберите зону и узнайте почему",
    stages: ["Приём", "Второе касание", "Атака", "Защита", "Переход"],
    net: "Сетка",
    zone: "Зона",
    board: "Наша половина площадки. Выберите одну зону",
    marks: {
      setter: "Связка",
      backup: "Подмена",
      first: "Приём",
      hitter: "Напротив атаки",
      start: "Старт",
    },
    yes: "Верно!",
    no: "Верный ответ",
    next: "Дальше",
    result: "Итоги",
    retry: "Разобрать ошибки",
    again: "Ещё раз",
    perfect: "Пять из пяти!",
    corrected: "Все ошибки исправлены!",
    end: "Итоги раунда",
    score: "С первой попытки",
    left: "Стоит повторить",
    note: "Каждый день новое задание. Результат виден только на этом экране.",
    medals: "Мои награды за неделю",
    tips: ["Своя цель", "Оба задания", "Две недели подряд"],
    hint: [
      "Отметить личное задание",
      "Отметить оба задания на этой неделе",
      "Отметить личное задание на прошлой и этой неделе",
    ],
    earned: "Получено",
    waiting: "Пока не получено",
  },
} as const;
const today = () => practiceDay(Date.now());
export function usePracticeDay() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const check = () => setDay(today());
    const timer = window.setInterval(check, 60000);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  return day;
}

export function ServePreview({day}:{day:number}) {
  const {locale}=useLocale()
  const seam=decisionScenes(day,locale)[0]?.seamAfter
  if(seam!==5 && seam!==6)return null
  const x=seam===5?36:68
  return <svg data-testid="serve-preview" aria-hidden viewBox="0 0 104 78" width="86" height="66" className="shrink-0" direction="ltr">
    <rect x="4" y="5" width="96" height="68" rx="4" fill="currentColor" fillOpacity=".1" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M4 30H100 M36 5V73 M68 5V73" stroke="currentColor" opacity=".4"/>
    {courtZones.map((z,i)=><text key={z} x={20+i%3*32} y={i<3?22:57} textAnchor="middle" fontSize="13" fontWeight="bold" fill="currentColor">{z}</text>)}
    <path d={'M'+(104-x)+' 2Q'+x+' 16 '+x+' 50'} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3"/>
    <circle cx={x} cy="52" r="8" fill="currentColor" fillOpacity=".35"/>
    <circle cx={x} cy="52" r="5" fill="currentColor"/>
  </svg>
}

export function DecisionGame() {
  const {locale}=useLocale()
  const day=usePracticeDay()
  const w = copy[locale];
  return (
    <details
      id="nt-decisions"
      data-testid="decisions"
      className="group my-3 min-w-0 overflow-hidden rounded-3xl border bg-card"
    >
      <summary className="flex min-h-20 cursor-pointer list-none items-center gap-3 bg-gradient-to-r from-primary to-primary/90 text-primary-foreground p-4 marker:hidden group-open:mb-4">
        <ServePreview day={day}/>
        <span className="min-w-0 grow">
          <b className="block text-lg leading-tight">{w.title}</b>
          <span className="text-sm opacity-95">{w.blurb}</span>
        </span>
        <ChevronDown aria-hidden className="shrink-0 group-open:rotate-180" />
      </summary>
      <Play key={day} day={day} />
    </details>
  );
}
function Play({ day }: { day: number }) {
  const { locale } = useLocale();
  const w = copy[locale];
  const [s, set] = useState(initialRound);
  const focus = useRef<HTMLHeadingElement>(null);
  const [mode, setMode] = useState<Difficulty>("standard");
  const scenes = challenge(day, locale, mode);
  const index = s.queue[s.cursor]!;
  const scene = scenes[index]!;
  const answered = s.pick !== null;
  const right = s.pick === scene.answer;
  function advance(action: "again" | "next" | "retry") {
    set((prev) => (action === "again" ? initialRound() : decide(prev, action, scenes)));
    requestAnimationFrame(() => focus.current?.focus());
  }
  const primary =
    "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 font-bold text-primary-foreground";
  return (
    <div className="mx-auto grid max-w-md gap-3 px-4 pb-4">
      <Levels mode={mode} index={index} hint={!answered && !s.finished}
        change={m => { if (m !== mode) { setMode(m); set(initialRound()); } }} />
      {s.finished ? (
        <div className="grid gap-3 text-center">
          <Trophy size={38} className="mx-auto text-primary" aria-hidden />
          <h3 className="text-xl font-bold" ref={focus} tabIndex={-1}>
            {s.firstScore === 5 ? w.perfect : s.misses.length ? w.end : w.corrected}
          </h3>
          <p className="text-sm">
            {w.score}
            <bdi data-testid="first-score" dir="ltr" className="block text-4xl font-bold">
              {s.firstScore} / 5
            </bdi>
          </p>
          <SkillMap round={s} stages={w.stages} mode={mode} />
          {s.misses.length > 0 && (
            <>
              <p>
                {w.left} · {s.misses.map((i) => w.stages[i]).join(" · ")}
              </p>
              <button
                type="button"
                className={primary}
                data-testid="mistakes"
                onClick={() => advance("retry")}
              >
                <RotateCcw size={18} aria-hidden />
                {w.retry}
              </button>
            </>
          )}
          <button
            type="button"
            data-testid="play-again"
            className={s.misses.length ? "min-h-11 font-bold underline" : primary}
            onClick={() => advance("again")}
          >
            {w.again}
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 font-bold text-primary">
            <span>{w.stages[index]}</span>
            <bdi dir="ltr">
              {s.cursor + 1} / {s.queue.length}
            </bdi>
          </div>
          <div className="flex gap-1.5" aria-hidden>
            {s.queue.map((n, i) => (
              <span
                key={n}
                className={
                  "h-1.5 flex-1 rounded-full " +
                  (i <= s.cursor ? "bg-primary" : "bg-muted-foreground/25")
                }
              />
            ))}
          </div>
          <h3 className="font-semibold leading-snug" tabIndex={-1} ref={focus}>
            {scene.question}
          </h3>
          <div
            dir="ltr"
            role="group"
            aria-label={w.board}
            className="rounded-xl bg-primary/10 px-2 pb-2"
          >
            <div className="flex items-center gap-3 py-1 text-xs font-bold">
              <span className="h-px grow bg-foreground/60" />
              {w.net}
              <span className="h-px grow bg-foreground/60" />
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-b-lg border-2 border-t-4 border-foreground/75 p-1">
              {courtZones.map((zone) => {
                const mark = scene.marks[zone],
                  correct = answered && zone === scene.answer,
                  wrong = s.pick === zone && !correct;
                return (
                  <button
                    key={zone}
                    type="button"
                    disabled={answered}
                    data-choice={zone}
                    aria-label={[
                      w.zone,
                      zone,
                      mark && w.marks[mark],
                      scene.blocked.includes(zone) &&
                        { he: "חסימה", en: "Blocked", ru: "Блок" }[locale],
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => set((prev) => decide(prev, zone, scenes))}
                    className={
                      "relative flex min-h-20 min-w-0 flex-col items-center justify-center rounded-lg border-2 px-1 py-2 font-bold disabled:opacity-100 enabled:hover:border-primary focus-visible:outline-2 " +
                      (correct
                        ? "border-primary bg-primary text-primary-foreground"
                        : wrong
                          ? "border-destructive bg-destructive/10"
                          : "border-transparent bg-card text-card-foreground")
                    }
                  >
                    {scene.blocked.includes(zone) && (
                      <span
                        aria-hidden
                        className="absolute top-0 h-1.5 w-3/4 rounded-b bg-foreground"
                      />
                    )}
                    {scene.seamAfter === zone && (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute -right-1 z-10 translate-x-1/2 rounded-full bg-primary p-1 text-primary-foreground ring-2 ring-card"
                      >
                        <Volleyball size={17} />
                      </span>
                    )}
                    {scene.blocked.includes(zone) && (
                      <span aria-hidden className="flex gap-0.5 text-current">
                        <Hand size={16} />
                        <Hand size={16} className="-scale-x-100" />
                      </span>
                    )}
                    {mark === "start" && <RotateCw aria-hidden size={17} />}
                    {(mark === "first" || mark === "hitter") && (
                      <Volleyball aria-hidden size={17} />
                    )}
                    <span className="flex items-center gap-1 text-2xl">
                      {zone}
                      {correct ? (
                        <Check size={18} aria-hidden />
                      ) : wrong ? (
                        <X size={18} aria-hidden />
                      ) : null}
                    </span>
                    {mark && (
                      <span
                        dir="auto"
                        className="max-w-full text-xs leading-tight [overflow-wrap:anywhere]"
                      >
                        {w.marks[mark]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div aria-live="polite">
            {answered && (
              <p className="rounded-2xl border bg-card p-3 text-sm">
                <strong className="block text-base">
                  {right ? w.yes : w.no} · {w.zone} {scene.answer}
                </strong>
                {scene.why}
              </p>
            )}
          </div>
          {answered && (
            <button
              type="button"
              data-testid="decision-next"
              className={primary}
              onClick={() => advance("next")}
            >
              {s.cursor + 1 === s.queue.length ? w.result : w.next}
            </button>
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">{w.note}</p>
    </div>
  );
}

export function MissionAwards({ own }: { own: Parameters<typeof missionAwards>[0] }) {
  const { locale } = useLocale(),
    w = copy[locale];
  const { solo, pair, repeat } = missionAwards(own);
  const earned = [solo, pair, repeat];
  return (
    <details
      id="nt-missionAwards"
      data-testid="mission-awards"
      className="rounded-2xl border bg-card p-3"
    >
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
        <Medal className="shrink-0 text-primary" aria-hidden />
        <span className="grow">{w.medals}</span>
        <bdi aria-live="polite" dir="ltr" data-testid="award-count">
          {earned.filter(Boolean).length} / 3
        </bdi>
        <ChevronDown size={16} className="shrink-0" aria-hidden />
      </summary>
      <ul className="grid gap-3 pt-3">
        {[Target, Users, CalendarCheck].map((Icon, i) => (
          <li key={i} className="flex items-center gap-3">
            <span
              className={
                "grid size-10 shrink-0 place-items-center rounded-full " +
                (earned[i]
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground")
              }
            >
              <Icon size={20} aria-hidden />
            </span>
            <div className="grow">
              <strong className="block">{w.tips[i]}</strong>
              <p className="text-sm text-muted-foreground">{w.hint[i]}</p>
            </div>
            {earned[i] ? (
              <Sparkles className="shrink-0 text-primary" aria-label={w.earned} />
            ) : (
              <span className="sr-only">{w.waiting}</span>
            )}
          </li>
        ))}
      </ul>
      {!earned.some(Boolean) && <div className="mt-3"><ExampleCard id="missionAwards" compact /></div>}
    </details>
  );
}

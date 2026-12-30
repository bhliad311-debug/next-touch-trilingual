import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronDown, RotateCw, X } from "lucide-react";
import { useLocale } from "./locale-provider";
import { TACTICS_UI } from "@/lib/next-touch/tactics-locales";
import { courtRound, positionsFor, practiceDay } from "@/lib/next-touch/court-round";
import { slots, type Zone } from "@/lib/next-touch/tactics-model";

const words = {
  he: {
    title: "מי מגיש עכשיו?",
    intro: "אתגר יומי · שלוש החלטות על המגרש",
    net: "רשת",
    zone: "אזור",
    start: "סדר העמידה לפני המהלך",
    right: "בול!",
    miss: "כמעט!",
    next: "לשאלה הבאה",
    result: "לתוצאה",
    again: "סיבוב נוסף",
    board: "ללוח הטקטי",
    score: "תשובות נכונות בסיבוב הזה",
    progress: "שאלה",
    hint: "בוחרים אזור במגרש",
    move: "קיבלנו את ההגשה וזכינו בנקודה. לאיזה אזור יעבור השחקן המסומן בסיבוב?",
    keep: "הגשנו וזכינו בנקודה. מי יגיש שוב?",
    gain: "זכינו בנקודה בקבלה. באיזה אזור עומד המגיש הבא לפני הסיבוב?",
    libero: "אנחנו בקבלה. בשיטה שלנו הליברו מחליף את שחקן האמצע האחורי. באיזה אזור הוא נמצא?",
    why: {
      move: "כשעוברת אלינו ההגשה, כל השישייה מסתובבת מקום אחד עם כיוון השעון.",
      keep: "ההגשה נשארת אצלנו. אין סיבוב, ואותו שחקן ממשיך להגיש מאחורי קו הסיום.",
      gain: "בסיבוב עוברים מאזור 2 לאזור 1 ומשם יוצאים להגיש.",
      libero: "השורה הקרובה אלינו היא הקו האחורי. מחפשים בה את תפקיד האמצע המסומן באותיות MB.",
    },
  },
  en: {
    title: "Who serves next?",
    intro: "Daily challenge · Three court decisions",
    net: "Net",
    zone: "Zone",
    start: "Rotation before the play",
    right: "Exactly!",
    miss: "Almost!",
    next: "Next question",
    result: "See score",
    again: "Play again",
    board: "Open the tactics board",
    score: "Correct answers this round",
    progress: "Question",
    hint: "Pick a zone on the court",
    move: "We won the rally on receive. Which zone does the highlighted player rotate to?",
    keep: "We served and won the rally. Who serves again?",
    gain: "We won the rally on receive. Where is our next server standing before we rotate?",
    libero: "On receive our libero replaces the back-row middle. Which zone is that middle in?",
    why: {
      move: "When we win the serve, everyone rotates one position clockwise.",
      keep: "We keep the serve. Nobody rotates and the same player serves again from behind the end line.",
      gain: "The player in zone 2 rotates to zone 1 and goes back to serve.",
      libero: "The row nearest you is the back row. Look for the middle marked MB in that row.",
    },
  },
  ru: {
    title: "Кто подаёт дальше?",
    intro: "Задание дня · Три решения на площадке",
    net: "Сетка",
    zone: "Зона",
    start: "Расстановка до розыгрыша",
    right: "Верно!",
    miss: "Почти!",
    next: "Следующий вопрос",
    result: "Узнать результат",
    again: "Ещё раунд",
    board: "К тактической доске",
    score: "Верных ответов за раунд",
    progress: "Вопрос",
    hint: "Выберите зону на площадке",
    move: "Мы выиграли розыгрыш на приёме. В какую зону перейдёт выделенный игрок?",
    keep: "Мы выиграли на своей подаче. Кто снова подаёт?",
    gain: "Мы выиграли на приёме. Где до перехода стоит игрок, который будет подавать?",
    libero:
      "На приёме у нас либеро заменяет центрального на задней линии. В какой зоне сейчас этот центральный?",
    why: {
      move: "Получив право подачи, все игроки смещаются на одну позицию по часовой стрелке.",
      keep: "Подача остаётся у нас. Перехода нет, тот же игрок подаёт из-за лицевой линии.",
      gain: "Игрок из зоны 2 переходит в зону 1 и выходит на подачу.",
      libero: "Ближний к вам ряд — задняя линия. Найдите там центрального с буквами MB.",
    },
  },
} as const;

export function CourtChallenge({ launcher }: { launcher?: Ref<() => void> }) {
  const { locale } = useLocale();
  const w = words[locale];
  const names = TACTICS_UI[locale].roles;
  const [seed, setSeed] = useState(() => practiceDay(Date.now()));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Zone[]>([]);
  const [open, setOpen] = useState(false);
  const focus = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useImperativeHandle(
    launcher,
    () => () => {
      setOpen(true);
      requestAnimationFrame(() => {
        const node = trigger.current;
        if (!node) return;
        node.focus({ preventScroll: true });
        node.scrollIntoView({ block: "start" });
      });
    },
    [],
  );
  const questions = courtRound(seed);
  const q = questions[index];
  const chosen = answers[index];
  const score = questions.filter((item, i) => answers[i] === item.answer).length;
  function advance() {
    if (q) {
      setIndex(index + 1);
    } else {
      setSeed(seed + 1);
      setAnswers([]);
      setIndex(0);
    }
    requestAnimationFrame(() => focus.current?.focus());
  }
  return (
    <section
      className="sheet mt-4 min-w-0 bg-linear-to-br from-primary/15 via-card to-card"
      id="nt-dailyRound"
      data-testid="court-challenge"
    >
      <button
        ref={trigger}
        className="scroll-mt-24 flex w-full min-h-14 items-center gap-3 text-start"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <RotateCw aria-hidden />
        </span>
        <span className="min-w-0 grow">
          <b className="block text-xl">{w.title}</b>
          <span className="text-sm text-muted-foreground">{w.intro}</span>
        </span>
        <ChevronDown aria-hidden className={open ? "rotate-180 shrink-0" : "shrink-0"} />
      </button>
      {open && (
        <div className="mx-auto mt-4 grid max-w-md gap-3">
          {q ? (
            <>
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>
                  {w.progress} <bdi dir="ltr">{index + 1} / 3</bdi>
                </span>
                <bdi dir="ltr">R{q.rotation}</bdi>
              </div>
              <h3 tabIndex={-1} ref={focus} className="text-lg font-bold">
                {w[q.kind]}
              </h3>
              {q.kind === "move" && (
                <p className="font-semibold">
                  <bdi dir="ltr">{q.role}</bdi> · {names[q.role]} · {w.zone} {q.start}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                {w.start} · {w.hint}
              </p>
              <div className="text-center text-xs font-bold">{w.net}</div>
              <div
                role="group"
                aria-label={w.hint}
                dir="ltr"
                className="grid grid-cols-3 gap-1 border-t-4 border-foreground bg-secondary p-1"
              >
                {positionsFor(q.rotation).map(({ zone, role }) => {
                  const correct = chosen && zone === q.answer;
                  const wrong = chosen === zone && !correct;
                  const source = !chosen && q.kind === "move" && q.start === zone;
                  return (
                    <button
                      type="button"
                      key={zone}
                      data-zone={zone}
                      disabled={!!chosen}
                      onClick={() =>
                        setAnswers((prev) => (prev.length === index ? [...prev, zone] : prev))
                      }
                      className={
                        "grid min-h-20 min-w-0 content-center justify-items-center gap-1 rounded-lg border-2 p-1 disabled:opacity-100 focus-visible:outline-2 " +
                        (correct || source
                          ? "border-primary bg-primary text-primary-foreground"
                          : wrong
                            ? "border-destructive bg-background text-foreground"
                            : "border-transparent bg-card text-card-foreground")
                      }
                    >
                      <span className="inline-flex items-center gap-1 text-lg font-bold">
                        {zone}
                        {correct ? (
                          <Check size={18} aria-hidden />
                        ) : wrong ? (
                          <X size={18} aria-hidden />
                        ) : null}
                      </span>
                      <span dir="auto" className="text-xs font-semibold break-words">
                        {q.kind === "move" ? (
                          role
                        ) : (
                          <>
                            {names[role]}
                            {q.kind === "libero" && (
                              <bdi className="block" dir="ltr">
                                {role}
                              </bdi>
                            )}
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div aria-live="polite">
                {chosen && (
                  <p className="leading-relaxed">
                    <strong>
                      {chosen === q.answer ? w.right : w.miss} {w.zone} {q.answer}
                      {q.kind !== "move" && <> · {names[slots(q.rotation)[q.answer]]}</>}
                    </strong>
                    <br />
                    {w.why[q.kind]}
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <h3 tabIndex={-1} ref={focus} className="text-center text-lg font-semibold">
                {w.score}
              </h3>
              <bdi className="text-center text-4xl font-bold" dir="ltr">
                {score} / 3
              </bdi>
            </>
          )}
          {(!q || chosen) && (
            <button
              className="min-h-12 rounded-xl bg-primary px-4 font-bold text-primary-foreground"
              type="button"
              onClick={advance}
            >
              {!q ? w.again : index === 2 ? w.result : w.next}
            </button>
          )}
          <Link
            to="/training"
            search={{ mode: "tactics" }}
            className="flex min-h-11 items-center justify-center font-semibold underline underline-offset-4"
          >
            {w.board}
          </Link>
        </div>
      )}
    </section>
  );
}

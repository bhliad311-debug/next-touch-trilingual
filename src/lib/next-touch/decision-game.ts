import type { Zone } from "./tactics-model";
import { courtZones } from "./court-round";

export const stages = ["receive", "set", "attack", "defence", "rotate"] as const;
export type Stage = (typeof stages)[number];
export type Scene = {
  stage: Stage;
  answer: Zone;
  // Zone numbers are physical positions on our side, facing the net.
  marks: Partial<Record<Zone, "setter" | "backup" | "first" | "start" | "hitter">>;
  blocked: Zone[];
  seamAfter?: Zone;
  question: string;
  why: string;
};
type Lang = "he" | "en" | "ru";
const wings = [4, 2] as const;
const rear = [5, 6, 1] as const;
const front = [4, 3, 2] as const;
const clockwise: Record<Zone, Zone> = { 1: 6, 6: 5, 5: 4, 4: 3, 3: 2, 2: 1 };

// Five independent, fictional team situations, separate from graded lessons and matches.
export function decisionScenes(day: number, locale: Lang): Scene[] {
  const t = (he: string, en: string, ru: string) => ({ he, en, ru })[locale];
  const k = Math.floor(day / 4);
  const seam = (day % 2) as 0 | 1;
  const a = rear[seam],
    b = rear[seam + 1]!;
  const outside = day % 4 >= 2;
  const receiver = outside ? (seam === 0 ? a : b) : 6;
  const setter = ([2, 3, 1] as const)[(day + k) % 3]!;
  const reserve = setter === 3 ? 2 : 3;
  const needsBackup = (day + k) % 2 === 0;
  const first = needsBackup ? setter : rear[(day + 1) % 2]!;
  const open = front[(day + Math.floor(day / 7)) % 3]!;
  const from = wings[(day + Math.floor(day / 2)) % 2]!;
  const line = day % 2 === 1;
  const deep = (from === 4) === line ? 5 : 1;
  const start = courtZones[(day + Math.floor(day / 24)) % 6]!;
  const rotated = clockwise[start];
  const direction = line ? t("קו", "line", "по линии") : t("אלכסון", "cross-court", "по диагонали");
  return [
    {
      stage: "receive",
      seamAfter: a,
      answer: receiver,
      marks: {},
      blocked: [],
      question: t(
        `ההגשה נופלת בין אזורים ${a} ו־${b}. סיכמנו שהכדור הזה שייך ל${outside ? "מקבל שבקצה" : "מקבל שבאמצע"}. מי קורא ״שלי״?`,
        `A serve lands between zones ${a} and ${b}. Our ${outside ? "outside" : "middle"} passer owns that seam today. Who calls “mine”?`,
        `Подача между зонами ${a} и ${b}. Договорились, что в этом стыке играет ${outside ? "крайний" : "средний"} принимающий. Кто кричит «я»?`,
      ),
      why: t(
        `מאחור עומדים באזור 5 משמאל, 6 באמצע ו־1 מימין. לפי התיאום שלנו, הקריאה מגיעה מאזור ${receiver}.`,
        `The back row runs 5, 6, 1 from left to right. Our agreement gives this ball to zone ${receiver}.`,
        `Задняя линия слева направо — 5, 6, 1. По нашей договорённости этот мяч берёт игрок зоны ${receiver}.`,
      ),
    },
    {
      stage: "set",
      answer: needsBackup ? reserve : setter,
      marks: { [setter]: "setter", [reserve]: "backup", [first]: "first" },
      blocked: [],
      question: t(
        `את הכדור השני מוסרים מאזור ${setter}. אם משם הגיעה הנגיעה הראשונה, אזור ${reserve} מחליף. הכדור התקבל באזור ${first}. מי מוסר עכשיו?`,
        `Zone ${setter} sets unless they took first contact. Zone ${reserve} is the backup. Zone ${first} passed. Who sets now?`,
        `Связующий в зоне ${setter}. Если он принял мяч, его заменяет игрок зоны ${reserve}. Приём из зоны ${first}. Кто даёт передачу?`,
      ),
      why: needsBackup
        ? t(
            "המוסר כבר קיבל את הכדור. לפי התיאום שלנו, המחליף נכנס למסירה השנייה.",
            "The setter already passed the ball. The designated backup takes the second touch.",
            "Связующий уже принял мяч. Вторую передачу выполняет его напарник.",
          )
        : t(
            "המוסר פנוי לקבל את הנגיעה השנייה. הפעם אין צורך בחילוף תפקידים.",
            "The setter is available for the second touch. No switch is needed.",
            "Связующий свободен для второго касания. Меняться не нужно.",
          ),
    },
    {
      stage: "attack",
      answer: open,
      marks: {},
      blocked: front.filter((z) => z !== open),
      question: t(
        "שלושה תוקפים מוכנים ליד הרשת. הפסים מסמנים את חסימת היריבה. למי אפשר למסור מול רשת פנויה?",
        "All three front-row hitters are ready. Bars mark opposing blockers. Who has a clear net?",
        "Три нападающих готовы у сетки. Полосы обозначают блок соперника. Перед кем свободная сетка?",
      ),
      why: t(
        `מול אזור ${open} אין חוסם כרגע. מסירה בזמן מנצלת את הפער לפני שהחסימה נסגרת.`,
        `No blocker faces zone ${open} yet. A timely set uses the gap before it closes.`,
        `Напротив зоны ${open} пока нет блока. Своевременная передача использует этот просвет.`,
      ),
    },
    {
      stage: "defence",
      answer: deep,
      marks: { [from]: "hitter" },
      blocked: [],
      question: t(
        `התוקף שמול אזור ${from} מנחית לעומק ב${direction}. באיזו פינה אחורית שלנו הכדור ינחת?`,
        `An opponent facing our zone ${from} hits deep ${line ? "down the line" : direction}. Which of our back corners is the target?`,
        `Соперник напротив нашей зоны ${from} бьёт глубоко ${direction}. В какой из наших дальних углов летит мяч?`,
      ),
      why: t(
        `${line ? "כדור בקו נשאר באותו צד" : "אלכסון חוצה לצד השני"}. במבט שלנו אל הרשת, 5 משמאל ו־1 מימין.`,
        `${line ? "Line stays on the same side" : "Cross-court goes to the opposite side"}. Facing the net, 5 is on the left and 1 on the right.`,
        `${line ? "Удар по линии остаётся на той же стороне" : "Диагональ уходит на противоположную сторону"}. Лицом к сетке зона 5 слева, 1 справа.`,
      ),
    },
    {
      stage: "rotate",
      answer: rotated,
      marks: { [start]: "start" },
      blocked: [],
      question: t(
        `קיבלנו הגשה וניצחנו במהלך. לאיזה אזור עוברים מאזור ${start} בסיבוב?`,
        `We won the rally on receive. Where does the player in zone ${start} rotate to?`,
        `Мы выиграли розыгрыш на приёме. Куда переходит игрок из зоны ${start}?`,
      ),
      why: t(
        `ההגשה עוברת אלינו ומסתובבים מקום אחד עם כיוון השעון. מאזור ${start} עוברים לאזור ${rotated}.`,
        `We gain the serve and move one place clockwise, from zone ${start} to zone ${rotated}.`,
        `Мы получили право подавать. Переходим на одну позицию по часовой стрелке из зоны ${start} в зону ${rotated}.`,
      ),
    },
  ];
}
export type Round = {
  queue: number[];
  cursor: number;
  pick: Zone | null;
  misses: number[];
  firstMisses: number[];
  firstScore: number | null;
  finished: boolean;
};
export const initialRound = (): Round => ({
  queue: stages.map((_, i) => i),
  cursor: 0,
  pick: null,
  misses: [],
  firstMisses: [],
  firstScore: null,
  finished: false,
});
export function decide(state: Round, action: Zone | "next" | "retry", scenes: Scene[]): Round {
  if (action === "retry")
    return state.finished && state.misses.length
      ? { ...initialRound(), queue: state.misses, firstMisses: state.firstMisses, firstScore: state.firstScore }
      : state;
  if (state.finished) return state;
  const index = state.queue[state.cursor]!;
  if (action === "next") {
    if (state.pick === null) return state;
    if (state.cursor + 1 === state.queue.length)
      return {
        ...state,
        finished: true,
        firstMisses: state.firstScore === null ? state.misses : state.firstMisses,
        firstScore: state.firstScore ?? scenes.length - state.misses.length,
      };
    return { ...state, cursor: state.cursor + 1, pick: null };
  }
  if (state.pick !== null) return state;
  return {
    ...state,
    pick: action,
    misses: action === scenes[index]!.answer ? state.misses : [...state.misses, index],
  };
}

export function missionAwards(own: { personal: boolean; together: boolean; prior: boolean }) {
  return {
    solo: own.personal,
    pair: own.personal && own.together,
    repeat: own.prior && own.personal,
  };
}

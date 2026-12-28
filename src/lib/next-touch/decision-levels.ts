import { decisionScenes, type Scene, type Round } from "./decision-game";
import type { Locale } from "./locales";
import type { Zone } from "./tactics-model";

export type Difficulty = "guided" | "standard" | "advanced";

// Each rule below belongs to the fictional team in the question.
export function challenge(day: number, locale: Locale, difficulty: Difficulty): Scene[] {
  const regular = decisionScenes(day, locale);
  if (difficulty !== "advanced") return regular;
  const t = (he: string, en: string, ru: string) => ({ he, en, ru })[locale];
  const seam = regular[0]!.seamAfter === 5 ? 5 : 6;
  const wing = seam === 5 ? 5 : 1;
  const short = Math.floor(day / 2) % 2 === 0;
  const receiver = short ? wing : 6;
  const setter = day % 2 === 0 ? 2 : 3;
  const backup = setter === 2 ? 3 : 2;
  const first = Math.floor(day / 3) % 2 ? setter : 6;
  const next = first === setter ? backup : setter;
  const blocked = regular[2]!.blocked;
  const open = regular[2]!.answer;
  const freed = blocked[day % 2]!;
  const origin = day % 2 ? 4 : 2;
  const lineClosed = Math.floor(day / 2) % 2 === 1;
  const corner = (origin === 4) === lineClosed ? 1 : 5;
  const start = Number(Object.keys(regular[4]!.marks)[0]) as Zone;
  const second = (start > 2 ? start - 2 : start + 4) as Zone;
  return [
    {
      stage: "receive",
      seamAfter: seam,
      answer: receiver,
      marks: {},
      blocked: [],
      question: t(
        `בין ${seam} ל־${seam === 5 ? 6 : 1}, שחקן הקו לוקח כדור קצר ואזור 6 לוקח עמוק. ההגשה ${short ? "קצרה" : "עמוקה"}. מי מקבל?`,
        `Between ${seam} and ${seam === 5 ? 6 : 1}, the sideline passer takes short serves and zone 6 takes deep ones. A ${short ? "short" : "deep"} serve comes in. Who passes?`,
        `На стыке зон ${seam} и ${seam === 5 ? 6 : 1} крайний берёт короткую подачу, зона 6 — глубокую. Летит ${short ? "короткая" : "глубокая"} подача. Кто принимает?`,
      ),
      why: t(
        `לפי התיאום, הקצה הוא אזור ${wing} והמרכז הוא 6. עומק ההגשה מפנה את הכדור לאזור ${receiver}.`,
        `Our wing is zone ${wing}, our middle is 6. Serve depth gives this ball to zone ${receiver}.`,
        `С краю зона ${wing}, в центре зона 6. По глубине подачи выбираем зону ${receiver}.`,
      ),
    },
    {
      stage: "set",
      answer: next,
      marks: { [first]: "first" },
      blocked: [],
      question: t(
        `המוסר באזור ${setter}. אם הוא מקבל, הגיבוי הוא השחקן הקדמי הסמוך בכיוון אזור ${setter === 2 ? 4 : 2}. הקבלה הגיעה מאזור ${first}. מי מוסר?`,
        `Our setter is in ${setter}. If they pass, the adjacent front player toward zone ${setter === 2 ? 4 : 2} sets. First pass from ${first}. Who sets?`,
        `Связующий в зоне ${setter}. Если он принимает, пасует сосед спереди в сторону зоны ${setter === 2 ? 4 : 2}. Приём из зоны ${first}. Кто пасует?`,
      ),
      why: t(
        `המוסר באזור ${setter} והגיבוי באזור ${backup}. אחרי קבלה מאזור ${first}, הנגיעה השנייה באחריות אזור ${next}.`,
        `Setter ${setter}, backup ${backup}. After a pass from ${first}, zone ${next} takes the second ball.`,
        `Связующий в зоне ${setter}, замена в зоне ${backup}. После приёма из зоны ${first} второе касание за зоной ${next}.`,
      ),
    },
    {
      stage: "attack",
      answer: freed,
      marks: {},
      blocked,
      question: t(
        `הפסים מראים את החסימה לפני המסירה. החוסם מול ${freed} עובר לסגור את ${open}. מי פנוי עכשיו בקו הקדמי?`,
        `Bars show the original block. The blocker facing ${freed} shifts to cover ${open}. Which front zone is now open?`,
        `Полосы показывают исходный блок. Блокирующий напротив зоны ${freed} смещается к зоне ${open}. Где теперь свободно у сетки?`,
      ),
      why: t(
        `אזור ${open} נסגר. החוסם עזב את אזור ${freed}, ושם נפתח הפער.`,
        `Zone ${open} is covered. The blocker left zone ${freed} open.`,
        `Зона ${open} закрыта. Блок сместился и освободил зону ${freed}.`,
      ),
    },
    {
      stage: "defence",
      answer: corner,
      marks: { [origin]: "hitter" },
      blocked: [],
      question: t(
        `מול אזור ${origin} החסימה שלנו סוגרת ${lineClosed ? "קו" : "אלכסון"}. התוקף בוחר בפינה העמוקה בכיוון הפנוי. איזו פינה?`,
        `Facing our zone ${origin}, our block takes away the ${lineClosed ? "line" : "diagonal"}. The hitter aims for the deep corner in the other direction. Which zone?`,
        `Напротив нашей зоны ${origin} блок закрывает ${lineClosed ? "линию" : "диагональ"}. Нападающий бьёт в дальний угол в другом направлении. Куда?`,
      ),
      why: t(
        `${lineClosed ? "אלכסון עובר לצד השני" : "הקו נשאר באותו צד"}. הפינה הפנויה היא ${corner}.`,
        `${lineClosed ? "Cross-court switches sides" : "Line stays on the same side"}. The open corner is ${corner}.`,
        `${lineClosed ? "Диагональ идёт на другую сторону" : "Удар по линии остаётся на той же стороне"}. Свободный угол — ${corner}.`,
      ),
    },
    {
      stage: "rotate",
      answer: second,
      marks: { [start]: "start" },
      blocked: [],
      question: t(
        `מתחילים בקבלה באזור ${start}. זכינו בהגשה, ניצחנו שוב, הפסדנו ואז זכינו בהגשה מחדש. באיזה אזור עומדים עכשיו?`,
        `Start on receive in ${start}. Win serve, score again, lose serve, then win it back. Where do you stand now?`,
        `Начало на приёме в зоне ${start}. Выиграли подачу, взяли ещё очко, потеряли подачу и вернули её. Где вы теперь?`,
      ),
      why: t(
        `ההגשה עברה אלינו פעמיים. מסתובבים מאזור ${start} לאזור ${regular[4]!.answer} ואז לאזור ${second}.`,
        `We gained serve twice. Rotate from ${start} to ${regular[4]!.answer}, then to ${second}.`,
        `Мы дважды получили подачу. Переход из зоны ${start} в зону ${regular[4]!.answer}, затем в зону ${second}.`,
      ),
    },
  ];
}

export function skillResult(s: Round, index: number) {
  if (!s.finished) return "pending";
  if (s.misses.includes(index)) return "retry";
  return s.firstMisses.includes(index) ? "corrected" : "first";
}

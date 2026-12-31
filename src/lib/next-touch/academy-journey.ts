import { reads, zonesFor, type Read, type Track } from "./development-hub";
import { situations } from "./role-reads";
import type { Locale } from "./locales";

export type Role = Exclude<Track, "learning">;
export const roles = ["outside", "opposite", "middle", "libero", "setter"] as const;
export type Level = 0 | 1 | 2 | 3;
export type Cue = Read & { question: string; reason?: string; from?: Read };
const point = (target: Read["target"], side: Read["side"] = "own"): Read => ({ target, side });
function cue(from: Read, to: Read, he: string, en: string, ru: string) {
  return { ...to, from, words: { he, en, ru } };
}
// Orange is the starting reference of this phase (ball, attacker or defender).
// Each sequence specifies its own team system. The court never mirrors in RTL.
const leftBlock = cue(
  point(2, "far"),
  point(4),
  "היריבה תוקפת מ־2. איפה סוגרים מולה ליד הרשת?",
  "They attack from zone 2. Where do you block opposite the hitter?",
  "Соперник атакует из зоны 2. Где ставить блок напротив нападающего?",
);
const rightBlock = cue(
  point(4, "far"),
  point(2),
  "היריבה תוקפת מ־4. איפה סוגרים מולה ברשת?",
  "They attack from zone 4. Where do you close the block across the net?",
  "Атака из зоны 4 соперника. Где сомкнуть блок у сетки?",
);
const cover = cue(
  point(4),
  point(3),
  "תקפנו משמאל. הכדור חוזר מהחסימה קצר לאמצע ליד הרשת. איפה צריך כיסוי?",
  "Our left attack is blocked short into the middle near the net. Where do we cover?",
  "После нашей атаки слева мяч отскочил от блока в центр у сетки. Где нужна страховка?",
);
const transition = {
  outside: [
    leftBlock,
    cue(
      point(6),
      point(4),
      "ההגנה הצילה כדור במרכז האחורי. יוצאים להתקפה מהכנף השמאלית הקדמית. איפה המכה?",
      "We dig in middle back. Transition to the left pin. Where is your contact?",
      "Защита подняла мяч в центре сзади. Выходите на левый край. Где будет удар?",
    ),
    cue(
      point(4),
      point(5, "far"),
      "החסימה סוגרת את הקו. לאן נשלח אלכסון עמוק מ־4?",
      "The block seals the line. Where is the deep cross-court target from 4?",
      "Блок закрывает линию. Куда бить по длинной диагонали из зоны 4?",
    ),
  ],
  opposite: [
    rightBlock,
    cue(
      point(5),
      point(2),
      "ההגנה הרימה כדור. עכשיו תוקפים ליד האנטנה הימנית שלנו. מאיפה?",
      "We dig the ball. Where do you attack by our right antenna?",
      "Мяч поднят в защите. Откуда атаковать у правой антенны?",
    ),
    cue(
      point(2),
      point(5, "far"),
      "האלכסון סגור והקו פנוי. איפה הפינה העמוקה בקו?",
      "Cross-court is covered. Where is the deep line shot?",
      "Диагональ закрыта. Где дальний угол по линии?",
    ),
  ],
  middle: [
    rightBlock,
    cue(
      point(2),
      point(3),
      "הכדור נשאר במשחק. יוצאים מצמד החוסמים לכדור מהיר במרכז. איפה נקודת ההתקפה?",
      "We keep the ball up. Leave the double block for a quick in the middle. Where do you attack?",
      "Мяч в игре. После двойного блока выходите на первый темп в центре. Где атаковать?",
    ),
    cover,
  ],
  setter: [
    cue(
      point(4, "far"),
      point(5),
      "ההתקפה מ־4 של היריבה עברה באלכסון ארוך. מאיזה אזור אצלנו תגיע ההגנה?",
      "They hit deep cross-court from 4. Where on our court is the dig?",
      "Из зоны 4 соперник бьёт по длинной диагонали. Откуда придёт мяч в защите?",
    ),
    cue(
      point(5),
      point(4),
      "הכדור רחוק מהרשת. סיכמנו על מסירה גבוהה לכנף שמאל הקדמית. לאן למסור?",
      "The dig is off the net. Our call is a high ball to the left pin. Where do you set?",
      "Доводка далеко от сетки. Договорились о высокой передаче на левый край. Куда пасовать?",
    ),
    cover,
  ],
  libero: [
    cue(
      point(4, "far"),
      point(5),
      "מול התקפה מ־4 החסימה לוקחת קו. בתרגיל הזה הליברו מכסה אלכסון ארוך. איפה?",
      "Our block takes line against their zone 4. In this drill you defend deep cross. Where?",
      "Против зоны 4 блок закрывает линию. Ваша задача здесь — длинная диагональ. Где защищаться?",
    ),
    cue(
      point(5),
      point(3),
      "הצלנו את הכדור. המטרה שסיכמנו עליה היא מרכז החלק הקדמי שלנו. לאן לכוון?",
      "Ball up! Our agreed target is middle front on our side. Where do you direct the dig?",
      "Мяч достали! Наша цель — центр передней линии на своей стороне. Куда направить мяч?",
    ),
    cue(
      point(4),
      point(6),
      "בהתקפה שלנו משמאל הכדור ניתז מהחסימה לעומק המרכז שלנו. לאן לנוע לכיסוי?",
      "Our left attack rebounds off the block deep into our middle. Where do you move to cover?",
      "После атаки слева мяч от блока летит в глубину по центру нашей стороны. Где страховать?",
    ),
  ],
} satisfies Record<Role, ReturnType<typeof cue>[]>;
type Triple = [string, string, string];
const scenario = (start: Read, target: Read, prompt: Triple, reason: Triple) => ({
  start,
  target,
  prompt,
  reason,
});
const far = (n: Read["target"]) => point(n, "far");
const pressure = {
  outside: [
    scenario(
      point(4),
      far(1),
      [
        "האלכסון סגור. איזו פינה עמוקה נשארת בקו מאזור 4?",
        "Cross is blocked. Which deep corner is down the line from 4?",
        "Диагональ закрыта. Куда бить глубоко по линии из зоны 4?",
      ],
      [
        "מול 4 שלנו נמצא 2 שלהם. בהמשך אותו קו נמצא 1.",
        "Their 2 faces our 4. Follow that line to 1.",
        "Напротив нашей зоны 4 их зона 2. За ней по линии находится 1.",
      ],
    ),
    scenario(
      far(1),
      point(5),
      [
        "ההגשה מגיעה ישר לאורך הקו מ־1 של היריבה. איפה לקבל בעומק?",
        "A serve comes straight down the line from their 1. Where do you pass deep?",
        "Подача идёт прямо по линии из зоны 1 соперника. Где принимать в глубине?",
      ],
      [
        "שמאל עמוק שלנו מול ימין עמוק שלהם. המספור מתהפך מעבר לרשת.",
        "Our deep left faces their deep right. The numbering turns across the net.",
        "Наша левая задняя зона напротив их правой. Нумерация за сеткой развёрнута.",
      ],
    ),
  ],
  opposite: [
    scenario(
      point(2),
      far(1),
      [
        "הקו סגור מ־2. איפה האלכסון הארוך?",
        "The line from 2 is closed. Where is deep cross?",
        "Линия из зоны 2 закрыта. Где дальняя диагональ?",
      ],
      [
        "האלכסון חוצה את מרכז המגרש ומגיע לצד שמאל בתרשים.",
        "The diagonal crosses the middle and ends on the left of the diagram.",
        "Диагональ проходит через центр влево на схеме.",
      ],
    ),
    scenario(
      far(4),
      point(1),
      [
        "עכשיו בהגנה אחורית. הוטל עליך לשמור קו עמוק מול התקפה מ־4. איפה?",
        "Now in back row, you cover deep line against their 4. Where?",
        "Вы на задней линии. Куда встать в глубине по линии против атаки из зоны 4?",
      ],
      [
        "הקו עובר מהקצה השמאלי שלהם דרך 2 שלנו ועד 1.",
        "The line runs from their left pin through our 2 to 1.",
        "Линия идёт от их левого края через нашу зону 2 к зоне 1.",
      ],
    ),
  ],
  middle: [
    scenario(
      point(3),
      point(4),
      [
        "המסירה יוצאת ל־2 של היריבה. לאן להצטרף לחסימה כפולה?",
        "Their set goes to 2. Where do you close for a double block?",
        "Пас соперника в зону 2. Куда сместиться для двойного блока?",
      ],
      [
        "פונים לכנף שמול התוקף. אזור 4 שלנו מול 2 שלהם.",
        "Face the attacker. Our 4 is opposite their 2.",
        "Выйдите напротив нападающего. Наша зона 4 напротив их зоны 2.",
      ],
    ),
    scenario(
      point(4),
      point(3),
      [
        "הכדור חזר אליהם. עכשיו ההתקפה המהירה במרכז. לאן לחזור?",
        "They recover and run a quick in the middle. Where do you return?",
        "Соперник поднял мяч и играет первым темпом в центре. Куда вернуться?",
      ],
      [
        "בתרגיל הזה החוסם האמצעי חוזר לסגור מול המרכז, קרוב לרשת.",
        "Here the middle returns to the centre of the net to face the quick.",
        "Здесь центральный возвращается к середине сетки напротив игрока первого темпа.",
      ],
    ),
  ],
  setter: [
    scenario(
      point(3),
      point(2),
      [
        "החסימה שלהם נמשכה שמאלה אצלנו. החלטנו למסור לכנף ימין הקדמית. לאן?",
        "Their block follows our left hitter. Find our front right attacker.",
        "Блок ушёл за нашим левым нападающим. Найдите правого нападающего у сетки.",
      ],
      [
        "הבחירה היא באנטנה הרחוקה מהחסימה שהתחייבה לשמאל.",
        "Choose the pin away from the block committed to our left.",
        "Выбираем край, противоположный сместившемуся блоку.",
      ],
    ),
    scenario(
      point(2),
      point(6),
      [
        "בכדור הבא סוכם על פייפ מאמצע הקו האחורי. מאיזה אזור ההמראה?",
        "Next call is a pipe from middle back. Which zone is the take-off in?",
        "Следующая комбинация — пайп из центра задней линии. Из какой зоны отталкивается игрок?",
      ],
      [
        "פייפ כאן מתחיל מאחורי קו שלושת המטרים במרכז, מול אזור 3.",
        "This pipe starts behind the attack line in the middle, aligned with 3.",
        "Здесь пайп начинается за линией атаки в центре, напротив зоны 3.",
      ],
    ),
  ],
  libero: [
    scenario(
      far(2),
      point(1),
      [
        "החסימה לקחה קו מול 2. התפקיד שלך הוא האלכסון העמוק. איפה?",
        "Our block takes line against their 2. You have deep cross. Where?",
        "Наш блок закрыл линию против зоны 2. Вы отвечаете за дальнюю диагональ. Где она?",
      ],
      [
        "מהצד השמאלי בתרשים הכדור חוצה לימין העמוק שלנו.",
        "From the left of the diagram the ball travels to our deep right.",
        "Слева на схеме мяч идёт по диагонали в глубину справа.",
      ],
    ),
    scenario(
      point(1),
      point(6),
      [
        "הכדור רחוק מהרשת. היעד המוסכם להצלה הוא מרכז הקו האחורי. לאן?",
        "Off the net, the agreed rescue target is middle back. Where?",
        "Мяч далеко от сетки. Договорились спасать в центр задней линии. Куда?",
      ],
      [
        "בתרחיש הזה שומרים את הכדור באמצע בין 5 ל־1 כדי לתת זמן לנגיעה הבאה.",
        "Here the space between 5 and 1 gives time for the next touch.",
        "В этом эпизоде пространство между зонами 5 и 1 даёт время на следующее касание.",
      ],
    ),
  ],
} satisfies Record<Role, ReturnType<typeof scenario>[]>;
export function course(role: Role, level: Level, locale: Locale): Cue[] {
  if (level === 3) {
    const i = locale === "he" ? 0 : locale === "en" ? 1 : 2;
    return pressure[role].map((s) => ({
      ...s.target,
      from: s.start,
      question: s.prompt[i],
      reason: s.reason[i],
    }));
  }
  if (level === 2)
    return transition[role].map(({ words, from, side, target }) => ({
      from,
      side,
      target,
      question: words[locale],
    }));
  return (level === 0 ? [0, 1, 2] : [3, 4]).map((i) => ({
    ...reads[role][i]!,
    question: situations[locale][role][i]!,
  }));
}
export function coordinate({ target, side }: Read) {
  const index = zonesFor(side).indexOf(target);
  return {
    x: (index % 3) * 100 + 50,
    y: (side === "own" ? 132 : 0) + Math.floor(index / 3) * 66 + 33,
  };
}
type LessonStep = {
  row: { item: { slug: string }; text?: { title: string } | undefined; state: string };
  done: boolean;
  review: boolean;
};
export function companion(steps: readonly LessonStep[], role: Role, level: Level) {
  const topic =
    role === "libero"
      ? "serve_receive"
      : role === "middle" || role === "setter"
        ? "roles"
        : "attack_foundations";
  const slugs =
    level === 0 ? ["first_rally", "rotation_basics", "roles"] : [topic, "roles", "rotation_basics"];
  const eligible = slugs.flatMap((slug) =>
    steps.filter(
      (s) => s.row.item.slug === slug && s.row.state === "approved" && s.row.text?.title,
    ),
  );
  return eligible.find((s) => s.review) ?? eligible.find((s) => !s.done) ?? eligible[0];
}

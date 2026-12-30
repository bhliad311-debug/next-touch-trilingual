import { reads, zonesFor, type Read, type Track } from "./development-hub";
import { situations } from "./role-reads";
import type { Locale } from "./locales";

export type Role = Exclude<Track, "learning">;
export const roles = ["outside", "opposite", "middle", "libero", "setter"] as const;
export type Level = 0 | 1 | 2;
export type Cue = Read & { question: string; from?: Read };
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
export function course(role: Role, level: Level, locale: Locale): Cue[] {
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

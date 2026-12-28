import type { Track } from "./development-hub";
import type { Locale } from "./locales";

type Prompts = readonly [string, string, string, string, string];
// The cues describe one specified situation, not a fixed formation for all teams.
export const situations = {
  he: {
    outside: [
      "אחרי הקבלה יוצאים להתקפה בכנף שמאל. מאיזה אזור תבוא המכה?",
      "מתקיפים משמאל. הקו פנוי. איפה היעד העמוק בקו?",
      "משמאל, החסימה סוגרת קו. איפה האלכסון הארוך?",
      "קו ואלכסון עמוק מכוסים. איפה חור קצר במרכז ליד הרשת?",
      "ההגנה נצמדה לפינות. איפה הרווח העמוק ביניהן?",
    ],
    opposite: [
      "המסירה הולכת לכנף ימין ליד הרשת. איפה נקודת ההתקפה?",
      "מימין מכוונים עמוק לאורך הקו. לאיזו פינה?",
      "החסימה מימין סוגרת קו. איפה האלכסון הארוך?",
      "יש שטח פנוי במרכז הקו האחורי של היריבה. לאן לכוון?",
      "מימין רואים חור קצר מעבר לרשת, ישר לפנים. איפה הוא?",
    ],
    setter: [
      "הקבלה מדויקת והכנף השמאלית מוכנה. לאן להרים כדור גבוה בשמאל?",
      "היריבה מתרכזת בשמאל שלנו. איפה היעד למסירה לכנף ימין?",
      "הקבלה קרובה לרשת ויש תיאום לכדור מהיר במרכז. לאן למסור?",
      "הקבוצה קוראת לפייפ, התקפה ממרכז הקו האחורי. מאיזה אזור יוצאים?",
      "המצליב תוקף מאחור בצד ימין. לאיזה אזור לכוון את הכדור?",
    ],
    middle: [
      "היריבה עולה לכדור מהיר באמצע הרשת. איפה מתייצבים מולה?",
      "הכדור נמסר לעמדה 4 של היריבה. לאן סוגרים חסימה אצלנו?",
      "עכשיו ההתקפה מעמדה 2 של היריבה. באיזו כנף שלנו תיסגר החסימה?",
      "שני חוסמים סוגרים יחד מול כנף שמאל של היריבה. איפה הסגירה שלנו?",
      "מסירה לאחור של היריבה מגיעה לעמדה 2 שלה. איפה סוגרים?",
    ],
    libero: [
      "כדור עמוק לכיוון הפינה השמאלית שלנו. איזה אזור מכסים?",
      "הכדור עובר מעל החסימה לעומק המרכז שלנו. לאן לנוע?",
      "לפי הסיכום הקבוצתי שומרים על הקו בעומק ימין. איפה עומדים?",
      "הנחתה מעמדה 4 של היריבה נשלחת באלכסון ארוך. איפה הכדור אצלנו?",
      "היריבה מנחיתה מעמדה 2 בקו עמוק. לאיזה אזור אצלנו?",
    ],
    learning: [
      "מי מגיש? בוחרים את העמדה האחורית מימין לפני היציאה להגשה.",
      "זכינו בזכות ההגשה. לאן עוברים מעמדה 1 בסיבוב רגיל?",
      "בסיבוב הבא, לאן עוברים מעמדה 6?",
      "הקבוצה זכתה בהגשה. לאן עוברים מעמדה 3 בסיבוב רגיל?",
      "היינו בעמדה 5 וזכינו בהגשה. איפה נעמוד עכשיו?",
    ],
  },
  en: {
    outside: [
      "After passing, transition to the left pin. Where is the attack contact?",
      "From the left, the line is open. Find the deep line target.",
      "The line is blocked on the left. Find the deep cross-court target.",
      "Both deep corners are covered. Where is the short tip in the middle by the net?",
      "The defence hugs both corners. Find the deep seam between them.",
    ],
    opposite: [
      "The set travels to the right pin. Where is the attack contact?",
      "Hit deep down the line from the right. Which corner?",
      "The line is blocked on the right. Find the long diagonal.",
      "The middle of the opposing back row is open. Where do you aim?",
      "From the right, find a short tip just across the net straight ahead.",
    ],
    setter: [
      "Good pass, left pin ready. Where does the high outside set go?",
      "Their block is stacked on our left. Find the right pin for a set.",
      "The pass is tight and the middle calls a quick. Where does the middle set go?",
      "The team calls a pipe through the middle of the back row. Where does the approach start?",
      "The opposite attacks from right back. Which zone do you set to?",
    ],
    middle: [
      "Their middle is attacking a quick. Where do you line up?",
      "They set their zone 4. Where do we close the block?",
      "Now they attack from their zone 2. Where do we close?",
      "Two blockers close against their left pin. Where do we close?",
      "Their back set goes to their zone 2. Where do we close?",
    ],
    libero: [
      "The ball is heading deep to our left corner. Which zone do you cover?",
      "The ball clears the block deep in the middle. Where do you move?",
      "Our team calls for deep right line defence. Where do you stand?",
      "They hit a long diagonal from their zone 4. Where does it land on our side?",
      "Their zone 2 attacker hits deep line. Which zone do we cover?",
    ],
    learning: [
      "Which right-back position serves next before stepping behind the baseline?",
      "We win the serve. Where does the player from zone 1 rotate?",
      "On the next rotation, where does the player from zone 6 go?",
      "We win the serve. Where does the player from zone 3 rotate?",
      "Where do we move from zone 5 after winning the serve?",
    ],
  },
  ru: {
    outside: [
      "После приёма атакуем с левого края. Откуда будет удар?",
      "Слева линия открыта. Где дальняя цель по линии?",
      "Слева блок закрывает линию. Куда направить удар по длинной диагонали?",
      "Дальние углы закрыты. Где место для скидки в центр у сетки?",
      "Защита ушла в углы. Куда направить мяч в глубину между ними?",
    ],
    opposite: [
      "Передача к правой антенне. Откуда атаковать?",
      "Бьём справа глубоко по линии. В какой угол?",
      "Справа блок закрывает линию. Где длинная диагональ?",
      "Середина задней линии соперника свободна. Куда направить мяч?",
      "Справа видна свободная зона сразу за сеткой прямо по линии. Где она?",
    ],
    setter: [
      "Приём точный, левый край готов. Куда дать высокую передачу налево?",
      "Блок сместился к нашему левому краю. Куда отдать пас направо?",
      "Мяч у сетки, центральный готов к первому темпу. Куда дать быстрый пас в центр?",
      "Команда играет пайп из центра задней линии. Откуда начинает разбег нападающий?",
      "Диагональный атакует с задней линии справа. Куда направить передачу?",
    ],
    middle: [
      "Соперник атакует первым темпом в центре. Где ставим блок?",
      "Передача в зону 4 соперника. Куда смещаемся для блока на нашей стороне?",
      "Теперь атака из зоны 2 соперника. Где смыкаем блок?",
      "Ставим двойной блок против атаки с левого края соперника. Где смыкаем руки?",
      "Соперник пасует за голову в свою зону 2. Где закрываем блок?",
    ],
    libero: [
      "Мяч летит глубоко в наш левый угол. Какую зону защищаем?",
      "Мяч перелетает блок в глубину по центру. Куда двигаться?",
      "По договорённости защищаем линию справа в глубине. Где стоять?",
      "Удар из зоны 4 соперника по длинной диагонали. В какую зону летит мяч?",
      "Удар из зоны 2 соперника глубоко по линии. Какую зону защищаем?",
    ],
    learning: [
      "Из какой позиции справа сзади выходят на подачу?",
      "Мы получили право на подачу. Куда переходит игрок из зоны 1?",
      "При следующем переходе куда перейдёт игрок из зоны 6?",
      "Мы выиграли право на подачу. Куда переходит игрок из зоны 3?",
      "Куда переходим из зоны 5 после получения права на подачу?",
    ],
  },
} as const satisfies Record<Locale, Record<Track, Prompts>>;
export const trackNames = {
  he: {
    outside: "קבלה והתקפה",
    opposite: "מצליב",
    middle: "חסימת אמצע",
    libero: "ליברו",
    setter: "מסירה",
    learning: "יסודות הסיבוב",
  },
  en: {
    outside: "Outside hitter",
    opposite: "Opposite",
    middle: "Middle blocker",
    libero: "Libero",
    setter: "Setter",
    learning: "Rotation basics",
  },
  ru: {
    outside: "Доигровщик",
    opposite: "Диагональный",
    middle: "Центральный",
    libero: "Либеро",
    setter: "Связующий",
    learning: "Основы перехода",
  },
} as const;

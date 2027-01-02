import type { Locale } from "./locales";
import type { challenge } from "./set-simulator";

type Text = Record<Locale, string>;
const t = (he: string, en: string, ru: string): Text => ({ he, en, ru });
export const labels = {
  title: t("סימולטור משחק", "Match simulator", "Симулятор матча"),
  open: t("לשחק במערך 5–1", "Play a 5–1 set", "Сыграть партию 5–1"),
  exit: t("ללוח הטקטי", "Tactics board", "К доске"),
  hint: t(
    "שש על שש • בוחרים תפקיד ומכריעים כל נקודה",
    "6 v 6 • Pick a role and play for each point",
    "6 на 6 • Выберите роль и решайте исход розыгрыша",
  ),
  start: t("התחלת משחק", "Start set", "Начать партию"),
  rules: t(
    "כל תשובה נכונה מזכה בנקודה, טעות נותנת נקודה ליריבה. ניצחון בהפרש שתיים. התרגול זמני ומציג שיטת משחק לדוגמה.",
    "Each correct read scores a point. A miss gives the other team a point. Win by two. This temporary drill shows one example system.",
    "Верное решение приносит очко, ошибка даёт очко сопернику. Нужен отрыв в два очка. Это пример тактики, результат не сохраняется.",
  ),
  short: t("קצר עד 7", "Quick · 7", "Короткая · 7"),
  full: t("מערכה עד 25", "Set · 25", "Партия · 25"),
  them: t("יריבה", "Rivals", "Соперник"),
  us: t("אנחנו", "Us", "Мы"),
  role: t("התפקיד שלי", "My role", "Моя роль"),
  serve: t("הגשה שלנו", "We serve", "Наша подача"),
  receive: t("קבלה שלנו", "We receive", "Наш приём"),
  play: t("הפעלת המהלך", "Play rally", "Разыграть мяч"),
  pause: t("עצירה", "Pause", "Пауза"),
  step: t("צעד", "Step", "Шаг"),
  back: t("חזרה", "Back", "Назад"),
  serveStep: t("הגשה", "Serve", "Подача"),
  passStep: t("קבלה", "Pass", "Приём"),
  setStep: t("מסירה", "Set", "Пас"),
  hitStep: t("התקפה", "Attack", "Атака"),
  block: t(
    "הפס הכתום מסמן את הנתיב שהחסימה סוגרת.",
    "The orange bar marks the blocked lane.",
    "Оранжевая полоса показывает закрытое направление.",
  ),
  closedLine: t("החסימה סוגרת קו", "Line blocked", "Линия закрыта"),
  closedCross: t("החסימה סוגרת אלכסון", "Cross blocked", "Диагональ закрыта"),
  off: t("בספסל", "Bench", "Скамейка"),
  next: t("לנקודה הבאה", "Next rally", "Следующий розыгрыш"),
  again: t("משחק חדש", "New set", "Новая партия"),
  reset: t("איפוס והגדרות", "Reset and setup", "Сброс и настройки"),
  correct: t("נקודה שלנו", "Our point", "Наше очко"),
  miss: t("נקודה ליריבה", "Rivals score", "Очко сопернику"),
  win: t("ניצחנו במערכה", "We win the set", "Мы выиграли партию"),
  loss: t("היריבה ניצחה במערכה", "Rivals win the set", "Соперник выиграл партию"),
  turn: t(
    "זכינו בהגשה. מסתובבים עם כיוון השעון.",
    "We took serve. Rotate clockwise.",
    "Мы получили подачу. Переход по часовой стрелке.",
  ),
  stay: t(
    "הסבב שלנו נשאר. רק קבוצה שעברה מקבלה להגשה מסתובבת.",
    "We stay in place. Only a team winning back serve rotates.",
    "Мы остаёмся на местах. Переходит команда, вернувшая подачу.",
  ),
  in: t("כניסה", "In", "Входит"),
  out: t("יציאה", "Out", "Выходит"),
  left: t("התקפה משמאל", "Left attack", "Атака слева"),
  right: t("התקפה מימין", "Right attack", "Атака справа"),
  nextServer: t("ההגשה הבאה", "Next serve", "Следующая подача"),
  review: t("צפייה חוזרת", "Replay", "Повтор"),
  result: t("לתוצאה", "Result", "Итог"),
};
type Q = readonly [Text, Text, Text, Text];
const q = (
  he: [string, string, string, string],
  en: [string, string, string, string],
  ru: [string, string, string, string],
): Q => [
  t(he[0], en[0], ru[0]),
  t(he[1], en[1], ru[1]),
  t(he[2], en[2], ru[2]),
  t(he[3], en[3], ru[3]),
];
export const reads = {
  line: q(
    ["לאן לתקוף?", "לאורך הקו", "באלכסון", "החסימה זזה פנימה ומשאירה מסדרון ליד הקו."],
    [
      "Where to hit?",
      "Down the line",
      "Cross-court",
      "The block moved inside and left a lane along the sideline.",
    ],
    ["Куда атаковать?", "По линии", "По диагонали", "Блок сместился в центр и открыл линию."],
  ),
  cross: q(
    ["לאן לתקוף?", "באלכסון", "לאורך הקו", "החסימה צמודה לקו. הנתיב הפנוי עובר פנימה."],
    [
      "Where to hit?",
      "Cross-court",
      "Down the line",
      "The block seals the line. The lane inside is open.",
    ],
    [
      "Куда атаковать?",
      "По диагонали",
      "По линии",
      "Блок закрывает линию. Внутри открыта диагональ.",
    ],
  ),
  setLeft: q(
    ["לאן למסור לקיצון הקדמי?", "לעמדה 4", "לעמדה 2", "הקיצון הקדמי נפתח לגישה משמאל."],
    [
      "Set the front outside hitter where?",
      "Zone 4",
      "Zone 2",
      "The front outside is approaching on the left.",
    ],
    [
      "Куда дать пас переднему доигровщику?",
      "В зону 4",
      "В зону 2",
      "Доигровщик выходит на удар слева.",
    ],
  ),
  setRight: q(
    [
      "לאן למסור לקיצון הקדמי?",
      "לעמדה 2",
      "לעמדה 4",
      "בסבב הראשון שלנו הקיצון נשאר מימין להתקפה הראשונה.",
    ],
    [
      "Set the front outside hitter where?",
      "Zone 2",
      "Zone 4",
      "In this R1 example the outside stays right for the first attack.",
    ],
    [
      "Куда дать пас переднему доигровщику?",
      "В зону 2",
      "В зону 4",
      "В этой первой расстановке доигровщик атакует справа.",
    ],
  ),
  passed: q(
    [
      "אחרי הקבלה שלך, מה עכשיו?",
      "לכסות את ההתקפה",
      "לגעת שוב מיד",
      "המוסר לוקח את הנגיעה השנייה. מתמקמים לכדור חוזר מהחסימה.",
    ],
    [
      "You passed. What next?",
      "Cover our hitter",
      "Touch it again immediately",
      "The setter takes the second contact. Cover the rebound.",
    ],
    [
      "Что после своего приёма?",
      "Страховать атаку",
      "Сразу коснуться ещё раз",
      "Второе касание за связующим. Готовимся к отскоку от блока.",
    ],
  ),
  quick: q(
    [
      "איך לפנות מקום לקיצון?",
      "להציע כדור מהיר במרכז",
      "לרוץ לאותה אנטנה",
      "איום במרכז עשוי לעכב את חוסם האמצע שמולך.",
    ],
    [
      "How to create space outside?",
      "Show a quick in the middle",
      "Run to the same pin",
      "A quick option can hold the opposing middle.",
    ],
    [
      "Как освободить край?",
      "Показать первый темп",
      "Бежать к той же антенне",
      "Угроза в центре может задержать центрального блокирующего.",
    ],
  ),
  coverLibero: q(
    [
      "הכדור בדרך לקיצון. איפה לעזור?",
      "בכיסוי כדור חוזר",
      "בחסימה מעל הרשת",
      "הליברו מכסה את ההתקפה ולא משתתף בחסימה.",
    ],
    [
      "The set is outside. How can you help?",
      "Cover the rebound",
      "Join a block",
      "The libero covers our attack and cannot block.",
    ],
    [
      "Пас на край. Чем помочь?",
      "Страховать отскок",
      "Выйти на блок",
      "Либеро страхует атаку и не участвует в блоке.",
    ],
  ),
  opposite: q(
    [
      "המסירה לצד השני. מה עכשיו?",
      "לסגור לכיסוי",
      "להישאר עם הגב לכדור",
      "נשארים מול המשחק ומתכוננים להחזרה קצרה מהחסימה.",
    ],
    [
      "Set to the other pin. What next?",
      "Move in to cover",
      "Turn away from play",
      "Stay facing the rally and cover a short rebound.",
    ],
    [
      "Пас на другой край. Что дальше?",
      "Сместиться на страховку",
      "Отвернуться от мяча",
      "Следите за мячом и будьте готовы к короткому отскоку.",
    ],
  ),
  backOpposite: q(
    [
      "מאיפה מותר לנתר להתקפה אחורית מעל הרשת?",
      "מאחורי קו שלושת המטרים",
      "עם רגל על הקו",
      "בניתור להתקפה אחורית כשהכדור כולו מעל הרשת, כפות הרגליים מאחורי הקו.",
    ],
    [
      "For a back-row hit fully above the net, where to jump?",
      "Behind the attack line",
      "With a foot on the line",
      "At takeoff, keep both feet behind the line.",
    ],
    [
      "Откуда прыгать для атаки задней линии выше сетки?",
      "Из-за линии атаки",
      "Наступив на линию",
      "Если мяч целиком выше сетки, отталкивайтесь за линией, не наступая на неё.",
    ],
  ),
  pipe: q(
    [
      "איפה מתחילים התקפת פייפ?",
      "מאחורי קו ההתקפה במרכז",
      "ליד הרשת בעמדה 3",
      "פייפ הוא איום מהקו האחורי דרך המרכז. אם המסירה לכנף, עוברים לכיסוי.",
    ],
    [
      "Where does a pipe start?",
      "Behind the attack line in the middle",
      "At the net in zone 3",
      "A pipe comes from middle back. Cover when the set goes outside.",
    ],
    [
      "Откуда атакуют пайп?",
      "Из центра за линией атаки",
      "У сетки в зоне 3",
      "Пайп атакуют из центра задней линии. При пасе на край страхуйте.",
    ],
  ),
  blockRight: q(
    ["לאיזה צד לסגור את החסימה?", "ימינה", "שמאלה", "ההתקפה משמאל של היריבה נמצאת מימין לנו."],
    ["Which way to close the block?", "Right", "Left", "Their left-side attack is on our right."],
    ["Куда сместиться на блок?", "Вправо", "Влево", "Левый край соперника справа от нас."],
  ),
  blockLeft: q(
    ["לאיזה צד לסגור את החסימה?", "שמאלה", "ימינה", "ההתקפה מימין של היריבה נמצאת משמאל לנו."],
    ["Which way to close the block?", "Left", "Right", "Their right-side attack is on our left."],
    ["Куда сместиться на блок?", "Влево", "Вправо", "Правый край соперника слева от нас."],
  ),
  wingBlock: q(
    [
      "הכדור מגיע לאנטנה מולך. מה התפקיד?",
      "לקבוע את קצה החסימה",
      "לחצות לצד הרחוק",
      "חוסם הכנף קובע את הקצה והאמצע סוגר את הרווח.",
    ],
    [
      "The set is at your pin. Your job?",
      "Set the edge of the block",
      "Cross to the other pin",
      "The wing establishes the edge. The middle closes the seam.",
    ],
    [
      "Пас на ваш край. Задача?",
      "Задать край блока",
      "Бежать к другой антенне",
      "Крайний ставит блок, центральный закрывает шов.",
    ],
  ),
  wingCover: q(
    [
      "בחסימה זוגית בצד הרחוק, מה עושים?",
      "יורדים להגנה על כדור קצר",
      "מצטרפים כחוסם שלישי",
      "בחסימה זוגית נשאר שחקן קדמי פנוי להגנה קצרה.",
    ],
    [
      "A double block forms far away. Your move?",
      "Drop to cover a tip",
      "Join as a third blocker",
      "In this two-person block, the far wing covers short.",
    ],
    [
      "На другом краю двойной блок. Что делать?",
      "Отойти на страховку скидки",
      "Стать третьим на блок",
      "При двойном блоке дальний игрок принимает короткий мяч.",
    ],
  ),
  digLibero: q(
    [
      "מה קוראים לפני ההנחתה?",
      "כיוון הכתף וקצה החסימה",
      "רק את המוסר",
      "אחרי המסירה עוברים לקרוא את התוקף ואת השטח שהחסימה משאירה.",
    ],
    [
      "What do you read before contact?",
      "Shoulder and block edge",
      "Only the setter",
      "After the set, read the hitter and the space beyond the block.",
    ],
    [
      "Что читать перед ударом?",
      "Плечо и край блока",
      "Только связующего",
      "После паса следите за нападающим и открытым направлением.",
    ],
  ),
  digSetter: q(
    [
      "הצלת את הכדור בנגיעה הראשונה. מה עכשיו?",
      "לקרוא למסירת גיבוי",
      "למסור מיד שוב בעצמך",
      "קוראים לעזרה כדי ששחקן אחר ייקח את הכדור השני.",
    ],
    [
      "You dug the first ball. Now what?",
      "Call for a backup setter",
      "Immediately set it yourself",
      "Call early so a teammate takes the second ball.",
    ],
    [
      "Вы подняли первый мяч. Что дальше?",
      "Позвать на второй пас",
      "Сразу пасовать самому",
      "Сразу позовите партнёра на второе касание.",
    ],
  ),
  digCross: q(
    [
      "איזה נתיב נשאר פתוח להגנה?",
      "אלכסון",
      "קו",
      "כשהחסימה סוגרת קו, ההגנה צריכה לכסות את האלכסון.",
    ],
    [
      "Which lane needs defending?",
      "Cross-court",
      "Line",
      "The block seals the line, leaving the angle open.",
    ],
    [
      "Какое направление открыто?",
      "Диагональ",
      "Линия",
      "Блок закрыл линию, защита прикрывает диагональ.",
    ],
  ),
  digLine: q(
    ["איזה נתיב נשאר פתוח להגנה?", "קו", "אלכסון", "החסימה זזה פנימה והקו נשאר חשוף."],
    [
      "Which lane needs defending?",
      "Line",
      "Cross-court",
      "The block moved inside, exposing the line.",
    ],
    ["Какое направление открыто?", "Линия", "Диагональ", "Блок сместился внутрь, линия открыта."],
  ),
  liberoOut: q(
    [
      "הליברו בחוץ. מתי לחזור בשיטה הזו?",
      "כשהיריבה תקבל את ההגשה",
      "באמצע המהלך",
      "חוסם האמצע מגיש. הליברו חוזר במקומו לפני הקבלה הבאה.",
    ],
    [
      "Libero on the bench. When do you return here?",
      "When the opponents regain serve",
      "During the rally",
      "The middle serves. The libero returns for that middle before reception.",
    ],
    [
      "Либеро вне площадки. Когда вернуться?",
      "Когда соперник получит подачу",
      "Во время розыгрыша",
      "Центральный подаёт. Перед приёмом его снова заменит либеро.",
    ],
  ),
  middleOut: q(
    [
      "הליברו במקומך. מתי חוזרים בשיטה הזו?",
      "במעבר לעמדה 4",
      "אחרי כל נקודה",
      "לפני הכניסה לשורה הקדמית חוסם האמצע המקורי חוזר במקום הליברו.",
    ],
    [
      "Libero in your place. When do you return here?",
      "Rotating into zone 4",
      "After every point",
      "The original middle comes back for the libero before playing in the front row.",
    ],
    [
      "Вместо вас либеро. Когда вернуться?",
      "При переходе в зону 4",
      "После каждого очка",
      "Перед выходом на переднюю линию центральный возвращается вместо либеро.",
    ],
  ),
} satisfies Record<ReturnType<typeof challenge>, Q>;

import type { Locale } from "./locales";
import { quickCopy } from "./quick-court-copy";

export const goals = ["rally", "receive", "set", "defend"] as const;
export type Goal = (typeof goals)[number];
export const balances = ["technique", "balanced", "play"] as const;
export type Balance = (typeof balances)[number];
const tri = (he: string, en: string, ru: string) => ({ he, en, ru });
export const coachWords = {
  title: tri("בונה מערכי אימון", "Practice builder", "Конструктор тренировки"),
  goal: tri("מה המטרה היום?", "Today's focus", "Цель тренировки"),
  rally: tri("שלוש נגיעות", "Three contacts", "Три касания"),
  receive: tri("קבלת הגשה", "Serve receive", "Приём подачи"),
  set: tri("מסירה עילית", "Setting", "Верхняя передача"),
  defend: tri("הגנת שדה", "Floor defence", "Защита в поле"),
  balance: tri("חלוקת הזמן", "Training mix", "Баланс времени"),
  technique: tri("יותר טכניקה", "More technique", "Больше техники"),
  balanced: tri("מאוזן", "Balanced", "Баланс"),
  play: tri("יותר משחק", "More play", "Больше игры"),
  sample: tri("דוגמה · קבלת הגשה", "Example · Serve receive", "Пример · Приём подачи"),
  groups: tri("קבוצות תרגול", "Practice groups", "Группы"),
  each: tri("כדור אחד לכל קבוצה", "One ball per group", "По мячу на группу"),
  watch: tri("סבב תצפית", "Observation rounds", "Наблюдение"),
  instruction: tri(
    "מספרים את הקבוצות לפי התרשים. כל מאמן מתמקד בקבוצה אחת בכל חלון. שאר הקבוצות ממשיכות באותו תרגיל.",
    "Number groups as shown. Each coach watches one group per window. All groups keep practising the same drill.",
    "Пронумеруйте группы по схеме. Каждый тренер наблюдает за одной группой за раз. Все группы продолжают выполнять одно задание.",
  ),
  key: tri(
    "תרגיל החיבור · דקות מתחילת האימון",
    "Link drill · Minutes from practice start",
    "Связка · Минуты от начала тренировки",
  ),
  group: tri("קבוצה", "Group", "Группа"),
  coach: tri("מאמן", "Coach", "Тренер"),
  observe: tri(
    "בשלושה ניסיונות של הקבוצה בודקים",
    "In three group attempts, check",
    "За три попытки группы проверьте",
  ),
  extra: tri("כדורים בצד", "Spare balls", "Запасные мячи"),
  count: tri("משתתפים", "Players", "Игроки"),
  touch: tri("טכניקה", "Technique", "Техника"),
  connect: tri("חיבור", "Link", "Связка"),
  finish: tri("משחק", "Play", "Игра"),
  session: tri(
    "תכנון לדוגמה בלבד. לא נרשמים ציונים.",
    "Planning aid only. No scores are recorded.",
    "Ориентир для тренера. Оценки не записываются.",
  ),
  switch: tri(
    "בקבוצה של שניים מחזירים לשותף. בשלושה מוסיפים יעד נפרד. ברביעייה הרביעי צופה לפי הדגש ונכנס במקום הזורק בניסיון הבא. מסובבים תפקידים.",
    "In pairs return to the feeder. With three, add a separate target. With four, the fourth watches the cue and replaces the feeder next turn. Rotate roles.",
    "В парах возвращайте мяч подающему. В тройках третий служит целью. В четвёрках четвёртый следит за заданием и в следующей попытке заменяет подающего. Меняйтесь ролями.",
  ),
};

const focus = {
  rally: {
    metric: tri(
      "האם היו שלוש נגיעות לפני החזרת הכדור?",
      "Did the group use three contacts before returning the ball?",
      "Было ли три касания до возврата мяча?",
    ),
  },
  receive: {
    metric: tri(
      "האם היעד קיבל את הכדור בטווח צעד אחד?",
      "Was the pass within one step of the target?",
      "Дошёл ли мяч до цели в пределах одного шага?",
    ),
    control: tri("לקרוא את הכדור הראשון", "Read the first ball", "Чтение подачи"),
    controlTask: tri(
      "זורקים כדור בקשת קצרה ימינה או שמאלה. קוראים ״שלי״, זזים מאחורי הכדור ומכוונים באמות לידיים של היעד.",
      "Toss a gentle arc to either side. Call mine, move behind the ball and pass to the target’s hands.",
      "Мягкий наброс слева или справа. Скажите «я», выйдите за мяч и направьте его снизу в руки партнёру.",
    ),
    controlCue: tri(
      "תנועה מוקדמת, משטח יציב למטרה.",
      "Move early and hold the platform towards the target.",
      "Ранний выход, ровная платформа к цели.",
    ),
    controlEasy: tri(
      "זורקים ישירות למקבל ממרחק קצר.",
      "Feed straight at the passer from close range.",
      "Набрасывайте прямо на принимающего с близкого расстояния.",
    ),
    controlHard: tri(
      "משנים עומק בלי להכריז מראש.",
      "Vary the depth without warning.",
      "Чередуйте короткие и глубокие мячи без подсказки.",
    ),
    link: tri("קבלה ובנייה להתקפה", "Receive and build", "Приём и выход в атаку"),
    linkTask: tri(
      "מדמים הגשה בזריקה שטוחה ומבוקרת. מקבלים ליעד, שמרים כדור גבוה למקבל. תופסים ומחליפים.",
      "Simulate a serve with a controlled flat toss. Pass to the target who sets high back to the passer. Catch and rotate.",
      "Имитируйте подачу невысоким набросом. После приёма партнёр даёт высокий пас обратно. Поймайте мяч и смените роли.",
    ),
    linkCue: tri(
      "מקבלים לגובה שמאפשר מסירה נוספת.",
      "Give the setter time with a high pass.",
      "Дайте связующему время высоким приёмом.",
    ),
    linkEasy: tri(
      "היעד יכול לתפוס ולהרים בזריקה.",
      "Allow a catch and toss for the set.",
      "Второй мяч можно поймать и подбросить.",
    ),
    linkHard: tri(
      "מחזירים בנגיעה שלישית מבוקרת.",
      "Send a controlled third contact back.",
      "Верните мяч контролируемым третьим касанием.",
    ),
    game: tri("קבלה שמייצרת התקפה", "Side-out challenge", "Съём с приёма"),
    gameTask: tri(
      "פותחים בהגשה נוחה. בונוס לקבוצה המקבלת על קבלה בטווח צעד מהיעד ומסירה שנייה נשלטת.",
      "Start with an easy serve. The receiving team earns a bonus for a pass within one step and a controlled set.",
      "Начните с простой подачи. Принимающие получают бонус за приём в пределах шага от цели и точную вторую передачу.",
    ),
    noNet: tri("רצף קבלות ליעד", "On-target streak", "Серия точных приёмов"),
    noTask: tri(
      "זורקים לסירוגין קצר ועמוק בתוך שטח הקבוצה. סופרים קבלות ברצף בטווח צעד מהיעד.",
      "Alternate short and deep tosses inside the group area. Count consecutive passes within one step.",
      "Чередуйте короткие и глубокие набросы на своём участке. Считайте подряд приёмы в пределах шага от цели.",
    ),
    gameCue: tri("קוראים לכדור לפני המגע.", "Call before contact.", "Скажите «я» до касания."),
    gameEasy: tri(
      "מתחילים בזריקה קצרה.",
      "Start with a short toss.",
      "Начните с короткого наброса.",
    ),
    gameHard: tri(
      "משנים כיוון ועומק בכל פתיחה.",
      "Change direction and depth each rally.",
      "Меняйте направление и глубину ввода мяча.",
    ),
  },
  set: {
    metric: tri(
      "האם השותף תפס את המסירה מעל הראש בלי לזוז?",
      "Could the target catch overhead without moving?",
      "Партнёр поймал мяч над головой с места?",
    ),
    control: tri("חלון מעל המצח", "Setting window", "Окно над лбом"),
    controlTask: tri(
      "זורקים גבוה לשותף. נכנסים מתחת לכדור ומוסרים מלמעלה בקשת חזרה לידיים.",
      "Toss high to a partner. Move under the ball and set an arc back to their hands.",
      "Высокий наброс партнёру. Выйдите под мяч и верните его верхней передачей по дуге в руки.",
    ),
    controlCue: tri(
      "להגיע מתחת לכדור לפני המסירה.",
      "Get under the ball before setting.",
      "Сначала выйдите под мяч.",
    ),
    controlEasy: tri(
      "תופסים מעל המצח, בודקים כיוון וזורקים.",
      "Catch above the forehead, align and toss.",
      "Поймайте над лбом, развернитесь к цели и бросьте.",
    ),
    controlHard: tri(
      "מוסיפים צעד הצידה לפני המסירה.",
      "Add a lateral step before setting.",
      "Перед передачей сделайте шаг в сторону.",
    ),
    link: tri("מכדור ראשון למסירה", "From pass to set", "От приёма к пасу"),
    linkTask: tri(
      "פותחים בנגיעת אמות מבוקרת למוסר. המוסר פונה ליעד ומרים כדור גבוה לתפיסה מעל הראש.",
      "Feed a controlled forearm pass. The setter turns to the target and sends a high ball for an overhead catch.",
      "Передайте снизу связующему. Он разворачивается к цели и отдаёт высокий пас для ловли над головой.",
    ),
    linkCue: tri(
      "לסיים בידיים לכיוון היעד.",
      "Finish with hands towards the target.",
      "Направьте кисти к цели.",
    ),
    linkEasy: tri(
      "מחליפים את נגיעת האמות בזריקה.",
      "Replace the forearm feed with a toss.",
      "Вместо передачи снизу сделайте наброс.",
    ),
    linkHard: tri(
      "היעד נע צעד לפני שהכדור עולה.",
      "The target moves a step before the set.",
      "Цель смещается на шаг до передачи.",
    ),
    game: tri("משחקון דרך המוסר", "Play through the setter", "Игра через связующего"),
    gameTask: tri(
      "פותחים בכדור קל. בונוס על מסירה עילית בנגיעה השנייה שמאפשרת החזרה בשלישית. מחליפים מוסר כל שלושה מהלכים.",
      "Start easy. Earn a bonus for an overhead second ball that enables a third-contact return. Change setters every three rallies.",
      "Введите простой мяч. Бонус за верхнюю передачу вторым касанием с возвратом третьим. Меняйте связующего каждые три розыгрыша.",
    ),
    noNet: tri("רצף מסירות מדויקות", "Setting streak", "Серия передач"),
    noTask: tri(
      "מוסרים מלמעלה לשותף וסופרים כמה פעמים אפשר לתפוס מעל הראש ללא צעד. מתחילים מחדש אחרי פספוס.",
      "Set to a partner and count overhead catches without a step. Restart on a miss.",
      "Считайте передачи сверху, пойманные над головой без шага. После промаха начните заново.",
    ),
    gameCue: tri(
      "כדור גבוה נותן לשותף זמן.",
      "Give your partner time with height.",
      "Высокая дуга даёт партнёру время.",
    ),
    gameEasy: tri(
      "מותר לתפוס ולזרוק את הכדור הראשון.",
      "Allow a catch and toss on first contact.",
      "На первом касании разрешите ловлю и бросок.",
    ),
    gameHard: tri(
      "מחליפים יעד או מרחק בכל סבב.",
      "Change target or distance each turn.",
      "В каждом раунде меняйте цель или дистанцию.",
    ),
  },
  defend: {
    metric: tri(
      "האם כדור ההגנה עלה מספיק גבוה לנגיעה שנייה?",
      "Did the dig give time for a second contact?",
      "Хватило ли высоты мяча для второго касания?",
    ),
    control: tri("עצירה והגנה", "Stop and dig", "Остановка и защита"),
    controlTask: tri(
      "נעים בצעדי צד, עוצרים עם הזריקה ומגינים באמות על כדור נוח לצד הגוף. מכוונים גבוה בתוך שטח הקבוצה.",
      "Shuffle, stop as the partner tosses and dig a gentle ball beside the body. Keep it high inside the group area.",
      "Сместитесь приставными шагами, остановитесь в момент наброса и поднимите мяч сбоку от корпуса высоко в своей зоне.",
    ),
    controlCue: tri(
      "להתייצב ברגע הזריקה.",
      "Be balanced at release.",
      "В момент броска сохраняйте равновесие.",
    ),
    controlEasy: tri(
      "מתחילים מעמידה במקום.",
      "Start from a stationary position.",
      "Начните с места.",
    ),
    controlHard: tri(
      "בחירה מאוחרת בין שני כיוונים.",
      "Have the feeder choose a side late.",
      "Пусть партнёр поздно выбирает сторону.",
    ),
    link: tri("מהגנה לכדור חוזר", "Dig and rebuild", "Из защиты в розыгрыш"),
    linkTask: tri(
      "זריקה מבוקרת קצרה או עמוקה. מרימים בהגנה, השותף מרים בחזרה והמגן נע לתפוס את הכדור השלישי.",
      "Toss short or deep. Dig up, let the partner set back and move to catch the third ball.",
      "Короткий или глубокий наброс. Поднимите мяч в защите, партнёр пасует обратно, защитник выходит на ловлю третьего мяча.",
    ),
    linkCue: tri(
      "אחרי ההגנה חוזרים מיד לתנועה.",
      "Move again right after the dig.",
      "Сразу после защиты снова двигайтесь.",
    ),
    linkEasy: tri(
      "השותף תופס לפני המסירה.",
      "Let the partner catch before setting.",
      "Разрешите ловлю перед пасом.",
    ),
    linkHard: tri(
      "מחליפים תפיסה בהחזרה מבוקרת.",
      "Replace the catch with a controlled return.",
      "Вместо ловли выполните точный возврат.",
    ),
    game: tri("מצילים ומחזירים", "Dig to rally", "Защита и возврат"),
    gameTask: tri(
      "שולחים כדור נוח לשטח פנוי. בונוס על הגנה והחזרה נשלטת אחרי נגיעה נוספת.",
      "Send an easy ball into space. Score a bonus for a dig followed by a controlled return after another touch.",
      "Направьте простой мяч в свободную зону. Бонус за защиту и точный возврат после ещё одного касания.",
    ),
    noNet: tri("רצף הצלות", "Keep it playable", "Серия защит"),
    noTask: tri(
      "השותף זורק לסירוגין לצדדים. סופרים כדורי הגנה נשלטים שהשותף מצליח לתפוס בקבוצה.",
      "Alternate feeds to either side. Count controlled digs the partner can catch within the group.",
      "Чередуйте набросы в стороны. Считайте мячи после защиты, пойманные партнёром в своей зоне.",
    ),
    gameCue: tri(
      "קודם גובה, אחר כך דיוק.",
      "Height first, then accuracy.",
      "Сначала высота, потом точность.",
    ),
    gameEasy: tri(
      "מקצרים את המרחק ומאטים את הכדור.",
      "Shorten the distance and slow the feed.",
      "Сократите расстояние и замедлите мяч.",
    ),
    gameHard: tri(
      "מחליפים בין כדור קצר לעמוק בלי להודיע.",
      "Mix short and deep feeds without a call.",
      "Чередуйте короткие и глубокие мячи без подсказки.",
    ),
  },
};
export function focusCopy(goal: Goal, locale: Locale) {
  const base = quickCopy[locale];
  const metric = focus[goal].metric[locale];
  if (goal === "rally")
    return {
      ...base,
      metric,
      linkTask: tri(
        "מקבלים למוסר, מוסרים גבוה בחזרה למקבל או לשותף שלישי, ובנגיעה השלישית מחזירים בעדינות לידיים של מי שהתחיל את התרגיל. מחליפים תפקידים.",
        "Pass to the setter, set high to the passer or a third player, then use the third contact to return gently to the feeder’s hands. Rotate roles.",
        "Примите мяч на связующего. Высокий пас обратно или третьему игроку. Третьим касанием мягко верните мяч в руки тому, кто начал упражнение. Меняйтесь ролями.",
      )[locale],
    };
  const drills = focus[goal];
  const localized = Object.fromEntries(
    Object.entries(drills).map(([k, v]) => [k, v[locale]]),
  ) as Record<keyof typeof drills, string>;
  return { ...base, ...localized, noEasy: localized.gameEasy, noHard: localized.gameHard };
}

import type { GuideId, GuideItem } from "./guide-model";
import type { Locale } from "./locales";

export const examples = [
  "analytics",
  "tactics",
  "playerHome",
  "playerWeek",
  "decisions",
  "missionAwards",
  "playerXp",
  "skillMap",
  "academyPractice",
  "openCourt",
  "receiveCourt",
  "rallyLab",
  "quickPlan",
  "library",
  "courtPlan",
  "attendance",
  "livePractice",
  "calendar",
  "addSession",
  "matchLab",
  "coachReports",
  "familyCenter",
  "connection",
] as const satisfies readonly GuideId[];
export type Example = (typeof examples)[number];
export const exampleSrc = (id: Example, locale: Locale) => `/examples/${id}-${locale}.webp`;

// Only take destinations already filtered by the guide's role, context, flags and search.
export function previewsFor(items: GuideItem[]) {
  return examples.flatMap((id) => {
    const item = items.find((entry) => entry.id === id);
    return item ? [{ id, item }] : [];
  });
}

// Short title, screen-reader description, question and explanation for each frozen example.
type Caption = [string, string, string, string];
export const captions: Record<Locale, Record<Example, Caption>> = {
  he: {
    connection: [
      "חיבור וגרסה",
      "גרסת האפליקציה וגרסת האתר תואמות אחרי בדיקת חיבור",
      "מה עושים אם הגרסאות שונות?",
      "שומרים עבודה פתוחה ופותחים מחדש את האפליקציה. בודקים בנפרד מה נשמר ליד כל פעולה.",
    ],
    familyCenter: [
      "שבוע במרכז ההורים",
      "נוכחות בשניים משלושה אימונים שסומנו ושיא של 280 ס״מ בדרך ל־285.",
      "מה פירוש 50% ליד היעד?",
      "נקודת הפתיחה הייתה 275 ס״מ. השיפור הוא 5 ס״מ מתוך 10 הדרושים ליעד.",
    ],
    coachReports: [
      "דוחות למאמן",
      "דוח לדוגמה על שלושה משחקים עם פירוט קבלה ויעד לאימון.",
      "מה כדאי לבדוק באימון הבא?",
      "בדוגמה שיעור הקבלות החיוביות ירד ב־6.4 נקודות אחוז. אפשר לתרגל קבלה משלושה כיוונים ולמדוד שוב.",
    ],
    matchLab: [
      "השוואת משחקים",
      "שתי מפות קבלה משני משחקים עם מספר הניסיונות בכל אזור.",
      "מה מסמן קו במקום אחוז?",
      "אין ניסיונות מתועדים. בדקו כמה ניסיונות יש בכל צד לפני שמסיקים מסקנות.",
    ],
    academyPractice: [
      "שינוי מצב",
      "בחירת אזור במגרש כשהחסימה סוגרת אלכסון.",
      "מה משתנה כשהחסימה זזה?",
      "בודקים מה נשאר פנוי. אחרי בחירה מופיע הסבר.",
    ],
    openCourt: [
      "קריאת הגנה",
      "מגרש עם חסימה, הגנה ושלושה יעדי התקפה.",
      "מה לבדוק קודם?",
      "איפה החסימה ואיזה שטח נשאר פנוי מאחוריה.",
    ],
    receiveCourt: [
      "קבלת הגשה",
      "מסלול הגשה ושלושה מקבלים.",
      "מה בוחרים אחרי המקבל?",
      "יעד לקבלה שמאפשר מסירה שנייה.",
    ],
    rallyLab: [
      "שלוש נגיעות",
      "אנימציה של קבלה, מסירה והתקפה.",
      "איך חוזרים לנגיעה הראשונה?",
      "בוחרים קבלה כדי לראות שוב מאיפה התחיל המהלך.",
    ],
    quickPlan: [
      "חלונות תצפית",
      "קבוצות במגרש וחלונות זמן לכל קבוצה.",
      "על מי מסתכלים עכשיו?",
      "לוחצים על חלון זמן והקבוצה המתאימה מוארת.",
    ],
    library: [
      "תרגילי מגרש",
      "כרטיסי תרגילים עם תרשים, רמה ומשך.",
      "איך רואים את שלבי התרגיל?",
      "פותחים כרטיס ובוחרים שלב באיור.",
    ],
    courtPlan: [
      "סבב תחנות",
      "שלוש קבוצות מתחלפות בין שלוש תחנות.",
      "מי עובר לתחנה הראשונה בסבב השני?",
      "קבוצה C. המספרים מציינים מקומות בקבוצה, בלי שמות.",
    ],
    attendance: [
      "נוכחות מהירה",
      "נוכחות לדוגמה לפני תחילת סבב.",
      "איך חוסכים לחיצות?",
      "בוחרים את כל מי שטרם סומנו ומסירים את מי שלא הגיעו לפני השמירה.",
    ],
    livePractice: [
      "תצפית חיה",
      "שעון ותיעוד ניסיון בלחיצה עם שמות דוגמה.",
      "מה עושים אם לא ראינו ניסיון?",
      "משאירים ללא סימון. אפשר לחזור מהסיכום.",
    ],
    calendar: [
      "לוח הקבוצה",
      "בחירת יום בלוח האימונים.",
      "איך רואים מתי מתחיל האימון?",
      "בוחרים את היום ופותחים את האימון כדי לראות את השעה והמקום.",
    ],
    addSession: [
      "ארבעה שבועות",
      "דקות אימון מתוכננות לפי שבוע.",
      "האם הגרף מציג נוכחות בפועל?",
      "הגרף מסכם את זמן האימונים המתוכנן ללא אירועים שבוטלו.",
    ],
    playerXp: [
      "מדליות ו־XP",
      "שלוש מדליות מתוך ארבע, 75 נקודות ואות על שבועיים ברצף.",
      "למה הרצף לא מוסיף עוד 25 נקודות?",
      "האות מציין התמדה. המדליה הרביעית תיפתח עם סימון המשימה הקבוצתית לאחר ביצועה.",
    ],
    skillMap: [
      "מפת מיומנויות",
      "סיכום אישי של קבלה, מסירה, התקפה, הגנה וסיבוב בסבב תרגול.",
      "מה קורה אחרי שמתקנים טעות?",
      "המיומנות מסומנת כתיקון. ציון הניסיון הראשון נשאר כמו שהיה, כדי שאפשר יהיה לראות מה למדנו.",
    ],
    playerHome: [
      "הדרך ליעד",
      "גובה הנגיעה עלה מ־275 ל־280 ס״מ. היעד הוא 285 ס״מ.",
      "למה הטבעת מראה 50%?",
      "כדי להגיע ליעד נדרש שיפור של 10 ס״מ. כבר נוספו 5 ס״מ, בדיוק מחצית מהפער.",
    ],
    analytics: [
      "מפת נחיתות",
      "שלושה כדורים מנצחים נחתו באזור 1 ואחד באזור 6.",
      "מה אומר ה־75% באזור 1?",
      "שלושה מארבעת הכדורים המנצחים עם יעד מתועד נחתו שם. כדי לדעת מה אחוז ההצלחה בהתקפה צריך לספור גם את שאר הניסיונות.",
    ],
    tactics: [
      "מערך 5–1",
      "מגרש עם שישה שחקנים. הליברו בצהוב במרכז הקו האחורי ו־MB1 בספסל.",
      "איפה הליברו ברגע ההגשה?",
      "העיגול הצהוב L נמצא באזור 6. הליברו החליף את חוסם האמצע MB1, שמופיע מתחת למגרש.",
    ],
    playerWeek: [
      "השבוע שלי",
      "נוכחות בשני אימונים מתוך שלושה, אימון אחד שהושלם ומבדק קפיצה אחד.",
      "איך נפתח הישג ההתמדה?",
      "נרשמה נוכחות בשני אימונים השבוע. המספר 2 מתוך 3 מתייחס לאימונים שבהם סומנה נוכחות.",
    ],
    decisions: [
      "חמש החלטות",
      "שאלה על כדור בין שני מקבלים עם שישה אזורי מגרש לבחירה.",
      "מי קורא ״שלי״ בכדור שבין שני אזורים?",
      "לפי התיאום בדוגמה האחריות היא של המקבל החיצוני. מחפשים את האזור הקרוב לקו הצד ולא את אזור 6 שבמרכז.",
    ],
    missionAwards: [
      "הישגים",
      "שלושה הישגים פתוחים, יעד אישי, אישי וקבוצתי ושבועיים ברצף.",
      "מה צריך בשביל שבועיים ברצף?",
      "לסמן את המשימה האישית בשני שבועות רצופים. להישג המשולב צריך לסמן את שתי המשימות באותו שבוע.",
    ],
  },
  en: {
    connection: [
      "Connection and version",
      "App and site versions match after a connection check",
      "What if the versions differ?",
      "Save your work and reopen the app. Check each action separately for save confirmation.",
    ],
    familyCenter: [
      "A week in the parent center",
      "Two of three recorded practices attended and a best of 280 cm towards 285 cm.",
      "What does 50% mean here?",
      "Starting at 275 cm, the athlete gained 5 of the 10 cm needed to reach the goal.",
    ],
    coachReports: [
      "Coach reports",
      "Sample three-match report with reception details and a practice goal.",
      "What should we check next?",
      "Positive reception fell by 6.4 percentage points in the example. Try passing from three angles and measure again.",
    ],
    matchLab: [
      "Match comparison",
      "Two reception charts showing attempts by contact zone.",
      "What does a dash mean?",
      "No attempts were recorded. Check sample sizes before comparing rates.",
    ],
    academyPractice: [
      "Switch play",
      "Pick a zone when the block closes cross-court.",
      "What changes when the block shifts?",
      "Check which space opens up. Each pick reveals a reason.",
    ],
    openCourt: [
      "Read the defence",
      "Block, defenders and three attack targets.",
      "What should I look for first?",
      "Locate the block and the space behind it.",
    ],
    receiveCourt: [
      "Serve reception",
      "Serve path and three receivers.",
      "What comes after choosing a passer?",
      "Choose a target that leaves the second touch playable.",
    ],
    rallyLab: [
      "Three touches",
      "Animated pass, set and attack.",
      "How do I replay the start?",
      "Select reception to see the first contact again.",
    ],
    quickPlan: [
      "Observation windows",
      "Court groups and their time slots.",
      "Who do I watch now?",
      "Tap a time slot to highlight the group.",
    ],
    library: [
      "Court drills",
      "Illustrated drill cards with duration and level.",
      "How do I follow a route?",
      "Open a card and select a step in its diagram.",
    ],
    courtPlan: [
      "Station rotation",
      "Three groups rotating through three stations.",
      "Who starts at station one in round two?",
      "Group C. Numbers stand for anonymous roster slots.",
    ],
    attendance: [
      "Quick attendance",
      "Sample roster before a round.",
      "How can I save taps?",
      "Select everyone unmarked and remove absentees before saving.",
    ],
    livePractice: [
      "Live observation",
      "Timer and one-tap results with sample names.",
      "What if I missed an attempt?",
      "Leave it blank. Return from the summary.",
    ],
    calendar: [
      "Team calendar",
      "Select a day on the training calendar.",
      "When does practice start?",
      "Select the day and open the practice to check the time and venue.",
    ],
    addSession: [
      "Four weeks",
      "Planned training minutes per week.",
      "Does this show actual attendance?",
      "It totals scheduled minutes excluding cancelled sessions.",
    ],
    playerXp: [
      "Medals and XP",
      "Three of four medals, 75 points and a two-week streak.",
      "Why doesn’t the streak add another 25 XP?",
      "The streak celebrates consistency. Earn the fourth medal by marking the team mission after completing it.",
    ],
    skillMap: [
      "Skill map",
      "Round summary for reception, setting, attack, defence and rotation.",
      "What changes when I fix a mistake?",
      "The skill is marked as corrected. The first score stays the same so you can see what you learned.",
    ],
    playerHome: [
      "My goal",
      "Touch height rose from 275 to 280 cm. The target is 285 cm.",
      "Why does the ring show 50%?",
      "The goal requires a gain of 10 cm. The 5 cm gained so far cover half the gap.",
    ],
    analytics: [
      "Landing map",
      "Three winners landed in zone 1 and one in zone 6.",
      "What does 75% in zone 1 mean?",
      "Three of the four winners with a known landing spot landed there. Calculating attack success also requires the other attempts.",
    ],
    tactics: [
      "5–1 rotation",
      "Six players on court with a yellow libero at middle back and MB1 on the bench.",
      "Where is the libero at serve contact?",
      "The yellow L is in zone 6. The libero replaced middle blocker MB1, shown below the court.",
    ],
    playerWeek: [
      "My week",
      "Two of three practices attended, one workout completed and one jump test.",
      "How did this player earn Consistency?",
      "Attendance was recorded at two practices this week. The 2 out of 3 counts only practices where attendance was marked.",
    ],
    decisions: [
      "Five decisions",
      "A serve between two passers with six court zones to choose from.",
      "Who calls “mine” on the seam?",
      "In this example the outside passer owns the seam. Look for the zone by the sideline rather than zone 6 in the middle.",
    ],
    missionAwards: [
      "Badges",
      "All three weekly badges earned for solo, combined and consecutive missions.",
      "What earns Two in a row?",
      "Mark your personal mission two weeks running. Marking both missions in the same week earns the combined badge.",
    ],
  },
  ru: {
    connection: [
      "Связь и версия",
      "Версии приложения и сайта совпадают после проверки связи",
      "Что делать, если версии различаются?",
      "Сохраните работу и снова откройте приложение. Проверьте подтверждение сохранения для каждого действия.",
    ],
    familyCenter: [
      "Неделя в центре родителей",
      "Посещение двух из трёх отмеченных тренировок и результат 280 см при цели 285 см.",
      "Что означает 50% рядом с целью?",
      "Стартовый результат — 275 см. Прибавка составила 5 см из 10 см до цели.",
    ],
    coachReports: [
      "Отчёты тренера",
      "Пример отчёта за три матча с разбором приёма и целью тренировки.",
      "Что проверить на тренировке?",
      "В примере доля позитивных приёмов снизилась на 6,4 процентного пункта. Повторите приём с трёх направлений и снова измерьте результат.",
    ],
    matchLab: [
      "Сравнение матчей",
      "Две карты приёма с числом попыток по зонам касания.",
      "Что означает прочерк?",
      "Попытки не отмечены. Перед сравнением проверьте размер выборки.",
    ],
    academyPractice: [
      "Смена ситуации",
      "Выбор зоны при закрытой диагонали.",
      "Что меняется при смещении блока?",
      "Ищите свободное место. После ответа появится пояснение.",
    ],
    openCourt: [
      "Чтение защиты",
      "Блок, защита и три цели для удара.",
      "Что смотреть сначала?",
      "Найдите блок и свободное место за ним.",
    ],
    receiveCourt: [
      "Приём подачи",
      "Траектория подачи и три принимающих.",
      "Что выбрать после игрока?",
      "Цель приёма, удобную для второй передачи.",
    ],
    rallyLab: [
      "Три касания",
      "Анимация приёма, передачи и удара.",
      "Как вернуться к первому касанию?",
      "Выберите приём, чтобы снова увидеть начало.",
    ],
    quickPlan: [
      "Окна наблюдения",
      "Группы на площадке и время наблюдения.",
      "За кем наблюдать сейчас?",
      "Нажмите на интервал, чтобы выделить группу.",
    ],
    library: [
      "Упражнения",
      "Карточки со схемой, временем и уровнем.",
      "Как посмотреть этапы?",
      "Откройте карточку и выберите этап на схеме.",
    ],
    courtPlan: [
      "Смена станций",
      "Три группы на трёх станциях.",
      "Кто на первой станции во втором раунде?",
      "Группа C. Номера обозначают места в группах без имён.",
    ],
    attendance: [
      "Явка",
      "Пример списка игроков перед началом.",
      "Как поставить отметки быстрее?",
      "Выберите всех без отметки и снимите выбор с отсутствующих перед сохранением.",
    ],
    livePractice: [
      "Наблюдение",
      "Таймер и отметки в одно касание. Имена вымышлены.",
      "Что делать, если пропустили попытку?",
      "Оставьте поле пустым. Вернитесь из итогов.",
    ],
    calendar: [
      "Календарь команды",
      "Выбор дня в календаре тренировок.",
      "Когда начнётся занятие?",
      "Выберите день и откройте тренировку, чтобы узнать время и место.",
    ],
    addSession: [
      "Четыре недели",
      "Плановые минуты по неделям.",
      "Это фактическая посещаемость?",
      "Здесь учитывается плановое время без отменённых занятий.",
    ],
    playerXp: [
      "Медали и XP",
      "Три медали из четырёх, 75 очков и знак за две недели подряд.",
      "Почему серия не даёт ещё 25 очков?",
      "Это знак регулярности. Для четвёртой медали выполните командную задачу и отметьте её.",
    ],
    skillMap: [
      "Карта навыков",
      "Итоги раунда по приёму, передаче, атаке, защите и переходу.",
      "Что изменится после исправления ошибки?",
      "На карте появится отметка об исправлении. Первый результат сохранится до конца раунда для сравнения.",
    ],
    playerHome: [
      "Моя цель",
      "Высота касания выросла с 275 до 280 см. Цель — 285 см.",
      "Почему на кольце 50%?",
      "Для достижения цели нужно прибавить 10 см. Уже есть прибавка 5 см — это половина пути.",
    ],
    analytics: [
      "Карта попаданий",
      "Три выигрышных мяча попали в зону 1 и один в зону 6.",
      "Что значат 75% в зоне 1?",
      "Туда попали три из четырёх выигрышных мячей с известным местом приземления. Для оценки успешности атак нужны и остальные попытки.",
    ],
    tactics: [
      "Расстановка 5–1",
      "Шесть игроков на площадке. Либеро выделен жёлтым в центре задней линии, MB1 на скамейке.",
      "Где либеро в момент подачи?",
      "Жёлтый кружок L в зоне 6. Либеро заменил центрального блокирующего MB1, который показан под площадкой.",
    ],
    playerWeek: [
      "Моя неделя",
      "Две тренировки из трёх, одно выполненное задание и один тест прыжка.",
      "Как получить награду за постоянство?",
      "За неделю отмечено участие в двух тренировках. В показатель 2 из 3 входят только занятия с отметками посещаемости.",
    ],
    decisions: [
      "Пять решений",
      "Подача в стык двух принимающих и шесть зон на выбор.",
      "Кто кричит «Мой!» на стыке зон?",
      "В этом примере за стык отвечает крайний принимающий. Ищите зону у боковой линии, а не зону 6 в центре.",
    ],
    missionAwards: [
      "Награды",
      "Получены все три награды за личное и командное задания и за серию.",
      "Как получить награду за две недели подряд?",
      "Отметьте личное задание две недели подряд. Отметив оба задания за одну неделю, получите награду за их сочетание.",
    ],
  },
};

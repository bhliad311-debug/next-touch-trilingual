import type { Locale } from "./locales";
import type { Skill } from "./player-attempts";
type Copy = {
  title: string;
  demo: string;
  end: string;
  period: string;
  scope: string;
  team: string;
  side: string;
  internal: string;
  empty: string;
  load: string;
  error: string;
  retry: string;
  coverage: string;
  games: string;
  attempts: string;
  latest: string;
  prior: string;
  change: string;
  units: string;
  small: string;
  choose: string;
  drop: string;
  volume: string;
  goal: string;
  hint: string;
  names: Record<Skill, [string, string, string]>;
};
export const reportCopy: Record<Locale, Copy> = {
  he: {
    title: "דוחות למאמן",
    demo: "הדגמה · נתונים מומצאים",
    end: "המשחק האחרון בדוח",
    period: "מספר משחקים",
    scope: "דוח עבור",
    team: "כל הקבוצה",
    side: "צד במשחק פנימי",
    internal: "פנימי",
    empty: "הדוח ייפתח אחרי סיום המשחק הראשון.",
    load: "מכינים דוח…",
    error: "אין גישה מלאה לנתונים. הדוח הוסתר.",
    retry: "טעינה מחדש",
    coverage: "משחקים עם תיעוד",
    games: "משחקים",
    attempts: "ניסיונות",
    latest: "משחק אחרון",
    prior: "קודמים יחד",
    change: "שינוי",
    units: "נק׳ אחוז",
    small: "פחות מ־10 ניסיונות. כדאי לתעד עוד לפני בחירת דגש.",
    choose: "אפשר לבחור מדד כדי לראות את הפירוט שלו.",
    drop: "הירידה הגדולה ביותר לעומת המשחקים הקודמים בתקופה",
    volume: "המדד עם הכי הרבה תיעוד בתקופה",
    goal: "יעד לבדיקה באימון הבא",
    hint: "הדוח כולל רק פעולות שתועדו בצד שנבחר. מקף מציין שאין נתונים. שינוי מוצג מ־10 ניסיונות בכל צד של ההשוואה. זהו כלל להצגת נתונים, ותיעוד חלקי עלול להטות אותם.",
    names: {
      receive: [
        "קבלה חיובית",
        "חיובית · נשארה במשחק · טעות",
        "בקבלה משלושה כיוונים, לקרוא ״שלי״ ולכוון למוסר. לספור קבלות חיוביות מתוך 10 ולנסות לשפר באחת בסבב השני.",
      ],
      attack: [
        "יעילות התקפה",
        "מנצחת · המשך · טעות. יעילות = (מנצחות פחות טעויות) חלקי כלל ההתקפות",
        "לסמן מטרה בקו ומטרה באלכסון. בהתקפה מבוקרת לבחור את המטרה הפנויה ולספור פגיעות מתוך 10.",
      ],
      serve: [
        "הגשות בפנים",
        "אייס · במשחק · טעות. אייס נכלל בהגשות בפנים",
        "שני סבבים של 5 הגשות לאזור עמוק. לבדוק כמה נכנסו וכמה הגיעו ליעד.",
      ],
      dig: [
        "הגנה מוצלחת",
        "הצלה · החטאה",
        "בזוגות, למסור כדורים לסירוגין לשני הצדדים. לספור מתוך 10 כמה הצלות אפשרו מגע שני.",
      ],
      block: [
        "חסימה לנקודה",
        "נקודה · נגיעה · החטאה",
        "לתרגל קריאת מוסר מול תוקף בשני צדי הרשת. לבדוק ב־10 מהלכים כמה פעמים החסימה נסגרה בזמן.",
      ],
    },
  },
  en: {
    title: "Coach reports",
    demo: "Demo · fictional data",
    end: "Last match in report",
    period: "Number of matches",
    scope: "Report for",
    team: "Whole team",
    side: "Side in internal match",
    internal: "Internal",
    empty: "Finish one match to open a report.",
    load: "Preparing report…",
    error: "Some data is unavailable. Report hidden.",
    retry: "Retry",
    coverage: "Matches with records",
    games: "Matches",
    attempts: "Attempts",
    latest: "Latest match",
    prior: "Earlier combined",
    change: "Change",
    units: "pp",
    small: "Fewer than 10 attempts. Record more before choosing a focus.",
    choose: "Pick a metric for a breakdown.",
    drop: "Largest decline versus earlier matches in this period",
    volume: "Most recorded skill in this period",
    goal: "Next practice target",
    hint: "Only recorded actions for the selected side count. A dash means no data. Change is shown with at least 10 attempts on each side of the comparison. This is a display rule. Incomplete tracking can skew results.",
    names: {
      receive: [
        "Positive reception",
        "Positive · playable · error",
        "Receive from three angles. Call the ball and pass to the setter. Count positive passes out of 10 and aim for one more in round two.",
      ],
      attack: [
        "Attack efficiency",
        "Kills · defended · errors. Efficiency = (kills − errors) / attempts",
        "Mark a line and a cross-court target. Choose the open one on a controlled swing. Count hits out of 10.",
      ],
      serve: [
        "Serves in",
        "Aces · in play · errors. Aces count as in",
        "Serve two rounds of five to a deep target. Count serves in and target hits separately.",
      ],
      dig: [
        "Digs saved",
        "Saved · missed",
        "In pairs, alternate feeds left and right. Count how many digs out of 10 allow a second contact.",
      ],
      block: [
        "Stuff blocks",
        "Stuff · touch · missed",
        "Read the setter against both pins. Count how many times the block closes on time in 10 plays.",
      ],
    },
  },
  ru: {
    title: "Отчёты тренера",
    demo: "Демо · вымышленные данные",
    end: "Последний матч отчёта",
    period: "Количество матчей",
    scope: "Отчёт по участнику",
    team: "Вся команда",
    side: "Сторона в двусторонней игре",
    internal: "Двусторонняя игра",
    empty: "Отчёт появится после первого завершённого матча.",
    load: "Подготовка отчёта…",
    error: "Нет доступа ко всем данным. Отчёт скрыт.",
    retry: "Повторить",
    coverage: "Матчи с записями",
    games: "Матчи",
    attempts: "Попытки",
    latest: "Последний матч",
    prior: "Ранее суммарно",
    change: "Изменение",
    units: "п. п.",
    small: "Меньше 10 попыток. Перед выбором задачи соберите больше данных.",
    choose: "Выберите показатель для разбора.",
    drop: "Самое большое снижение по сравнению с предыдущими матчами периода",
    volume: "Самый часто отмечаемый навык периода",
    goal: "Цель следующей тренировки",
    hint: "Учитываются только записанные действия выбранной стороны. Прочерк означает отсутствие данных. Изменение показано от 10 попыток в каждой выборке. Это правило отображения. Неполная запись может исказить результат.",
    names: {
      receive: [
        "Позитивный приём",
        "Позитивный · в игре · ошибка",
        "Приём с трёх направлений. Назовите мяч своим и направьте его связующему. Посчитайте позитивные приёмы из 10 и во второй серии улучшите результат на один.",
      ],
      attack: [
        "Эффективность атаки",
        "Выигрыш · в игре · ошибка. Эффективность = (выигрыш − ошибки) / попытки",
        "Разметьте две цели по линии и диагонали. Атакуйте в свободную зону и посчитайте попадания из 10.",
      ],
      serve: [
        "Подачи в площадку",
        "Эйс · в игре · ошибка. Эйс учитывается как точная подача",
        "Две серии по пять подач в глубину. Отдельно посчитайте попадания в площадку и в цель.",
      ],
      dig: [
        "Успешная защита",
        "Поднято · пропущено",
        "В парах направляйте мяч то влево, то вправо. Сколько из 10 защит позволило сделать второе касание?",
      ],
      block: [
        "Блок на очко",
        "Очко · касание · мимо",
        "Читайте связующего при атаках с обоих краёв. Сколько раз из 10 блок закрылся вовремя?",
      ],
    },
  },
};

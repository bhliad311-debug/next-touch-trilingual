import { guideFor, type GuideAccess, type GuideId } from "./guide-model";
import type { Locale } from "./locales";

// Newest first. Publish a new number, never reuse one. A feature must already have
// a localized guide entry and authorized destination before it can appear here.
type Release = { version: string; title: Record<Locale, string>; features: readonly GuideId[] };
export const releases = [
  {
    version: "4.2",
    title: { he: "עוזר למידה אישי", en: "Personal study assistant", ru: "Личный помощник в учёбе" },
    features: ["studyAssistant"],
  },
  {
    version: "4.1",
    title: { he: "סימולטור משחק 5–1", en: "5–1 match simulator", ru: "Симулятор матча 5–1" },
    features: ["tactics"],
  },
  {
    version: "4.0",
    title: { he: "מעבדת וידאו", en: "Video lab", ru: "Видеолаборатория" },
    features: ["clips"],
  },
  {
    version: "3.9",
    title: { he: "בדיקת גרסה ונוכחות באימון", en: "Version check and attendance", ru: "Проверка версии и посещаемость" },
    features: ["connection", "livePractice"],
  },
  {
    version: "3.8",
    title: { he: "חיבור ושמירה באימון", en: "Connection and saving", ru: "Связь и сохранение" },
    features: ["connection", "attendance"],
  },
  {
    version: "3.7",
    title: { he: "מרכז הורים", en: "Parent center", ru: "Центр родителей" },
    features: ["familyCenter"],
  },
  {
    version: "3.6",
    title: { he: "דוחות למאמן", en: "Coach reports", ru: "Отчёты тренера" },
    features: ["coachReports"],
  },
  {
    version: "3.5",
    title: { he: "השוואת משחקים", en: "Match comparison", ru: "Сравнение матчей" },
    features: ["matchLab"],
  },
  {
    version: "3.4.1",
    title: {he:"תחנות, יעדים וקריאת משחק",en:"Stations, goals and court reads",ru:"Станции, цели и чтение игры"},
    features: ["academyPractice","courtPlan","livePractice","gallery"],
  },
  {
    version: "3.4",
    title: {he:"אימון חי ועונה",en:"Live practice and season",ru:"Тренировка в зале и сезон"},
    features: ["livePractice","attendance","runSession"],
  },
  {
    version: "3.3",
    title: {he:"ספריית תרגילים מאוירת",en:"Illustrated exercise library",ru:"Библиотека упражнений со схемами"},
    features: ["library"],
  },
  {
    version: "3.2",
    title: {he:"בונה מערכי אימון לצוות",en:"Practice builder for coaches",ru:"Конструктор тренировок для тренеров"},
    features: ["quickPlan"],
  },
  {
    version: "3.1.6",
    title: {he:"האקדמיה לפי תפקיד",en:"Academy by position",ru:"Академия по амплуа"},
    features: ["academyPractice"],
  },
  {
    version: "3.1.5",
    title: {he:"מה עושים היום?",en:"What’s next today?",ru:"Что сегодня в плане?"},
    features: ["today"],
  },
  {
    version: "3.1.4",
    title: {he:"סיור אישי והיסטוריית עדכונים בתמונות",en:"A personal tour and visual release history",ru:"Личный тур и история обновлений в картинках"},
    features: ["tour", "gallery"],
  },
  {
    version: "3.1.3",
    title: {he:"Explore · המדריך החזותי",en:"Explore · Visual guide",ru:"Explore · Гид в картинках"},
    features: ["gallery"],
  },
  {
    version: "3.1.2",
    title: {he:"סרגל ניווט לפי התפקיד שלך",en:"Navigation for your role",ru:"Навигация по ролям"},
    features: ["today"],
  },
  {
    version: "3.1.1",
    title: {he:"גישה מהירה לעדכונים ותיקון הקישור למשחקים",en:"Quick access to updates and a fix for match links",ru:"Быстрый доступ к обновлениям и исправление ссылок на матчи"},
    features: ["news", "games"],
  },
  {
    version: "3.1",
    title: {he:"הסיכום השבועי שלי ומגמות במשחק",en:"Weekly recap and match trends",ru:"Итоги недели и динамика матчей"},
    features: ["playerHub", "analytics"],
  },
  {
    version: "3.0",
    title: {he:"Player Hub · מהמשחק לתרגול הבא",en:"Player Hub · From match to next drill",ru:"Player Hub · От матча к следующему упражнению"},
    features: ["playerHub", "analytics"],
  },
  {
    version: "2.9",
    title: {he:"Smart Training · שמונה שבועות של תרגול",en:"Smart Training · Eight weeks of practice",ru:"Smart Training · Восемь недель тренировок"},
    features: ["practiceFocus"],
  },
  {
    version: "2.8",
    title: {he:"Smart Training · מהמשחק לתוכנית שבועית",en:"Smart Training · From matches to weekly practice",ru:"Smart Training · От матча к плану на неделю"},
    features: ["practiceFocus"],
  },
  {
    version: "2.7",
    title: {he:"Player DNA · חמש מיומנויות בגרף אחד",en:"Player DNA · Five skills on one radar",ru:"Player DNA · Пять навыков на одном графике"},
    features: ["analytics"],
  },
  {
    version: "2.6",
    title: {he:"עשרה מצבי משחק בחמישה תפקידים",en:"Ten court reads across five positions",ru:"Десять игровых ситуаций для пяти позиций"},
    features: ["roleTrack"],
  },
  {
    version: "2.5",
    title: {he:"שלוש נגיעות מקבלה להתקפה",en:"Three touches from pass to attack",ru:"Три касания от приёма до атаки"},
    features: ["tactics"],
  },
  {
    version: "2.4",
    title: {he:"מתכננים מהלך בלוח 5–1",en:"Plan your play on the 5–1 board",ru:"Спланируйте розыгрыш на доске 5–1"},
    features: ["tactics"],
  },
  {
    version: "2.3",
    title: {he:"קוראים את ההגשה ובונים קבלה",en:"Read the serve and direct the pass",ru:"Прочитайте подачу и направьте приём"},
    features: ["receiveCourt"],
  },
  {
    version: "2.2",
    title: {he:"איפה השטח הפנוי? שלוש התקפות ביום",en:"Find the gap in three daily attacks",ru:"Найдите свободную зону за три атаки"},
    features: ["openCourt"],
  },
  {
    version: "2.1.4",
    title: {he:"רצף הנקודות וספריות משודרגות",en:"Recent points and refreshed libraries",ru:"Последние очки и новые библиотеки"},
    features: ["games", "library", "lessons", "feedback", "account"],
  },
  {
    version: "2.1.3",
    title: {he:"מי עושה את הצעד הבא?",en:"Who takes the next step?",ru:"За кем следующий шаг?"},
    features: ["ownerCenter", "roster", "guardians", "account"],
  },
  {
    version: "2.1.2",
    title: { he: "מהאימון הבא עד ליעד שלך", en: "From practice to your goal", ru: "От тренировки к цели" },
    features: ["today", "calendar", "tactics", "progress"],
  },
  {
    version: "2.1.1",
    title: { he: "יומן הרגלים ותצוגה חדשה", en: "Habit journal and a fresh layout", ru: "Дневник привычек и новый дизайн" },
    features: ["habits", "appearance"],
  },
  {
    version: "2.1",
    title: { he: "איפה הכדור היה צריך לנחות?", en: "Find the right zone", ru: "Найди нужную зону" },
    features: ["roleTrack", "development"],
  },
  {
    version: "2.0",
    title: { he: "מגלים את התפקיד על המגרש", en: "Find your role on court", ru: "Своя роль на площадке" },
    features: ["development","roleTrack"],
  },
  {
    version: "1.9",
    title: { he: "מהמשחק לאימון הבא", en: "From the match to practice", ru: "От матча к тренировке" },
    features: ["practiceFocus"],
  },
  {
    version: "1.8",
    title: {he: "שני צדי ההתקפה", en: "Attack from either wing", ru: "Атака с обоих краёв"},
    features: ["quickPlan", "attackSide"],
  },
  {
    version: "1.7",
    title: {he: "מקבלה להתקפה בשלוש נגיעות", en: "From pass to attack in three touches", ru: "От приёма до атаки за три касания"},
    features: ["rallyLab"],
  },
  {
    version: "1.6",
    title: {he: "מדליות שבועיות ומפת מיומנויות", en: "Weekly medals and skill map", ru: "Медали недели и карта навыков"},
    features: ["playerXp", "skillMap"],
  },
  {
    version: "1.5",
    title: {he: "היעד שלי והאתגר של היום", en: "My goal and today’s challenge", ru: "Моя цель и задание дня"},
    features: ["playerHome", "decisions"],
  },
  {
    version: "1.4",
    title: {he: "לקרוא את המגרש בתמונות", en: "Read the court in pictures", ru: "Учимся читать игру по картинкам"},
    features: ["gallery"],
  },
  {
    version: "1.3",
    title: {
      he: "מה המהלך שלך?",
      en: "What’s your play?",
      ru: "Как сыграешь?",
    },
    features: ["decisions", "missionAwards"],
  },
  {
    version: "1.2",
    title: {
      he: "מה מתרגלים השבוע?",
      en: "What’s on this week?",
      ru: "Что тренируем на этой неделе?",
    },
    features: ["week", "academyPractice", "academyImport"],
  },
  {
    version: "1.1",
    title: { he: "מה חדש במגרש?", en: "What’s new on court?", ru: "Что нового на площадке?" },
    features: ["analytics", "playerWeek", "courtIQ", "dailyRound", "week", "lessons", "news"],
  },
  {
    version: "1.0",
    title: {
      he: "תחילת הבטא הסגורה",
      en: "Closed beta essentials",
      ru: "Возможности закрытой беты",
    },
    features: ["today", "calendar", "tactics", "games", "progress", "feedback"],
  },
] as const satisfies readonly Release[];
export const currentVersion = releases[0].version;
export function notesFor(access: GuideAccess, locale: Locale) {
  if (!access.signedIn || access.state !== "approved") return [];
  const allowed = new Map(
    guideFor(access, locale).flatMap((s) => s.items.map((item) => [item.id, item] as const)),
  );
  return releases
    .map((r) => ({
      version: r.version,
      title: r.title[locale],
      items: r.features.flatMap((id) => {
        const item = allowed.get(id);
        return item ? [item] : [];
      }),
    }))
    .filter((r) => r.items.length > 0);
}
// A device onboarding flag only. Never save content, stats, team or child context.
const acknowledged = new Set<string>();
const flag = (user: string) => "next-touch-release:" + user;
export function hasSeen(user: string, version: string = currentVersion) {
  const key = flag(user);
  try {
    return localStorage.getItem(key) === version || acknowledged.has(key + "@" + version);
  } catch {
    return acknowledged.has(key + "@" + version);
  }
}
export function markSeen(user: string, version: string = currentVersion) {
  const key = flag(user);
  acknowledged.add(key + "@" + version);
  try {
    localStorage.setItem(key, version);
  } catch {
    /* Memory only when storage is disabled. */
  }
}

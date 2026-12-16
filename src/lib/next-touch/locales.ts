import { authMessages } from './auth-locales';
import { adminMessages } from './admin-locales';
import { teamMessages } from './team-locales';
import { courtMessages } from './court-locales';
import { courtOnboardingMessages } from './court-onboarding-locales';
import { catalogMessages } from './catalog-locales';
import { strengthMessages } from './strength-locales';
import { courtAdvancedMessages } from './court-advanced-locales';
import { progressMessages } from './progress-locales';
import { learnMessages } from './learn-locales';
import { developmentMessages } from './development-locales';
import { familyMessages } from './family-locales';
import { mediaMessages } from './media-locales';
import { habitsMessages } from './habits-locales';
import { coachAiMessages } from './coach-ai-locales';
import { entryMessages } from './entry-locales';
import { todayMessages } from './today-locales';
import { measureMessages } from './measure-locales';
import { sessionFlowMessages } from './session-flow-locales';
import { loadMessages } from './load-locales';
import { reviewMessages } from './review-locales';
import { tacticsMessages } from './tactics-locales';
import { ownerMessages } from './owner-locales';
import { batchAMessages } from './batch-a-locales';
import { batchBMessages } from './batch-b-locales';
export const localeNames = { he: 'עברית', ru: 'Русский', en: 'English' } as const;
export type Locale = keyof typeof localeNames;
export const defaultLocale: Locale = 'he';
export function isLocale(value: unknown): value is Locale { return value === 'he' || value === 'ru' || value === 'en'; }
export function localeDirection(locale: Locale) { return locale === 'he' ? 'rtl' : 'ltr'; }

const he = {
  ...authMessages.he,
  ...adminMessages.he,
  ...teamMessages.he,
  ...courtMessages.he,
  ...courtOnboardingMessages.he,
  ...catalogMessages.he,
  ...strengthMessages.he,
  ...courtAdvancedMessages.he,
  ...progressMessages.he,
  ...learnMessages.he,
  ...developmentMessages.he,
  ...familyMessages.he,
  ...mediaMessages.he,
  ...habitsMessages.he,
  ...coachAiMessages.he,
  ...entryMessages.he,
  ...todayMessages.he,
  ...measureMessages.he,
  ...sessionFlowMessages.he,
  ...loadMessages.he,
  ...reviewMessages.he,
  ...tacticsMessages.he,
  ...ownerMessages.he,
  ...batchAMessages.he,
  ...batchBMessages.he,
  today: 'היום', training: 'אימון', progress: 'התקדמות', team: 'קבוצה', more: 'עוד',
  language: 'שפה', account: 'חשבון', close: 'סגירה', settings: 'הגדרות',
  greeting: 'כל נגיעה היא התחלה.', dateLabel: 'המרחב שלך להתפתח', preview: 'לפני ההתחברות',
  heroKicker: 'על המגרש. ומעבר לו.', heroText: 'מקום אחד לכדורעף, אימוני כוח והדרך שלך קדימה.',
  explore: 'למרחב האימונים', yourTraining: 'האימון שלך', allTraining: 'כל האימונים',
  court: 'מגרש', strength: 'כוח', courtDesc: 'טכניקה, תרגילים ואימונים על המגרש.', strengthDesc: 'תוכניות כוח ומעקב אחר כל סט.',
  volleyball: 'כדורעף', gym: 'חדר כושר', nextActivity: 'הפעילות הבאה', focus: 'המיקוד שלך',
  noActivity: 'עדיין לא נקבע אימון', activityHint: 'האימונים יופיעו לאחר התחברות ואישור החשבון.',
  noFocus: 'הצעד הבא מתחיל כאן', focusHint: 'המטרות והמיקוד האישי שלך יופיעו במרחב הפרטי.',
  footer: 'הנגיעה הבאה. הצעד הבא.', privacy: 'מרחב אישי · גישה לפי הרשאות',
  courtEmpty: 'המגרש שלך, התוכנית שלך', courtHint: 'ספריית התרגילים ותוכניות האימון יופיעו כאן לאחר הגדרת גישה. עדיין אין תוכן מקצועי מאושר.',
  strengthEmpty: 'בסיס חזק. משחק טוב יותר.', strengthHint: 'תוכניות כוח ורישום חזרות ומשקל לכל סט יופיעו כאן לאחר הגדרת גישה וביקורת מקצועית.',
  progressEmpty: 'הדרך שלך קדימה', progressHint: 'המטרות, התצפיות והיסטוריית האימונים שלך יופיעו כאן. עדיין אין מדידות או רשומות אישיות.',
  teamEmpty: 'המקום של הקבוצה שלך', teamHint: 'לוח האימונים, הנוכחות וההודעות יופיעו לאחר אישור חשבון ושיוך לקבוצה.',
  appearance: 'תצוגה', appearanceHint: 'בחרו את התצוגה שנוחה לכם.', light: 'בהירה', dark: 'כהה',
  languageHint: 'השפה חלה על כל המסכים.', accountStatus: 'מצב החשבון', signedOut: 'לא מחובר',
  accountTitle: 'ברוכים הבאים ל־NEXT TOUCH', accountHint: 'ההתחברות עדיין אינה זמינה. חיבור החשבונות ומנגנון האישור של ליעד הם שלב הבנייה הבא.',
  approvalNote: 'חשבון חדש ימתין לאישור ולשיוך הרשאות. אין גישה למידע אישי או קבוצתי לפני אישור.',
  preferencesNote: 'לפני התחברות, בחירת השפה והתצוגה נשמרת בדפדפן הזה בלבד.',
  about: 'NEXT TOUCH', aboutHint: 'כדורעף · כוח · התפתחות', unavailable: 'עדיין לא זמין',
};
type Messages = { [K in keyof typeof he]: string };
const en: Messages = {
  ...authMessages.en,
  ...adminMessages.en,
  ...teamMessages.en,
  ...courtMessages.en,
  ...courtOnboardingMessages.en,
  ...catalogMessages.en,
  ...strengthMessages.en,
  ...courtAdvancedMessages.en,
  ...progressMessages.en,
  ...learnMessages.en,
  ...developmentMessages.en,
  ...familyMessages.en,
  ...mediaMessages.en,
  ...habitsMessages.en,
  ...coachAiMessages.en,
  ...entryMessages.en,
  ...todayMessages.en,
  ...measureMessages.en,
  ...sessionFlowMessages.en,
  ...loadMessages.en,
  ...reviewMessages.en,
  ...tacticsMessages.en,
  ...ownerMessages.en,
  ...batchAMessages.en,
  ...batchBMessages.en,
  today: 'Today', training: 'Training', progress: 'Progress', team: 'Team', more: 'More',
  language: 'Language', account: 'Account', close: 'Close', settings: 'Settings',
  greeting: 'Every touch is a new start.', dateLabel: 'Your space to grow', preview: 'Before sign-in',
  heroKicker: 'ON THE COURT. AND BEYOND.', heroText: 'One place for volleyball, strength training and your next step.',
  explore: 'Explore training', yourTraining: 'Your training', allTraining: 'All training',
  court: 'Court', strength: 'Strength', courtDesc: 'Technique, drills and on-court sessions.', strengthDesc: 'Strength programs and tracking for every set.',
  volleyball: 'Volleyball', gym: 'Gym', nextActivity: 'Up next', focus: 'Your focus',
  noActivity: 'No session scheduled yet', activityHint: 'Sessions will appear after sign-in and account approval.',
  noFocus: 'Your next step starts here', focusHint: 'Your goals and personal focus will appear in your private space.',
  footer: 'Next touch. Next step.', privacy: 'Private space · Permission-based access',
  courtEmpty: 'Your court. Your plan.', courtHint: 'The drill library and session plans will appear after access is set up. There is no professionally reviewed content yet.',
  strengthEmpty: 'Stronger foundation. Better game.', strengthHint: 'Strength programs and per-set reps and load tracking will appear after access setup and qualified review.',
  progressEmpty: 'Your way forward', progressHint: 'Your goals, observations and training history will appear here. No personal measurements or records yet.',
  teamEmpty: 'Your team belongs here', teamHint: 'The calendar, attendance and announcements will appear after account approval and team assignment.',
  appearance: 'Appearance', appearanceHint: 'Choose the view that feels right for you.', light: 'Light', dark: 'Dark',
  languageHint: 'Your language applies to every screen.', accountStatus: 'Account status', signedOut: 'Signed out',
  accountTitle: 'Welcome to NEXT TOUCH', accountHint: 'Sign-in is not available yet. Account connection and Liad’s approval process are the next build stage.',
  approvalNote: 'New accounts will await approval and scoped permissions. Personal and team data are unavailable before approval.',
  preferencesNote: 'Before sign-in, language and appearance are saved only in this browser.',
  about: 'NEXT TOUCH', aboutHint: 'Volleyball · Strength · Development', unavailable: 'Not available yet',
};
const ru: Messages = {
  ...authMessages.ru,
  ...adminMessages.ru,
  ...teamMessages.ru,
  ...courtMessages.ru,
  ...courtOnboardingMessages.ru,
  ...catalogMessages.ru,
  ...strengthMessages.ru,
  ...courtAdvancedMessages.ru,
  ...progressMessages.ru,
  ...learnMessages.ru,
  ...developmentMessages.ru,
  ...familyMessages.ru,
  ...mediaMessages.ru,
  ...habitsMessages.ru,
  ...coachAiMessages.ru,
  ...entryMessages.ru,
  ...todayMessages.ru,
  ...measureMessages.ru,
  ...sessionFlowMessages.ru,
  ...loadMessages.ru,
  ...reviewMessages.ru,
  ...tacticsMessages.ru,
  ...ownerMessages.ru,
  ...batchAMessages.ru,
  ...batchBMessages.ru,
  today: 'Сегодня', training: 'Тренировки', progress: 'Прогресс', team: 'Команда', more: 'Ещё',
  language: 'Язык', account: 'Аккаунт', close: 'Закрыть', settings: 'Настройки',
  greeting: 'Каждое касание — начало.', dateLabel: 'Твоё пространство для роста', preview: 'До входа',
  heroKicker: 'НА ПЛОЩАДКЕ. И ЗА ЕЁ ПРЕДЕЛАМИ.', heroText: 'Волейбол, силовые тренировки и твой следующий шаг — в одном месте.',
  explore: 'К тренировкам', yourTraining: 'Твои тренировки', allTraining: 'Все тренировки',
  court: 'Площадка', strength: 'Сила', courtDesc: 'Техника, упражнения и занятия на площадке.', strengthDesc: 'Силовые программы и учёт каждого подхода.',
  volleyball: 'Волейбол', gym: 'Спортзал', nextActivity: 'Следующее занятие', focus: 'Твой фокус',
  noActivity: 'Тренировка ещё не назначена', activityHint: 'Занятия появятся после входа и одобрения аккаунта.',
  noFocus: 'Следующий шаг начинается здесь', focusHint: 'Цели и личный фокус появятся в твоём приватном пространстве.',
  footer: 'Следующее касание. Следующий шаг.', privacy: 'Личное пространство · Доступ по разрешениям',
  courtEmpty: 'Твоя площадка. Твой план.', courtHint: 'Библиотека упражнений и планы занятий появятся после настройки доступа. Профессионально проверенных материалов пока нет.',
  strengthEmpty: 'Крепче основа. Лучше игра.', strengthHint: 'Силовые программы и учёт повторений и веса в каждом подходе появятся после настройки доступа и квалифицированной проверки.',
  progressEmpty: 'Твой путь вперёд', progressHint: 'Здесь появятся цели, наблюдения и история тренировок. Личных измерений и записей пока нет.',
  teamEmpty: 'Место для твоей команды', teamHint: 'Расписание, посещаемость и объявления появятся после одобрения аккаунта и назначения команды.',
  appearance: 'Оформление', appearanceHint: 'Выбери удобное оформление.', light: 'Светлое', dark: 'Тёмное',
  languageHint: 'Выбранный язык применяется ко всем экранам.', accountStatus: 'Статус аккаунта', signedOut: 'Вход не выполнен',
  accountTitle: 'Добро пожаловать в NEXT TOUCH', accountHint: 'Вход пока недоступен. Подключение аккаунтов и одобрение Лиадом — следующий этап разработки.',
  approvalNote: 'Новые аккаунты будут ожидать одобрения и назначения разрешений. До одобрения личные и командные данные недоступны.',
  preferencesNote: 'До входа язык и оформление сохраняются только в этом браузере.',
  about: 'NEXT TOUCH', aboutHint: 'Волейбол · Сила · Развитие', unavailable: 'Пока недоступно',
};
export const messages: Record<Locale, Messages> = { he, ru, en };
export type TranslationKey = keyof Messages;
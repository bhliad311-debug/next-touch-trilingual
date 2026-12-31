import type { GuideId } from "./guide-model";
import type { Example } from "./examples";

type Layout =
  | "court"
  | "trend"
  | "timer"
  | "plan"
  | "week"
  | "list"
  | "score"
  | "media"
  | "palette"
  | "phone"
  | "steps"
  | "ring"
  | "grid";
type Scene = [Layout, string, string, string, string];
// Static, translated examples only. No account, team, or training data.
export const scenes = {
  development: ["trend", "יעד שבועי", "Weekly target", "Цель недели", "8 / 10"],
  roleTrack: ["court", "יעד המסירה", "Pass target", "Цель передачи", "OH"],
  quickPlan: ["plan", "חלוקת האימון", "Session blocks", "Этапы тренировки", "60′"],
  attackSide: ["court", "קו או אלכסון", "Line or cross", "Линия или диагональ", "4"],
  receiveCourt: ["court", "קבלת הגשה", "Serve receive", "Приём подачи", "5"],
  openCourt: ["court", "שטח פנוי", "Open space", "Свободная зона", "2"],
  rallyLab: ["court", "מקבלה להתקפה", "Pass to attack", "От приёма к атаке", "4"],
  playerHub: ["ring", "תרגול השבוע", "Weekly practice", "Практика недели", "3 / 5"],
  gallery: ["grid", "מדריך חזותי", "Visual guide", "Гид в картинках", "52"],
  practiceFocus: ["ring", "ניסיונות למטרה", "On target", "Попадания", "7 / 10"],
  dailyRound: ["court", "סיבוב הבא", "Next rotation", "Следующая расстановка", "R2"],
  courtIQ: ["court", "קריאת הגנה", "Read the defense", "Чтение защиты", "1"],
  week: ["week", "שבוע אימונים", "Training week", "Неделя тренировок", "2 / 3"],
  news: ["list", "מה חדש", "What’s new", "Что нового", "3.1.3"],
  feedback: ["list", "דיווח בטיפול", "Report in review", "На проверке", "#14"],
  games: ["score", "מערכה שלישית", "Third set", "Третья партия", "2 : 1"],
  tour: ["steps", "המיקוד שלי", "My focus", "Моя задача", "2 / 3"],
  install: ["phone", "מסך הבית", "Home screen", "Главный экран", "+"],
  legal: ["list", "הסבר למשפחה", "Family notice", "Для семьи", "HE · EN · RU"],
  signIn: ["phone", "כניסה לחשבון", "Sign in", "Вход", "@ "],
  account: ["list", "מצב גישה", "Access status", "Статус доступа", "✓"],
  appearance: ["palette", "בחירת צבע", "Choose a theme", "Выбор темы", "HE · EN · RU"],
  today: ["grid", "התפקיד שלי", "My role", "Моя роль", "01"],
  assignments: ["list", "משימות באימון", "Workout tasks", "Задания", "2 / 3"],
  calendar: ["week", "האימון הבא", "Next practice", "Следующая тренировка", "17:30"],
  livePractice: ["ring", "נצפו באימון", "Players observed", "В поле внимания", "8 / 12"],
  attendance: ["list", "נוכחות באימון", "Attendance", "Присутствуют", "10 / 12"],
  addSession: ["week", "אימון חדש", "New session", "Новая тренировка", "+ 18:00"],
  courtPlan: ["plan", "תחנות והפסקות", "Drills and breaks", "Упражнения и паузы", "45′"],
  runSession: ["timer", "זמן בתחנה", "Station timer", "До смены станции", "04:28"],
  library: ["grid", "תרגילים מועדפים", "Favorite drills", "Избранные упражнения", "★"],
  strength: ["list", "חזרות בכל סט", "Reps per set", "Повторы", "3 × 8"],
  coachAi: ["plan", "הצעה לבדיקה", "Plan for review", "План на проверку", "AI"],
  progress: ["trend", "התקדמות אישית", "My progress", "Мой прогресс", "6 / 10"],
  goal: ["ring", "מטרה אישית", "Private goal", "Личная цель", "4 / 5"],
  habits: ["week", "רישום אישי", "Private log", "Личный дневник", "4 / 7"],
  academyPractice: ["court", "סדר העמדות", "Court positions", "Позиции на площадке", "R1"],
  academyImport: ["list", "טיוטות שיעורים", "Draft lessons", "Черновики уроков", "+ 5"],
  lessons: ["grid", "שיעורים שמורים", "Saved lessons", "Закладки", "03"],
  roster: ["list", "סגל הקבוצה", "Team roster", "Состав команды", "12"],
  announcements: ["list", "הודעת צוות", "Team message", "От тренера", "17:30"],
  guardians: ["steps", "קישור למשפחה", "Family link", "Связь с семьёй", "✓"],
  clips: ["media", "סרטון פרטי", "Private clip", "Личное видео", "0:24"],
  ownerCenter: ["list", "בקשות גישה", "Access requests", "Заявки на доступ", "02"],
  notifications: ["list", "עדכונים חדשים", "New alerts", "Новые уведомления", "03"],
} satisfies Record<Exclude<GuideId, Example>, Scene>;
export type SceneId = keyof typeof scenes;

import type { TodayContext, TodayResult, ContextKind } from "./today-model";
import type { Locale } from "./locales";

const labels = {
  today: ["היום", "Today", "Сегодня"],
  practice: ["אימון", "Train", "Тренировка"],
  sessions: ["אימונים", "Training", "Занятия"],
  academy: ["אקדמיה", "Academy", "Академия"],
  progress: ["התקדמות", "Progress", "Прогресс"],
  team: ["קבוצה", "Team", "Команда"],
  roster: ["סגל", "Roster", "Состав"],
  games: ["משחקים", "Matches", "Матчи"],
  analysis: ["ניתוח", "Analysis", "Анализ"],
  calendar: ["לוח", "Schedule", "Календарь"],
  family: ["משפחה", "Family", "Семья"],
  updates: ["הודעות", "Updates", "Новости"],
  fitness: ["כוח", "Strength", "Сила"],
  more: ["עוד", "More", "Ещё"],
  trainee: ["שחקנים", "Player", "Игрок"],
  staff: ["צוות אימון", "Coach", "Тренер"],
  guardian: ["הורים", "Parent", "Родители"],
  adult: ["אימון אישי", "Personal", "Личное"],
};
export function navText(key: keyof typeof labels, locale: Locale) {
  return labels[key][locale === "he" ? 0 : locale === "ru" ? 2 : 1];
}

// The server selects the initial Today card. Never infer a role from owner status
// or a query string. Away from Today an ambiguous context stays generic.
export function navContext(
  result: TodayResult | undefined,
  requested: string | undefined,
  onToday: boolean,
) {
  if (
    !result ||
    result.state !== "approved" ||
    result.denied ||
    result.requested !== (requested ?? null) ||
    (requested && result.selectedKey !== requested) ||
    (!requested && !onToday && result.contexts.length !== 1)
  )
    return null;
  return result.contexts.find((c) => c.key === result.selectedKey) ?? null;
}
const rows = {
  trainee: ["today", "practice", "academy", "progress", "team"],
  staff: ["today", "sessions", "roster", "games", "analysis"],
  guardian: ["today", "calendar", "family", "progress", "updates"],
  adult: ["today", "practice", "academy", "progress", "fitness"],
  general: ["today", "practice", "progress", "team", "more"],
} as const;
export type NavItem = (typeof rows)[keyof typeof rows][number];
export const navItems = (role?: ContextKind) => rows[role ?? "general"];

export function destination(item: NavItem, c: TodayContext | null) {
  const team = c?.teamId ? { team: c.teamId } : {};
  const ctx = c ? { ctx: c.key } : {};
  switch (item) {
    case "today":
      return { to: "/", search: ctx } as const;
    case "academy":
      return { to: "/training", search: { mode: "learn" } } as const;
    case "fitness":
      return { to: "/training", search: { mode: "strength" } } as const;
    case "games":
      return { to: "/training", search: { mode: "match", ...team } } as const;
    case "sessions":
    case "practice":
      return { to: "/training", search: { mode: "court" } } as const;
    case "team":
    case "calendar":
      return { to: "/team", search: { tab: "calendar", ...team } } as const;
    case "family":
      return { to: "/team", search: { tab: "guardians", ...team } } as const;
    case "updates":
      return { to: "/team", search: { tab: "announcements", ...team } } as const;
    case "roster":
      return { to: "/team", search: { tab: "roster", ...team } } as const;
    case "progress":
    case "analysis":
      return {
        to: "/progress",
        search: { goal: false, ...(c?.athleteId ? { profile: c.athleteId } : {}) },
        hash: item === "analysis" ? "nt-analytics" : "",
      } as const;
    case "more":
      return { to: "/more", search: {} } as const;
  }
}

export function activeItem(
  role: ContextKind | undefined,
  path: string,
  mode: unknown,
  tab: unknown,
): NavItem | undefined {
  if (path === "/") return "today";
  if (path === "/progress") return role === "staff" ? "analysis" : "progress";
  if (path === "/training") {
    if (role === "guardian") return undefined;
    if (role === "staff") return mode === "match" ? "games" : "sessions";
    if (role && (mode === "learn" || mode === "tactics")) return "academy";
    if (role === "adult" && mode === "strength") return "fitness";
    return "practice";
  }
  if (path === "/team") {
    if (role === "guardian")
      return tab === "guardians" ? "family" : tab === "announcements" ? "updates" : "calendar";
    if (role === "staff") return tab === "roster" ? "roster" : undefined;
    if (role !== "adult") return "team";
  }
  return path === "/more" && !role ? "more" : undefined;
}

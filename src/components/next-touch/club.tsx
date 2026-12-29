import {
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Hourglass,
  MailPlus,
  ShieldCheck,
  UsersRound,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import type { Person } from "@/lib/next-touch/owner-directory";
import type { Actor } from "@/lib/next-touch/family-access-model";
import { technicalName } from "@/lib/next-touch/team-label";

export const club = {
  he: {
    teams: "קבוצות",
    active: "בסגל פעיל",
    linked: "עם חשבון",
    free: "ללא חשבון",
    all: "הכול",
    prepare: "הכנת הזמנה",
    requests: "בקשות עם קוד",
    create: "הזמנה חדשה",
    allInvites: "כל ההזמנות",
    owner: "לטיפולך",
    guardian: "אצל ההורה",
    you: "אצל מי שהוזמן",
    expired: "פג תוקף",
    clear: "אין בקשות עם קוד כרגע",
    limited: "מוצגות עד 200 ההזמנות האחרונות",
    check: "בדיקת הפרטים",
    who: "למי ההזמנה?",
    how: "איך מצטרפים?",
    stale: "הבחירה כבר לא זמינה. יש לבחור מחדש מתוך הסגל.",
    next: { owner: "השלב הבא אצל ליעד", you: "הצעד הבא שלך", guardian: "עכשיו תור ההורה" },
    parent: "אישורים לכל ילד בנפרד",
    lookup: "סינון הסגל",
    summary: "תמונת מצב",
  },
  en: {
    teams: "Teams",
    active: "Active players",
    linked: "Linked",
    free: "Unlinked",
    all: "All",
    prepare: "Prepare invite",
    requests: "Code requests",
    create: "New invitation",
    allInvites: "All invitations",
    owner: "Your review",
    guardian: "With parent",
    you: "With invitee",
    expired: "Expired",
    clear: "No code requests yet",
    limited: "Showing up to 200 recent invitations",
    check: "Check details",
    who: "Who is this for?",
    how: "How will they join?",
    stale: "This selection is no longer available. Choose again from the roster.",
    next: { owner: "Liad reviews next", you: "Your next step", guardian: "Parent action needed" },
    parent: "Separate decisions for each child",
    lookup: "Filter roster",
    summary: "Overview",
  },
  ru: {
    teams: "Команды",
    active: "В составе",
    linked: "С аккаунтом",
    free: "Без аккаунта",
    all: "Все",
    prepare: "Пригласить",
    requests: "Заявки с кодом",
    create: "Пригласить",
    allInvites: "Приглашения",
    owner: "Ваш ход",
    guardian: "У родителя",
    you: "У получателя",
    expired: "Срок истёк",
    clear: "Заявок с кодом пока нет",
    limited: "До 200 последних приглашений",
    check: "Проверка данных",
    who: "Для кого приглашение?",
    how: "Как подключиться?",
    stale: "Выбор больше недоступен. Выберите игрока заново.",
    next: {
      owner: "Следующий шаг за Лиадом",
      you: "Ваш следующий шаг",
      guardian: "Теперь очередь родителя",
    },
    parent: "Отдельное решение для каждого ребёнка",
    lookup: "Фильтр состава",
    summary: "Обзор",
  },
} as const;

export function ClubStats({
  locale,
  teams,
  rows,
}: {
  locale: Locale;
  teams: number;
  rows: Person[];
}) {
  const c = club[locale],
    active = rows.filter((x) => x.active),
    linked = active.filter((x) => x.user_id).length;
  return (
    <dl className="club-stats" aria-label={c.summary}>
      {[
        [c.teams, teams],
        [c.active, active.length],
        [c.linked, linked],
      ].map(([label, n]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Face({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter((s) => /^\p{L}/u.test(s))
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join("")
    .toUpperCase();
  return (
    <span className="club-face" aria-hidden>
      {technicalName(name) || !initials ? <UserRound /> : initials}
    </span>
  );
}
export function RosterFilter({
  labels,
  value,
  change,
  locale,
}: {
  labels: readonly string[];
  value: number;
  change: (n: number) => void;
  locale: Locale;
}) {
  return (
    <div className="club-filter" role="group" aria-label={club[locale].lookup}>
      {labels.map((label, i) => (
        <button key={i} type="button" aria-pressed={value === i} onClick={() => change(i)}>
          {label}
        </button>
      ))}
    </div>
  );
}

const actorIcons: Record<Actor | "expired", LucideIcon> = {
  owner: ClipboardCheck,
  guardian: UsersRound,
  you: Hourglass,
  expired: Clock3,
};
export function RequestIndex({
  locale,
  groups,
  canIssue,
  limit,
}: {
  locale: Locale;
  groups: (Actor | "expired")[];
  canIssue: boolean;
  limit: boolean;
}) {
  const c = club[locale];
  function jump(id: string) {
    const section = document.getElementById(id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start" });
  }
  return (
    <section className="club-index" aria-label={c.requests}>
      <div>
        <h3>{c.requests}</h3>
        <bdi>{groups.length}</bdi>
      </div>
      {groups.length > 0 ? (
        <div className="club-queues">
          {(["owner", "guardian", "you", "expired"] as const).map((k) => {
            const first = groups.indexOf(k),
              Icon = actorIcons[k];
            if (first < 0) return null;
            return (
              <button key={k} type="button" onClick={() => jump("club-request-" + first)}>
                <Icon aria-hidden />
                <span>{c[k]}</span>
                <bdi>{groups.filter((v) => v === k).length}</bdi>
                <ChevronRight aria-hidden className="rtl:rotate-180" />
              </button>
            );
          })}
        </div>
      ) : (
        <p>{c.clear}</p>
      )}
      {limit && <small>{c.limited}</small>}
      <div className="club-jumps">
        {canIssue && (
          <button type="button" onClick={() => jump("club-create")}>
            <MailPlus aria-hidden />
            {c.create}
          </button>
        )}
        <button type="button" onClick={() => jump("club-log")}>
          <Clock3 aria-hidden />
          {c.allInvites}
        </button>
      </div>
    </section>
  );
}

export function InvitationSteps({ locale, step, received }: { locale: Locale; step: Actor; received: string }) {
  const Icon = actorIcons[step];
  return (
    <div className="club-steps">
      <small role="status">
        <Check aria-hidden />
        {received}
      </small>
      <div>
        <Icon aria-hidden />
        {club[locale].next[step]}
      </div>
    </div>
  );
}
export function SectionTitle({ index, title }: { index: number; title: string }) {
  return (
    <h3 className="club-step">
      <bdi>{index === 3 ? <ShieldCheck size={17} aria-hidden /> : index}</bdi>
      {title}
    </h3>
  );
}

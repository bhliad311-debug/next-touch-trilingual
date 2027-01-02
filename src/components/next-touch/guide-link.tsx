import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { GuideTarget } from "@/lib/next-touch/guide-model";
/** One working link per entry, to the exact route and tab. The chosen team or child is carried along; access is still checked where the link lands. */
export function Go({
  target,
  ctx,
  team,
  athlete,
  label,
  className,
}: {
  target: GuideTarget;
  ctx: string | undefined;
  team: string | undefined;
  athlete: string | undefined;
  className?: string;
  label: ReactNode;
}) {
  const cls = className ?? "guide-link";
  const hash = "nt-" + target;
  if (target === "connection") return <Link className={cls} to="/more" hash={hash}>{label}</Link>;
  if (target === "quickPlan")
    return (
      <Link className={cls} to="/training" search={{ mode: "court", create: true }} hash={hash}>
        {label}
      </Link>
    );
  if (
    target === "receiveCourt" ||
    target === "openCourt" ||
    target === "studyAssistant" ||
    target === "roleTrack" ||
    target === "rallyLab" ||
    target === "decisions" ||
    target === "academyImport" ||
    target === "academyPractice"
  )
    return (
      <Link className={cls} to="/training" search={{ mode: "learn" }} hash={hash}>
        {label}
      </Link>
    );
  if (target === "gallery" || target === "news" || target === "feedback")
    return (
      <Link className={cls} to="/guide" search={ctx ? { ctx } : {}} hash={hash}>
        {label}
      </Link>
    );
  if (
    target === "playerHub" ||
    target === "playerXp" ||
    target === "playerHome" ||
    target === "missionAwards" ||
    target === "dailyRound" ||
    target === "courtIQ" ||
    target === "week"
  )
    return (
      <Link className={cls} to="/" search={ctx ? { ctx } : {}} hash={hash}>
        {label}
      </Link>
    );
  if (target === "development" || target === "analytics" || target === "playerWeek")
    return (
      <Link
        className={cls}
        to="/progress"
        search={{ goal: false, ...(athlete ? { profile: athlete } : {}) }}
        hash={hash}
      >
        {label}
      </Link>
    );
  const teamTab = (tab: "calendar" | "roster" | "announcements" | "guardians") => (
    <Link className={cls} to="/team" search={{ tab, ...(team ? { team } : {}) }}>
      {label}
    </Link>
  );
  const training = (
    mode: "court" | "library" | "strength" | "ai" | "tactics" | "learn" | "match",
    create = false,
  ) => (
    <Link
      className={cls}
      to="/training"
      search={{
        mode,
        ...(mode === "match" && team ? { team } : {}),
        ...(create ? { create: true } : {}),
      }}
    >
      {label}
    </Link>
  );
  return target === "auth" ? (
    <Link className={cls} to="/auth">
      {label}
    </Link>
  ) : target === "more" ? (
    <Link className={cls} to="/more">
      {label}
    </Link>
  ) : target === "today" ? (
    <Link className={cls} to="/" search={ctx ? { ctx } : {}}>
      {label}
    </Link>
  ) : target === "teamCalendar" ? (
    teamTab("calendar")
  ) : target === "teamRoster" ? (
    teamTab("roster")
  ) : target === "teamAnnouncements" ? (
    teamTab("announcements")
  ) : target === "teamGuardians" ? (
    teamTab("guardians")
  ) : target === "games" ? (
    training("match")
  ) : target === "court" ? (
    training("court")
  ) : target === "courtCreate" ? (
    training("court", true)
  ) : target === "library" ? (
    training("library")
  ) : target === "strength" ? (
    training("strength")
  ) : target === "ai" ? (
    training("ai")
  ) : target === "tactics" ? (
    training("tactics")
  ) : target === "learn" ? (
    training("learn")
  ) : target === "progress" ? (
    <Link
      className={cls}
      to="/progress"
      search={{ goal: false, ...(athlete ? { profile: athlete } : {}) }}
    >
      {label}
    </Link>
  ) : target === "goal" ? (
    <Link className={cls} to="/progress" search={{ goal: true }}>
      {label}
    </Link>
  ) : target === "habits" ? (
    <Link className={cls} to="/habits">
      {label}
    </Link>
  ) : target === "clips" ? (
    <Link className={cls} to="/clips">
      {label}
    </Link>
  ) : target === "legal" ? (
    <Link className={cls} to="/legal">
      {label}
    </Link>
  ) : target === "assignments" ? (
    <Link className={cls} to="/assignments" search={ctx ? { ctx } : {}}>
      {label}
    </Link>
  ) : target === "tour" ? (
    <Link className={cls} to="/" search={{ ...(ctx ? { ctx } : {}), tour: true }}>
      {label}
    </Link>
  ) : (
    <Link className={cls} to="/owner">
      {label}
    </Link>
  );
}

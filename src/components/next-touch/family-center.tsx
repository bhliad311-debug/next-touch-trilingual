import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  CalendarDays,
  Target,
  ShieldCheck,
  MessageCircle,
  Users,
  RefreshCw,
} from "lucide-react";
import { readAthleteCard } from "@/lib/next-touch/athlete-card.functions";
import { ATHLETE_CARD_READY, type AthleteCardData } from "@/lib/next-touch/athlete-card";
import { getChildDocuments } from "@/lib/next-touch/invite.functions";
import { familyWeek, familyStep, guardianScope } from "@/lib/next-touch/family-center";
import { families } from "@/lib/next-touch/family-center-copy";
import type { GuardianDetail, TodayContext } from "@/lib/next-touch/today-model";
import { useLocale } from "./locale-provider";
import "./family-center.css";

export function FamilyCenter({
  user,
  context,
  detail,
  practice,
}: {
  user: string;
  context: TodayContext;
  detail: GuardianDetail;
  practice: ReactNode;
}) {
  const scope = guardianScope(context);
  if (!scope) return null;
  return (
    <LinkedFamily
      key={JSON.stringify([user, context.key, scope.team])}
      user={user}
      context={context}
      detail={detail}
      scope={scope}
      practice={practice}
    />
  );
}
function LinkedFamily({
  user,
  context,
  detail,
  scope,
  practice,
}: {
  user: string;
  context: TodayContext;
  detail: GuardianDetail;
  scope: NonNullable<ReturnType<typeof guardianScope>>;
  practice: ReactNode;
}) {
  const { locale, t } = useLocale(),
    w = families[locale];
  const load = useServerFn(readAthleteCard),
    docs = useServerFn(getChildDocuments);
  const { athlete, team, anchor } = scope;
  const query = useQuery({
    queryKey: ["athlete-card", user, athlete],
    queryFn: () => load({ data: { athlete } }),
    enabled: ATHLETE_CARD_READY,
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchInterval: 30000,
  });
  const record = useQuery({
    queryKey: ["child-documents", user, athlete],
    queryFn: () => docs({ data: { athleteId: athlete } }),
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchInterval: 30000,
  });
  const step = familyStep(record.isError ? undefined : record.data);
  const priority =
    step === "conflict" || step === "documents" || step === "child" || detail.consent.pending > 0;
  const approvals = (
    <div className="fc37-box fc37-access">
      <h3>
        <ShieldCheck size={21} aria-hidden />
        {w.status}
      </h3>
      <p role="status">{record.isPending ? t("loading") : w[step]}</p>
      {detail.consent.available && detail.consent.pending > 0 && (
        <span>
          {w.pending} · <bdi>{detail.consent.pending}</bdi>
        </span>
      )}
      <small>{w.optional}</small>
      <Link className="fc37-main" to="/team" search={{ tab: "guardians", team }} hash={anchor}>
        {w.review}
        <ArrowUpRight aria-hidden />
      </Link>
    </div>
  );
  return (
    <section className="fc37" data-testid="family-center" aria-label={w.title}>
      <div className="fc37-top">
        <span>
          <Users size={17} aria-hidden />
          {w.title}
        </span>
        <h2>
          <bdi>{context.label}</bdi>
        </h2>
        <p>{context.teamName}</p>
        <svg
          viewBox="0 0 170 140"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        >
          <circle cx="88" cy="72" r="67" />
          <path d="M38 28Q75 23 96 73Q79 99 28 102M96 73Q102 32 149 45M67 9Q101 21 107 43M22 80Q59 80 83 56M53 128Q86 125 109 97M97 139Q131 109 131 76M96 73Q126 52 155 70" />
        </svg>
      </div>
      {priority && approvals}
      {practice}
      {detail.update && (
        <div className="fc37-note">
          <strong>
            {w.notice} ·{" "}
            {new Intl.DateTimeFormat(locale, {
              day: "numeric",
              month: "short",
              timeZone: "Asia/Jerusalem",
            }).format(new Date(detail.update.at))}
          </strong>
          <p>{detail.update.title}</p>
        </div>
      )}
      {!ATHLETE_CARD_READY ? null : query.isError ? (
        <div role="alert" className="fc37-box">
          {w.unavailable}
          <button className="fc37-main" type="button" onClick={() => void query.refetch()}>
            <RefreshCw size={18} aria-hidden />
            {t("retry")}
          </button>
        </div>
      ) : query.isPending ? (
        <p role="status">{t("loading")}</p>
      ) : (
        <SharedWeek data={query.data} athlete={athlete} />
      )}
      {!priority && approvals}
    </section>
  );
}
function SharedWeek({ data, athlete }: { data: AthleteCardData; athlete: string }) {
  const { locale } = useLocale(),
    w = families[locale];
  const { attendance, workouts, tests, goal, progress, unread } = familyWeek(data);
  const fmt = (d: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(
      new Date(d + "T12:00:00Z"),
    );
  return (
    <div className="fc37-week" data-testid="family-week">
      <div className="fc37-box">
        <h3>
          <CalendarDays size={20} aria-hidden />
          {w.week}
          <small>
            <bdi>
              {fmt(data.week.from)} – {fmt(data.week.to)}
            </bdi>
          </small>
        </h3>
        <dl>
          {[
            [w.attendance, attendance?.join("/") ?? "—"],
            [w.workouts, workouts],
            [w.tests, tests],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                <bdi dir="ltr">{v}</bdi>
              </dd>
            </div>
          ))}
        </dl>
        <small>{w.recorded}</small>
      </div>
      <div className="fc37-box fc37-target">
        <h3>
          <Target size={20} aria-hidden />
          {w.goal}
        </h3>
        {goal ? (
          <>
            <strong>{w.metric[goal.metric]}</strong>
            <div className="fc37-distance">
              <span>
                {w.best} <bdi>{goal.best === null ? "—" : goal.best + " " + w.cm}</bdi>
              </span>
              <span>
                {w.target}{" "}
                <bdi>
                  {goal.target} {w.cm}
                </bdi>
              </span>
            </div>
            {progress && progress.percent !== null && (
              <>
                <progress aria-label={w.goal} max={100} value={progress.percent} />
                <small>
                  <bdi>{progress.percent}%</bdi> {w.gain}
                </small>
              </>
            )}
            <p>
              {!progress ? (
                w.noData
              ) : progress.reached ? (
                w.reached
              ) : (
                <>
                  {w.remaining}{" "}
                  <bdi>
                    {progress.remaining} {w.cm}
                  </bdi>
                </>
              )}
            </p>
            {goal.dueOn && <small>{fmt(goal.dueOn)}</small>}
          </>
        ) : (
          <p>{w.noGoal}</p>
        )}
        <Link className="fc37-main" to="/progress" search={{ profile: athlete, goal: false }}>
          {w.profile}
          {unread > 0 && (
            <span>
              {w.news} · {unread}
            </span>
          )}
          <ArrowUpRight aria-hidden />
        </Link>
      </div>
      <div className="fc37-note">
        <strong>
          <MessageCircle size={17} aria-hidden />
          {w.conversation}
        </strong>
        <p>{goal ? w.askGoal : w.ask}</p>
      </div>
    </div>
  );
}

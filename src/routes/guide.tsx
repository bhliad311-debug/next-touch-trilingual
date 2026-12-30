import { ReplayTour } from "@/components/next-touch/welcome-tour";
import { Explore, ExploreHeader } from "@/components/next-touch/explore";
import { UpdateCenter } from "@/components/next-touch/update-center";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";

import { useAuth } from "@/components/next-touch/auth-provider";
import { useLocale } from "@/components/next-touch/locale-provider";
import { Input } from "@/components/ui/input";
import { guideScope, guideFor } from "@/lib/next-touch/guide-model";
import { teamLabels } from "@/lib/next-touch/team-label";
import { pageHead } from "@/lib/next-touch/metadata";
import { getToday } from "@/lib/next-touch/today.functions";

const CTX = /^(staff|trainee|guardian):[0-9a-f-]{36}$|^adult$/;
export const Route = createFileRoute("/guide")({
  validateSearch: (search: Record<string, unknown>): { q?: string; ctx?: string } => {
    const q = search["q"];
    const ctx = search["ctx"];
    return {
      ...(typeof q === "string" && q ? { q: q.slice(0, 60) } : {}),
      ...(typeof ctx === "string" && CTX.test(ctx) ? { ctx } : {}),
    };
  },
  head: () => pageHead("מדריך", "מה אפשר לעשות ב־NEXT TOUCH ואיך מגיעים לכל פעולה."),
  component: Guide,
});
function Guide() {
  const { t, locale } = useLocale();
  const { user, ready } = useAuth();
  const { q, ctx } = Route.useSearch();
  const navigate = Route.useNavigate();
  const load = useServerFn(getToday);
  // The same request Today makes, so the guide lists exactly what this account's own access allows.
  const today = useQuery({
    queryKey: ["today", user?.id, ctx ?? "", locale],
    queryFn: () => load({ data: { locale, ...(ctx ? { context: ctx } : {}) } }),
    enabled: !!user,
  });
  const scope = guideScope(!!user, today.isError ? null : (today.data ?? null), ctx);
  const team = scope.context?.teamId ?? undefined;
  const athlete = scope.context?.athleteId ?? undefined;
  const sections = guideFor(scope.access, locale, q ?? "");
  const words = {
    he: {
      context: "תצוגה לפי משתמש",
      all: "כל התפקידים שלי",
      choose: "הקשר לא זמין — אפשר לבחור הקשר אחר.",
    },
    en: {
      context: "View by role",
      all: "All my roles",
      choose: "This context is unavailable. Choose another.",
    },
    ru: {
      context: "Просмотр по роли",
      all: "Все мои роли",
      choose: "Этот контекст недоступен. Выберите другой.",
    },
  }[locale];
  const roleNames = {
    he: { staff: "מאמן", trainee: "מתאמן", guardian: "הורה", adult: "אימון אישי" },
    en: { staff: "Coach", trainee: "Athlete", guardian: "Parent", adult: "Personal training" },
    ru: { staff: "Тренер", trainee: "Игрок", guardian: "Родитель", adult: "Личные тренировки" },
  }[locale];
  const labels = teamLabels(
    (today.isError ? [] : (today.data?.contexts ?? [])).flatMap((c) =>
      c.teamId ? [{ id: c.teamId, name: c.teamName }] : [],
    ),
    locale,
  );

  return (
    <>
      <div className="guide">
        <ExploreHeader />
        <p className="sr-only">{t("guideIntro")}</p>
        {user && today.isError && (
          <p role="alert" className="notice">
            {t("guideUnavailable")}
          </p>
        )}
        {user &&
          !today.isError &&
          today.data?.state === "approved" &&
          today.data.contexts.length > 1 && (
            <label className="nt-guide-context">
              <span>{words.context}</span>
              <select
                className="admin-select"
                value={ctx ?? ""}
                onChange={(e) => {
                  const value = e.target.value;
                  void navigate({
                    to: ".",
                    search: { ...(q ? { q } : {}), ...(value ? { ctx: value } : {}) },
                    replace: true,
                  });
                }}
              >
                <option value="">{words.all}</option>
                {ctx && !today.data.contexts.some((c) => c.key === ctx) && (
                  <option value={ctx}>{words.choose}</option>
                )}
                {today.data.contexts.map((c) => (
                  <option value={c.key} key={c.key}>
                    {roleNames[c.kind]}
                    {c.label
                      ? " · " +
                        (c.kind === "staff" && c.teamId
                          ? (labels.get(c.teamId) ?? roleNames[c.kind])
                          : c.label)
                      : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
        {ctx && scope.denied && !today.isPending && (
          <p role="alert" className="notice">
            {words.choose}{" "}
            <button
              className="min-h-11 underline"
              onClick={() => void navigate({ to: ".", search: q ? { q } : {}, replace: true })}
            >
              {words.all}
            </button>
          </p>
        )}
        {user && ready && !today.isError && <ReplayTour scope={scope} />}
        {user && ready && !scope.denied && (
          <UpdateCenter key={user.id} user={user.id} scope={scope} />
        )}
        <label className="guide-find">
          <Search aria-hidden />
          <Input
            type="search"
            className="guide-search"
            aria-label={t("guideSearch")}
            placeholder={t("guideSearch")}
            value={q ?? ""}
            onChange={(event) => {
              const v = event.target.value;
              void navigate({
                to: ".",
                search: (prev) => {
                  return { ...(prev.ctx ? { ctx: prev.ctx } : {}), ...(v ? { q: v } : {}) };
                },
                replace: true,
              });
            }}
          />
        </label>
        {!ready || (user && today.isPending) ? (
          <p role="status">{t("loading")}</p>
        ) : scope.denied ? null : !sections.length ? (
          <p role="status">{t("guideEmpty")}</p>
        ) : (
          <Explore
            key={JSON.stringify([user?.id, ctx, locale, q, scope.context?.key])}
            sections={sections}
            kind={scope.context?.kind}
            ctx={scope.context?.key}
            team={team}
            athlete={athlete}
          />
        )}
      </div>
    </>
  );
}

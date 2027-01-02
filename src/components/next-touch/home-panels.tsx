import { WeeklyMission } from "@/components/next-touch/weekly-mission";
import { TodayAcademy } from "@/components/next-touch/learn-workspace";
import { getRouteApi } from "@tanstack/react-router";
import { useLocale } from "@/components/next-touch/locale-provider";
import { TodayCourtSessions } from "@/components/next-touch/court-workspace";
import { AthleteCard } from "@/components/next-touch/athlete-card";
import { TodayFocus } from "@/components/next-touch/progress-workspace";
import { TodayStrength } from "@/components/next-touch/strength-workspace";
import { TodayHabits } from "@/components/next-touch/habits-workspace";
import { useCallback, useEffect, useRef, useState } from "react";
import { FamilyCenter } from "@/components/next-touch/family-center";
import { TodayNext, type TodayView } from "@/components/next-touch/today-next";
import { WorkoutStrip } from "@/components/next-touch/assignment-workspace";
import { useAuth } from "@/components/next-touch/auth-provider";

const Route = getRouteApi("/");

export default function HomePanels() {
  const { t } = useLocale();
  const { user } = useAuth();
  const { ctx, tour } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [view, setView] = useState<TodayView>(null);
  const setContext = useCallback(
    (key: string | undefined) => {
      setView(null);
      void navigate({ to: ".", search: key ? { ctx: key } : {}, replace: true });
    },
    [navigate],
  );
  // A selection made by one account never carries over to another.
  const account = useRef(user?.id);
  useEffect(() => {
    if (account.current !== undefined && account.current !== user?.id && ctx) setContext(undefined);
    account.current = user?.id;
  }, [user?.id, ctx, setContext]);
  // The top card already carries the player's focus and the coach's objective; the private-goal entry stays for the adult context only.
  const focus = view?.single === true && view.kind === "adult";
  const habits = view?.kind === "adult" || view?.kind === "trainee";
  // One top area, then only what the selected context really has. Court and strength entry points live in Training.
  return (
    <>
      <h1 className="sr-only">{t("today")}</h1>
      <TodayNext
        renderFamily={(context, detail, practice) =>
          user && (
            <FamilyCenter user={user.id} context={context} detail={detail} practice={practice} />
          )
        }
        renderPlayerCard={(athlete) =>
          user && (
            <div id="nt-playerHome" className="min-w-0 scroll-mt-24">
              <AthleteCard user={user.id} athlete={athlete} compact />
            </div>
          )
        }
        showUpdates
        context={ctx}
        onContext={setContext}
        onView={setView}
        tour={tour === true}
        onTourDone={() => {
          if (tour)
            void navigate({
              to: ".",
              search: ctx ? { ctx } : {},
              replace: true,
              resetScroll: false,
            });
        }}
      />
      {user &&
        view?.teamId &&
        (view.kind === "staff" || (view.kind === "trainee" && view.athleteId)) && (
          <WeeklyMission
            showHub
            key={[user.id, view.kind, view.teamId, view.athleteId].join(":")}
            user={user.id}
            team={view.teamId}
            athlete={view.kind === "trainee" ? (view.athleteId ?? null) : null}
          />
        )}
      {user && habits && <TodayAcademy />}
      {view && <WorkoutStrip ctx={ctx} />}
      {view && view.kind !== "guardian" && (
        <div className="today-more">
          {view.kind === "staff" && <TodayCourtSessions teamId={view.teamId} />}
          {view.kind === "adult" && <TodayStrength />}
          {habits && <TodayHabits />}
          {focus && (
            <section>
              <div className="section-heading today-focus-heading">
                <h2>{t("focus")}</h2>
              </div>
              <TodayFocus />
            </section>
          )}
        </div>
      )}
    </>
  );
}

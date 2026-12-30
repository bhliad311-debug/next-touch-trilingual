import { TodayHub } from "./today-hub";
import { YOUTH_MATCH_READY } from "@/lib/next-touch/youth-match";
import { PlayerXp } from "./player-xp";
import { ATHLETE_CARD_READY } from "@/lib/next-touch/athlete-card";
import { MissionAwards, ServePreview, usePracticeDay } from "./decision-game";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Target, Users, RefreshCw, Trophy } from "lucide-react";
import { getWeeklyMission, setWeeklyMission } from "@/lib/next-touch/weekly.functions";
import { playText, readCourt } from "@/lib/next-touch/read-court";
import { useLocale } from "./locale-provider";
import { addDays } from "@/lib/next-touch/session-flow";
import { useWeek } from "./week-clock";

const copy = {
  he: {
    save: "ביצעתי",
    undo: "ביטול סימון",
    saved: "בוצע",
    contribute: "השתתפתי באימון הקבוצתי",
    explain: "כל חשבון נספר פעם אחת. הקבוצה רואה רק את הסכום עד היעד.",
    bonus: "בונוס אחרי ההצלחה בשבוע שעבר",
    extra: [
      "אחרי כל קבלה, להסביר מי לקח את הכדור ולמה.",
      "לציין גם יעד חלופי אם החסימה זזה.",
      "לזהות גם מי עובר מהקו הקדמי לאחורי.",
      "אחרי הקריאה, להצביע על היעד לנגיעה השנייה.",
    ],
    wait: "היעד ייפתח כשיהיו לפחות שני שחקנים פעילים וזכאים.",
    won: "הקבוצה הגיעה ליעד!",
    count: "השתתפות קבוצתית",
    refresh: "רענון",
    error: "לא ניתן לאמת את הנתונים. כדאי לרענן לפני ניסיון נוסף.",
    pending: "שומר…",
    offline: "השבוע אפשר לתרגל בלי לשמור סימונים.",
  },
  en: {
    save: "I did it",
    undo: "Undo",
    saved: "Done",
    contribute: "I joined the team drill",
    explain: "Each account counts once. The team sees only the total up to the goal.",
    bonus: "Bonus after last week’s success",
    extra: [
      "After each pass, explain who took the ball and why.",
      "Pick a backup target if the block moves.",
      "Also identify who rotates from front to back.",
      "After calling, point to the target for the second touch.",
    ],
    wait: "The goal opens when two active players are eligible.",
    won: "Team goal reached!",
    count: "Team participation",
    refresh: "Refresh",
    error: "Could not confirm the data. Refresh before trying again.",
    pending: "Saving…",
    offline: "This week you can practise without saving marks.",
  },
  ru: {
    save: "Задание выполнено",
    undo: "Отменить отметку",
    saved: "Готово",
    contribute: "Участие в командном упражнении",
    explain: "Каждый аккаунт учитывается один раз. Команда видит только общий счёт до цели.",
    bonus: "Бонус за прошлую неделю",
    extra: [
      "После каждого приёма объясни, кто взял мяч и почему.",
      "Выбери запасную цель на случай смещения блока.",
      "Определи также, кто переходит с передней линии на заднюю.",
      "После подсказки укажи цель для второго касания.",
    ],
    wait: "Цель откроется, когда будут допущены хотя бы два активных игрока.",
    won: "Командная цель достигнута!",
    count: "Участники",
    refresh: "Обновить",
    error: "Не удалось подтвердить данные. Обновите перед повторной попыткой.",
    pending: "Сохранение…",
    offline: "На этой неделе можно тренироваться без сохранения отметок.",
  },
};
export function WeeklyMission({
  team,
  athlete,
  user,
  showHub = false,
}: {
  showHub?: boolean;
  team: string;
  athlete: string | null;
  user: string;
}) {
  const missionStart = useRef<HTMLDivElement>(null);
  const { locale } = useLocale(),
    week = useWeek(),
    client = useQueryClient();
  const read = useServerFn(getWeeklyMission),
    write = useServerFn(setWeeklyMission);
  const queryKey = ["weekly-mission", user, team, athlete, week];
  const q = useQuery({
    queryKey,
    queryFn: () => read({ data: { team, athlete } }),
    retry: false,
    refetchInterval: 60000,
  });
  const [pending, setPending] = useState(false),
    [error, setError] = useState(false),
    lock = useRef(false);
  const data = q.data,
    w = copy[locale],
    labels = playText[locale],
    own = data?.own;
  const index = readCourt(Date.parse((data?.week ?? week) + "T00:00:00Z") / 86400000).week;
  const dateLabel = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const weekRange = dateLabel.formatRange(
    new Date(week + "T12:00:00Z"),
    new Date(addDays(week, 6) + "T12:00:00Z"),
  );
  const [personal, together] = labels.weeks[index]!;
  async function toggle(field: "personal" | "together") {
    if (!data || !own || !athlete || lock.current || data.week !== week) return;
    lock.current = true;
    setPending(true);
    setError(false);
    try {
      await write({
        data: {
          team,
          athlete,
          week,
          personal: own.personal,
          together: own.together,
          revision: own.revision,
          [field]: !own[field],
        },
      });
    } catch {
      setError(true);
    } finally {
      await client.invalidateQueries({ queryKey });
      lock.current = false;
      setPending(false);
    }
  }
  function button(field: "personal" | "together") {
    if (!own || !athlete) return null;
    return (
      <button
        type="button"
        data-testid={"mark-" + field}
        aria-pressed={own[field]}
        disabled={pending || q.isFetching || data?.week !== week || q.isError}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border bg-primary p-2 text-sm font-bold text-primary-foreground aria-pressed:bg-muted aria-pressed:text-foreground disabled:opacity-60"
        onClick={() => void toggle(field)}
      >
        {own[field] ? (
          <>
            <Check size={18} aria-hidden />
            {w.saved} · {w.undo}
          </>
        ) : field === "personal" ? (
          w.save
        ) : (
          w.contribute
        )}
      </button>
    );
  }
  if (q.isPending) return null;
  const invalid = q.isError || (data && data.week !== week);
  return (
    <>
      {showHub && athlete && ATHLETE_CARD_READY && YOUTH_MATCH_READY && (
        <div id="nt-playerHub" className="min-w-0 scroll-mt-24">
          {own && data && !invalid ? (
            <TodayHub
              key={JSON.stringify(queryKey)}
              user={user}
              athlete={athlete}
              missions={{
                personal: own.personal,
                together: data.target > 0 || own.together ? own.together : null,
                go: () => {
                  missionStart.current?.focus({ preventScroll: true });
                  missionStart.current?.scrollIntoView({ block: "start" });
                },
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{invalid ? w.error : w.offline}</p>
          )}
        </div>
      )}
      <section
        className="my-4 grid min-w-0 gap-3 rounded-3xl border bg-gradient-to-br from-primary/10 to-card p-4"
        id="nt-week"
        data-testid="weekly-mission"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">{labels.mission}</h2>
            <p className="text-sm text-muted-foreground" data-testid="mission-period">
              <bdi>{weekRange}</bdi>
            </p>
          </div>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full border"
            aria-label={w.refresh}
            disabled={pending || q.isFetching}
            onClick={() => {
              setError(false);
              void q.refetch();
            }}
          >
            <RefreshCw size={18} aria-hidden />
          </button>
        </div>
        {athlete && ATHLETE_CARD_READY && (
          <div id={invalid || !own ? "nt-playerXp" : undefined} className="min-w-0 scroll-mt-24">
            {!invalid && data && own && (
              <PlayerXp
                key={JSON.stringify(queryKey)}
                user={user}
                athlete={athlete}
                week={week}
                marks={data}
              />
            )}
          </div>
        )}
        {athlete && <DailyPlay />}
        {athlete && !invalid && own && <MissionAwards own={own} />}
        {invalid || error ? (
          <p id={invalid && athlete ? "nt-missionAwards" : undefined} role="alert">
            {w.error}
          </p>
        ) : null}
        {!invalid && (
          <>
            {!data && (
              <p
                id={athlete ? "nt-missionAwards" : undefined}
                role="status"
                className="rounded-xl bg-muted p-3 text-sm"
              >
                {w.offline}
              </p>
            )}
            {athlete && (
              <div
                ref={missionStart}
                tabIndex={-1}
                className="grid scroll-mt-24 gap-2 rounded-2xl border bg-card p-3"
              >
                <h3 className="flex items-center gap-2 font-bold">
                  <Target className="text-primary" aria-hidden />
                  {labels.me}
                </h3>
                <p>{personal}</p>
                {own?.prior && (
                  <p className="text-sm">
                    <strong>{w.bonus}</strong> · {w.extra[index]}
                  </p>
                )}
                {button("personal")}
              </div>
            )}
            <div className="grid gap-2 rounded-2xl border bg-card p-3">
              <h3 className="flex items-center gap-2 font-bold">
                <Users className="text-primary" aria-hidden />
                {labels.team}
              </h3>
              <p>{together}</p>
              {data && data.target > 0 ? (
                <>
                  <div className="flex justify-between gap-2 text-sm">
                    <span>{w.count}</span>
                    <bdi dir="ltr" className="font-bold">
                      {data.count} / {data.target}
                    </bdi>
                  </div>
                  <div
                    className="flex gap-1.5"
                    role="progressbar"
                    aria-label={w.count}
                    aria-valuemin={0}
                    aria-valuenow={data.count}
                    aria-valuemax={data.target}
                  >
                    {Array.from({ length: data.target }, (_, i) => (
                      <span
                        key={i}
                        className={
                          "h-2 flex-1 rounded-full " +
                          (i < data.count ? "bg-primary" : "bg-muted-foreground/25")
                        }
                      />
                    ))}
                  </div>
                  {data.count === data.target && (
                    <p role="status" className="flex items-center gap-2 font-bold">
                      <Trophy aria-hidden />
                      {w.won}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">{w.explain}</p>
                  {button("together")}
                </>
              ) : (
                <>
                  {data && <p className="text-sm text-muted-foreground">{w.wait}</p>}
                  {own?.together && button("together")}
                </>
              )}
            </div>
            {pending && <p role="status">{w.pending}</p>}
          </>
        )}
      </section>
    </>
  );
}

function DailyPlay() {
  const day = usePracticeDay();
  const { locale } = useLocale();
  const [heading, question] = {
    he: ["לאתגר היומי · חמש החלטות", "הכדור נוחת בין שני מקבלים. מי קורא ״שלי״?"],
    en: ["Daily challenge · Five decisions", "A serve between two passers. Who calls mine?"],
    ru: ["Задание дня · Пять решений", "Подача между двумя игроками. Кто крикнет «Я»?"],
  }[locale];
  return (
    <Link
      to="/training"
      search={{ mode: "learn" }}
      hash="nt-decisions"
      data-testid="daily-play"
      className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl bg-primary px-3 py-3 text-sm text-primary-foreground"
    >
      <ServePreview day={day} />
      <span className="min-w-0 flex-1 basis-28">
        <strong className="mb-1 block">{heading}</strong>
        {question}
      </span>
    </Link>
  );
}

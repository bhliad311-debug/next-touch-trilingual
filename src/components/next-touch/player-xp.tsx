import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronDown,
  Dumbbell,
  Flame,
  Users,
  Volleyball,
  Target,
  Sparkles,
  Check,
  LockKeyhole,
} from "lucide-react";
import { readAthleteCard } from "@/lib/next-touch/athlete-card.functions";
import { weeklyXp } from "@/lib/next-touch/player-xp";
import { useLocale } from "./locale-provider";

const copy = {
  he: {
    title: "המסלול השבועי שלי",
    level: "רמה",
    learn: "איך צוברים נקודות?",
    rules:
      "כל מדליה שווה 25 נקודות פעם אחת בשבוע. ביטול או תיקון מעדכנים את הניקוד. בכל יום ראשון מתחילים מחדש. הניקוד משקף פעילות בלבד.",
    names: ["אישי", "ביחד", "מגרש", "אימון"],
    steps: [
      "סימון המשימה האישית",
      "סימון המשימה הקבוצתית",
      "נוכחות שנרשמה באימון",
      "סיום אימון מוקצה",
    ],
    streak: "משימה אישית שבועיים ברצף",
    bonus: "גם בשבוע שעבר הושלמה המשימה האישית. השלמה השבוע תפתח את אות הרצף.",
    won: "מדליה חדשה",
    locked: "טרם הושג",
    done: "הושג",
    offline: "הניקוד יופיע כשנתוני השבוע יהיו זמינים.",
    full: "כל ארבע המדליות שלך!",
    next: "לרמה הבאה",
  },
  en: {
    title: "My weekly run",
    level: "Level",
    learn: "How do points work?",
    rules:
      "Each medal is worth 25 XP once a week. Edits and undo update the score. Every Sunday starts a new week. XP tracks activity only.",
    names: ["Solo", "Team", "Court", "Workout"],
    steps: [
      "Mark your personal mission",
      "Mark your team mission",
      "Attend a recorded practice",
      "Finish an assigned workout",
    ],
    streak: "Personal mission two weeks in a row",
    bonus: "Last week’s personal mission is complete. Finish this one to unlock a streak.",
    won: "New medal",
    locked: "Locked",
    done: "Earned",
    offline: "Points will appear when this week’s data is available.",
    full: "All four medals earned!",
    next: "to the next level",
  },
  ru: {
    title: "Моя неделя",
    level: "Уровень",
    learn: "Как получить очки?",
    rules:
      "Каждая медаль даёт 25 XP раз в неделю. Отмена или исправление меняют счёт. По воскресеньям начинается новая неделя. Очки отражают только активность.",
    names: ["Лично", "Команда", "На поле", "Занятие"],
    steps: [
      "Отметить личную задачу",
      "Отметить командную задачу",
      "Посетить тренировку с отметкой",
      "Завершить назначенное занятие",
    ],
    streak: "Личная задача две недели подряд",
    bonus: "Задача прошлой недели выполнена. Завершите новую, чтобы получить знак серии.",
    won: "Новая медаль",
    locked: "Пока закрыто",
    done: "Получено",
    offline: "Очки появятся, когда будут доступны данные недели.",
    full: "Все четыре медали получены!",
    next: "до нового уровня",
  },
} as const;
const icons = [Target, Users, Volleyball, Dumbbell];
const colors = ["#1948ba", "#006953", "#693bb2", "#a34112"];

export function PlayerXp({
  user,
  athlete,
  week,
  marks,
}: {
  user: string;
  athlete: string;
  week: string;
  marks: Parameters<typeof weeklyXp>[1];
}) {
  const { locale } = useLocale();
  const w = copy[locale];
  // Observe the existing profile cache. The parent screen owns loading and refresh.
  const load = useServerFn(readAthleteCard);
  const q = useQuery({
    queryKey: ["athlete-card", user, athlete],
    queryFn: () => load({ data: { athlete } }),
    enabled: false,
    gcTime: 0,
  });
  const score = weeklyXp(week, marks, q.isError ? undefined : q.data);
  const signature = score?.badges.map(Number).join("") ?? "";
  const last = useRef("");
  const [newMedal, setMedal] = useState<number | null>(null);
  useEffect(() => {
    const old = last.current;
    last.current = signature;
    const unlocked = old
      ? Array.from(signature).findIndex((v, i) => v === "1" && old[i] === "0")
      : -1;
    setMedal(unlocked < 0 ? null : unlocked);
    if (unlocked < 0) return;
    const t = window.setTimeout(() => setMedal(null), 5000);
    return () => window.clearTimeout(t);
  }, [signature]);
  if (!score)
    return (
      <p id={q.isPending ? undefined : "nt-playerXp"} className="text-sm text-muted-foreground">
        {w.offline}
      </p>
    );
  return (
    <>
      <details
        id="nt-playerXp"
        data-testid="xp-card"
        className="group/xp scroll-mt-24 isolate min-w-0 overflow-hidden rounded-3xl border bg-card text-card-foreground [overflow-wrap:anywhere]"
      >
        <summary className="relative isolate cursor-pointer list-none overflow-hidden bg-primary p-4 text-primary-foreground marker:hidden">
          <Volleyball
            className="absolute -end-8 -top-14 -z-10 size-52 -rotate-12 opacity-10"
            aria-hidden
          />
          <h3 className="flex items-center justify-between gap-1 font-bold">
            {w.title}
            <ChevronDown className="shrink-0 group-open/xp:rotate-180" aria-hidden size={20} />
          </h3>
          <div className="my-2 flex flex-wrap items-center justify-between gap-2">
            <b className="text-2xl font-black">
              {w.level} {score.level}
            </b>
            <bdi dir="ltr" className="text-lg font-bold tabular-nums" data-testid="xp-total">
              {score.xp} / 100 XP
            </bdi>
          </div>
          <div className="flex gap-1.5" aria-hidden>
            {score.badges.map((_, i) => (
              <span
                key={i}
                className={
                  "h-2 flex-1 rounded-full " +
                  (i < score.count ? "bg-primary-foreground" : "bg-primary-foreground/25")
                }
              />
            ))}
          </div>
          <p className="mt-2 text-sm font-semibold">
            {score.count === 4 ? (
              w.full
            ) : (
              <>
                <bdi dir="ltr">25 XP</bdi> {w.next}
              </>
            )}
          </p>
        </summary>
        <div className="grid gap-3 p-3">
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {icons.map((Icon, i) => {
              const earned = score.badges[i];
              return (
                <li
                  key={i}
                  className="flex min-w-0 flex-col items-center gap-1 rounded-2xl border bg-muted/35 px-1 py-3 text-center"
                >
                  <div
                    className="relative mb-1 grid size-14 place-items-center"
                    style={{ color: earned ? colors[i] : undefined }}
                  >
                    <svg viewBox="0 0 60 64" className="absolute inset-0 size-full" aria-hidden>
                      <path
                        d="M13 33L5 64l14-6 8 6 6-27M47 33l8 31-14-6-8 6-6-27"
                        fill="currentColor"
                        opacity={earned ? 0.85 : 0.15}
                      />
                      <circle
                        cx="30"
                        cy="26"
                        r="26"
                        fill="currentColor"
                        opacity={earned ? 1 : 0.12}
                      />
                      <circle
                        cx="30"
                        cy="26"
                        r="21"
                        stroke={earned ? "white" : "currentColor"}
                        opacity=".5"
                        fill="none"
                        strokeWidth="2"
                        strokeDasharray={earned ? undefined : "3 3"}
                      />
                    </svg>
                    <Icon
                      className={
                        "relative -top-1 " + (earned ? "text-white" : "text-muted-foreground")
                      }
                      size={21}
                      aria-hidden
                    />
                  </div>
                  <b className="text-sm">{w.names[i]}</b>
                  <span className="text-xs">{w.steps[i]}</span>
                  <span className="mt-auto flex items-center gap-1 pt-1 text-xs font-bold">
                    {earned ? (
                      <Check aria-hidden size={14} />
                    ) : (
                      <LockKeyhole aria-hidden size={13} />
                    )}{" "}
                    {earned ? w.done : w.locked}
                  </span>
                </li>
              );
            })}
          </ul>
          {score.streak ? (
            <p
              className="flex items-center gap-2 rounded-xl bg-primary/10 p-3 text-sm font-bold"
              data-testid="xp-streak"
            >
              <Flame className="shrink-0 text-primary" aria-hidden />
              {w.streak}
            </p>
          ) : (
            marks.own?.prior && <p className="text-sm">{w.bonus}</p>
          )}
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
              {w.learn}
            </summary>
            <p className="text-sm">{w.rules}</p>
          </details>
        </div>
      </details>
      <div
        className="pointer-events-none fixed inset-x-4 bottom-28 z-40 mx-auto w-fit max-w-[90vw] shadow-xl"
        aria-live="polite"
        aria-atomic="true"
      >
        {newMedal !== null && score.badges[newMedal] && (
          <p
            data-testid="xp-unlock"
            className="flex items-center gap-2 rounded-xl bg-primary p-3 text-sm font-bold text-primary-foreground motion-safe:animate-in motion-safe:zoom-in-95"
          >
            <Sparkles aria-hidden />
            {w.won} · {w.names[newMedal]} <bdi dir="ltr">+25 XP</bdi>
          </p>
        )}
      </div>
    </>
  );
}

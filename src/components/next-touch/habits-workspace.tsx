import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { CourtMark, TopicIcon } from "./field-art";
import {
  LifeBuoy,
  LockKeyhole,
  CalendarDays,
  BookOpen,
  ChevronDown,
  NotebookPen,
  Check,
  Plus,
  Info,
  SkipForward,
  Undo2,
  SlidersHorizontal,
  Bell,
  Minus,
  ClipboardCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "./auth-provider";
import { useLocale } from "./locale-provider";
import type { TranslationKey } from "@/lib/next-touch/locales";
import {
  HABITS,
  dayStates,
  isoDay,
  lastDays,
  reminderDue,
  summary,
  type Habit,
} from "@/lib/next-touch/habits-model";
import {
  acknowledgeConcern,
  getHabitsWorkspace,
  raiseConcern,
  reviewWellnessVersion,
  saveAdultItem,
  saveHabitGoal,
  setHabitDay,
} from "@/lib/next-touch/habits.functions";

type WS = Awaited<ReturnType<typeof getHabitsWorkspace>>;
type CardText = { title: string; summary: string; points: string[]; caution: string };
const since = () => {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return isoDay(d);
};
function useHabits() {
  const { user } = useAuth();
  const load = useServerFn(getHabitsWorkspace);
  return useQuery({
    queryKey: ["habits", user?.id],
    queryFn: () => load({ data: { since: since() } }),
    enabled: !!user,
  });
}

/** Compact Today card: gentle reminders only, never pressure. */
export function TodayHabits() {
  const { t } = useLocale();
  const q = useHabits();
  const d = q.data;
  if (!d || d.accountState !== "approved") return null;
  const today = isoDay(new Date());
  const now = new Date();
  const active = d.goals.filter((g) => g.active);
  const due = active.filter((g) =>
    reminderDue(g, now, dayStates(d.logs, g.habit, [today])[0] ?? "not_recorded"),
  );
  return (
    <section className="grid gap-2" aria-labelledby="today-habits">
      <h3 id="today-habits" className="font-semibold">
        {t("habits")}
      </h3>
      {!active.length ? (
        <p className="text-sm text-muted-foreground">{t("habitNone")}</p>
      ) : (
        <ul className="grid gap-1 text-sm">
          {active.map((g) => (
            <li key={g.habit}>
              {t(`habit_${g.habit}` as TranslationKey)}:{" "}
              {t(`state_${dayStates(d.logs, g.habit, [today])[0]}` as TranslationKey)}
            </li>
          ))}
        </ul>
      )}
      {due.map((g) => (
        <p key={g.habit} className="text-sm" role="status">
          {t("habitReminderNow").replace("{h}", t(`habit_${g.habit}` as TranslationKey))}
        </p>
      ))}
      <Button asChild size="sm" variant="outline" className="justify-self-start">
        <Link to="/habits">{t("habitsOpen")}</Link>
      </Button>
    </section>
  );
}

const labels = {
  he: {
    journal: "יומן אישי",
    log: "מעקב יומי",
    learn: "ספריית ידע",
    settings: "יעד ותזכורת",
    more: "הרגלים נוספים",
    saved: "השינויים נשמרו",
    about: "איך זה עובד?",
    team: "שיחה עם הצוות",
    plan: "מטרות ותכניות",
    week: "שבעת הימים האחרונים",
    other: "בחירת הרגלים",
  },
  en: {
    journal: "Private journal",
    log: "Daily log",
    learn: "Library",
    settings: "Goal and reminder",
    more: "More habits",
    saved: "Changes saved",
    about: "How it works",
    team: "Talk to staff",
    plan: "Goals and plans",
    week: "Last 7 days",
    other: "Choose your habits",
  },
  ru: {
    journal: "Личный дневник",
    log: "Дневник",
    learn: "Библиотека",
    settings: "Цель и напоминание",
    more: "Другие привычки",
    saved: "Изменения сохранены",
    about: "Как это работает",
    team: "Связь с тренером",
    plan: "Цели и планы",
    week: "Последние 7 дней",
    other: "Выберите привычки",
  },
};

export function HabitsWorkspace() {
  const { t } = useLocale();
  const { user } = useAuth();
  const q = useHabits();
  const d = q.data;
  if (!user || (d && d.accountState !== "approved")) return <p>{t("clipDenied")}</p>;
  if (q.isError)
    return (
      <p role="alert" className="auth-error">
        {t("failedAction")}
      </p>
    );
  if (!d) return <p role="status">{t("loading")}</p>;
  return <Journal key={user.id} d={d} />;
}
type P = { d: WS; act: (f: () => Promise<unknown>, onError?: () => void) => Promise<boolean> };
function Journal({ d }: { d: WS }) {
  const client = useQueryClient();
  const { locale, t } = useLocale();
  const l = labels[locale];
  const [view, setView] = useState<"log" | "learn">("log");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const act: P["act"] = async (fn, onError) => {
    if (lock.current) return false;
    setErr(false);
    lock.current = true;
    setBusy(true);
    try {
      await fn();
      await client.invalidateQueries({ queryKey: ["habits"] });
      return true;
    } catch {
      if (onError) onError();
      else setErr(true);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const inbox = d.concerns.filter(
    (c) => d.staffTeams.includes(c.team_id) && c.author_id !== d.userId && !c.acknowledged_at,
  ).length;
  return (
    <div className="wellness field-stack" aria-busy={busy}>
      <div className="field-banner">
        <div>
          <span>
            <LockKeyhole size={15} aria-hidden />
            {l.journal}
          </span>
          <h1>{t("habits")}</h1>
        </div>
        <CourtMark />
      </div>
      <div role="group" aria-label={t("habits")} className="field-switch">
        <button aria-pressed={view === "log"} onClick={() => setView("log")}>
          <CalendarDays />
          {l.log}
        </button>
        <button aria-pressed={view === "learn"} onClick={() => setView("learn")}>
          <BookOpen />
          {l.learn}
        </button>
      </div>
      {err && (
        <p role="alert" className="field-alert">
          {t("habitsSaveFailed")}
        </p>
      )}
      <div hidden={view !== "log"}>
        <HabitTracker d={d} act={act} />
      </div>
      <div hidden={view !== "learn"}>
        <Education d={d} act={act} />
      </div>
      {d.teams.length > 0 && (
        <details className="field-panel" data-help>
          <summary>
            <LifeBuoy />
            {l.team}
            {inbox > 0 && <b>({inbox})</b>}
            <ChevronDown />
          </summary>
          <Concern d={d} act={act} />
        </details>
      )}
      {d.adult && (
        <details className="field-panel" data-plans>
          <summary>
            <NotebookPen />
            {l.plan}
            <ChevronDown />
          </summary>
          <AdultArea d={d} act={act} />
        </details>
      )}
    </div>
  );
}
function HabitTracker({ d, act }: P) {
  const { t, locale } = useLocale();
  const l = labels[locale];
  const active = HABITS.filter((h) => d.goals.some((g) => g.habit === h && g.active));
  const other = HABITS.filter((h) => !active.includes(h));
  const card = (h: Habit) => <HabitCard key={h} d={d} act={act} h={h} />;
  return (
    <section className="field-stack" aria-labelledby="habit-choose">
      <div className="field-row">
        <h2 id="habit-choose">{active.length ? l.week : l.other}</h2>
        <details className="field-info">
          <summary>
            <Info size={16} />
            {l.about}
          </summary>
          <p>{t("habitsHint")}</p>
          <p>{t("habitNoPush")}</p>
        </details>
      </div>
      <p className="field-private">
        <LockKeyhole size={15} />
        {t("habitsPrivate")}
      </p>
      {active.length > 0 && <ul className="field-tiles">{active.map(card)}</ul>}
      {other.length > 0 && (
        <>
          {active.length > 0 && <h2>{l.more}</h2>}
          <ul className="field-tiles">{other.map(card)}</ul>
        </>
      )}
    </section>
  );
}
function HabitCard({ d, act, h }: P & { h: Habit }) {
  const { t, locale } = useLocale();
  const l = labels[locale];
  const save = useServerFn(saveHabitGoal);
  const mark = useServerFn(setHabitDay);
  const days = lastDays(new Date(), 7),
    today = days[6]!,
    states = dayStates(d.logs, h, days),
    s = summary(states),
    status = states[6]!;
  const g = d.goals.find((x) => x.habit === h),
    on = !!g?.active;
  const title = t(`habit_${h}` as TranslationKey);
  const [editing, edit] = useState(false);
  const [target, setTarget] = useState(g?.target ?? "");
  const [reminders, remind] = useState(g?.reminders ?? false);
  const [time, setTime] = useState(g?.reminder_time?.slice(0, 5) ?? "");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  function toggleSettings() {
    setTarget(g?.target ?? "");
    remind(!!g?.reminders);
    setTime(g?.reminder_time?.slice(0, 5) ?? "");
    edit(!editing);
    setSaved(false);
  }
  async function update(active: boolean) {
    setPending(true);
    const ok = await act(() =>
      save({
        data: {
          habit: h,
          target: active ? target : (g?.target ?? ""),
          reminders: active ? reminders : !!g?.reminders,
          reminderTime: active ? time || null : g?.reminder_time?.slice(0, 5) || null,
          active,
        },
      }),
    );
    if (ok) {
      setSaved(on && active);
      edit(false);
    }
    setPending(false);
  }
  async function record(state: "done" | "skipped" | null) {
    if (state === status) return;
    setSaved(false);
    setPending(true);
    await act(() => mark({ data: { habit: h, day: isoDay(new Date()), state, note: "" } }));
    setPending(false);
  }
  const dayLabel = new Intl.DateTimeFormat(locale, { weekday: "short" });
  return (
    <li className="field-panel habit-card" data-habit={h} data-active={on} aria-busy={pending}>
      <div className="habit-head">
        <TopicIcon topic={h} />
        <div>
          <h3>{title}</h3>
          {on && (
            <p aria-live="polite">
              {t("habitToday")} · {t(`state_${status}` as TranslationKey)}
            </p>
          )}
        </div>
        {on ? (
          <button
            className="field-icon"
            disabled={pending}
            aria-label={l.settings + " · " + title}
            aria-expanded={editing}
            onClick={toggleSettings}
          >
            <SlidersHorizontal />
          </button>
        ) : (
          <button className="field-add" disabled={pending} onClick={() => void update(true)}>
            <Plus />
            {t("habitTrack")}
          </button>
        )}
      </div>
      {on && (
        <>
          {editing ? (
            <div className="habit-edit field-stack">
              <label>
                {t("habitTarget")}
                <Input maxLength={120} value={target} onChange={(e) => setTarget(e.target.value)} />
              </label>
              <label className="field-check">
                <input
                  type="checkbox"
                  checked={reminders}
                  onChange={(e) => remind(e.target.checked)}
                />
                {t("habitReminders")}
              </label>
              {reminders && (
                <>
                  <label>
                    {t("habitReminderTime")}
                    <Input
                      required
                      type="time"
                      dir="ltr"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                    />
                  </label>
                  <p>{t("habitNoPush")}</p>
                </>
              )}
              <Button disabled={pending || (reminders && !time)} onClick={() => void update(true)}>
                {t("adultSave")}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => void update(false)}>
                {t("habitStop")}
              </Button>
            </div>
          ) : (
            <>
              {g?.target && <p dir="auto">{g.target}</p>}
              {g?.reminders && g.reminder_time && (
                <p className="habit-time">
                  <Bell size={15} />
                  <bdi>{g.reminder_time.slice(0, 5)}</bdi>
                </p>
              )}
              {saved && <p role="status">{l.saved}</p>}
            </>
          )}
          <div className="habit-actions">
            <button
              disabled={pending}
              aria-pressed={status === "done"}
              onClick={() => void record("done")}
            >
              <Check />
              {t("habitDone")}
            </button>
            <button
              disabled={pending}
              aria-pressed={status === "skipped"}
              onClick={() => void record("skipped")}
            >
              <SkipForward />
              {t("habitSkipped")}
            </button>
            {status !== "not_recorded" && (
              <button
                className="field-icon"
                disabled={pending}
                aria-label={t("habitClear")}
                title={t("habitClear")}
                onClick={() => void record(null)}
              >
                <Undo2 />
              </button>
            )}
          </div>
          <div className="habit-chart" role="group" aria-label={t("habitWeek")}>
            {days.map((day, i) => (
              <div
                key={day}
                data-state={states[i]}
                aria-current={day === today ? "date" : undefined}
                title={day}
              >
                <span>{dayLabel.format(new Date(day + "T12:00:00"))}</span>
                <i aria-hidden>
                  {states[i] === "done" ? (
                    <Check />
                  ) : states[i] === "skipped" ? (
                    <Minus />
                  ) : (
                    <span />
                  )}
                </i>
                <span className="sr-only">
                  {day} {t(`state_${states[i]}` as TranslationKey)}
                </span>
              </div>
            ))}
          </div>
          <p className="habit-summary">
            {t("habitSummary")
              .replaceAll(" {", "\u00a0{")
              .replace("{d}", String(s.done))
              .replace("{s}", String(s.skipped))
              .replace("{n}", String(s.notRecorded))}
          </p>
        </>
      )}
    </li>
  );
}
function Education({ d, act }: P) {
  const { t, locale } = useLocale();
  const review = useServerFn(reviewWellnessVersion);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<string | null>(null);
  const [reviewErr, setReviewErr] = useState<string | null>(null);
  const cards = d.cards.flatMap((card) => {
    const v = d.versions.find((v) => v.card_id === card.id);
    if (!v) return [];
    const approved = d.approval[v.id]?.[locale] === "approved";
    if (!approved && !d.author) return [];
    const tx = (v.texts as Record<string, CardText>)[locale];
    return [{ card, v, tx, approved }];
  });
  return (
    <section className="field-stack" aria-labelledby="well-learn">
      <h2 id="well-learn">{t("wellLearn")}</h2>
      <p className="field-private">{t("wellNoEffect")}</p>
      {!cards.length ? (
        <p className="field-panel">{t("wellAwaiting")}</p>
      ) : (
        <ul className="field-tiles">
          {cards.map(({ card, v, tx, approved }) => {
            const id = v.id + "-" + locale;
            return (
              <li key={id} className="field-panel lesson" data-lesson={card.slug}>
                <details>
                  <summary>
                    <TopicIcon topic={card.topic} />
                    <span>
                      <small data-reviewed={approved}>
                        {approved ? t("wellApproved") : t("wellDraft")}
                      </small>
                      <strong>{tx?.title ?? card.slug}</strong>
                    </span>
                    <ChevronDown />
                  </summary>
                  <div className="lesson-content field-stack">
                    <p className="lesson-meta">
                      <bdi>v{v.version}</bdi> · {t("wellRelated")} ·{" "}
                      {t(`habit_${card.topic}` as TranslationKey)}
                    </p>
                    {tx ? (
                      <>
                        <p>{tx.summary}</p>
                        <ol>
                          {tx.points.map((point, i) => (
                            <li key={i}>
                              <span aria-hidden>{i + 1}</span>
                              <p>{point}</p>
                            </li>
                          ))}
                        </ol>
                        <aside>
                          <Info />
                          {tx.caution}
                        </aside>
                      </>
                    ) : (
                      <p>{t("wellNotApprovedLocale")}</p>
                    )}
                    <details>
                      <summary>
                        <BookOpen />
                        {t("wellSources")}
                        <ChevronDown />
                      </summary>
                      <p dir="auto">{v.sources}</p>
                    </details>
                    {d.author && !approved && (
                      <details className="lesson-review">
                        <summary>
                          <ClipboardCheck />
                          {t("wellReview")} <bdi>{locale.toUpperCase()}</bdi>
                          <ChevronDown />
                        </summary>
                        <div className="field-stack">
                          <label>
                            {t("wellReviewNote")}
                            <Textarea
                              maxLength={500}
                              value={notes[id] ?? ""}
                              onChange={(e) => setNotes({ ...notes, [id]: e.target.value })}
                            />
                          </label>
                          <div className="review-actions">
                            {(["approved", "changes_requested", "rejected"] as const).map((dec) => (
                              <Button
                                disabled={!!pending || !tx}
                                key={dec}
                                data-decision={dec}
                                variant="outline"
                                onClick={async () => {
                                  setReviewErr(null);
                                  setPending(id);
                                  const ok = await act(
                                    () =>
                                      review({
                                        data: {
                                          versionId: v.id,
                                          locale,
                                          decision: dec,
                                          note: notes[id] ?? "",
                                        },
                                      }),
                                    () => setReviewErr(id),
                                  );
                                  if (ok) setNotes((n) => ({ ...n, [id]: "" }));
                                  setPending(null);
                                }}
                              >
                                {t(
                                  dec === "approved"
                                    ? "wellApprove"
                                    : dec === "rejected"
                                      ? "wellReject"
                                      : "wellChanges",
                                )}
                              </Button>
                            ))}
                          </div>
                          {reviewErr === id && (
                            <p role="alert" className="auth-error">
                              {t("wellReviewDenied")}
                            </p>
                          )}
                        </div>
                      </details>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      <Button asChild variant="outline">
        <Link to="/training" search={{ mode: "learn" }}>
          <BookOpen />
          {t("openLearn")}
        </Link>
      </Button>
    </section>
  );
}
function AdultArea({ d, act }: P) {
  const { t } = useLocale();
  const save = useServerFn(saveAdultItem);
  const [kind, setKind] = useState<"personal_goal" | "professional_plan">("personal_goal");
  const [source, setSource] = useState<"entered_from_professional" | "user_provided_document">(
    "entered_from_professional",
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [label, setLabel] = useState("");
  return (
    <section className="well-form" aria-labelledby="adult-area">
      <div className="grid w-full min-w-0 gap-2">
        <h2 id="adult-area" className="font-semibold">
          {t("adultArea")}
        </h2>
        <p className="text-xs">{t("adultHint")}</p>
        {!d.items.length ? (
          <p className="text-sm text-muted-foreground">{t("adultNone")}</p>
        ) : (
          <ul className="grid gap-1">
            {d.items.map((i) => (
              <li key={i.id} className="rounded-md border p-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{i.title}</strong>
                  <span className="text-xs">
                    {t(i.kind === "personal_goal" ? "adultGoal" : "adultPlan")} ·{" "}
                    {t(`src_${i.source}` as TranslationKey)}
                    {i.professional_label ? ` · ${i.professional_label}` : ""}
                  </span>
                </div>
                {i.body && <p className="whitespace-pre-wrap break-words">{i.body}</p>}
                {i.kind === "professional_plan" && (
                  <p className="text-xs text-muted-foreground">{t("adultUnverified")}</p>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void act(() =>
                      save({
                        data: {
                          id: i.id,
                          kind: i.kind as "personal_goal",
                          title: i.title,
                          body: i.body,
                          source: i.source as "self",
                          label: i.professional_label,
                          archive: true,
                        },
                      }),
                    )
                  }
                >
                  {t("adultArchive")}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t("adultSource")}
            className="rounded-md border bg-background p-2 text-sm"
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
          >
            <option value="personal_goal">{t("adultGoal")}</option>
            <option value="professional_plan">{t("adultPlan")}</option>
          </select>
          {kind === "professional_plan" && (
            <select
              aria-label={t("adultSource")}
              className="rounded-md border bg-background p-2 text-sm"
              value={source}
              onChange={(e) => setSource(e.target.value as typeof source)}
            >
              <option value="entered_from_professional">
                {t("src_entered_from_professional")}
              </option>
              <option value="user_provided_document">{t("src_user_provided_document")}</option>
            </select>
          )}
        </div>
        <Input
          aria-label={t("adultTitle")}
          placeholder={t("adultTitle")}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Textarea
          aria-label={t("adultBody")}
          placeholder={t("adultBody")}
          maxLength={3000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        {kind === "professional_plan" && (
          <>
            <Input
              aria-label={t("adultLabel")}
              placeholder={t("adultLabel")}
              maxLength={120}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t("adultUnverified")}</p>
          </>
        )}
        <Button
          size="sm"
          className="justify-self-start"
          disabled={!title.trim()}
          onClick={() =>
            void act(async () => {
              await save({
                data: {
                  id: null,
                  kind,
                  title,
                  body,
                  source: kind === "personal_goal" ? "self" : source,
                  label: kind === "personal_goal" ? "" : label,
                  archive: false,
                },
              });
              setTitle("");
              setBody("");
              setLabel("");
            })
          }
        >
          {t("adultSave")}
        </Button>
      </div>
    </section>
  );
}
function Concern({ d, act }: P) {
  const { t, locale } = useLocale();
  const send = useServerFn(raiseConcern);
  const ack = useServerFn(acknowledgeConcern);
  const memberTeams = d.teams;
  const [team, setTeam] = useState(memberTeams[0]?.id ?? "");
  const [cat, setCat] = useState<"uncomfortable" | "talk_to_coach">("talk_to_coach");
  const [body, setBody] = useState("");
  const [share, setShare] = useState(false);
  const [sent, setSent] = useState(false);
  const mine = d.concerns.filter((c) => c.author_id === d.userId);
  const inbox = d.concerns.filter(
    (c) => d.staffTeams.includes(c.team_id) && c.author_id !== d.userId,
  );
  const fmt = (s: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(s));
  if (!memberTeams.length) return null;
  return (
    <section className="well-form" aria-labelledby="concern">
      <div className="grid w-full min-w-0 gap-2">
        <h2 id="concern" className="flex items-center gap-2 font-semibold">
          <LifeBuoy aria-hidden className="size-4" />
          {t("concern")}
        </h2>
        <p className="text-xs">{t("concernHint")}</p>
        <p className="text-xs font-semibold">{t("concernNotEmergency")}</p>
        <p className="text-xs">
          {t("concernContact")}: {d.contact ?? t("notConfigured")}
        </p>
        {memberTeams.length > 1 && (
          <select
            aria-label={t("concernTeam")}
            className="rounded-md border bg-background p-2 text-sm"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
          >
            {memberTeams.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
        <fieldset className="flex flex-wrap gap-3 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="concern-cat"
              checked={cat === "talk_to_coach"}
              onChange={() => setCat("talk_to_coach")}
            />
            {t("concernTalk")}
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="concern-cat"
              checked={cat === "uncomfortable"}
              onChange={() => setCat("uncomfortable")}
            />
            {t("concernUncomfortable")}
          </label>
        </fieldset>
        <Textarea
          aria-label={t("concernBody")}
          placeholder={t("concernBody")}
          maxLength={500}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
          {t("concernShare")}
        </label>
        <Button
          size="sm"
          className="justify-self-start"
          disabled={!share || !team}
          onClick={() =>
            void act(async () => {
              await send({ data: { teamId: team, category: cat, body, share } });
              setBody("");
              setShare(false);
              setSent(true);
            })
          }
        >
          {t("concernSend")}
        </Button>
        {sent && (
          <p role="status" className="text-sm">
            {t("concernSent")}
          </p>
        )}
        {mine.length > 0 && (
          <>
            <h3 className="text-sm font-semibold">{t("concernMine")}</h3>
            <ul className="grid gap-1 text-xs">
              {mine.map((c) => (
                <li key={c.id}>
                  {fmt(c.created_at)} ·{" "}
                  {t(c.category === "uncomfortable" ? "concernUncomfortable" : "concernTalk")} ·{" "}
                  {c.acknowledged_at ? t("concernAcked") : t("concernOpen")}
                </li>
              ))}
            </ul>
          </>
        )}
        {inbox.length > 0 && (
          <>
            <h3 className="text-sm font-semibold">{t("concernInbox")}</h3>
            <ul className="grid gap-1 text-sm">
              {inbox.map((c) => (
                <li key={c.id} className="rounded-md border p-2">
                  <div className="text-xs">
                    {fmt(c.created_at)} ·{" "}
                    {t(c.category === "uncomfortable" ? "concernUncomfortable" : "concernTalk")} ·{" "}
                    {c.acknowledged_at ? t("concernAcked") : t("concernOpen")}
                  </div>
                  {c.body && <p className="whitespace-pre-wrap break-words">{c.body}</p>}
                  {!c.acknowledged_at && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void act(() => ack({ data: { id: c.id } }))}
                    >
                      {t("concernAck")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

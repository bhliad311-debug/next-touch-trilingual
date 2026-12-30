import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { ArrowRight, Check, Compass, MapPin, PlayCircle, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { TodayContext } from "@/lib/next-touch/today-model";
import { tourKey, tourStep, tourSteps } from "@/lib/next-touch/tour-model";
import { guideFor, type GuideId, type GuideAccess } from "@/lib/next-touch/guide-model";
import { useLocale } from "./locale-provider";
import { GuideScene } from "./guide-scene";
import { Go } from "./guide-link";
import "./welcome-tour.css";

const copy = {
  he: {
    replay: "הדרכה ראשונה",
    pick: "מאיפה מתחילים?",
    hint: "אפשר לבחור כלי ולראות דוגמה לפני שפותחים אותו.",
    see: "איך זה עובד?",
    explore: "איפה מוצאים את השאר?",
    last: "במדריך אפשר לחפש לפי פעולה, לסנן לפי נושא ולחזור לסיור הזה בכל שלב.",
    sample: "דוגמה בלבד",
    launch: "פתיחת הכלי שבחרתי",
    map: "פתיחת המדריך",
    roles: { trainee: "שחקנים", staff: "צוות אימון", guardian: "משפחה", adult: "אימון אישי" },
  },
  en: {
    replay: "Getting started",
    pick: "Where would you like to start?",
    hint: "Choose a tool to preview before you open it.",
    see: "How does it work?",
    explore: "Where’s everything else?",
    last: "Search by action, filter by topic or replay this tour anytime in the Guide.",
    sample: "Example only",
    launch: "Open my chosen tool",
    map: "Open the guide",
    roles: { trainee: "Player", staff: "Coach", guardian: "Family", adult: "Personal training" },
  },
  ru: {
    replay: "Первое знакомство",
    pick: "С чего начнём?",
    hint: "Выберите инструмент, чтобы посмотреть пример.",
    see: "Как это работает?",
    explore: "Где найти остальное?",
    last: "В справке можно найти действие, выбрать тему и повторить этот тур в любой момент.",
    sample: "Пример",
    launch: "Открыть выбранный инструмент",
    map: "Открыть справку",
    roles: { trainee: "Игрок", staff: "Тренер", guardian: "Семья", adult: "Личные тренировки" },
  },
};
const choices = {
  trainee: ["receiveCourt", "calendar", "progress"],
  staff: ["quickPlan", "attendance", "games"],
  guardian: ["calendar", "guardians", "progress"],
  adult: ["strength", "goal", "habits"],
} satisfies Record<TodayContext["kind"], GuideId[]>;

type Scope = { access: GuideAccess; context?: TodayContext | null; denied: boolean };
export function ReplayTour({ scope }: { scope: Scope }) {
  const { locale } = useLocale();
  if (
    scope.denied ||
    !scope.access.kinds.length ||
    !scope.access.signedIn ||
    scope.access.state !== "approved"
  )
    return null;
  return (
    <Go
      target="tour"
      ctx={scope.context?.key}
      team={undefined}
      athlete={undefined}
      className="nt-tour-replay"
      label={
        <>
          <PlayCircle aria-hidden />
          {copy[locale].replay}
          <ArrowRight aria-hidden className="ms-auto rtl:rotate-180" />
        </>
      }
    />
  );
}

// The parent remounts on account, verified context and replay changes.
// Hold the update dialog until we know whether this visit starts with the tour.
export function WelcomeTour({
  userId,
  context,
  access,
  replay,
  onDone,
  news,
}: {
  userId: string;
  context: TodayContext;
  access: GuideAccess;
  replay: boolean;
  onDone: () => void;
  news: ReactNode;
}) {
  const { t, locale } = useLocale();
  const w = copy[locale];
  const hash = useRouterState({ select: (s) => s.location.hash });
  const key = tourKey(userId, context.key);
  const [mode, setMode] = useState<"waiting" | "tour" | "updates" | "closed">("waiting");
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState<GuideId | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const eligible =
    access.signedIn && access.state === "approved" && access.kinds.includes(context.kind);
  useEffect(() => {
    if (!eligible) {
      setMode("closed");
      return;
    }
    if (!replay && hash) {
      setMode("closed");
      return;
    }
    let seen = false;
    try {
      seen = localStorage.getItem(key) === "1";
    } catch {
      /* No persistent storage available. */
    }
    setMode(replay || !seen ? "tour" : "updates");
  }, [key, replay, hash, eligible]);
  useEffect(() => {
    if (mode !== "tour") return;
    if (panel.current) panel.current.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [index, mode]);
  if (!eligible) return null;
  if (mode === "updates") return <>{news}</>;
  if (mode !== "tour") return null;
  const available = guideFor({ ...access, kinds: [context.kind] }, locale).flatMap((s) => s.items);
  const options = choices[context.kind].flatMap((id) => available.filter((i) => i.id === id));
  const item = options.find((i) => i.id === selection) ?? options[0];
  const guide = available.find((i) => i.id === "gallery");
  if (!item || !guide) return null;
  const finish = (navigating = false) => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* The next visit can show the tour again. */
    }
    setMode("closed");
    if (!navigating) onDone();
  };
  const steps = tourSteps(context.kind);
  const feature = index === 2 ? guide : item;
  const title = [w.pick, w.see, w.explore][index];
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) finish();
      }}
    >
      <DialogContent
        showCloseButton={false}
        dir={locale === "he" ? "rtl" : "ltr"}
        lang={locale}
        ref={panel}
        className="nt-welcome"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          heading.current?.focus();
        }}
      >
        <div className="nt-welcome-bar">
          <span>
            <Sparkles size={17} aria-hidden />
            {w.roles[context.kind]} ·{" "}
            <bdi dir="ltr">
              {index + 1} / {steps.length}
            </bdi>
          </span>
          <button onClick={() => finish()}>{t("tourSkip")}</button>
        </div>
        <div className="nt-welcome-meter" aria-hidden>
          {steps.map((s, i) => (
            <i key={s} data-active={i <= index} />
          ))}
        </div>
        <DialogTitle ref={heading} tabIndex={-1}>
          {title}
        </DialogTitle>
        <DialogDescription>
          {index === 0 ? w.hint : index === 1 ? item.title : w.last}
        </DialogDescription>
        {index === 0 && (
          <div className="nt-welcome-picks">
            {options.map((o, i) => (
              <button key={o.id} aria-pressed={item.id === o.id} onClick={() => setSelection(o.id)}>
                <bdi dir="ltr">0{i + 1}</bdi>
                {o.title}
                {item.id === o.id && <Check className="ms-auto" size={19} aria-hidden />}
              </button>
            ))}
          </div>
        )}
        <figure aria-live="polite">
          <GuideScene id={feature.id} locale={locale} />
          <figcaption>
            {w.sample} · {feature.title}
          </figcaption>
        </figure>
        {index === 1 && (
          <ol>
            {item.steps.map((step, i) => (
              <li key={i}>
                <b>{i + 1}</b>
                {step}
              </li>
            ))}
          </ol>
        )}
        {index === 2 && (
          <div
            className="nt-welcome-links"
            onClick={(e) => {
              if ((e.target as Element).closest("a")) finish(true);
            }}
          >
            {[item, guide].map((o, i) => (
              <Go
                key={o.id}
                target={o.target}
                ctx={context.key}
                athlete={context.athleteId ?? undefined}
                team={context.teamId ?? undefined}
                className="nt-welcome-link"
                label={
                  <>
                    {i ? <Compass aria-hidden /> : <MapPin aria-hidden />}
                    <span>
                      {i ? w.map : w.launch}
                      {!i && <small>{item.title}</small>}
                    </span>
                    <ArrowRight size={18} aria-hidden className="ms-auto rtl:rotate-180" />
                  </>
                }
              />
            ))}
          </div>
        )}
        <div className="nt-welcome-actions">
          <button disabled={!index} onClick={() => setIndex(tourStep(index, -1))}>
            {t("tourBack")}
          </button>
          <button onClick={() => (index === 2 ? finish() : setIndex(tourStep(index, 1)))}>
            {index === 2 ? t("tourFinish") : t("tourNext")}
            {index < 2 && <ArrowRight className="rtl:rotate-180" size={18} aria-hidden />}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

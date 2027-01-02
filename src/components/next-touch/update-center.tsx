import { stories } from "@/lib/next-touch/release-stories";
import { GuideScene } from "./guide-scene";
import { NavPreview } from "./nav-preview";
import { captions, exampleSrc, examples } from "@/lib/next-touch/examples";
import { useState, useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Crosshair,
  History,
  Images,
  Medal,
  RotateCw,
  Sparkles,
  Target,
  Volleyball,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import type { guideScope } from "@/lib/next-touch/guide-model";
import { notesFor, currentVersion, hasSeen, markSeen } from "@/lib/next-touch/releases";
import { useLocale } from "./locale-provider";
import { Go } from "./guide-link";

const words = {
  he: {
    latest: "מה חדש",
    current: "הכלים הזמינים עכשיו",
    earlier: "לגרסה קודמת",
    later: "לגרסה חדשה יותר",
    history: "היסטוריית עדכונים",
    close: "סגירה",
    open: "לפתיחת תכונה, בוחרים אותה ברשימה.",
    done: "הבנתי",
    version: "גרסה",
  },
  en: {
    latest: "What’s new",
    current: "Tools available now",
    earlier: "Older version",
    later: "Newer version",
    history: "Update history",
    close: "Close",
    open: "Select a feature to open it.",
    done: "Got it",
    version: "Version",
  },
  ru: {
    latest: "Что нового",
    current: "Доступные сейчас инструменты",
    earlier: "Предыдущая версия",
    later: "Более новая версия",
    history: "История обновлений",
    close: "Закрыть",
    open: "Выберите функцию, чтобы открыть её.",
    done: "Понятно",
    version: "Версия",
  },
};
const icons = {
  development: Target,
  receiveCourt: Volleyball,
  openCourt: Crosshair,
  studyAssistant: BookOpen,
  roleTrack: Volleyball,
  decisions: Volleyball,
  missionAwards: Medal,
  practiceFocus: Target,
  analytics: ChartNoAxesCombined,
  playerHub: ChartNoAxesCombined,
  playerXp: Medal,
  skillMap: Volleyball,
  rallyLab: Volleyball,
  quickPlan: CalendarDays,
  attackSide: Volleyball,
  playerHome: Medal,
  playerWeek: Medal,
  week: Target,
  lessons: BookOpen,
  academyImport: BookOpen,
  academyPractice: Crosshair,
  dailyRound: RotateCw,
  courtIQ: Crosshair,
  calendar: CalendarDays,
  news: History,
  gallery: Images,
};

// Wait for authorized, asynchronously mounted features. Never fall back to a different profile.
export function FeatureJump() {
  const location = useRouterState({ select: (s) => s.location });
  useEffect(() => {
    const id = location.hash;
    if (
      !/^nt-(connection|development|receiveCourt|openCourt|studyAssistant|roleTrack|quickPlan|rallyLab|playerHub|playerXp|playerHome|gallery|decisions|missionAwards|academyPractice|academyImport|analytics|playerWeek|dailyRound|courtIQ|week|feedback|news)$/.test(
        id,
      )
    )
      return;
    let frame = 0;
    const jump = () => {
      const el = document.getElementById(id);
      if (!el) return false;
      if (el instanceof HTMLDetailsElement) el.open = true;
      frame = requestAnimationFrame(() => {
        if (!el.isConnected) return;
        if (el.tabIndex < 0) el.tabIndex = -1;
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "start" });
      });
      return true;
    };
    const observer = new MutationObserver(() => {
      if (jump()) observer.disconnect();
    });
    if (!jump()) observer.observe(document.body, { childList: true, subtree: true });
    const timeout = setTimeout(() => observer.disconnect(), 10000);
    return () => {
      clearTimeout(timeout);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [location.hash, location.href, location.state.key]);
  return null;
}

export function UpdateCenter({
  user,
  scope,
  automatic = false,
}: {
  user: string;
  scope: ReturnType<typeof guideScope>;
  automatic?: boolean;
}) {
  const { locale } = useLocale();
  const w = words[locale];
  const hash = useRouterState({ select: (s) => s.location.hash });
  const [open, setOpen] = useState(() => automatic && !hash && !hasSeen(user));
  const [history, showHistory] = useState(!automatic);
  const [version, pick] = useState<string>(currentVersion);
  const trigger = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const archive = notesFor(scope.access, locale);
  const latest = archive[0];
  const active = archive.find((r) => r.version === version) ?? latest;
  const context = scope.context;
  const position = archive.findIndex((r) => r.version === active?.version);
  function dismiss() {
    if (version === currentVersion || automatic) markSeen(user);
    setOpen(false);
  }
  function select(v: string) {
    pick(v);
    if (body.current) body.current.scrollTop = 0;
  }
  if (!latest || !active || scope.denied || (automatic && latest.version !== currentVersion))
    return null;
  return (
    <>
      {!automatic && (
        <button
          type="button"
          id="nt-news"
          ref={trigger}
          data-testid="update-history"
          onClick={() => {
            select(latest.version);
            showHistory(true);
            setOpen(true);
          }}
          className="flex w-full items-center gap-3 rounded-2xl border border-primary/25 bg-primary/10 p-4 text-start"
        >
          <History className="shrink-0 text-primary" aria-hidden />
          <span className="grow font-bold">{w.history}</span>
          <bdi
            dir="ltr"
            className="rounded-full bg-primary px-3 py-1 text-sm font-bold text-primary-foreground"
          >
            v{latest.version}
          </bdi>
          <ArrowRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden />
        </button>
      )}
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v) dismiss();
        }}
      >
        <DialogContent
          lang={locale}
          dir={locale === "he" ? "rtl" : "ltr"}
          showCloseButton={false}
          data-testid="release-notes"
          onCloseAutoFocus={(e) => {
            if (trigger.current) {
              e.preventDefault();
              trigger.current.focus({ preventScroll: true });
            }
          }}
          className="flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl border bg-card p-0 text-card-foreground sm:rounded-3xl"
        >
          <div className="relative isolate max-h-[34dvh] shrink-0 overflow-y-auto overflow-x-hidden bg-primary p-4 text-primary-foreground">
            <Volleyball
              aria-hidden
              className="pointer-events-none absolute -end-8 -bottom-10 -z-10 size-44 -rotate-12 opacity-15"
              strokeWidth={1}
            />
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="size-4" aria-hidden />
              {history ? w.history : w.latest}
              <bdi dir="ltr" className="rounded-full border border-current px-2 py-0.5">
                v{active.version}
              </bdi>
              <DialogClose
                aria-label={w.close}
                className="ms-auto grid size-11 place-items-center rounded-full bg-background/15"
              >
                <X className="size-5" aria-hidden />
              </DialogClose>
            </div>
            <DialogTitle
              aria-live="polite"
              className="mt-1 text-start text-xl leading-tight font-bold"
            >
              {active.title}
            </DialogTitle>
            <DialogDescription className="mt-1 text-start text-sm text-primary-foreground">
              {stories[active.version][locale]}
            </DialogDescription>
          </div>
          {history && (
            <nav aria-label={w.history} className="flex shrink-0 items-center gap-2 border-b p-2">
              <button
                className="grid size-11 shrink-0 place-items-center rounded-full border disabled:opacity-40"
                aria-label={w.later}
                disabled={position === 0}
                onClick={() => select(archive[position - 1]!.version)}
              >
                <ArrowRight aria-hidden className="size-5 ltr:rotate-180" />
              </button>
              <select
                aria-label={w.version}
                className="min-h-11 min-w-0 grow truncate rounded-xl border bg-card px-2 text-sm font-bold"
                value={active.version}
                onChange={(e) => select(e.target.value)}
              >
                {archive.map((r) => (
                  <option key={r.version} data-version={r.version} value={r.version}>
                    {r.version} · {r.title}
                  </option>
                ))}
              </select>
              <button
                className="grid size-11 shrink-0 place-items-center rounded-full border disabled:opacity-40"
                aria-label={w.earlier}
                disabled={position === archive.length - 1}
                onClick={() => select(archive[position + 1]!.version)}
              >
                <ArrowRight aria-hidden className="size-5 rtl:rotate-180" />
              </button>
            </nav>
          )}
          <div ref={body} className="min-h-0 overflow-y-auto overscroll-contain px-3">
            <div className="pt-3 text-sm">
              <h3 className="font-bold text-primary">{w.current}</h3>
              <p className="text-muted-foreground">{w.open}</p>
            </div>
            {active.items.map((item) => {
              const example = examples.find((id) => id === item.id);
              const Icon = icons[item.id as keyof typeof icons] ?? Volleyball;
              return (
                <div
                  key={item.id}
                  data-release-feature={item.id}
                  className="border-b last:border-b-0"
                  onClick={(e) => {
                    if ((e.target as Element).closest("a")) dismiss();
                  }}
                >
                  <Go
                    target={item.target}
                    ctx={context?.key}
                    team={context?.teamId ?? undefined}
                    athlete={context?.athleteId ?? undefined}
                    className="flex items-center gap-3 rounded-xl px-1 py-3 text-start hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                    label={
                      <>
                        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 grow">
                          <span className="block font-bold">{item.title}</span>
                          <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                            {item.purpose}
                          </span>
                        </span>
                        <ArrowRight aria-hidden className="size-4 shrink-0 rtl:rotate-180" />
                      </>
                    }
                  />
                  {!example && (
                    <figure className="nt-history-example">
                      {active.version === "3.1.2" && item.id === "today" ? (
                        <NavPreview role={context?.kind} locale={locale} />
                      ) : (
                        <GuideScene id={item.id} locale={locale} />
                      )}
                      <figcaption>
                        {{ he: "להמחשה בלבד", en: "Sample data", ru: "Пример данных" }[locale]} ·{" "}
                        {item.title}
                      </figcaption>
                    </figure>
                  )}
                  {example && (
                    <figure className="nt-history-example">
                      <img
                        src={exampleSrc(example, locale)}
                        alt={captions[locale][example][1]}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                        }}
                      />
                      <figcaption>
                        {{ he: "להמחשה בלבד", en: "Sample data", ru: "Пример данных" }[locale]} ·{" "}
                        {captions[locale][example][0]}
                      </figcaption>
                    </figure>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t p-3">
            {!history && (
              <button
                data-testid="see-history"
                className="flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
                onClick={() => showHistory(true)}
                type="button"
              >
                <History aria-hidden className="size-4" />
                {w.history}
              </button>
            )}
            <DialogClose
              data-testid="release-close"
              className="ms-auto min-h-11 rounded-full bg-primary px-5 font-bold text-primary-foreground"
            >
              {w.done}
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

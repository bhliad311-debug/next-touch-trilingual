import { useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  Dumbbell,
  Home,
  Layers,
  Maximize2,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Volleyball,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { GuideAccess, GuideItem, GuideSection } from "@/lib/next-touch/guide-model";
import { examples } from "@/lib/next-touch/examples";
import { useLocale } from "./locale-provider";
import { ExampleCard } from "./feature-examples";
import { GuideScene } from "./guide-scene";
import { Go } from "./guide-link";
import "./explore.css";

const icons = {
  gsStart: Compass,
  gsToday: Home,
  gsCalendar: CalendarDays,
  gsTraining: Dumbbell,
  gsProgress: TrendingUp,
  gsLearn: BookOpen,
  gsTeam: Users,
  gsStaff: Volleyball,
  gsOwner: ShieldCheck,
  gsSettings: Settings,
};
const copy = {
  he: {
    hint: "מה בא לך לנסות היום?",
    sample: "דוגמה",
    all: "הכול",
    view: "איך זה עובד?",
    open: "לפתיחה",
    close: "סגירה",
    next: "הבא",
    prev: "הקודם",
    pick: "בחירת נושא",
    intro: "לכל כלי יש דוגמה ומדריך קצר.",
  },
  en: {
    hint: "What will you try today?",
    sample: "Sample",
    all: "All",
    view: "How it works",
    open: "Open",
    close: "Close",
    next: "Next",
    prev: "Previous",
    pick: "Choose a topic",
    intro: "See an example and steps for each tool.",
  },
  ru: {
    hint: "Что попробуем сегодня?",
    sample: "Пример",
    all: "Все",
    view: "Как это работает",
    open: "Открыть",
    close: "Закрыть",
    next: "Далее",
    prev: "Назад",
    pick: "Выбрать тему",
    intro: "У каждого инструмента есть пример и инструкция.",
  },
};
export function ExploreHeader() {
  const { locale, t } = useLocale();
  return (
    <header className="nt-x-head">
      <div>
        <span>
          <Compass size={17} aria-hidden /> EXPLORE
        </span>
        <h1>{t("guide")}</h1>
        <p>{copy[locale].hint}</p>
      </div>
      <svg viewBox="0 0 210 165" aria-hidden="true">
        <g transform="translate(103 92) rotate(-24) skewX(17)">
          <rect
            x="-87"
            y="-50"
            width="174"
            height="100"
            rx="7"
            fill="#113cba"
            stroke="#759eff"
            strokeWidth="2"
          />
          <rect
            x="-80"
            y="-43"
            width="160"
            height="86"
            fill="#237ff0"
            stroke="#e7ffff"
            strokeWidth="2"
          />
          <path d="M-27 -43V43M27 -43V43" stroke="#e7ffff" />
          <path d="M0 -46V46" stroke="white" strokeWidth="3" />
          {[
            [-55, -18],
            [-39, 22],
            [-12, -5],
            [22, -12],
            [53, 8],
            [65, -22],
          ].map(([x = 0, y = 0]) => (
            <circle key={x} cx={x} cy={y} r="5" fill={x < 0 ? "#e2ff55" : "white"} />
          ))}
        </g>
        <path
          d="M34 116 Q56 -18 151 45"
          stroke="#e2ff55"
          strokeWidth="3"
          strokeDasharray="6 6"
          fill="none"
        />
        <circle cx="151" cy="45" r="23" fill="#e2ff55" />
        <Volleyball x="125" y="19" size={52} color="#12296e" strokeWidth={1.35} />
      </svg>
    </header>
  );
}
type Props = {
  sections: { section: GuideSection; items: GuideItem[] }[];
  kind: GuideAccess["kinds"][number] | undefined;
  ctx: string | undefined;
  team: string | undefined;
  athlete: string | undefined;
};
export function Explore({ sections, kind, ctx, team, athlete }: Props) {
  const { t, locale } = useLocale();
  const w = copy[locale];
  const [filter, setFilter] = useState<GuideSection | "all">("all");
  const [selected, select] = useState<GuideItem["id"] | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const priority = kind
    ? (
        {
          trainee: "gsLearn",
          adult: "gsTraining",
          staff: "gsStaff",
          guardian: "gsCalendar",
        } as const
      )[kind]
    : "gsStart";
  const ordered = [...sections].sort(
    (a, b) => Number(b.section === priority) - Number(a.section === priority),
  );
  const active = ordered.some((s) => s.section === filter) ? filter : "all";
  const visible = ordered.filter((s) => active === "all" || active === s.section);
  const items = visible.flatMap((s) => s.items);
  const index = items.findIndex((i) => i.id === selected);
  const item = items[index];
  const photo = examples.find((id) => id === item?.id);
  function browse(offset: number) {
    select(items[(index + items.length + offset) % items.length]!.id);
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  function link(entry: GuideItem) {
    return (
      <Go
        className="nt-x-go"
        target={entry.target}
        ctx={ctx}
        team={team}
        athlete={athlete}
        label={
          <>
            {w.open}
            <span className="sr-only"> · {entry.title}</span>
            <ArrowRight className="rtl:rotate-180" size={17} aria-hidden />
          </>
        }
      />
    );
  }
  return (
    <div className="nt-x" id="nt-gallery">
      <div className="nt-x-tools">
        <span>
          <Layers size={18} aria-hidden />
          {w.intro}
        </span>
        <select
          aria-label={w.pick}
          value={active}
          onChange={(e) => setFilter(e.target.value as typeof active)}
        >
          <option value="all">
            {w.all} ({sections.reduce((n, s) => n + s.items.length, 0)})
          </option>
          {ordered.map((s) => (
            <option key={s.section} value={s.section}>
              {t(s.section)} ({s.items.length})
            </option>
          ))}
        </select>
      </div>
      {visible.map(({ section, items: rows }) => {
        const Icon = icons[section];
        return (
          <section key={section} aria-labelledby={"guide-" + section}>
            <h2 id={"guide-" + section}>
              <Icon aria-hidden size={22} />
              {t(section)} <small>{rows.length}</small>
            </h2>
            <div className="nt-x-grid">
              {rows.map((entry) => (
                <article key={entry.id}>
                  <button
                    type="button"
                    className="nt-x-preview"
                    aria-haspopup="dialog"
                    aria-label={w.view + " · " + entry.title}
                    onClick={(e) => {
                      opener.current = e.currentTarget;
                      select(entry.id);
                    }}
                  >
                    <GuideScene id={entry.id} locale={locale} />
                    <span>
                      <Maximize2 aria-hidden size={14} />
                      {w.sample}
                    </span>
                  </button>
                  <h3>{entry.title}</h3>
                  <p>{entry.purpose}</p>
                  <footer>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={(e) => {
                        opener.current = e.currentTarget;
                        select(entry.id);
                      }}
                    >
                      {w.view}
                      <span className="sr-only"> · {entry.title}</span>
                    </button>
                    {link(entry)}
                  </footer>
                </article>
              ))}
            </div>
          </section>
        );
      })}
      <Dialog
        open={!!item}
        onOpenChange={(open) => {
          if (!open) select(null);
        }}
      >
        {item && (
          <DialogContent
            ref={dialog}
            showCloseButton={false}
            lang={locale}
            dir={locale === "he" ? "rtl" : "ltr"}
            className="nt-x-modal"
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              opener.current?.focus({ preventScroll: true });
            }}
          >
            <div className="nt-x-bar">
              <span>
                {w.sample} · {t(item.section)}
              </span>
              <DialogClose aria-label={w.close}>
                <X aria-hidden />
              </DialogClose>
            </div>
            <div aria-live="polite">
              <DialogTitle>{item.title}</DialogTitle>
              <DialogDescription className="mt-2">{item.purpose}</DialogDescription>
            </div>
            {photo ? (
              <ExampleCard id={photo} key={photo} />
            ) : (
              <GuideScene id={item.id} locale={locale} />
            )}
            <ol aria-label={t("guideSteps")}>
              {item.steps.map((step, i) => (
                <li key={i}>
                  <span>{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <div
              onClick={(e) => {
                if ((e.target as Element).closest("a")) select(null);
              }}
            >
              {link(item)}
            </div>
            {items.length > 1 && (
              <div className="nt-x-bar">
                <button type="button" onClick={() => browse(-1)}>
                  <ChevronLeft aria-hidden className="rtl:rotate-180" size={18} />
                  {w.prev}
                </button>
                <bdi dir="ltr">
                  {index + 1} / {items.length}
                </bdi>
                <button type="button" onClick={() => browse(1)}>
                  {w.next}
                  <ChevronRight aria-hidden size={18} className="rtl:rotate-180" />
                </button>
              </div>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

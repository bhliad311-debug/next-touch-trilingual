import { useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Images, Maximize2, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { GuideItem } from "@/lib/next-touch/guide-model";
import { captions, exampleSrc, previewsFor, type Example } from "@/lib/next-touch/examples";
import { Go } from "./guide-link";
import { useLocale } from "./locale-provider";
import "./feature-examples.css";

const labels = {
  he: {
    title: "ככה זה נראה",
    sample: "דוגמה בלבד · נתונים להמחשה",
    zoom: "הגדלה",
    answer: "לגלות את התשובה",
    open: "לפתיחה",
    next: "הדוגמה הבאה",
    prev: "הדוגמה הקודמת",
    close: "סגירה",
    fallback: "התמונה לא נטענה",
  },
  en: {
    title: "See it in action",
    sample: "Example only · Sample data",
    zoom: "Enlarge",
    answer: "Reveal answer",
    open: "Open feature",
    next: "Next example",
    prev: "Previous example",
    close: "Close",
    fallback: "Image unavailable",
  },
  ru: {
    title: "Как это выглядит",
    sample: "Пример · Вымышленные данные",
    zoom: "Увеличить",
    answer: "Показать ответ",
    open: "Перейти",
    next: "Следующий пример",
    prev: "Предыдущий пример",
    close: "Закрыть",
    fallback: "Изображение недоступно",
  },
};

function Still({ id }: { id: Example }) {
  const { locale } = useLocale();
  const [failed, setFailed] = useState("");
  const src = exampleSrc(id, locale);
  const alt = captions[locale][id][1];
  return failed === src ? (
    <span role="status">
      {labels[locale].fallback} · {alt}
    </span>
  ) : (
    <img src={src} loading="lazy" decoding="async" alt={alt} onError={() => setFailed(src)} />
  );
}

export function ExampleCard({ id, compact = false }: { id: Example; compact?: boolean }) {
  const { locale } = useLocale();
  const w = labels[locale];
  const [title, , question, answer] = captions[locale][id];
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          data-example={id}
          className={compact ? "nt-ex-shot nt-ex-inline" : "nt-ex-shot"}
          aria-label={[w.zoom, title, w.sample].join(" · ")}
        >
          <Still id={id} />
          <span className="nt-ex-zoom">
            <Maximize2 size={16} aria-hidden />
            {w.zoom}
          </span>
          {compact && (
            <span className="nt-ex-name">
              <small>{w.sample}</small>
              <strong>{title}</strong>
            </span>
          )}
        </button>
      </DialogTrigger>
      <DialogContent
        lang={locale}
        dir={locale === "he" ? "rtl" : "ltr"}
        showCloseButton={false}
        className="nt-ex-dialog max-h-[88dvh] w-[94vw] gap-3 overflow-y-auto rounded-3xl p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <DialogDescription>{w.sample}</DialogDescription>
            <DialogTitle className="mt-1">{title}</DialogTitle>
          </div>
          <DialogClose
            className="grid size-11 shrink-0 place-items-center rounded-full border"
            aria-label={w.close}
          >
            <X aria-hidden />
          </DialogClose>
        </div>
        <Still id={id} />
        <details className="nt-ex-question">
          <summary>
            {question}
            <span>{w.answer}</span>
          </summary>
          <p>{answer}</p>
        </details>
      </DialogContent>
    </Dialog>
  );
}

type GalleryProps = { items: GuideItem[]; ctx: string | undefined; team: string | undefined; athlete: string | undefined };
export function FeatureGallery({ items, ctx, team, athlete }: GalleryProps) {
  const { locale } = useLocale();
  const w = labels[locale];
  const options = previewsFor(items);
  const [chosen, choose] = useState<Example>();
  const index = Math.max(
    0,
    options.findIndex((o) => o.id === chosen),
  );
  const active = options[index];
  if (!active) return null;
  const { id, item } = active;
  const [title, , question, answer] = captions[locale][id];
  const move = (step: number) =>
    choose(options[(index + step + options.length) % options.length]!.id);
  return (
    <section className="nt-ex-gallery" data-scene={id} id="nt-gallery" aria-label={w.title}>
      <div className="nt-ex-heading">
        <h2>
          <Images aria-hidden size={20} />
          {w.title}
        </h2>
        {options.length > 1 && (
          <div>
            <button type="button" aria-label={w.prev} onClick={() => move(-1)}>
              <ChevronLeft className="rtl:rotate-180" aria-hidden />
            </button>
            <bdi dir="ltr">
              {index + 1} / {options.length}
            </bdi>
            <button type="button" aria-label={w.next} onClick={() => move(1)}>
              <ChevronRight className="rtl:rotate-180" aria-hidden />
            </button>
          </div>
        )}
      </div>
      <div className="nt-ex-body" key={id}>
        <ExampleCard id={id} />
        <div className="nt-ex-story">
          <div aria-live="polite" aria-atomic="true">
            <small>{w.sample}</small>
            <h3>{title}</h3>
          </div>
          <details className="nt-ex-question">
            <summary>
              {question}
              <span>{w.answer}</span>
            </summary>
            <p>{answer}</p>
          </details>
          <Go
            target={item.target}
            ctx={ctx}
            team={team}
            athlete={athlete}
            className="nt-ex-go"
            label={
              <>
                {w.open} <span className="sr-only">{item.title}</span>
                <ArrowRight size={18} className="rtl:rotate-180" aria-hidden />
              </>
            }
          />
        </div>
      </div>
      {options.length > 1 && (
        <div className="nt-ex-menu">
          {options.map((o) => (
            <button
              type="button"
              key={o.id}
              data-pick={o.id}
              aria-pressed={o.id === id}
              onClick={() => choose(o.id)}
            >
              {captions[locale][o.id][0]}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

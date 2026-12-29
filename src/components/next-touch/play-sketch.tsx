import { useState, useRef, useEffect } from "react";
import { Save, Undo2, FolderOpen, Trash2, Route } from "lucide-react";
import { ROLES, clamp, type Role, type Point } from "@/lib/next-touch/tactics-model";
import type { Locale } from "@/lib/next-touch/locales";
type Layout = Record<Role, Point>;
const copy = {
  he: [
    "תכנון מהלך",
    "ביטול תנועה",
    "שמירה",
    "טעינה",
    "מחיקה",
    "החלפת שמירה",
    "נשמר במכשיר",
    "המהלך נטען",
    "השמירה נמחקה",
    "השמירה אינה זמינה",
    "פריסה אחת לכל שלב בסבב. נשמרים רק מיקומים בדפדפן הזה, גלויים לכל מי שמשתמש בו.",
    "תנועות",
    "הצגת חצים",
  ],
  en: [
    "Plan a play",
    "Undo move",
    "Save",
    "Load",
    "Delete",
    "Replace saved play",
    "Saved on device",
    "Play loaded",
    "Saved play deleted",
    "Storage unavailable",
    "One layout per rotation, situation and step. Only positions are saved, visible to anyone using this browser.",
    "Moves",
    "Show arrows",
  ],
  ru: [
    "План розыгрыша",
    "Отменить ход",
    "Сохранить",
    "Загрузить",
    "Удалить",
    "Заменить схему",
    "Сохранено на устройстве",
    "Схема загружена",
    "Схема удалена",
    "Хранилище недоступно",
    "Одна схема на каждый этап расстановки и ситуации. Только позиции, доступны всем в этом браузере.",
    "Перемещения",
    "Показать стрелки",
  ],
};
function read(key: string): Layout | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values) || values.length !== 6) throw Error();
  const layout = {} as Layout;
  ROLES.forEach((r, i) => {
    const p = values[i];
    if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) throw Error();
    layout[r] = clamp({ x: p[0], y: p[1] });
  });
  return layout;
}
export function useSketch(
  slot: string,
  layout: Layout | null,
  update: (v: Layout) => void,
  locale: Locale,
) {
  const key = "nt:play:1:" + slot;
  const words = copy[locale];
  const [past, history] = useState<Layout[]>([]);
  const [saved, store] = useState(false);
  const [message, notify] = useState(0);
  const [arrows, toggle] = useState(true);
  const active = !!layout;
  const start = useRef<Layout | null>(null);
  useEffect(() => {
    history([]);
    notify(0);
    start.current = null;
    store(false);
    if (active)
      try {
        store(localStorage.getItem(key) !== null);
      } catch {
        notify(9);
      }
  }, [key, active]);
  function checkpoint(value: Layout) {
    history((p) => [...p.slice(-29), value]);
    notify(0);
  }
  function act(action: "save" | "load" | "delete" | "undo") {
    if (!layout) return;
    try {
      if (action === "undo") {
        if (past.length) {
          update(past[past.length - 1]!);
          history(past.slice(0, -1));
          notify(0);
        }
      } else if (action === "save") {
        localStorage.setItem(key, JSON.stringify(ROLES.map((r) => [layout[r].x, layout[r].y])));
        store(true);
        notify(6);
      } else if (action === "load") {
        const value = read(key);
        if (!value) {
          store(false);
          notify(9);
          return;
        }
        checkpoint(layout);
        update(value);
        notify(7);
      } else {
        localStorage.removeItem(key);
        store(false);
        notify(8);
      }
    } catch {
      notify(9);
    }
  }
  const btn =
    "flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl border px-2 py-1 text-sm font-semibold disabled:opacity-40";
  return {
    arrows,
    checkpoint,
    start,
    controls: layout && (
      <section className="grid gap-2 rounded-2xl border bg-muted/40 p-3" data-testid="play-sketch">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="flex items-center gap-2">
            <Route size={19} aria-hidden />
            {words[0]}
          </strong>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={arrows} onChange={(e) => toggle(e.target.checked)} />
            {words[12]}
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(["undo", "save", "load", "delete"] as const).map((a, i) => {
            const Icon = [Undo2, Save, FolderOpen, Trash2][i]!;
            return (
              <button
                type="button"
                data-sketch={a}
                key={a}
                disabled={i === 0 ? !past.length : i > 1 && !saved}
                className={
                  btn + (i === 1 ? " bg-primary text-primary-foreground" : " bg-background")
                }
                onClick={() => act(a)}
              >
                <Icon size={16} className="shrink-0" aria-hidden />
                {words[i === 1 && saved ? 5 : i + 1]}
              </button>
            );
          })}
        </div>
        <span role="status" className="text-sm font-medium">
          {message ? words[message] : null}
        </span>
        <small className="text-muted-foreground">{words[10]}</small>
      </section>
    ),
  };
}

import { useState } from "react";
import { ArrowUpRight, Copy, Users, ChevronDown } from "lucide-react";
import type { Locale } from "@/lib/next-touch/locales";
import { families } from "@/lib/next-touch/family-center-copy";
import "./family-center.css";

export function ParentMessage({ locale }: { locale: Locale }) {
  const w = families[locale];
  const [state, set] = useState<"copied" | "manual" | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(w.handoff);
      set("copied");
    } catch {
      set("manual");
    }
  }
  return (
    <div className="fc37-message">
      <button type="button" onClick={() => void copy()}>
        <Copy size={17} aria-hidden />
        {w.copy}
      </button>
      {state && <p role="status">{w[state]}</p>}
      {state === "manual" && <p style={{ userSelect: "all" }}>{w.handoff}</p>}
    </div>
  );
}
export function FamilyJoin({ locale, start }: { locale: Locale; start: () => void }) {
  const w = families[locale];
  const [parent, pick] = useState(true);
  return (
    <details className="fc37-join">
      <summary>
        <Users aria-hidden />
        <span>{w.join}</span>
        <ChevronDown aria-hidden />
      </summary>
      <div className="fc37-inner">
        <div className="fc37-switch">
          <button type="button" aria-pressed={parent} onClick={() => pick(true)}>
            {w.parent}
          </button>
          <button type="button" aria-pressed={!parent} onClick={() => pick(false)}>
            {w.player}
          </button>
        </div>
        <ol aria-live="polite">
          {(parent ? w.parents : w.players).map((s, i) => (
            <li key={i}>
              <b aria-hidden>{i + 1}</b>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        {parent ? <p>{w.optional}</p> : <ParentMessage key={locale} locale={locale} />}
        <button className="fc37-main" type="button" onClick={start}>
          {w.start}
          <ArrowUpRight aria-hidden />
        </button>
      </div>
    </details>
  );
}

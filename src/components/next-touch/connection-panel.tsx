import { useEffect, useRef, useState } from "react";
import { Activity, Wifi, WifiOff, CheckCircle2, RefreshCw } from "lucide-react";
import { bounded, checkSite } from "@/lib/next-touch/connection";
import { networkText } from "@/lib/next-touch/connection-copy";
import { useLocale } from "./locale-provider";
import "./connection-panel.css";

import { useOffline } from "./use-offline";

export function ConnectionPanel({ standalone }: { standalone: boolean }) {
  const { locale } = useLocale(),
    w = networkText[locale],
    offline = useOffline();
  const [status, show] = useState<"idle" | "checking" | "ok" | "failed">("idle");
  const attempt = useRef<{ cancelled: boolean } | null>(null);
  useEffect(() => {
    show("idle");
    return () => {
      if (attempt.current) attempt.current.cancelled = true;
    };
  }, [offline]);
  async function probe() {
    const token = { cancelled: false };
    attempt.current = token;
    show("checking");
    const ok = await bounded(checkSite, 6500).catch(() => false);
    if (!token.cancelled && token === attempt.current) show(ok ? "ok" : "failed");
  }
  const Icon = offline ? WifiOff : status === "ok" ? CheckCircle2 : Wifi;
  return (
    <section
      className="nt-connect"
      data-testid="connection-panel"
      data-warn={offline || status === "failed"}
      aria-labelledby="nt-connect-title"
    >
      <h2 id="nt-connect-title">
        <Activity size={19} aria-hidden />
        {w.title}
      </h2>
      <div className="nt-connect-state" role="status">
        <Icon size={28} aria-hidden />
        <strong>{offline ? w.offline : status === "idle" ? w.online : w[status]}</strong>
      </div>
      <div className="nt-connect-mode">
        <span>{w.mode}</span>
        <b>{standalone ? w.app : w.browser}</b>
      </div>
      <p>{w.hint}</p>
      <button
        type="button"
        disabled={offline || status === "checking"}
        onClick={() => void probe()}
      >
        <RefreshCw
          className={status === "checking" ? "motion-safe:animate-spin" : ""}
          size={17}
          aria-hidden
        />
        {w.check}
      </button>
    </section>
  );
}

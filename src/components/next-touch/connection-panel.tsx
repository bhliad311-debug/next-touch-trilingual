import { useEffect, useRef, useState } from "react";
import { Activity, Wifi, WifiOff, CheckCircle2, RefreshCw } from "lucide-react";
import { bounded, checkSite } from "@/lib/next-touch/connection";
import { currentVersion } from "@/lib/next-touch/releases";
import { networkText } from "@/lib/next-touch/connection-copy";
import { useLocale } from "./locale-provider";
import "./connection-panel.css";

import { useOffline } from "./use-offline";

export function ConnectionPanel({ standalone }: { standalone: boolean }) {
  const { locale } = useLocale(),
    w = networkText[locale],
    offline = useOffline();
  const [status, show] = useState<"idle" | "checking" | "ok" | "failed">("idle");
  const [remote, setRemote] = useState<string | null>(null);
  const comparison = !remote ? "unknown" : remote === currentVersion ? "match" : "different";
  const attempt = useRef<{ cancelled: boolean } | null>(null);
  useEffect(() => {
    setRemote(null);
    show("idle");
    return () => {
      if (attempt.current) attempt.current.cancelled = true;
    };
  }, [offline]);
  async function probe() {
    const token = { cancelled: false };
    attempt.current = token;
    setRemote(null);
    show("checking");
    const result = await bounded(checkSite, 6500).catch(() => null);
    if (!token.cancelled && token === attempt.current) {
      setRemote(result?.version ?? null);
      show(result ? "ok" : "failed");
    }
  }
  const Icon = offline ? WifiOff : status === "ok" ? CheckCircle2 : Wifi;
  return (
    <section
      id="nt-connection"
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
        <b>{standalone ? w.app : w.browser} · <bdi dir="ltr">v{currentVersion}</bdi></b>
      </div>
      <div aria-live="polite">
        {status === "ok" && !offline ? (
          <div className="nt-version" data-testid="version-check" data-version-state={comparison}>
            {remote && <span>{w.site} <bdi dir="ltr">v{remote}</bdi></span>}
            <strong>{w[comparison]}</strong>
          </div>
        ) : <p>{w.hint}</p>}
      </div>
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

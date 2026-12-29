import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { ReceiveCourt } from "@/components/next-touch/receive-court";
import { dailyServes } from "@/lib/next-touch/receive-court";
import { venue } from "@/lib/next-touch/session-flow";

afterEach(cleanup);
for (const locale of ["he", "en", "ru"] as const) {
  it(
    locale +
      ": handles court taps, target selection, score and retry without changing first choices",
    () => {
      const before = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = vi.fn();
      try {
        const date = venue(Date.now()).date;
        const scenes = dailyServes(date);
        const { container } = render(<ReceiveCourt locale={locale} preview />);
        const pick = (selector: string) => {
          const el = container.querySelector(selector);
          expect(el).not.toBeNull();
          fireEvent.click(el!);
        };
        expect(container.querySelector("#nt-receiveCourt")).toBeNull();
        for (const [i, scene] of scenes.entries()) {
          expect(container.querySelector("[data-pass-target]")).toBeNull();
          const zone = i === 0 ? (scene.receiver === 5 ? 1 : 5) : scene.receiver;
          pick(`[data-receiver-aim="${zone}"]`);
          expect(container.querySelector(`[data-receiver="${zone}"]`)).toHaveAttribute(
            "data-result",
            i === 0 ? "miss" : "hit",
          );
          pick(`[data-target-aim="${i === 1 ? "net" : "setter"}"]`);
          pick("[data-advance]");
        }
        expect(container.querySelector(".oc-total bdi")).toHaveTextContent("4 / 6");
        pick("[data-receive-retry]");
        for (const scene of scenes.slice(0, 2)) {
          pick(`[data-receiver="${scene.receiver}"]`);
          pick('[data-pass-target="back"]');
          expect(container.querySelector("[data-advance]")).toBeNull();
          pick('[data-pass-target="setter"]');
          pick("[data-advance]");
        }
        expect(container.querySelector(".oc-total bdi")).toHaveTextContent("4 / 6");
        expect(container.querySelector("[data-receive-retry]")).toBeNull();
        pick("[data-receive-restart]");
        expect(container.querySelector(".oc-top bdi")).toHaveTextContent("1 / 3");
      } finally {
        Element.prototype.scrollIntoView = before;
      }
    },
  );
}

import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GuideScene } from "@/components/next-touch/guide-scene";
import { GUIDE, guideFor, GUEST } from "@/lib/next-touch/guide-model";
import { examples, exampleSrc } from "@/lib/next-touch/examples";
import { scenes } from "@/lib/next-touch/guide-scenes";
import { existsSync } from "node:fs";

describe("Explore visual coverage", () => {
  it("has exactly one visual per registered action", () => {
    expect([...examples, ...Object.keys(scenes)].sort()).toEqual(GUIDE.map((i) => i.id).sort());
  });
  for (const locale of ["he", "en", "ru"] as const) {
    it("renders each localized illustration or bundled screenshot in " + locale, () => {
      const rendered = new Set();
      for (const { id } of GUIDE) {
        const visual = renderToStaticMarkup(<GuideScene id={id} locale={locale} />);
        const shot = examples.find((k) => k === id);
        if (shot) {
          const url = exampleSrc(shot, locale);
          expect(existsSync("public" + url)).toBe(true);
          expect(visual).toContain(url);
          expect(visual).toMatch(/alt="[^"]+"/);
        } else {
          expect(visual).toContain("<svg");
          expect(visual).toContain('role="img"');
          expect(visual).toMatch(/aria-label="[^"]+"/);
        }
        expect(visual).not.toMatch(/undefined|NaN/);
        rendered.add(visual);
      }
      expect(rendered.size).toBe(GUIDE.length);
    });
    it("keeps discovery scoped and searchable in " + locale, () => {
      const staff = guideFor(
        { signedIn: true, state: "approved", owner: false, kinds: ["staff"] },
        locale,
      );
      const game = staff.flatMap((s) => s.items).find((i) => i.id === "games")!;
      expect(game).toBeDefined();
      for (const access of [
        GUEST,
        { signedIn: true, state: "approved" as const, owner: false, kinds: ["trainee" as const] },
      ]) {
        expect(
          guideFor(access, locale, game.title)
            .flatMap((s) => s.items)
            .some((i) => i.id === "games"),
        ).toBe(false);
      }
      expect(staff.flatMap((s) => s.items).some((i) => i.id === "ownerCenter")).toBe(false);
    });
  }
});

import { vi } from "vitest";
import { Go } from "@/components/next-touch/guide-link";
import { GUIDE_ROUTES } from "@/lib/next-touch/guide-model";
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, hash, search }: { to: string; hash?: string; search?: Record<string, string> }) => (
    <a
      href={to}
      data-hash={hash}
      data-tab={search?.["tab"]}
      data-team={search?.["team"]}
      data-profile={search?.["profile"]}
    />
  ),
}));
it("resolves all destinations and preserves the selected child or team for shared views", () => {
  const root = document.createElement("div");
  for (const { id, target } of GUIDE) {
    root.innerHTML = renderToStaticMarkup(
      <Go label={id} target={target} ctx="guardian:sample" team="team" athlete="child" />,
    );
    const link = root.querySelector("a")!;
    expect(link.getAttribute("href"), id).toBe(GUIDE_ROUTES[target]);
    if (["gallery", "decisions", "analytics", "rallyLab"].includes(target))
      expect(link.dataset["hash"]).toBe("nt-" + target);
    if (target === "analytics") expect(link.dataset["profile"]).toBe("child");
    if (target === "teamCalendar") {
      expect(link.dataset["team"]).toBe("team");
      expect(link.dataset["tab"]).toBe("calendar");
    }
  }
});

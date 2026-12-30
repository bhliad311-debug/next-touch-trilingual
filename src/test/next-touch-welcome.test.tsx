import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { messages } from "@/lib/next-touch/locales";
import { tourKey } from "@/lib/next-touch/tour-model";
import { releases, notesFor } from "@/lib/next-touch/releases";
import { stories } from "@/lib/next-touch/release-stories";
import { guideFor, GUEST } from "@/lib/next-touch/guide-model";
import type { ContextKind, TodayContext } from "@/lib/next-touch/today-model";
import { WelcomeTour, ReplayTour } from "@/components/next-touch/welcome-tour";
import { UpdateCenter } from "@/components/next-touch/update-center";
const ui = vi.hoisted(() => ({ hash: "", lang: "en" as "en" | "he" | "ru" }));
vi.mock("@tanstack/react-router", () => ({
  useRouterState: () => ui.hash,
  Link: ({
    to,
    children,
    hash,
    search,
  }: {
    to: string;
    children: ReactNode;
    hash?: string;
    search?: object;
  }) => (
    <a href={to} data-hash={hash} data-search={JSON.stringify(search)}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/next-touch/locale-provider", () => ({
  useLocale: () => ({ locale: ui.lang, t: (k: keyof typeof messages.en) => messages[ui.lang][k] }),
}));
const context = (kind: ContextKind): TodayContext => ({
  kind,
  teamId: "team",
  key: kind === "adult" ? kind : kind + ":example",
  athleteId: "player",
  teamName: "",
  label: "",
});
const access = (kind: ContextKind) => ({
  state: "approved" as const,
  owner: false,
  signedIn: true,
  kinds: [kind],
});
const renderTour = (kind: ContextKind, replay = false, userId = "sample") =>
  render(
    <WelcomeTour
      userId={userId}
      context={context(kind)}
      access={access(kind)}
      replay={replay}
      onDone={() => {}}
      news={<div>Updates</div>}
    />,
  );
beforeEach(() => {
  localStorage.clear();
  ui.lang = "en";
  ui.hash = "";
});
describe("first-use tour", () => {
  for (const kind of ["staff", "trainee", "guardian", "adult"] as const) {
    it("limits each choice and direct link to " + kind, () => {
      const items = guideFor(access(kind), "en").flatMap((s) => s.items);
      const view = renderTour(kind);
      const dialog = screen.getByRole("dialog");
      const choices = within(dialog).getAllByRole("button", { pressed: false });
      expect(choices.length).toBe(2);
      for (const btn of choices)
        expect(items.some((i) => btn.textContent?.includes(i.title))).toBe(true);
      fireEvent.click(choices[0]!);
      const chosen = choices[0]!.textContent!.slice(2);
      const next = () => fireEvent.click(screen.getByText(messages.en.tourNext));
      next();
      expect(screen.getByText(chosen)).toBeVisible();
      fireEvent.click(screen.getByText(messages.en.tourBack));
      expect(choices.length).toBe(2);
      next();
      next();
      const links = screen.getAllByRole("link");
      expect(links[0]).toHaveTextContent(chosen);
      expect(links[1]).toHaveAttribute("data-search", JSON.stringify({ ctx: context(kind).key }));
      fireEvent.click(screen.getByText(messages.en.tourFinish));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByText("Updates")).toBeNull();
      expect(localStorage.getItem(tourKey("sample", context(kind).key))).toBe("1");
      expect(localStorage.length).toBe(1);
      view.unmount();
      renderTour(kind);
      expect(screen.getByText("Updates")).toBeVisible();
    });
  }
  it("allows skip and replay without marking the update seen or changing another context", () => {
    const a = renderTour("guardian");
    fireEvent.click(screen.getByText(messages.en.tourSkip));
    a.unmount();
    const b = renderTour("guardian", true);
    expect(screen.getByRole("dialog")).toBeVisible();
    b.unmount();
    const c = renderTour("trainee");
    expect(screen.getByRole("dialog")).toBeVisible();
    c.unmount();
    renderTour("guardian", false, "second");
    expect(screen.getByRole("dialog")).toBeVisible();
  });
  it("never intercepts deep links, guest or mismatched access", () => {
    ui.hash = "nt-week";
    renderTour("trainee");
    ui.hash = "";
    render(
      <>
        <WelcomeTour
          userId="sample"
          context={context("staff")}
          access={access("guardian")}
          replay
          onDone={() => {}}
          news={null}
        />
        <ReplayTour scope={{ access: GUEST, denied: false }} />
      </>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});
describe("historical copy and current examples", () => {
  for (const lang of ["he", "en", "ru"] as const) {
    it("covers every version in " + lang, () => {
      expect(Object.keys(stories).sort()).toEqual(releases.map((r) => r.version).sort());
      ui.lang = lang;
      const scope = {
        access: {
          ...access("staff"),
          kinds: ["staff", "trainee", "guardian", "adult"] as ContextKind[],
          owner: true,
        },
        denied: false,
        context: null,
      };
      const archive = notesFor(scope.access, lang);
      expect(archive.length).toBe(releases.length);
      render(<UpdateCenter user="sample" scope={scope} />);
      fireEvent.click(screen.getByTestId("update-history"));
      const select = screen.getByRole("combobox");
      for (const r of archive) {
        fireEvent.change(select, { target: { value: r.version } });
        expect(screen.getByText(stories[r.version][lang])).toBeVisible();
        expect(screen.getByRole("dialog").querySelectorAll("figure")).toHaveLength(r.items.length);
      }
    });
  }
});

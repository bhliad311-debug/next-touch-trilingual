import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { homeLead } from "@/lib/next-touch/home-lead";
import type { TraineeDetail, StaffDetail, GuardianDetail } from "@/lib/next-touch/today-model";
import { HomePlay } from "@/components/next-touch/home-play";
import { CourtChallenge } from "@/components/next-touch/court-round";
vi.mock("@/components/next-touch/locale-provider", () => ({ useLocale: () => ({ locale: "he" }) }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = new Date("2026-12-30T22:05:00Z");
const session = { title: "Test", minutes: 60, location: "", startsAt: "2026-12-31T14:00:00Z" };
const player: TraineeDetail = {
  kind: "trainee",
  focus: null,
  task: null,
  reviewed: null,
  session: null,
};
const task = { title: "Test", dueOn: null };
describe("Today priorities", () => {
  it("uses venue day even when the device is on the previous day", () => {
    expect(homeLead({ ...player, task, session }, now)).toBe("event");
    expect(homeLead({ ...player, session }, new Date("2026-12-30T21:59:00Z"))).toBe("round");
  });
  it("keeps a live session across midnight but doesn't promote an ended event", () => {
    const late = { ...session, startsAt: "2026-12-30T21:40:00Z" };
    expect(homeLead({ ...player, session: late }, now)).toBe("event");
    expect(homeLead({ ...player, session: late }, new Date("2026-12-30T22:50:00Z"))).toBe("round");
  });
  it("prefers a real task or focus over the fallback, not an old review", () => {
    expect(homeLead({ ...player, task }, now)).toBe("personal");
    expect(homeLead({ ...player, focus: task }, now)).toBe("personal");
    expect(homeLead({ ...player, reviewed: "Test" }, now)).toBe("round");
  });
  it("only promotes available, pending family decisions", () => {
    const g: GuardianDetail = {
      kind: "guardian",
      session,
      consent: { available: true, pending: 1, granted: 0 },
    };
    expect(homeLead(g, now)).toBe("personal");
    expect(homeLead({ ...g, consent: { ...g.consent, available: false } }, now)).toBe("event");
    expect(homeLead({ ...g, consent: { ...g.consent, pending: 0 } }, now)).toBe("event");
  });
  it("keeps an active plan before the calendar and respects missing staff data", () => {
    const staff: StaffDetail = { kind: "staff", plans: [], runs: [] };
    expect(homeLead(staff, now)).toBe("personal");
    expect(homeLead({ ...staff, session }, now)).toBe("event");
    expect(
      homeLead(
        {
          ...staff,
          session,
          runs: [
            {
              planId: "a",
              title: "test",
              state: "paused",
              minutes: 60,
              startedAt: now.toISOString(),
              finishedAt: null,
              nextFocus: "",
            },
          ],
        },
        now,
      ),
    ).toBe("personal");
    expect(homeLead({ kind: "adult", programs: 0, workout: null, goal: null }, now)).toBe(
      "personal",
    );
  });
  it("opens the single existing court round and never toggles it shut on repeat", () => {
    const launcher = createRef<() => void>();
    render(
      <>
        <HomePlay locale="he" onPlay={() => launcher.current?.()} />
        <CourtChallenge launcher={launcher} />
      </>,
    );
    const round = screen.getByTestId("court-challenge");
    const trigger = within(round).getByRole("button");
    const start = screen.getByRole("button", { name: "לפתיחת האתגר" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    fireEvent.click(start);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(start);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });
  for (const locale of ["he", "en", "ru"] as const)
    it("renders a noninteractive illustrated sample in " + locale, () => {
      render(<HomePlay locale={locale} />);
      expect(screen.getByRole("img")).toHaveAccessibleName();
      expect(screen.queryByRole("button")).toBeNull();
    });
});

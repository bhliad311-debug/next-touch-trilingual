import { it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { plays, playText, readCourt } from "@/lib/next-touch/read-court";
import { ReadCourt } from "@/components/next-touch/read-court";
vi.mock("@/components/next-touch/locale-provider", () => ({ useLocale: () => ({ locale: "he" }) }));
it("covers each gap and rotates four missions on Sundays", () => {
  expect(plays.map((p) => p.open).sort()).toEqual([0, 1, 2, 3, 4, 5]);
  for (const w of Object.values(playText)) {
    expect(w.why).toHaveLength(plays.length);
    expect(w.zones).toHaveLength(6);
    expect(w.weeks).toHaveLength(4);
  }
  const sunday = Date.parse("2026-12-27T00:00Z") / 86400000;
  expect(readCourt(sunday).week).not.toBe(readCourt(sunday - 1).week);
  expect(readCourt(sunday).week).toBe(readCourt(sunday + 6).week);
  expect(readCourt(sunday).week).toBe(readCourt(sunday + 28).week);
});
it("shows the route after picking once and resets the badge on replay", () => {
  const { container } = render(<ReadCourt />);
  fireEvent.click(screen.getByRole("button"));
  for (let i = 0; i < 6; i++) {
    const circles = Array.from(
      container.querySelectorAll("svg[viewBox='0 0 90 106'] circle"),
    ).slice(0, 5);
    const gap = [0, 1, 2, 3, 4, 5].find(
      (j) =>
        !circles.some(
          (c) =>
            Number(c.getAttribute("cx")) === 15 + (j % 3) * 30 &&
            Number(c.getAttribute("cy")) === (j < 3 ? 29 : 61),
        ),
    )!;
    fireEvent.click(screen.getByLabelText(playText.he.zones[gap]!));
    expect(container.querySelectorAll("button[data-target]:disabled")).toHaveLength(6);
    fireEvent.click(screen.getByText(i === 5 ? playText.he.summary : playText.he.next));
  }
  expect(screen.getByText("6 / 6")).toBeTruthy();
  expect(screen.getByText(playText.he.badge)).toBeTruthy();
  fireEvent.click(screen.getByText(playText.he.again));
  expect(screen.queryByText(playText.he.badge)).toBeNull();
});

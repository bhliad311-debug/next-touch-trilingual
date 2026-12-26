import { it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { courtRound, positionsFor, practiceDay } from "@/lib/next-touch/court-round";
import { CourtChallenge } from "@/components/next-touch/court-round";
vi.mock("@/components/next-touch/locale-provider", () => ({ useLocale: () => ({ locale: "he" }) }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
it("covers all 36 lineup / role pairs and rotates only after winning on receive", () => {
  const pairs = new Set(),
    serve = new Set();
  for (let i = 0; i < 36; i++) {
    const [move, s, l] = courtRound(i);
    pairs.add(move.rotation + move.role);
    serve.add(s.rotation + s.kind);
    expect(move.answer).toBe(move.start === 1 ? 6 : move.start - 1);
    expect(s.answer).toBe(s.kind === "keep" ? 1 : 2);
    const line = positionsFor(l.rotation);
    expect(line.map((p) => p.zone)).toEqual([4, 3, 2, 5, 6, 1]);
    expect([5, 6, 1]).toContain(l.answer);
    expect(line.find((p) => p.zone === l.answer)?.role).toMatch(/^MB/);
  }
  expect(pairs.size).toBe(36);
  expect(serve.size).toBe(12);
});
it("follows local midnight in winter and summer", () => {
  for (const t of ["2026-12-24T22:00Z", "2026-07-24T21:00Z"]) {
    const d = Date.parse(t);
    expect(practiceDay(d)).toBe(practiceDay(d - 1) + 1);
  }
});
it("scores each choice once and resets on replay", () => {
  const qs = courtRound(practiceDay(Date.now()));
  const { container } = render(<CourtChallenge />);
  fireEvent.click(screen.getByRole("button"));
  for (const [i, q] of qs.entries()) {
    const zone = (z: number) =>
      container.querySelector('[data-zone="' + z + '"]') as HTMLButtonElement;
    fireEvent.click(zone(q.answer));
    expect(zone(1).disabled).toBe(true);
    fireEvent.click(zone((q.answer % 6) + 1));
    fireEvent.click(screen.getByText(i === 2 ? "לתוצאה" : "לשאלה הבאה"));
  }
  expect(screen.getByText("3 / 3")).toBeTruthy();
  fireEvent.click(screen.getByText("סיבוב נוסף"));
  expect(screen.getByText("1 / 3")).toBeTruthy();
});

import { it, expect } from "vitest";
import { circuit, period, noteText } from "@/lib/next-touch/circuit";
import { course, roles } from "@/lib/next-touch/academy-journey";

it("rotates every participant once through each station, even for odd headcounts", () => {
  for (let count = 10; count <= 15; count++)
    for (let stations = 2; stations <= 4; stations++) {
      const board = circuit(count, stations, 4, 1)!;
      expect(board.total).toBe(5 * stations - 1);
      expect(board.rounds).toHaveLength(stations);
      for (const [i, round] of board.rounds.entries()) {
        const sizes = round.slots.map((g) => g.size);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
        expect(round.from).toBe(5 * i);
        expect(round.to).toBe(5 * i + 4);
        expect(
          round.slots
            .flatMap((g) => Array.from({ length: g.size }, (_, j) => g.from + j))
            .sort((a, b) => a - b),
        ).toEqual(Array.from({ length: count }, (_, n) => n + 1));
        expect(new Set(board.rounds.map((r) => r.slots[i]!.letter)).size).toBe(stations);
      }
    }
});
it("rejects impossible stations and omits the final transfer", () => {
  expect(circuit(2, 3, 1, 0)).toBeNull();
  expect(circuit(10, 5, 4, 1)).toBeNull();
  expect(circuit(10, 3, 0, 1)).toBeNull();
  expect(circuit(10, 3, 4, 0)?.total).toBe(12);
});
it("keeps empty weeks and separates identical goal titles across sessions and languages", () => {
  const item = {
    id: "s",
    team_id: "t",
    title: "session",
    starts_at: "2027-01-03T10:00:00Z",
    minutes: 60,
  };
  const result = period(
    [
      { date: "2027-01-03", items: [item], minutes: 60 },
      { date: "2027-01-31", items: [{ ...item, id: "s2" }], minutes: 60 },
    ],
    "2027-01-03",
    [
      { id: "out", session_id: "s2", body: "Goal reached\nServe\n[goal:a]" },
      { id: "x", session_id: "s", body: "Цель достигнута\nServe\n[goal:b]" },
      { id: "y", session_id: "s", body: "Keep working\nServe\n[goal:b]" },
      { id: "a", session_id: "s", body: "Weekly team goal\nServe" },
      { id: "b", session_id: "s", body: "מטרה שבועית לקבוצה\nServe" },
    ],
  );
  expect(result.rows.map((w) => w.minutes)).toEqual([60, 0, 0, 0]);
  expect(result.rows[0]!.goals.map((g) => g.status)).toEqual([undefined, 1]);
  expect(result.count).toBe(1);
  expect(result.minutes).toBe(60);
  expect(noteText("Goal reached\nServe\n[goal:00000000-0000-4000-8000-0000000000c1]")).toBe(
    "Goal reached\nServe",
  );
  expect(noteText("Notes\n[goal:abc]")).toBe("Notes\n[goal:abc]");
});
it("has a consistent fourth level for all five roles in each language", () => {
  for (const locale of ["he", "en", "ru"] as const)
    expect(roles.map((role) => course(role, 3, locale).map((c) => c.target))).toEqual([
      [1, 5],
      [1, 1],
      [4, 3],
      [1, 6],
      [2, 6],
    ]);
});

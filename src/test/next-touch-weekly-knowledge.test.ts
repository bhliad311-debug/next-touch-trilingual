import { it, expect } from "vitest";
import { weeklyKnowledge } from "@/lib/next-touch/weekly-knowledge";
const step = (id: string) => ({ row: { version: { id }, text: { quiz: [{}] } } });
const stages = [step("receive"), step("rotation"), step("attack")];
const mark = (version_id: string, completed_at = "2026-12-26T22:00:00Z", quiz_correct = 1) => ({
  version_id,
  completed_at,
  quiz_correct,
  quiz_total: 1,
});
const week = "2026-12-27";
it("counts each available quiz once at the Jerusalem Sunday boundary", () => {
  const goal = weeklyKnowledge(
    stages,
    [
      mark("receive", "2026-12-26T21:59:59Z"),
      mark("rotation"),
      mark("rotation"),
      mark("unpublished"),
    ],
    week,
  );
  expect(goal).toMatchObject({ count: 1, target: 2, done: false });
  expect(goal.next?.version.id).toBe("attack");
});
it("separates participation from mistakes and does not let retries inflate the target", () => {
  const goal = weeklyKnowledge(stages, [mark("receive", undefined, 0), mark("rotation")], week);
  expect(goal.done).toBe(true);
  expect(goal.missed?.version.id).toBe("receive");
  expect(weeklyKnowledge(stages, [mark("receive"), mark("rotation")], week).missed).toBeUndefined();
});
it("offers a previous lesson on a fresh week, and no goal without quizzes", () => {
  const prior = weeklyKnowledge(
    stages,
    [mark("receive"), mark("rotation"), mark("attack")],
    "2027-01-03",
  );
  expect(prior.count).toBe(0);
  expect(prior.next?.version.id).toBe("receive");
  expect(weeklyKnowledge([step("receive")], [], week).target).toBe(1);
  expect(weeklyKnowledge([], [], week)).toMatchObject({ target: 0, done: false });
});

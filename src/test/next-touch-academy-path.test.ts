import { describe, it, expect } from "vitest";
import { academyPath, choiceOrder } from "@/lib/next-touch/academy-path";
const row = (slug: string, id = slug, state = "approved") => ({
  item: { slug },
  version: { id },
  state,
});
const saved = (version_id: string, quiz_correct = 1, quiz_total = 1) => ({
  version_id,
  quiz_correct,
  quiz_total,
});
const first = row("first_rally"),
  second = row("rotation_basics"),
  last = row("attack_foundations");
describe("academy path", () => {
  it("follows the curriculum, skipping unavailable lessons and unrelated content", () => {
    const path = academyPath(
      [last, row("other"), second, first, row("roles", "r", "draft")],
      [saved("first_rally")],
    );
    expect(path.steps.map((s) => s.row)).toEqual([first, second, last]);
    expect(path.next).toBe(second);
  });
  it("does not inherit a previous version or count a hidden completion", () => {
    const path = academyPath(
      [row("first_rally", "new"), second],
      [saved("first_rally"), saved("roles"), saved("rotation_basics"), saved("rotation_basics")],
    );
    expect(path.completed).toBe(1);
    expect(path.next?.version.id).toBe("new");
  });
  it("separates completion from score and recommends review after the path", () => {
    const path = academyPath(
      [first, second],
      [saved("first_rally", 0), saved("rotation_basics", 0, 0)],
    );
    expect(path.finished).toBe(true);
    expect(path.next).toBeUndefined();
    expect(path.revisit).toBe(first);
    expect(path.steps[1]?.review).toBe(false);
  });
  it("a perfect retry replaces the review suggestion", () => {
    expect(academyPath([first], [saved("first_rally")]).revisit).toBeUndefined();
  });
  it("does not celebrate an empty path or include unapproved versions", () => {
    expect(
      academyPath(
        [row("roles", "a", "changes_requested"), row("first_rally", "b", "rejected")],
        [],
      ),
    ).toMatchObject({ total: 0, finished: false });
  });
});

it("can move the first option and keeps every server index exactly once", () => {
  expect(choiceOrder(3, () => 0)).toEqual([1, 2, 0]);
  for (const n of [2, 3, 4, 5]) {
    expect(choiceOrder(n).sort()).toEqual(Array.from({ length: n }, (_, i) => i));
  }
});

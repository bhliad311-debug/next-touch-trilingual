import { describe, expect, it } from "vitest";
import { studyPlan } from "@/lib/next-touch/academy-assistant";
const row = {
  item: { slug: "serve_receive" },
  version: { id: "a", version: 1 },
  state: "approved",
  text: {
    title: "Serve reception",
    summary: "Call the ball",
    sections: [{ h: "Pass", b: "Set the platform early" }],
    quiz: [{ q: "confidential", o: ["answerkey", "none"], a: 0 }],
  },
};
const other = {
  ...row,
  item: { slug: "roles" },
  version: { id: "b", version: 2 },
  text: { ...row.text, title: "Positions", summary: "Libero", sections: [] },
};
const result = {
  user_id: "me",
  locale: "en",
  version_id: "a",
  completed_at: "2026-12-29T12:00:00Z",
  quiz_correct: 1,
  quiz_total: 2,
};
const data = { userId: "me", approved: true, progress: [result] };
const week = "2026-12-27";
describe("local study assistant", () => {
  it("requires active account and identity match", () => {
    for (const d of [
      { ...data, approved: false },
      { ...data, userId: "another" },
    ])
      expect(studyPlan(d, "me", "en", [row], week)).toBeNull();
  });
  it("never indexes rejected, draft or missing content or quiz fields", () => {
    const plan = studyPlan(
      data,
      "me",
      "en",
      [
        row,
        ...["rejected", "draft", "missing", "changes_requested"].map((state) => ({
          ...other,
          state,
        })),
      ],
      week,
    )!;
    expect(plan.total).toBe(1);
    for (const term of [
      "libero",
      "confidential",
      "answerkey",
      "what is the",
      "",
      "xyzz unknown aaa reception",
    ])
      expect(plan.results("ask", term)).toEqual([]);
    expect(JSON.stringify(plan.results("ask", "serve"))).not.toContain("answerkey");
  });
  it("keeps scores local to user, language and lesson version and ignores broken scores", () => {
    for (const change of [
      { user_id: "anyone" },
      { version_id: "old" },
      { locale: "he" },
      { quiz_correct: -1 },
      { quiz_correct: 3 },
    ]) {
      const plan = studyPlan(
        { ...data, progress: [{ ...result, ...change }] },
        "me",
        "en",
        [row],
        week,
      )!;
      expect(plan.results("review", "")).toEqual([]);
      expect(plan.count).toBe(0);
      expect(plan.results("next", "")[0]?.lesson.score).toBeNull();
    }
  });
  it("separates review from advancing the weekly goal", () => {
    const plan = studyPlan(data, "me", "en", [row, other], week)!;
    expect(plan.initial).toBe("review");
    expect(plan.results("review", "")[0]?.quote).toBe("Set the platform early");
    expect(plan.count).toBe(1);
    expect(plan.target).toBe(2);
    expect(plan.results("review", "")[0]?.lesson.score).toEqual([1, 2]);
    expect(plan.results("next", "")[0]?.lesson.slug).toBe("roles");
    expect(plan.results("ask", "libero")[0]?.lesson.slug).toBe("roles");
  });
  it("returns exact passages, supports vocabulary variants, never invents an answer", () => {
    const plan = studyPlan(data, "me", "en", [row, other], week)!;
    for (const question of ["platform", "אמות", "предплечья"])
      expect(plan.results("ask", question)[0]?.quote).toBe("Set the platform early");
    expect(plan.results("ask", "quantum gravity")).toEqual([]);
    expect(studyPlan(data, "me", "en", [], week)!.results("ask", "platform")).toEqual([]);
  });
});

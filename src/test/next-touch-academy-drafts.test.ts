import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { approvedTexts, formatGaps, learnTextsSchema } from "@/lib/next-touch/learn-model";
describe("academy drafts", () => {
  for (const slug of [
    "first_rally",
    "rotation_basics",
    "serve_receive",
    "roles",
    "attack_foundations",
  ])
    it(slug, () => {
      const value = JSON.parse(readFileSync(`docs/academy/${slug}.json`, "utf8"));
      const parsed = learnTextsSchema.parse(value);
      for (const lang of ["he", "en", "ru"] as const) {
        expect(parsed[lang]?.sections?.length).toBeGreaterThan(0);
        expect(formatGaps(parsed[lang])).toEqual([]);
        expect(parsed[lang]?.quiz?.length).toBe(2);
        for (const question of parsed[lang]!.quiz!)
          expect(new Set(question.o).size).toBe(question.o.length);
      }
    });
});

it("omits unapproved translations, revoked approvals and answer keys from the learner response", () => {
  const texts = JSON.parse(readFileSync("docs/academy/first_rally.json", "utf8"));
  const approved = {
    locale: "he",
    version_id: "v1",
    created_at: "2026-12-01",
    decision: "approved",
  };
  const result = approvedTexts("v1", texts, [
    approved,
    { ...approved, locale: "en", version_id: "v0" },
    { ...approved, locale: "ru" },
    { ...approved, locale: "ru", created_at: "2026-12-02", decision: "changes_requested" },
  ]);
  expect(Object.keys(result)).toEqual(["he"]);
  expect(result.he.quiz).toHaveLength(2);
  expect(result.he.quiz[0]).not.toHaveProperty("a");
  expect(result.he.quiz[1]).not.toHaveProperty("a");
});

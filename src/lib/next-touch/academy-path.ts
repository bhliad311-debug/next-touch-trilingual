// The caller selects the version visible in this locale before we order the path.
const order = ["first_rally", "rotation_basics", "serve_receive", "roles", "attack_foundations"];

type Candidate = { item: { slug: string }; version: { id: string }; state: string };
type Completion = { version_id: string; quiz_correct: number; quiz_total: number };

export function academyPath<R extends Candidate>(visible: R[], progress: Completion[]) {
  const byVersion = new Map(progress.map((p) => [p.version_id, p]));
  const steps = order.flatMap((slug) => {
    const row = visible.find((r) => r.item.slug === slug && r.state === "approved");
    if (!row) return [];
    const saved = byVersion.get(row.version.id);
    return [
      {
        row,
        done: !!saved,
        review: !!saved && saved.quiz_correct < saved.quiz_total,
      },
    ];
  });
  const completed = steps.filter((s) => s.done).length;
  const total = steps.length;
  return {
    steps,
    total,
    completed,
    finished: total > 0 && completed === total,
    next: steps.find((s) => !s.done)?.row,
    revisit: steps.find((s) => s.review)?.row,
  };
}

// Shuffle presentation only. The submitted value stays the index in the original version.
export function choiceOrder(count: number, random = Math.random) {
  const indices = Array.from({ length: count }, (_, index) => index);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j]!, indices[i]!];
  }
  return indices;
}

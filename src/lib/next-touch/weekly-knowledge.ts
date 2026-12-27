import { venue, weekStart } from "./session-flow";

// learn_progress stores the latest attempt per version. Count distinct quizzes, not attempts.
export function weeklyKnowledge<
  R extends { version: { id: string }; text: { quiz?: unknown[] | undefined } | undefined },
>(
  steps: { row: R }[],
  progress: {
    version_id: string;
    completed_at: string;
    quiz_total: number;
    quiz_correct: number;
  }[],
  week: string,
) {
  const quizzes = steps.map((s) => s.row).filter((row) => row.text?.quiz?.length);
  const byId = new Map(progress.map((p) => [p.version_id, p]));
  const current = quizzes.filter((q) => {
    const p = byId.get(q.version.id);
    return (
      p &&
      p.quiz_total > 0 &&
      Number.isFinite(Date.parse(p.completed_at)) &&
      weekStart(venue(p.completed_at).date) === week
    );
  });
  const target = Math.min(2, quizzes.length);
  const missed = quizzes.find((q) => {
    const result = byId.get(q.version.id);
    return result && result.quiz_correct < result.quiz_total;
  });
  const next =
    quizzes.find((q) => !byId.has(q.version.id)) ?? quizzes.find((q) => !current.includes(q));
  return {
    count: current.length,
    target,
    done: target > 0 && current.length >= target,
    next,
    missed,
  };
}

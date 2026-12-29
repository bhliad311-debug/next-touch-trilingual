// Browser-only. Opt in per tab. Sample data is never written to the app.
const names = [
  ["קבלת הגשה בזוגות", "Paired reception", "Приём подачи в парах"],
  ["כוח רגליים", "Leg strength", "Сила ног"],
  ["הגשה לאזור מטרה", "Target serve", "Подача в зону"],
];
const exercises = names.map((_, i) => ({
  id: "sample-" + i,
  domain: i === 1 ? "strength" : "court",
}));
const versions = exercises.map((e, i) => ({
  id: "sample-version-" + i,
  exercise_id: e.id,
  version: 1,
  attributes: {
    level: "basic",
    space: "half_court",
    minutes: 8 + i,
    grouping: "pairs",
    minStaff: 1,
    groupMin: 2,
    groupMax: 12,
  },
  texts: Object.fromEntries(
    ["he", "en", "ru"].map((lang, j) => [
      lang,
      { title: names[i][j], steps: ["01", "02"], errors: [] },
    ]),
  ),
}));
const reports = [
  {
    id: "00000000-0000-4000-8000-000000005123",
    reporter_name: "Demo",
    category: "match",
    title: "משחק לדוגמה · תצוגת המגרש",
    description: "תיאור לדוגמה בלבד",
    status: "in_progress",
    priority: "normal",
    unread: false,
    revision: 1,
    page_path: "/training",
    created_at: "2026-12-28T12:00:00Z",
  },
];
export function sampleArena(
  name: string,
  input: { data?: Record<string, unknown> },
  role: string | null,
) {
  if (role !== "player" && role !== "owner") throw Error("Denied");
  if (name === "getCatalog")
    return {
      access: true,
      owner: false,
      canAuthor: false,
      scopes: [],
      reviews: [],
      favorites: [exercises[0].id],
      exercises,
      versions,
    };
  const data = input.data;
  if (data?.owner && role !== "owner") throw Error("Denied");
  if (name === "readFeedback" && data?.id === reports[0].id)
    return {
      report: reports[0],
      replies: [{ id: "reply", body: "התקבל, תודה!", created_at: reports[0].created_at }],
    };
  if (name === "listFeedback") {
    const items = reports.filter(
      (r) =>
        (!data?.status || r.status === data.status) &&
        (!data?.category || r.category === data.category) &&
        (!data?.priority || r.priority === data.priority),
    );
    return { items, total: items.length, unread: 0 };
  }
  throw Error("No sample");
}

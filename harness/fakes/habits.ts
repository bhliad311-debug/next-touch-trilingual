// UI-only synthetic fixtures. Keep every account in its own ephemeral model.
import seeds from "../../src/lib/next-touch/wellness-seed.json";
import { lastDays } from "../../src/lib/next-touch/habits-model";
function make(key: string) {
  const userId = "synthetic-" + key,
    author = key === "owner",
    adult = author || key === "coach";
  const goals = ["sleep_routine", "hydration"].map((habit) => ({
    habit,
    active: true,
    target: "",
    reminders: false,
    reminder_time: null as string | null,
  }));
  const logs = goals.flatMap(({ habit }, n) =>
    lastDays(new Date(), 7).flatMap((day, i) =>
      i === 6 || i === 2 + n ? [] : [{ day, habit, state: i === 3 + n ? "skipped" : "done" }],
    ),
  );
  const content = seeds.filter((c) => c.audience === "all" || adult);
  const cards = content.map((c) => ({ id: c.slug, slug: c.slug, topic: c.topic }));
  const versions = content.map((c) => ({
    card_id: c.slug,
    id: c.slug,
    version: 1,
    texts: c.texts,
    sources: c.sources,
  }));
  const approval = Object.fromEntries(
    versions.slice(0, 2).map((v) => [v.id, { he: "approved", ru: "approved", en: "approved" }]),
  );
  return {
    userId,
    author,
    adult,
    accountState: "approved",
    goals,
    logs,
    cards,
    versions,
    approval,
    items: [],
    concerns: [],
    teams: [{ id: "demo", name: "Demo" }],
    staffTeams: [],
    contact: "Demo",
  };
}
const samples = new Map<string, ReturnType<typeof make>>();
export function sample(key: string) {
  if (!samples.has(key)) samples.set(key, make(key));
  return samples.get(key)!;
}

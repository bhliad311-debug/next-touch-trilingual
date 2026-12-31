import { groupsByCount } from "./court-planner";
import type { CourtBlock } from "./court-model";
import { addDays, type SessionLike } from "./session-flow";
import { liveWords } from "./live-copy";

export function circuit(count: number, stations: number, work: number, transfer: number) {
  if (
    ![count, stations, work, transfer].every(Number.isInteger) ||
    stations < 2 ||
    stations > 4 ||
    count < stations ||
    count > 100 ||
    work < 1 ||
    work > 30 ||
    transfer < 0 ||
    transfer > 5
  )
    return null;
  let next = 1;
  const groups = groupsByCount(count, stations).map((size, index) => {
    const from = next;
    next += size;
    return { letter: String.fromCharCode(65 + index), size, from, to: next - 1 };
  });
  const rounds = groups.map((_, r) => ({
    from: r * (work + transfer),
    to: r * (work + transfer) + work,
    slots: groups.map((_, s) => groups[(s - r + stations) % stations]!),
  }));
  return { rounds, total: rounds.at(-1)!.to };
}
export function incompatible(block: CourtBlock, size: number) {
  const a = block.catalogRef?.attributes;
  return !!a && (size < a.groupMin || size > a.groupMax);
}
export const labels = {
  he: ["התחנה הושלמה", "היעד הושג", "להמשך עבודה"],
  en: ["Station complete", "Goal reached", "Keep working"],
  ru: ["Станция пройдена", "Цель достигнута", "Продолжить работу"],
};
type Entry = { id: string; session_id: string; body: string };
type Week = { date: string; items: SessionLike[]; minutes: number };
export function period(weeks: Week[], start: string, entries: Entry[]) {
  const dates = Array.from({ length: 4 }, (_, i) => addDays(start, i * 7));
  const rows = dates.map((date) => {
    const week = weeks.find((w) => w.date === date);
    const ids = new Set(week?.items.map((s) => s.id));
    const log = entries.filter((e) => ids.has(e.session_id));
    const goals = log.flatMap((e) => {
      const [header, ...rest] = e.body.split("\n");
      const text = rest.join("\n").trim();
      if (!text || !Object.values(liveWords.goal).some((v) => v === header)) return [];
      // The staff log is append-only and supplied newest first. Match the exact goal record, never just a title.
      const linked = log.find(
        (record) =>
          record.session_id === e.session_id &&
          record.body.endsWith("\n[goal:" + e.id + "]") &&
          Object.values(labels).some((l) => l.slice(1).includes(record.body.split("\n")[0]!)),
      );
      const status = linked
        ? ([1, 2] as const).find((n) =>
            Object.values(labels).some((l) => linked.body.startsWith(l[n] + "\n")),
          )
        : undefined;
      return [{ session: e.session_id, id: e.id, text, status }];
    });
    return { date, minutes: week?.minutes ?? 0, count: ids.size, goals };
  });
  return {
    rows,
    minutes: rows.reduce((n, w) => n + w.minutes, 0),
    count: rows.reduce((n, w) => n + w.count, 0),
  };
}

export function noteText(body: string) {
  return Object.values(labels).some((l) => l.slice(1).includes(body.split("\n")[0]!))
    ? body.replace(/\n\[goal:[\da-f-]{36}\]$/i, "")
    : body;
}

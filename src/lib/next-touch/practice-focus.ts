import type { aggregate, Skill } from "./player-attempts";
import { measure, type Metric } from "./match-insights";

// Stable across chart filters. A miss or error selected for analysis must never
// become the target to maximize. A block touch isn't a missed block.
const indicators = {
  attack: "kill",
  receive: "positive",
  serve: "servesIn",
  dig: "saved",
  block: "stuff",
} as const satisfies Record<Skill, Metric>;

type View = ReturnType<typeof aggregate>;
// Display threshold only, not a confidence test or a performance standard.
export const minContacts = 5;
export function practiceFocus(skill: Skill, view: View) {
  const metric = indicators[skill];
  const rate = measure(view, metric);
  if (!rate) return null;
  const zones = view.zones
    .flatMap((zone) => {
      if (typeof zone.area !== "number" || zone.n < minContacts) return [];
      const r = measure(zone, metric);
      return r ? [{ area: zone.area, ...r }] : [];
    })
    .sort((a, b) => b.pct - a.pct);
  const first = zones[0],
    last = zones[zones.length - 1];
  // Don't break a displayed tie by court order.
  const compare =
    first &&
    last &&
    first.pct !== zones[1]?.pct &&
    last.pct !== zones[zones.length - 2]?.pct &&
    first.pct > last.pct
      ? { first, last }
      : null;
  const errors = measure(view, skill === "dig" || skill === "block" ? "missed" : "error");
  // Choose a control drill when misses outnumber the target outcome.
  // In blocking, touches are separate and the drill never requires jumping.
  const small = rate.total < minContacts;
  const control = !small && !!errors && errors.hits > rate.hits;
  return { metric, rate, compare, small, control, errors };
}

export const shots = ["line", "cross", "tip"] as const;
export type Shot = (typeof shots)[number];
type Read = { wing: 2 | 4; block: "line" | "cross"; cover: Shot };

// Only the two highlighted opponents count. Read the far court from our baseline.
export function opening(read: Read) {
  return shots.find((s) => s !== read.block && s !== read.cover)!;
}
export function destination(wing: Read["wing"], shot: Shot) {
  if (shot === "tip") return { x: wing === 4 ? 121 : 179, y: 117, zone: 3 };
  return (wing === 4) === (shot === "line")
    ? { x: 43, y: 42, zone: 1 }
    : { x: 257, y: 42, zone: 5 };
}

// Across four days all eight diagrams appear. Each day includes both wings,
// both blocking directions and at least two different solutions.
export function dailyOpenings(date: string) {
  const day = Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
  const cycle = ((day % 8) + 8) % 8;
  const wing = (i: number) => (i % 2 ? 2 : 4) as Read["wing"];
  const a = cycle & 2 ? "line" : "cross";
  const b = a === "line" ? "cross" : "line";
  const trio: Read[] = [
    { wing: wing(cycle), block: a, cover: b },
    { wing: wing(cycle + 1), block: b, cover: "tip" },
    { wing: wing(cycle), block: b, cover: cycle < 4 ? "tip" : a },
  ];
  const start = ((day % 3) + 3) % 3;
  return trio.slice(start).concat(trio.slice(0, start));
}

export type Round = {
  scenes: Read[];
  queue: number[];
  first: Shot[];
  review: boolean;
  choice: Shot | null;
};
export function newRound(date: string): Round {
  const scenes = dailyOpenings(date);
  return { scenes, queue: scenes.map((_, i) => i), first: [], review: false, choice: null };
}
export function missed(r: Round) {
  return r.first.flatMap((s, i) => (opening(r.scenes[i]!) === s ? [] : [i]));
}
export function play(r: Round, action: Shot | "next" | "review" | "restart"): Round {
  const i = r.queue[0];
  if (action === "restart")
    return {
      ...r,
      queue: r.scenes.map((_, index) => index),
      choice: null,
      first: [],
      review: false,
    };
  if (action === "review") {
    if (i !== undefined || !missed(r).length) return r;
    return { ...r, review: true, queue: missed(r), choice: null };
  }
  if (i === undefined) return r;
  if (action === "next") {
    if (!r.choice || (r.review && r.choice !== opening(r.scenes[i]!))) return r;
    return { ...r, queue: r.queue.slice(1), choice: null };
  }
  if (r.choice && (!r.review || r.choice === opening(r.scenes[i]!))) return r;
  return { ...r, choice: action, first: r.review ? r.first : [...r.first, action] };
}

export const receivers = [5, 6, 1] as const;
export const targets = ["setter", "net", "back"] as const;
export type Receiver = (typeof receivers)[number];
export type Target = (typeof targets)[number];
export type Scene = { receiver: Receiver; short: boolean; origin: number };
export const receiverX = (zone: Receiver) => ({ 5: 58, 6: 150, 1: 242 })[zone];
export const landing = (s: Scene) => ({ x: receiverX(s.receiver), y: s.short ? 166 : 235 });
export const targetPoint = (target: Target) =>
  ({ setter: { x: 193, y: 116 }, net: { x: 250, y: 89 }, back: { x: 150, y: 224 } })[target];

export function dailyServes(date: string): Scene[] {
  const day = Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
  const cycle = ((day % 6) + 6) % 6;
  return receivers.map((_, i) => ({
    receiver: receivers[(i + cycle) % 3]!,
    short: (i + cycle) % 2 === 0,
    origin: [250, 150, 50][(i + cycle) % 3]!,
  }));
}
type Answer = { receiver: Receiver; target?: Target };
export type Round = {
  scenes: Scene[];
  queue: number[];
  first: Answer[];
  review: boolean;
  receiver: Receiver | null;
  target: Target | null;
};
export function newReceiveRound(date: string): Round {
  return {
    scenes: dailyServes(date),
    queue: [0, 1, 2],
    first: [],
    review: false,
    receiver: null,
    target: null,
  };
}
export function missedReceive(r: Round) {
  return r.first.flatMap((answer, i) =>
    answer.receiver === r.scenes[i]!.receiver && answer.target === "setter" ? [] : [i],
  );
}
export function receiveScore(r: Round) {
  return r.first.reduce(
    (n, a, i) => n + Number(a.receiver === r.scenes[i]!.receiver) + Number(a.target === "setter"),
    0,
  );
}
export type Action = { receiver: Receiver } | { target: Target } | "next" | "review" | "restart";
export function receivePlay(r: Round, action: Action): Round {
  const i = r.queue[0];
  if (action === "restart")
    return { ...r, queue: [0, 1, 2], first: [], review: false, receiver: null, target: null };
  if (action === "review") {
    if (i !== undefined || r.review || !missedReceive(r).length) return r;
    return { ...r, review: true, queue: missedReceive(r) };
  }
  if (i === undefined) return r;
  if (action === "next") {
    if (!r.target || (r.review && (r.receiver !== r.scenes[i]!.receiver || r.target !== "setter")))
      return r;
    return { ...r, queue: r.queue.slice(1), receiver: null, target: null };
  }
  if ("receiver" in action) {
    if (r.target || (r.receiver !== null && (!r.review || r.receiver === r.scenes[i]!.receiver)))
      return r;
    return {
      ...r,
      receiver: action.receiver,
      first: r.review ? r.first : [...r.first, { receiver: action.receiver }],
    };
  }
  if (
    r.receiver === null ||
    (r.review && r.receiver !== r.scenes[i]!.receiver) ||
    (r.target !== null && (!r.review || r.target === "setter"))
  )
    return r;
  return {
    ...r,
    target: action.target,
    first: r.review
      ? r.first
      : r.first.map((a, j) => (j === i ? { ...a, target: action.target } : a)),
  };
}

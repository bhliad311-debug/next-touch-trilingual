import {
  activeSix,
  afterRally,
  benchInfo,
  isFront,
  positions,
  server,
  slots,
  zoneOf,
  ZONES,
  type Rotation,
  type Mode,
  type Player,
  type Point,
} from "./tactics-model";

export type SetState = {
  rotation: Rotation;
  opponent: Rotation;
  mode: Mode;
  us: number;
  them: number;
  target: 7 | 25;
};
export function startSet(rotation: Rotation, mode: Mode, target: 7 | 25): SetState {
  return { rotation, opponent: 1, mode, us: 0, them: 0, target };
}
export const reverseMode = (mode: Mode): Mode => (mode === "serve" ? "receive" : "serve");
export function finished(s: SetState) {
  return Math.max(s.us, s.them) >= s.target && Math.abs(s.us - s.them) >= 2;
}
export function score(s: SetState, won: boolean): SetState {
  if (finished(s)) return s;
  const totals = { ...s, us: s.us + Number(won), them: s.them + Number(!won) };
  if (finished(totals)) return totals;
  return {
    ...totals,
    ...afterRally(s.rotation, s.mode, won),
    opponent: afterRally(s.opponent, reverseMode(s.mode), !won).rotation,
  };
}
export function exchange(before: SetState, after: SetState) {
  const a = benchInfo(before.rotation, before.mode).off,
    b = benchInfo(after.rotation, after.mode).off;
  return a === b ? null : { into: a, out: b };
}

// One schematic: a three-passer reception, outside set and a single lane closed by the block.
// The drill awards the point for the decision. It does not estimate the outcome of a real shot.
export function play(s: SetState) {
  const attack = s.mode === "receive" ? s.rotation : s.opponent;
  const frontOH = isFront(zoneOf(attack, "OH1")) ? "OH1" : "OH2";
  const rally = s.us + s.them;
  const passer = (["L", "OH2", "OH1"] as const)[(rally + attack - 1) % 3]!;
  const lineClosed = (rally + Math.floor(rally / 3) + attack) % 2 === 1;
  const left = positions(attack, "receive", "transition")[frontOH].x < 0.5;
  return { frontOH, passer, lineClosed, left, attack } as const;
}
export type Phase = 0 | 1 | 2 | 3 | 4;
export function lineup(r: Rotation, mode: Mode, phase: Phase) {
  const six = activeSix(r, mode),
    roles = slots(r);
  const pos =
    mode === "serve"
      ? positions(r, mode, phase === 0 ? "service" : "base")
      : positions(r, mode, phase === 0 ? "initial" : phase === 1 ? "reception" : "transition");
  return ZONES.map((z) => {
    const role = roles[z],
      player = six[z];
    let point = pos[role];
    // Leave the back-row setter clear of the opposite on the compressed court.
    if (mode === "receive" && phase === 0 && r === 2 && role === "S") point = { ...point, y: 0.34 };
    if (mode === "receive" && phase >= 2) {
      if (role.startsWith("OH") && isFront(z))
        point = { x: point.x < 0.5 ? 0.14 : 0.86, y: phase === 2 ? 0.34 : 0.105 };
      if (role === "S") point = { x: 0.66, y: 0.115 };
      if (role.startsWith("MB") && isFront(z)) point = { x: 0.41, y: 0.205 };
    }
    return { player, zone: z, point };
  });
}
export function scene(s: SetState, phase: Phase, won = s.mode === "receive") {
  const own = lineup(s.rotation, s.mode, phase),
    other = lineup(s.opponent, reverseMode(s.mode), phase);
  const { left, lineClosed, frontOH, passer } = play(s);
  const receiving = s.mode === "receive";
  const fromAttack = (p: Point) => (receiving ? p : { x: 1 - p.x, y: -p.y });
  const serving = receiving ? other : own;
  const attacking = receiving ? own : other;
  const at = (p: Player) => fromAttack(attacking.find((v) => v.player === p)!.point);
  const serve = serving.find((v) => v.zone === 1)!.point;
  if (phase >= 3) {
    for (const p of serving) {
      if (!isFront(p.zone)) continue;
      const near = left ? p.point.x > 0.5 : p.point.x < 0.5;
      const x = p.point.x === 0.5 ? 0.66 : near ? 0.86 : 0.21;
      p.point = { x: left ? x : 1 - x, y: near || p.point.x === 0.5 ? 0.13 : 0.36 };
    }
  }
  const ball =
    phase === 0
      ? fromAttack({ x: 1 - serve.x, y: -serve.y })
      : phase === 1
        ? at(passer)
        : phase === 2
          ? at("S")
          : phase === 3
            ? at(frontOH)
            : won !== receiving
              ? fromAttack({ x: left ? 0.2 : 0.8, y: 0.48 })
              : fromAttack({ x: left === lineClosed ? 0.85 : 0.15, y: -0.76 });
  const block = fromAttack({
    x: left ? (lineClosed ? 0.115 : 0.3) : lineClosed ? 0.885 : 0.7,
    y: -0.035,
  });
  return { own, other, ball, block };
}
export function challenge(s: SetState, player: Player) {
  const { lineClosed, passer, frontOH, left } = play(s);
  const bench = benchInfo(s.rotation, s.mode).off;
  const open = lineClosed ? "cross" : "line";
  if (player === bench) return player === "L" ? "liberoOut" : "middleOut";
  if (s.mode === "serve") {
    if (player === "L") return "digLibero";
    if (isFront(zoneOf(s.rotation, player))) {
      if (player.startsWith("MB")) return left ? "blockRight" : "blockLeft";
      const near = (player.startsWith("OH") && !left) || (!player.startsWith("OH") && left);
      return near ? "wingBlock" : "wingCover";
    }
    if (player === "S") return "digSetter";
    return open === "cross" ? "digCross" : "digLine";
  }
  if (player === frontOH) return open;
  if (player === "S") return left ? "setLeft" : "setRight";
  if (player === passer) return "passed";
  if (player.startsWith("MB")) return "quick";
  if (player === "L") return "coverLibero";
  if (player === "OPP") return isFront(zoneOf(s.rotation, player)) ? "opposite" : "backOpposite";
  return "pipe";
}
export function servingPlayer(s: SetState) {
  return server(s.mode === "serve" ? s.rotation : s.opponent);
}

export type Drill = { set: SetState; phase: Phase; running: boolean; won: boolean | null };
type Action = "run" | "next" | "back" | "replay" | "result" | "advance" | { won: boolean };
export function initial(set: SetState): Drill {
  return { set, phase: 0, running: false, won: null };
}
export function reduceDrill(d: Drill, action: Action): Drill {
  if (typeof action === "object") {
    if (d.phase !== 3 || d.won !== null) return d;
    return { ...d, won: action.won, phase: 4, running: false };
  }
  const end = d.won === null ? 3 : 4;
  switch (action) {
    case "run":
      return d.phase === end ? d : { ...d, running: !d.running };
    case "next":
      return d.phase >= end
        ? d
        : { ...d, phase: (d.phase + 1) as Phase, running: d.running && d.phase + 1 < end };
    case "back":
      return { ...d, running: false, phase: Math.max(0, d.phase - 1) as Phase };
    case "replay":
      return { ...d, running: true, phase: 0 };
    case "result":
      return d.won === null ? d : { ...d, running: false, phase: 4 };
    case "advance": {
      if (d.won === null || d.phase !== 4) return d;
      const next = score(d.set, d.won);
      return finished(next) ? d : initial(next);
    }
  }
}

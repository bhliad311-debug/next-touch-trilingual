import {
  afterRally,
  backMiddle,
  ROTATIONS,
  ROLES,
  server,
  slots,
  zoneOf,
  type Rotation,
  type Zone,
} from "./tactics-model";
import { venue } from "./session-flow";

// Local practice on the example lineup only. No assessment data or persistent score.
export const courtZones: readonly Zone[] = [4, 3, 2, 5, 6, 1];
export function practiceDay(now: number) {
  return Math.floor(Date.parse(venue(now).date + "T00:00:00Z") / 86400000);
}
export function courtRound(seed: number) {
  const rotation: Rotation = ROTATIONS[seed % 6]!;
  const role = ROLES[(Math.floor(seed / 6) + seed * 2) % 6]!;
  const start = zoneOf(rotation, role);
  const next = afterRally(rotation, "receive", true).rotation;
  const serverRotation = ROTATIONS[(seed + 2) % 6]!;
  const kept = (Math.floor(seed / 6) + seed) % 2 === 0;
  const serveAfter = afterRally(serverRotation, kept ? "serve" : "receive", true);
  const defence = ROTATIONS[(seed + 4) % 6]!;
  return [
    { kind: "move", rotation, role, start, answer: zoneOf(next, role) },
    {
      kind: kept ? "keep" : "gain",
      rotation: serverRotation,
      answer: zoneOf(serverRotation, server(serveAfter.rotation)),
    },
    { kind: "libero", rotation: defence, answer: zoneOf(defence, backMiddle(defence)) },
  ] as const;
}
export function positionsFor(r: Rotation) {
  const lineup = slots(r);
  return courtZones.map((zone) => ({ zone, role: lineup[zone] }));
}

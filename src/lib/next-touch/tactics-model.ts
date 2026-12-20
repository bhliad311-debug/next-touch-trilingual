/**
 * 5–1 rotation simulator. Pure and deterministic; anonymous role tokens only.
 * Rotational slots (who is in which zone) are derived by one function and kept apart from tactical
 * coordinates (where a token is drawn in a phase). The coordinates are one coaching convention,
 * illustrative until a coach reviews them; they are not a statement of what the rules allow.
 *
 * Court space is physical and never mirrored: x 0 → 1 is the court's left → right seen from behind
 * the own end line, y 0 is the net and y 1 the end line. Zones: front 4,3,2 and back 5,6,1, left to right.
 */
export const ROLES = ['S', 'OPP', 'OH1', 'OH2', 'MB1', 'MB2'] as const;
export type Role = typeof ROLES[number];
export type Zone = 1 | 2 | 3 | 4 | 5 | 6;
export type Rotation = 1 | 2 | 3 | 4 | 5 | 6;
export type Mode = 'serve' | 'receive';
export type Phase = 'initial' | 'reception' | 'transition' | 'service' | 'base';
export type Point = { x: number; y: number };
export const ZONES: Zone[] = [1, 2, 3, 4, 5, 6];
export const ROTATIONS: Rotation[] = [1, 2, 3, 4, 5, 6];
export const PHASES: Record<Mode, Phase[]> = { receive: ['initial', 'reception', 'transition'], serve: ['service', 'base'] };
/** R1 by definition: setter in zone 1. Zones 1–6 hold S, OH1, MB2, OPP, OH2, MB1. */
export const R1: Record<Zone, Role> = { 1: 'S', 2: 'OH1', 3: 'MB2', 4: 'OPP', 5: 'OH2', 6: 'MB1' };
/** One rotation: the player in 2 goes to 1, 1 → 6, 6 → 5, 5 → 4, 4 → 3, 3 → 2. */
const NEXT_ZONE: Record<Zone, Zone> = { 2: 1, 1: 6, 6: 5, 5: 4, 4: 3, 3: 2 };
export const OPPOSITE: Record<Role, Role> = { S: 'OPP', OPP: 'S', OH1: 'OH2', OH2: 'OH1', MB1: 'MB2', MB2: 'MB1' };

/** The only source of who stands in which zone: R1 rotated (rotation − 1) times. */
export function slots(rotation: Rotation): Record<Zone, Role> {
  let cur = R1;
  for (let i = 1; i < rotation; i++) { const next = {} as Record<Zone, Role>; for (const z of ZONES) next[NEXT_ZONE[z]] = cur[z]; cur = next; }
  return cur;
}
export function zoneOf(rotation: Rotation, role: Role): Zone { const s = slots(rotation); return ZONES.find(z => s[z] === role) as Zone; }
export function isFront(zone: Zone): boolean { return zone === 2 || zone === 3 || zone === 4; }
export function nextRotation(r: Rotation): Rotation { return (r === 6 ? 1 : r + 1) as Rotation; }
export function prevRotation(r: Rotation): Rotation { return (r === 1 ? 6 : r - 1) as Rotation; }
export function server(rotation: Rotation): Role { return slots(rotation)[1]; }

/** Centre of each zone in court space. */
export const ZONE_POINT: Record<Zone, Point> = { 4: { x: 1 / 6, y: 0.17 }, 3: { x: 0.5, y: 0.17 }, 2: { x: 5 / 6, y: 0.17 }, 5: { x: 1 / 6, y: 0.67 }, 6: { x: 0.5, y: 0.67 }, 1: { x: 5 / 6, y: 0.67 } };
export const ATTACK_LINE = 1 / 3;
export const BOUNDS = { minX: 0, maxX: 1, minY: 0, maxY: 1.25 };
export function clamp(p: Point): Point { const n = (v: number) => (Number.isFinite(v) ? v : 0); return { x: Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, n(p.x))), y: Math.min(BOUNDS.maxY, Math.max(BOUNDS.minY, n(p.y))) }; }
const FRONT_BACK: [Zone, Zone][] = [[4, 5], [3, 6], [2, 1]];
/** Positional order used for the starting alignments: each front player nearer the net than the back player behind, and left-to-right order kept in each row. */
export function ordered(byZone: Record<Zone, Point>): boolean {
  return FRONT_BACK.every(([f, b]) => byZone[f].y < byZone[b].y) && byZone[4].x < byZone[3].x && byZone[3].x < byZone[2].x && byZone[5].x < byZone[6].x && byZone[6].x < byZone[1].x;
}
const kind = (r: Role) => (r === 'S' ? 'S' : r === 'OPP' ? 'OPP' : r.startsWith('OH') ? 'OH' : 'MB') as 'S' | 'OPP' | 'OH' | 'MB';
export const SETTER_TARGET: Point = { x: 0.64, y: 0.06 };
export const SERVE_SPOT: Point = { x: 5 / 6, y: 1.1 };

export type Player = Role | 'L';
export function backMiddle(rotation: Rotation): 'MB1' | 'MB2' {
  return isFront(zoneOf(rotation, 'MB1')) ? 'MB2' : 'MB1';
}
export function replaced(rotation: Rotation, mode: Mode) {
  const mb = backMiddle(rotation);
  return mode === 'serve' && server(rotation) === mb ? null : mb;
}
/**
 * Who is off the court and when they come back, for the same convention as `replaced`.
 * There are always six players in the six slots: either L plays in the back middle's slot (the middle waits),
 * or that middle is serving and L waits. `back` is the next moment the waiting player is on court again.
 */
export type BenchInfo = { off: Player; by: Player | null; zone: Zone; back: { rotation: Rotation; how: 'front' | 'serve' | 'receive'; zone: Zone } };
export function benchInfo(rotation: Rotation, mode: Mode): BenchInfo {
  const mb = replaced(rotation, mode); const middle = backMiddle(rotation);
  // L waits only while the back middle serves; L comes in for that middle as soon as the team receives.
  if (!mb) return { off: 'L', by: null, zone: zoneOf(rotation, middle), back: { rotation, how: 'receive', zone: zoneOf(rotation, middle) } };
  let r = rotation;
  for (let i = 0; i < 6; i++) {
    r = nextRotation(r); const z = zoneOf(r, mb);
    if (z === 1) return { off: mb, by: 'L', zone: zoneOf(rotation, mb), back: { rotation: r, how: 'serve', zone: z } };
    if (isFront(z)) return { off: mb, by: 'L', zone: zoneOf(rotation, mb), back: { rotation: r, how: 'front', zone: z } };
  }
  throw new Error('a middle always reaches the front row within six rotations');
}
/** The six active players by zone: the rotation slots with L shown in the slot of the middle L replaces. Never seven. */
export function activeSix(rotation: Rotation, mode: Mode): Record<Zone, Player> {
  const s = slots(rotation); const mb = replaced(rotation, mode); const out = {} as Record<Zone, Player>;
  for (const z of ZONES) out[z] = s[z] === mb ? 'L' : s[z];
  return out;
}
export const PLAYERS: Player[] = [...ROLES, 'L'];
/** `contact`: the alignment that the rotation order governs at the moment of service. `move`: an example of tactical movement after it. */
export function phaseKind(phase: Phase): 'contact' | 'move' { return phase === 'initial' || phase === 'service' ? 'contact' : 'move'; }
export function afterRally(rotation: Rotation, mode: Mode, won: boolean): {rotation:Rotation; mode:Mode} {
  return {rotation: won && mode === 'receive' ? nextRotation(rotation) : rotation, mode: won ? 'serve' : 'receive'};
}
// One three-passer convention. Each row gives zones 1..6 at service contact.
// A back middle's slot is occupied by L in reception. Zone order, not tactical base, governs overlap.
type Pair = [number,number];
const RECEIVE: Record<Rotation,[Pair,Pair,Pair,Pair,Pair,Pair]> = {
  1: [[.93,.85],[.80,.62],[.41,.09],[.10,.14],[.16,.66],[.49,.70]],
  2: [[.85,.64],[.91,.10],[.65,.09],[.16,.61],[.47,.70],[.64,.29]],
  3: [[.84,.66],[.91,.10],[.24,.61],[.07,.24],[.28,.32],[.54,.69]],
  4: [[.93,.90],[.41,.60],[.24,.11],[.06,.09],[.14,.71],[.76,.70]],
  5: [[.83,.64],[.93,.12],[.64,.06],[.15,.59],[.49,.70],[.66,.91]],
  6: [[.85,.66],[.83,.08],[.23,.61],[.08,.11],[.07,.89],[.54,.70]],
};

function build(rotation: Rotation, mode: Mode, phase: Phase): Record<Role, Point> {
  const s = slots(rotation); const out = {} as Record<Role, Point>;
  if (phase === 'service') {
    for (const z of ZONES) out[s[z]] = z === 1 ? SERVE_SPOT : { x: ZONE_POINT[z].x, y: isFront(z) ? 0.1 : 0.62 };
    return out;
  }
  if (phase === 'base') {
    for (const z of ZONES) { const k = kind(s[z]); out[s[z]] = isFront(z) ? { x: k === 'OH' ? 0.17 : k === 'MB' ? 0.5 : 0.83, y: 0.07 } : k === 'OH' ? { x: 0.5, y: 0.85 } : k === 'MB' ? { x: 0.18, y: 0.62 } : { x: 0.82, y: 0.62 }; }
    return out;
  }
  for (const z of ZONES) {
    const [x,y] = RECEIVE[rotation][z-1]!;
    out[s[z]] = { x, y };
  }
  if (phase === 'initial') return out;
  out.S = SETTER_TARGET;
  // Clear the setter lane and spread the three passing lanes after contact.
  if (phase === 'reception') {
    for (const z of ZONES) {
      const role = s[z];
      if (isFront(z) && kind(role) === 'MB') out[role] = {x:.43,y:.20};
      if (isFront(z) && role === 'OPP') out[role] = {x:rotation === 1 ? .09 : .92,y:.23};
    }
    return out;
  }
  for (const z of ZONES) { const r = s[z]; const k = kind(r); if (k === 'S') continue; out[r] = isFront(z) ? (k === 'OH' ? { x: rotation === 1 ? .92 : .08, y: 0.38 } : k === 'MB' ? { x: 0.45, y: 0.3 } : { x: rotation === 1 ? .08 : .92, y: 0.38 }) : k === 'OH' ? { x: 0.5, y: 0.56 } : k === 'MB' ? { x: 0.25, y: 0.62 } : { x: 0.86, y: 0.46 }; }
  return out;
}
export type Example = Record<Phase, Record<Role, Point>>;
/** All 12 examples (six rotations × serving / receiving), frozen: practice moves never touch them. */
export const EXAMPLES: Record<Rotation, Record<Mode, Partial<Example>>> = Object.freeze(Object.fromEntries(ROTATIONS.map(r => [r, Object.freeze(Object.fromEntries((['serve', 'receive'] as Mode[]).map(m => [m, Object.freeze(Object.fromEntries(PHASES[m].map(p => [p, Object.freeze(build(r, m, p))])))])))]))) as Record<Rotation, Record<Mode, Partial<Example>>>;
export function positions(rotation: Rotation, mode: Mode, phase: Phase): Record<Role, Point> {
  const p = EXAMPLES[rotation][mode][phase]; if (!p) throw new Error('phase does not belong to mode');
  return p;
}
export type Area = 'frontLeft' | 'frontMiddle' | 'frontRight' | 'backLeft' | 'backMiddle' | 'backRight' | 'behindLine' | 'setterTarget';
export function areaOf(p: Point): Area {
  if (p.y > 1) return 'behindLine';
  if (p.x === SETTER_TARGET.x && p.y === SETTER_TARGET.y) return 'setterTarget';
  const col = p.x < 1 / 3 ? 'Left' : p.x <= 2 / 3 ? 'Middle' : 'Right';
  return `${p.y <= ATTACK_LINE + 0.06 ? 'front' : 'back'}${col}` as Area;
}
export type Caption = { role: Role; zone: Zone; front: boolean; serves: boolean; destination: Area; job: string };
/** What a player needs: starting zone, row, where they end up in this example, and the key of their assignment text. */
export function caption(role: Role, rotation: Rotation, mode: Mode): Caption {
  const zone = zoneOf(rotation, role); const front = isFront(zone); const last = PHASES[mode].at(-1) as Phase;
  return { role, zone, front, serves: mode === 'serve' && zone === 1, destination: areaOf(positions(rotation, mode, last)[role]), job: rotation === 1 && mode === 'receive' && (role === 'OH1' || role === 'OPP') ? 'tbR1_' + role : `tbJob_${kind(role)}_${front ? 'front' : 'back'}_${mode}` };
}

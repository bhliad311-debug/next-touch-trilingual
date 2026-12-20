import { describe, expect, it } from 'vitest';
import { afterRally, replaced, ATTACK_LINE, BOUNDS, EXAMPLES, OPPOSITE, PHASES, R1, ROLES, ROTATIONS, SERVE_SPOT, SETTER_TARGET, ZONES, ZONE_POINT, caption, clamp, isFront, nextRotation, ordered, positions, prevRotation, server, slots, zoneOf, type Mode, type Point, type Role, type Rotation, type Zone } from '@/lib/next-touch/tactics-model';
import { messages } from '@/lib/next-touch/locales';

const byZone = (r: Rotation, pos: Record<Role, Point>) => Object.fromEntries(ZONES.map(z => [z, pos[slots(r)[z]]])) as Record<Zone, Point>;
const gap = (a: Zone, b: Zone) => Math.abs(a - b);

describe('5–1 rotation simulator', () => {
  it('R1 is the stated lineup: S, OH1, MB2, OPP, OH2, MB1 in zones 1–6, so OH1 is in 2 and OH2 in 5', () => {
    expect(slots(1)).toEqual({ 1: 'S', 2: 'OH1', 3: 'MB2', 4: 'OPP', 5: 'OH2', 6: 'MB1' }); expect(slots(1)).toEqual(R1);
    expect(zoneOf(1, 'OH1')).toBe(2); expect(zoneOf(1, 'OH2')).toBe(5); expect(zoneOf(1, 'S')).toBe(1);
  });
  it('R2: OH1 serves from 1, OH2 is in 4 and S in 6', () => {
    expect(slots(2)).toEqual({ 1: 'OH1', 6: 'S', 5: 'MB1', 4: 'OH2', 3: 'OPP', 2: 'MB2' });
    expect(server(2)).toBe('OH1'); expect(positions(2, 'serve', 'service').OH1).toEqual(SERVE_SPOT);
  });
  it('every rotation has six unique players, six rotations return to the start, and R6 goes to R1 on Next', () => {
    for (const r of ROTATIONS) expect(new Set(Object.values(slots(r))).size).toBe(6);
    expect(ROTATIONS.map(r => zoneOf(r, 'S'))).toEqual([1, 6, 5, 4, 3, 2]);
    let r: Rotation = 1; for (let i = 0; i < 6; i++) r = nextRotation(r);
    expect(r).toBe(1); expect(nextRotation(6)).toBe(1); expect(prevRotation(1)).toBe(6);
    expect(new Set(ROTATIONS.map(x => JSON.stringify(slots(x)))).size).toBe(6);
  });
  it('opposite pairs stay three zones apart, so one of each pair is front row and one back row', () => {
    for (const r of ROTATIONS) for (const role of ROLES) { expect(gap(zoneOf(r, role), zoneOf(r, OPPOSITE[role]))).toBe(3); expect(isFront(zoneOf(r, role))).not.toBe(isFront(zoneOf(r, OPPOSITE[role]))); }
    for (const r of ROTATIONS) expect(ZONES.filter(z => isFront(z)).length).toBe(3);
  });
  it('the court is physical: front row 4,3,2 and back row 5,6,1 from left to right, net at the top', () => {
    expect(ZONE_POINT[4].x).toBeLessThan(ZONE_POINT[3].x); expect(ZONE_POINT[3].x).toBeLessThan(ZONE_POINT[2].x);
    expect(ZONE_POINT[5].x).toBeLessThan(ZONE_POINT[6].x); expect(ZONE_POINT[6].x).toBeLessThan(ZONE_POINT[1].x);
    for (const [f, b] of [[4, 5], [3, 6], [2, 1]] as [Zone, Zone][]) { expect(ZONE_POINT[f].y).toBeLessThan(ATTACK_LINE); expect(ZONE_POINT[b].y).toBeGreaterThan(ATTACK_LINE); expect(ZONE_POINT[f].x).toBe(ZONE_POINT[b].x); }
  });
  it('all 12 examples: six distinct tokens inside the drawing bounds in every phase', () => {
    let pairs = 0;
    for (const r of ROTATIONS) for (const mode of ['serve', 'receive'] as Mode[]) { pairs++;
      for (const phase of PHASES[mode]) { const pos = positions(r, mode, phase);
        expect(Object.keys(pos).sort()).toEqual([...ROLES].sort());
        expect(new Set(Object.values(pos).map(p => `${p.x.toFixed(3)},${p.y.toFixed(3)}`)).size).toBe(6);
        for (const p of Object.values(pos)) { expect(clamp(p)).toEqual(p); expect(p.y).toBeLessThanOrEqual(BOUNDS.maxY); } } }
    expect(pairs).toBe(12);
    expect(() => positions(1, 'serve', 'initial')).toThrow();
  });
  it('starting alignments keep front players ahead of the player behind and the left-to-right order', () => {
    for (const r of ROTATIONS) {
      expect(ordered(byZone(r, positions(r, 'receive', 'initial')))).toBe(true);
      const service = byZone(r, positions(r, 'serve', 'service'));
      expect(service[1]).toEqual(SERVE_SPOT); expect(service[1].y).toBeGreaterThan(1);
      expect(ordered({ ...service, 1: { x: service[1].x, y: 0.99 } })).toBe(true);
      for (const z of [2, 3, 4, 5, 6] as Zone[]) expect(service[z].y).toBeLessThan(1);
    }
  });
  it('receiving: the setter reaches the target, back-row players stay behind the attack line, and nobody changes row status', () => {
    for (const r of ROTATIONS) { const end = positions(r, 'receive', 'transition');
      expect(end.S).toEqual(SETTER_TARGET); expect(positions(r, 'receive', 'reception').S).toEqual(SETTER_TARGET);
      for (const role of ROLES) { const front = isFront(zoneOf(r, role)); if (role === 'S') continue;
        if (front) expect(end[role].y).toBeLessThan(0.45); else expect(end[role].y).toBeGreaterThan(ATTACK_LINE);
        expect(caption(role, r, 'receive').front).toBe(front); expect(caption(role, r, 'serve').front).toBe(front); }
      const base = positions(r, 'serve', 'base');
      for (const role of ROLES) expect(base[role].y < ATTACK_LINE).toBe(isFront(zoneOf(r, role)));
    }
  });
  it('captions answer where I start, where I move and what my job is, in three languages', () => {
    expect(caption('OH1', 1, 'receive')).toMatchObject({ zone: 2, front: true, destination: 'frontRight', job: 'tbR1_OH1' });
    expect(caption('OH2', 1, 'receive')).toMatchObject({ zone: 5, front: false, destination: 'backMiddle', job: 'tbJob_OH_back_receive' });
    expect(caption('OH1', 2, 'serve')).toMatchObject({ zone: 1, front: false, serves: true, destination: 'backMiddle' });
    expect(caption('OH2', 2, 'serve')).toMatchObject({ zone: 4, front: true, serves: false, destination: 'frontLeft' });
    for (const r of ROTATIONS) for (const mode of ['serve', 'receive'] as Mode[]) for (const role of ROLES) { const c = caption(role, r, mode);
      for (const l of ['he', 'en', 'ru'] as const) { expect((messages[l] as Record<string, string>)[c.job], c.job).toBeTruthy(); expect((messages[l] as Record<string, string>)[`tbArea_${c.destination}`], c.destination).toBeTruthy(); } }
  });
  it('example data is frozen and practice moves are clamped to the drawing', () => {
    expect(Object.isFrozen(EXAMPLES[1].receive.initial)).toBe(true);
    expect(() => { (positions(1, 'receive', 'initial') as Record<Role, Point>).S = { x: 0, y: 0 }; }).toThrow();
    expect(clamp({ x: -3, y: 9 })).toEqual({ x: 0, y: 1.25 }); expect(clamp({ x: NaN, y: Infinity })).toEqual({ x: 0, y: 0 });
  });
});

it('uses the back middle on serve in R3 and R6 and exchanges only after losing service',()=>{
  expect(ROTATIONS.map(r=>replaced(r,'receive'))).toEqual(['MB1','MB1','MB2','MB2','MB2','MB1']);
  expect(ROTATIONS.map(r=>replaced(r,'serve'))).toEqual(['MB1','MB1',null,'MB2','MB2',null]);
  for(const rotation of ROTATIONS){
    expect(afterRally(rotation,'serve',true)).toEqual({rotation,mode:'serve'});
    expect(afterRally(rotation,'serve',false)).toEqual({rotation,mode:'receive'});
    expect(afterRally(rotation,'receive',false)).toEqual({rotation,mode:'receive'});
    expect(afterRally(rotation,'receive',true)).toEqual({rotation:nextRotation(rotation),mode:'serve'});
    for(const mode of ['serve','receive'] as const){
      const mb=replaced(rotation,mode);
      if(mb) expect(isFront(zoneOf(rotation,mb))).toBe(false);
      if(mode==='serve')expect(mb).not.toBe(server(rotation));
    }
  }
});
it('keeps space between all six markers at each illustrated stop',()=>{
  for(const r of ROTATIONS)for(const mode of ['serve','receive'] as const)for(const phase of PHASES[mode]){
    const points=Object.values(positions(r,mode,phase));
    for(const [i,p] of points.entries())for(const q of points.slice(i+1))expect(Math.hypot(p.x-q.x,p.y-q.y)*88).toBeGreaterThan(14);
  }
  expect(caption('OPP',1,'receive').destination).toBe('frontLeft');
});

import { PLAYERS as ALL, activeSix as six6, benchInfo as bench6, phaseKind as kindOf } from '@/lib/next-touch/tactics-model';
import { TACTICS_UI } from '@/lib/next-touch/tactics-locales';
import { teamLabel, teamLabels, technicalName } from '@/lib/next-touch/team-label';
import { trainingArea, TRAINING_AREAS } from '@/lib/next-touch/training-nav';
it('bench: always six active, L never a seventh, and the waiting player has a stated return', () => {
  for (const r of ROTATIONS) for (const mode of ['serve', 'receive'] as const) { const b = bench6(r, mode); const s = six6(r, mode); const on = Object.values(s);
    expect(on).toHaveLength(6); expect(new Set(on).size).toBe(6); expect(on).not.toContain(b.off); expect([...on, b.off].sort()).toEqual([...ALL].sort());
    if (b.off === 'L') { expect(mode).toBe('serve'); expect([3, 6]).toContain(r); expect(s[1]).toBe(r === 3 ? 'MB2' : 'MB1'); expect(b.back).toMatchObject({ rotation: r, how: 'receive' }); }
    else { expect(b.by).toBe('L'); expect(s[b.zone]).toBe('L'); expect(isFront(b.zone)).toBe(false); expect(b.back.how).toBe('front'); expect(zoneOf(b.back.rotation, b.off)).toBe(4); } }
  expect(bench6(1, 'receive')).toMatchObject({ off: 'MB1', back: { rotation: 3 } }); expect(bench6(4, 'serve')).toMatchObject({ off: 'MB2', back: { rotation: 6 } }); expect(bench6(6, 'receive')).toMatchObject({ off: 'MB1', back: { rotation: 3 } });
  expect(kindOf('initial')).toBe('contact'); expect(kindOf('service')).toBe('contact'); expect(kindOf('transition')).toBe('move');
  for (const l of ['he', 'en', 'ru'] as const) { for (const p of ALL) expect(TACTICS_UI[l].roles[p]).toBeTruthy(); expect(Object.keys(TACTICS_UI[l])).toEqual(Object.keys(TACTICS_UI.he)); }
});
it('team labels: machine names become numbered teams, human names stay, selection is never by name', () => {
  expect(technicalName('isolated-court2-A-27d2d749-8300-4481-b665-c3f648600c20')).toBe(true); expect(technicalName('UI4 fictional 851517')).toBe(true); expect(technicalName('')).toBe(true);
  expect(technicalName('קרית ים')).toBe(false); expect(technicalName('U16 Girls')).toBe(false);
  expect(teamLabel('קרית ים', 3, 'he')).toBe('קרית ים'); expect(teamLabel(null, 1, 'ru')).toBe('Команда 2');
  const l = teamLabels([{ id: 'a', name: 'קרית ים' }, { id: 'b', name: 'isolated-team-A-06dd4249-5710-492c-acb3-1b954fe5666e' }, { id: 'c', name: 'isolated-learn-7dac2227-c825-42f4-aad8-aae2084e586c' }, { id: 'd', name: 'קבוצה 1' }], 'he');
  expect([...l.values()]).toEqual(['קרית ים', 'קבוצה 1', 'קבוצה 2', 'קבוצה 3']); expect(new Set(l.values()).size).toBe(4); expect([...l.values()].join()).not.toMatch(/[0-9a-f]{8}-/);
});
it('training navigation keeps every mode and puts the match apart', () => {
  expect(Object.values(TRAINING_AREAS).flat().sort()).toEqual(['ai', 'court', 'learn', 'library', 'strength', 'tactics']);
  expect(trainingArea('match')).toBeNull(); expect(trainingArea('tactics')).toBe('learn'); expect(trainingArea('library')).toBe('court'); expect(trainingArea('strength')).toBe('fitness');
});

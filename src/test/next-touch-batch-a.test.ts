import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTRAST_PAIRS, DEFAULT_PREFS, PALETTES, PALETTE_IDS, contrast, modeOf, paletteVars, parsePrefs, prefsKey, resolveDark, tokens } from '@/lib/next-touch/appearance';
import { addMonths, axisHours, byDay, practiceTotals, dayLayout, monthGrid, nextPractice, rangeFor, shift, teamSearch, validRange } from '@/lib/next-touch/calendar-model';
import { GUEST, GUIDE, GUIDE_ROUTES, guideAccess, guideFor, type GuideAccess } from '@/lib/next-touch/guide-model';
import { GUIDE_TEXT } from '@/lib/next-touch/guide-locales';
import { attendanceCounts, groupingPreview, venue, venueRange, weekday } from '@/lib/next-touch/session-flow';
import { messages } from '@/lib/next-touch/locales';

// OFFLINE, SYNTHETIC ONLY: pure rules for batch A (sprints 12–14).
const TA = '00000000-0000-4000-8000-0000000000a1'; const TB = '00000000-0000-4000-8000-0000000000a2';
const s = (id: string, team: string, starts_at: string, minutes: number, cancelled = false) => ({ id, team_id: team, title: id, starts_at, minutes, cancelled_at: cancelled ? '2027-01-01T00:00:00Z' : null });
// Sunday 3 Jan 2027 in Israel is UTC+2: 17:30 local is 15:30 UTC.
const early = s('early', TA, '2027-01-03T15:30:00Z', 60); const late = s('late', TB, '2027-01-03T16:30:00Z', 120);

describe('calendar rules', () => {
  it('two Sunday practices 17:30–18:30 and 18:30–20:30 stay separate and each shows only in its own team', () => {
    expect(weekday('2027-01-03')).toBe(0); expect(venueRange(early.starts_at, 60)).toBe('17:30–18:30'); expect(venueRange(late.starts_at, 120)).toBe('18:30–20:30');
    const both = [late, early];
    expect(byDay(both, TA, '2027-01-03', '2027-01-09').get('2027-01-03')?.map(x => x.id)).toEqual(['early']);
    expect(byDay(both, TB, '2027-01-03', '2027-01-09').get('2027-01-03')?.map(x => x.id)).toEqual(['late']);
    const placed = dayLayout(both); expect(placed.map(p => [p.session.id, p.start, p.end, p.column, p.columns])).toEqual([['early', 1050, 1110, 0, 1], ['late', 1110, 1230, 0, 1]]);
  });
  it('overlapping practices share the width; a practice past midnight is cut at 24:00 and flagged', () => {
    const a = s('a', TA, '2027-01-03T15:00:00Z', 90); const b = s('b', TA, '2027-01-03T16:00:00Z', 60); const c = s('c', TA, '2027-01-03T16:30:00Z', 30);
    expect(dayLayout([a, b, c]).map(p => [p.session.id, p.column, p.columns])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 2]]);
    const night = dayLayout([s('n', TA, '2027-01-03T21:00:00Z', 120)])[0]; expect(night).toMatchObject({ start: 1380, end: 1440, overnight: true });
    expect(axisHours([{ start: 1050, end: 1230 }])).toEqual({ from: 16, to: 22 }); expect(axisHours([{ start: 30, end: 1440 }])).toEqual({ from: 0, to: 24 });
  });
  it('a cancelled practice is never the next practice; one in progress still is', () => {
    const now = Date.parse('2027-01-03T15:45:00Z');
    expect(nextPractice([s('x', TA, '2027-01-03T16:00:00Z', 60, true), s('y', TA, '2027-01-05T16:00:00Z', 60)], now)?.id).toBe('y');
    expect(nextPractice([early, s('y', TA, '2027-01-05T16:00:00Z', 60)], now)?.id).toBe('early');
    expect(nextPractice([s('over', TA, '2027-01-03T13:00:00Z', 60), s('x', TA, '2027-01-04T16:00:00Z', 60, true)], now)).toBeNull();
  });
  it('weeks start on Sunday; month grids, month edges and clock changes use venue dates', () => {
    expect(rangeFor('week', '2027-01-06')).toEqual({ from: '2027-01-03', to: '2027-01-09' }); expect(rangeFor('day', '2027-01-06')).toEqual({ from: '2027-01-03', to: '2027-01-09' });
    const grid = monthGrid('2027-02-15'); expect(grid[0]).toBe('2027-01-31'); expect(grid[grid.length - 1]).toBe('2027-03-06'); expect(grid.length % 7).toBe(0); for (const d of grid.filter((_, i) => i % 7 === 0)) expect(weekday(d)).toBe(0);
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28'); expect(addMonths('2027-12-15', 1)).toBe('2028-01-15'); expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
    expect(shift('day', '2027-01-31', 1)).toBe('2027-02-01'); expect(shift('week', '2027-01-03', -1)).toBe('2026-12-27'); expect(shift('month', '2027-03-31', -1)).toBe('2027-02-28');
    // 23:30 UTC on 31 Jan is already 1 Feb at the venue; Israel moves to summer time on 26 Mar 2027 at 02:00.
    expect(venue('2027-01-31T23:30:00Z').date).toBe('2027-02-01');
    expect(venueRange('2027-03-25T23:30:00Z', 60)).toBe('01:30–03:30'); expect(venue('2027-03-26T16:00:00Z').time).toBe('19:00');
    for (const view of ['day', 'week', 'month'] as const) { const r = rangeFor(view, '2027-08-10'); expect(validRange(r.from, r.to)).toBe(true); }
    expect(validRange('2027-01-01', '2027-03-01')).toBe(false); expect(validRange('2027-01-09', '2027-01-03')).toBe(false); expect(validRange('2027-02-30', '2027-03-01')).toBe(false);
  });
  it('the team page address keeps only well-formed values', () => {
    expect(teamSearch({ tab: 'calendar', team: TA, view: 'month', date: '2027-01-03', session: TB })).toEqual({ tab: 'calendar', team: TA, view: 'month', date: '2027-01-03', session: TB });
    expect(teamSearch({ tab: 'admin', team: 'x', view: 'year', date: '2027-13-01', session: "1' or 1=1" })).toEqual({});
  });
});

describe('coach on court', () => {
  const players = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);
  const marks = [...players.slice(0, 8).map(id => ({ athlete_id: id, state: 'attended' })), { athlete_id: 'p9', state: 'absent' }];
  it('12 players: 8 present, 1 absent, 3 unmarked', () => { expect(attendanceCounts(players, marks)).toEqual({ attended: 8, absent: 1, unmarked: 3, total: 12 }); });
  it('8 present make four pairs or two sides of four, each present player exactly once', () => {
    const present = players.slice(0, 8);
    for (const [mode, sizes] of [['pairs', [2, 2, 2, 2]], ['sides', [4, 4]]] as const) { const g = groupingPreview(present, mode); expect(g.map(x => x.length)).toEqual(sizes); expect(g.flat().sort()).toEqual([...present].sort()); expect(new Set(g.flat()).size).toBe(8); }
    expect(groupingPreview(players.slice(0, 7), 'pairs').map(x => x.length)).toEqual([2, 2, 3]); expect(groupingPreview(players.slice(0, 7), 'sides').map(x => x.length)).toEqual([4, 3]);
    expect(groupingPreview([], 'pairs')).toEqual([]); expect(groupingPreview(['a'], 'sides')).toEqual([['a']]); expect(present).toHaveLength(8);
  });
});

describe('appearance', () => {
  it('has the six volleyball and six general palettes, with Court Classic as the default in the stylesheet', () => {
    expect(PALETTES.filter(p => p.group === 'volleyball').map(p => p.id)).toEqual(['courtClassic', 'tokyo', 'sunsetServe', 'mintSpike', 'nightMatch', 'championship']);
    expect(PALETTES.filter(p => p.group === 'general').map(p => p.id)).toEqual(['monochrome', 'ocean', 'forest', 'lavender', 'rose', 'sand']);
    const css = readFileSync('src/styles.css', 'utf8'); const custom = css.slice(css.indexOf('Court Classic, the default palette'));
    const block = (dark: boolean) => (dark ? custom.slice(custom.indexOf('\n.dark {')) : custom.slice(0, custom.indexOf('\n.dark {')));
    for (const dark of [false, true]) for (const [name, value] of Object.entries(paletteVars(PALETTES[0]!, dark))) expect(block(dark), `${name} ${dark}`).toContain(`${name}: ${value};`);
    for (const l of ['he', 'ru', 'en'] as const) for (const id of PALETTE_IDS) expect(messages[l][`pal_${id}`]).toBeTruthy();
  });
  it('key text and actions keep at least 4.5:1 contrast in every palette, light and dark', () => {
    for (const pal of PALETTES) for (const dark of [false, true]) { const t = tokens(pal, dark); for (const [a, b] of CONTRAST_PAIRS) expect(contrast(t[a], t[b]), `${pal.id} ${dark ? 'dark' : 'light'} ${a}/${b}`).toBeGreaterThanOrEqual(4.5); }
  });
  it('light, dark and device modes are independent of the palette; device choices are stored per account', () => {
    expect(modeOf(true, 'light')).toBe('system'); expect(modeOf(false, 'dark')).toBe('dark');
    expect(resolveDark(true, 'light', true)).toBe(true); expect(resolveDark(true, 'dark', false)).toBe(false); expect(resolveDark(false, 'dark', false)).toBe(true);
    expect(prefsKey('user-a')).not.toBe(prefsKey('user-b')); expect(prefsKey(null)).toBe('next-touch-appearance:public'); expect(prefsKey(undefined)).not.toBe(prefsKey('user-a'));
    expect(parsePrefs('{"system":true,"palette":"tokyo"}')).toEqual({ system: true, palette: 'tokyo' });
    for (const bad of [null, '', 'x', '{"palette":"neon"}', '[]', 'null']) expect(parsePrefs(bad)).toEqual(DEFAULT_PREFS);
  });
});

describe('guide', () => {
  const approved = (kinds: GuideAccess['kinds'], owner = false): GuideAccess => ({ signedIn: true, state: 'approved', owner, kinds });
  const ids = (a: GuideAccess) => guideFor(a, 'en').flatMap(x => x.items.map(i => i.id));
  it('lists only what each kind of account can use', () => {
    expect(ids(GUEST)).toEqual(['signIn', 'appearance', 'install', 'tactics', 'legal']);
    expect(ids(guideAccess(true, { state: 'pending', owner: true, contexts: [{ kind: 'staff' }] }))).toEqual(['account', 'appearance', 'install', 'tactics', 'notifications', 'legal']);
    expect(ids(guideAccess(true, null))).toEqual(['account', 'appearance', 'install', 'tactics', 'notifications', 'legal']);
    const athlete = ids(approved(['trainee'])); expect(athlete).toEqual(expect.arrayContaining(['today', 'calendar', 'progress', 'habits', 'lessons', 'announcements']));
    for (const no of ['attendance', 'addSession', 'courtPlan', 'roster', 'coachAi', 'ownerCenter', 'guardians', 'strength', 'signIn']) expect(athlete).not.toContain(no);
    const guardian = ids(approved(['guardian'])); expect(guardian).toEqual(expect.arrayContaining(['calendar', 'guardians', 'progress'])); for (const no of ['attendance', 'roster', 'habits', 'clips', 'ownerCenter', 'coachAi']) expect(guardian).not.toContain(no);
    const coach = ids(approved(['staff'])); expect(coach).toEqual(expect.arrayContaining(['attendance', 'addSession', 'courtPlan', 'runSession', 'roster', 'coachAi'])); expect(coach).not.toContain('ownerCenter'); expect(coach).not.toContain('strength');
    expect(ids(approved([], true))).toContain('ownerCenter'); expect(ids(approved([], true))).not.toContain('attendance');
    expect(ids(guideAccess(true, { state: 'suspended', owner: true, contexts: [] }))).not.toContain('ownerCenter');
  });
  it('every entry leads to an existing route and has a purpose and one to three steps in all three languages', () => {
    const routes = readFileSync('src/routeTree.gen.ts', 'utf8');
    for (const entry of GUIDE) { const path = GUIDE_ROUTES[entry.target]; expect(routes, entry.id).toContain(`fullPath: '${path}'`);
      for (const l of ['he', 'ru', 'en'] as const) { const text = GUIDE_TEXT[l][entry.id]; expect(text.title && text.purpose, `${l} ${entry.id}`).toBeTruthy(); expect(text.steps.length).toBeGreaterThanOrEqual(1); expect(text.steps.length).toBeLessThanOrEqual(3); } }
    expect(new Set(GUIDE.map(x => x.id)).size).toBe(GUIDE.length); expect(Object.keys(GUIDE_TEXT.he).sort()).toEqual(GUIDE.map(x => x.id).sort());
  });
  it('search narrows by title, purpose or step, in the chosen language, and keeps section order', () => {
    expect(guideFor(approved(['staff']), 'he', 'נוכחות').flatMap(x => x.items.map(i => i.id))).toContain('attendance');
    expect(guideFor(approved(['staff']), 'ru', 'ПОСЕЩАЕМОСТЬ').flatMap(x => x.items.map(i => i.id))).toContain('attendance');
    expect(guideFor(approved(['staff']), 'en', 'zzzz')).toEqual([]);
    const order = guideFor(approved(['staff', 'adult'], true), 'en').map(x => x.section); expect(order).toEqual(['gsStart', 'gsToday', 'gsCalendar', 'gsTraining', 'gsProgress', 'gsLearn', 'gsTeam', 'gsStaff', 'gsOwner', 'gsSettings']);
  });
});

describe('Weekly agenda totals', () => {
  const days = ['2027-01-03','2027-01-04','2027-01-05'];
  it('counts only the active team, combines same-day sessions, and skips cancellations for the next day', () => {
    const rows = [early, late, s('second',TA,'2027-01-03T19:00:00Z',30),
      s('off',TA,'2027-01-04T12:00:00Z',120,true),s('team',TA,'2027-01-05T12:00:00Z',70)];
    const result = practiceTotals(days,byDay(rows,TA,days[0]!,days[2]!),days[0]!);
    expect(result).toMatchObject({count:3,total:160,peak:90,next:days[2]});
    expect([...result.minutes.values()]).toEqual([90,0,70]);
  });
  it('uses the venue day and counts a cross-midnight practice just once', () => {
    const rows = [s('late',TA,'2027-01-03T21:50:00Z',60),s('early',TA,'2027-01-03T22:10:00Z',25)];
    const result = practiceTotals(days,byDay(rows,TA,days[0]!,days[2]!),days[1]!);
    expect([...result.minutes.values()]).toEqual([60,25,0]);
    expect(result.next).toBeUndefined();
  });
  it('never carries over the previous range during loading or for an empty week', () => {
    const map = byDay([early],TA,days[0]!,days[2]!);
    for (const range of [[],['2027-01-17']]) {
      expect(practiceTotals(range,map,days[0]!)).toMatchObject({count:0,total:0,peak:0,next:undefined});
    }
  });
});

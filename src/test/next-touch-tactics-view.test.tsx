import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { messages } from '@/lib/next-touch/locales';
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: 'he', t: (k: keyof typeof messages.en) => messages.en[k] ?? k }) }));
import { TacticsBoard } from '@/components/next-touch/tactics-board';
import { EXAMPLES, PLAYERS, ROTATIONS, activeSix, benchInfo } from '@/lib/next-touch/tactics-model';

const cap = () => screen.getByTestId('tb-caption').textContent ?? '';
// A role button reads as its abbreviation followed by the plain-language role name.
const pick = (group: string, name: string) => fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name: group === 'Player' ? new RegExp(`^${name}\\b`) : name }));
const at = (el: Element) => { const m = /translate\(([\d.]+)(?:px,)? ([\d.]+)/.exec(el.getAttribute('transform') ?? (el as HTMLElement).style.transform); return [Number(m?.[1]), Number(m?.[2])]; };
const token = (r: string) => document.querySelector(`[data-token="${r}"]`) as Element;
afterEach(() => { vi.useRealTimers(); document.documentElement.removeAttribute('dir'); });

describe('tactics board on screen', () => {
  it('keeps the physical court in a right-to-left page: 4,3,2 in front and 5,6,1 behind, left to right, net on top', () => {
    document.documentElement.setAttribute('dir', 'rtl');
    render(<TacticsBoard />);
    const svg = screen.getByRole('group', { name: /net at the top/ });
    expect(svg.parentElement?.getAttribute('dir')).toBe('ltr'); expect((svg as unknown as HTMLElement).style.direction).toBe('ltr');
    const zx = (z: number) => Number(document.querySelector(`[data-zone="${z}"]`)?.getAttribute('x')); const zy = (z: number) => Number(document.querySelector(`[data-zone="${z}"]`)?.getAttribute('y'));
    expect(zx(4)).toBeLessThan(zx(3)); expect(zx(3)).toBeLessThan(zx(2)); expect(zx(5)).toBeLessThan(zx(6)); expect(zx(6)).toBeLessThan(zx(1)); expect(zy(4)).toBeLessThan(zy(5));
    expect(document.querySelectorAll('[data-token]')).toHaveLength(6);
  });
  it('answers where OH1 and OH2 start, move and what their job is, and R6 returns to R1 on Next', () => {
    render(<TacticsBoard />);
    expect(cap()).toMatch(/OH1 · R1.*Starting zone: 2.*Front row.*front right.*Pass on the right.*zone 2/);
    pick('Player', 'OH2'); expect(cap()).toMatch(/OH2 · R1.*Starting zone: 5.*Back row/);
    pick('Rotation', 'R2'); pick('Situation', 'We serve'); expect(cap()).toMatch(/OH2 · R2.*Starting zone: 4.*Front row.*Block on the left/);
    pick('Player', 'OH1'); expect(cap()).toMatch(/Starting zone: 1.*Back row.*Serves in this rotation/);
    pick('Rotation', 'R6'); fireEvent.click(screen.getByRole('button', { name: 'Next' })); expect(cap()).toMatch(/R1/);
    fireEvent.click(screen.getByRole('button', { name: 'Previous' })); expect(cap()).toMatch(/R6/);
    expect(screen.getByText(/pending coach review/)).toBeTruthy(); expect(screen.getByText(/keeps the same rotation/)).toBeTruthy();
  });
  it('every rotation and situation renders six tokens, a visible path and its phases', () => {
    render(<TacticsBoard />);
    for (const mode of ['We receive', 'We serve']) for (const r of [1, 2, 3, 4, 5, 6]) { pick('Situation', mode); pick('Rotation', `R${r}`);
      expect(document.querySelectorAll('[data-token]')).toHaveLength(6); expect(document.querySelectorAll('[data-arrow]').length).toBeGreaterThan(0);
      expect(within(screen.getByRole('group', { name: 'Phase' })).getAllByRole('button')).toHaveLength(mode === 'We serve' ? 2 : 3); }
  });
  it('Play steps through the phases once, and switching situation stops and resets playback', () => {
    vi.useFakeTimers(); render(<TacticsBoard />);
    const phase = (name: string) => within(screen.getByRole('group', { name: 'Phase' })).getByRole('button', { name }).getAttribute('aria-pressed');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { vi.advanceTimersByTime(1500); }); expect(phase('Reception responsibility')).toBe('true');
    act(() => { vi.advanceTimersByTime(1500); }); expect(phase('Attack transition')).toBe('true');
    expect(screen.getByRole('button', { name: 'Replay' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replay' })); act(() => { vi.advanceTimersByTime(1500); });
    pick('Situation', 'We serve'); act(() => { vi.advanceTimersByTime(5000); });
    expect(phase('Service alignment')).toBe('true'); expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });
  it('practice copy: keyboard moves a token inside the bounds, the example and the rotation stay unchanged, Reset restores', () => {
    render(<TacticsBoard />);
    const before = JSON.stringify(EXAMPLES); const start = at(token('OH1'));
    expect(token('OH1').getAttribute('tabindex')).toBe('0'); expect(token('OH1').getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(token('OH1'), { key: 'ArrowDown' }); expect(at(token('OH1'))).toEqual(start);
    fireEvent.click(screen.getByRole('button', { name: 'Practice copy' }));
    expect(screen.getByText(/original example is unchanged/)).toBeTruthy(); expect(token('OH1').getAttribute('tabindex')).toBe('0');
    fireEvent.keyDown(token('OH1'), { key: 'ArrowDown' }); expect(at(token('OH1'))[1]).toBeGreaterThan(start[1] as number);
    for (let i = 0; i < 60; i++) fireEvent.keyDown(token('OH1'), { key: 'ArrowRight' });
    for (let i = 0; i < 60; i++) fireEvent.keyDown(token('OH1'), { key: 'ArrowDown' });
    expect(at(token('OH1'))[0]).toBeCloseTo(94, 1); expect(at(token('OH1'))[1]).toBeCloseTo(118, 1);
    expect(cap()).toMatch(/OH1 · R1.*Starting zone: 2/); expect(JSON.stringify(EXAMPLES)).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(at(token('OH1'))).toEqual(start); expect(token('OH1').getAttribute('tabindex')).toBe('0'); expect(token('OH1').getAttribute('aria-pressed')).toBe('true');
  });
  it('reduced motion shows a static arrow and phase buttons instead of Play', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
    render(<TacticsBoard />);
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull(); expect(screen.getByText(/Reduced motion/)).toBeTruthy();
    expect(document.querySelector('[data-arrow="S"]')).toBeTruthy(); expect(token('OH1').getAttribute('transform')).toMatch(/^translate\(/);
    pick('Phase', 'Reception responsibility'); expect(document.querySelector('[data-arrow="OH1"]')).toBeTruthy();
    pick('Phase', 'Attack transition'); expect(document.querySelector('[data-arrow]')).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('5–1 lesson: every rotation, situation and selection', () => {
  const zoneRow = [4, 3, 2, 5, 6, 1];
  it('6 rotations × serve/receive × 7 selections: six active slots, one bench, the right labels and one highlight that stays selected', () => {
    render(<TacticsBoard />);
    for (const who of PLAYERS) { pick('Player', who);
      for (const [mode, name] of [['receive', 'We receive'], ['serve', 'We serve']] as const) for (const r of ROTATIONS) { pick('Situation', name); pick('Rotation', `R${r}`);
        const info = benchInfo(r, mode); const six = activeSix(r, mode);
        // The choice survives every rotation and situation change.
        expect(within(screen.getByRole('group', { name: 'Player' })).getByRole('button', { pressed: true }).getAttribute('data-role')).toBe(who);
        expect(document.querySelectorAll('[data-selected="true"]')).toHaveLength(1); expect(document.querySelector('[data-selected="true"]')?.getAttribute('data-display')).toBe(who);
        // Always six on court and exactly one waiting player, drawn on the bench and never in a zone.
        expect(document.querySelectorAll('[data-token]')).toHaveLength(6); expect(document.querySelectorAll('[data-bench]')).toHaveLength(1);
        expect(document.querySelector('[data-bench]')?.getAttribute('data-display')).toBe(info.off);
        expect([...document.querySelectorAll('[data-token]')].map(e => e.getAttribute('data-display')).sort()).toEqual(Object.values(six).sort());
        expect(zoneRow.map(z => document.querySelector(`[data-slot="${z}"] b`)?.textContent)).toEqual(zoneRow.map(z => six[z as 1]));
        expect(Object.values(six).filter(x => x === 'L')).toHaveLength(info.off === 'L' ? 0 : 1); expect(Object.values(six)).not.toContain(info.off);
        const answers = screen.getByTestId('tb-caption');
        if (who === info.off) { expect(answers.getAttribute('data-off')).toBe('true'); expect(answers.textContent).not.toMatch(/Starting zone/); expect(answers.textContent).toMatch(/R\d|L/); }
        else { expect(answers.getAttribute('data-off')).toBe('false'); expect(answers.textContent).toMatch(/Starting zone: [1-6]/); }
      }
    }
  },15000); // Full 84-case component matrix may run slowly on CI.
  it('R3 MB2 and R6 MB1 serve with L off; losing that rally brings L in for the same middle, with outgoing and incoming named', () => {
    render(<TacticsBoard />); pick('Player', 'L');
    for (const [r, mb] of [[3, 'MB2'], [6, 'MB1']] as const) { pick('Situation', 'We serve'); pick('Rotation', `R${r}`);
      expect(document.querySelector('[data-bench]')?.getAttribute('data-display')).toBe('L'); expect(document.querySelector('[data-slot="1"] b')?.textContent).toBe(mb);
      fireEvent.click(document.querySelector('[data-rally="lost"]') as Element);
      expect(document.querySelector('[data-bench]')?.getAttribute('data-display')).toBe(mb); expect(document.querySelector('[data-slot="1"] b')?.textContent).toBe('L');
      expect(screen.getByTestId('tb-exchange').textContent).toMatch(new RegExp(`${mb}.*L`));
      expect(document.querySelector('[data-exchange="out"]')?.parentElement?.getAttribute('data-display')).toBe(mb); expect(document.querySelector('[data-exchange="in"]')?.parentElement?.getAttribute('data-display')).toBe('L');
      expect(document.querySelector('[data-selected="true"]')?.getAttribute('data-display')).toBe('L'); }
  });
  it('the four rally outcomes and a full cycle: only a rally won while receiving rotates, and six of them return to R1', () => {
    render(<TacticsBoard />); const cap2 = () => screen.getByTestId('tb-caption').textContent ?? ''; const rally = (k: string) => fireEvent.click(document.querySelector(`[data-rally="${k}"]`) as Element);
    const mode = () => within(screen.getByRole('group', { name: 'Situation' })).getByRole('button', { pressed: true }).textContent;
    rally('lost'); expect(cap2()).toMatch(/R1/); expect(mode()).toBe('We receive');
    rally('won'); expect(cap2()).toMatch(/R2/); expect(mode()).toBe('We serve');
    rally('won'); expect(cap2()).toMatch(/R2/); expect(mode()).toBe('We serve');
    rally('lost'); expect(cap2()).toMatch(/R2/); expect(mode()).toBe('We receive');
    for (const r of [3, 4, 5, 6, 1]) { rally('won'); expect(cap2()).toMatch(new RegExp(`R${r}`)); rally('lost'); }
    expect(document.querySelectorAll('[data-token]')).toHaveLength(6);
  });
  it('steps forward and back by hand, and Pause keeps the reached step', () => {
    vi.useFakeTimers(); render(<TacticsBoard />);
    const pressed = () => within(screen.getByRole('group', { name: 'Phase' })).getByRole('button', { pressed: true }).textContent;
    fireEvent.click(screen.getByRole('button', { name: /השלב הבא/ })); expect(pressed()).toBe('Reception responsibility');
    fireEvent.click(screen.getByRole('button', { name: /השלב הקודם/ })); expect(pressed()).toBe('Starting alignment');
    fireEvent.click(screen.getByRole('button', { name: 'Play' })); act(() => { vi.advanceTimersByTime(1500); });
    fireEvent.click(screen.getByRole('button', { name: /השהיה/ })); act(() => { vi.advanceTimersByTime(5000); }); expect(pressed()).toBe('Reception responsibility');
  });
});

it('keeps anonymous routes local and restores the original with undo',()=>{
 const {container}=render(<TacticsBoard/>)
 const press=(key:string)=>fireEvent.click(container.querySelector('[data-sketch="'+key+'"]')!)
 const start=at(token('OH1'))
 fireEvent.click(screen.getByRole('button',{name:'Practice copy'}))
 fireEvent.keyDown(token('OH1'),{key:'ArrowDown'})
 const moved=at(token('OH1'))
 expect(container.querySelector('[data-route="OH1"]')).toBeTruthy()
 press('save');press('undo')
 expect(at(token('OH1'))).toEqual(start)
 press('load')
 expect(at(token('OH1'))).toEqual(moved)
 press('delete')
 expect(container.querySelector('[data-sketch="load"]')).toBeDisabled()
 press('undo')
 expect(at(token('OH1'))).toEqual(start)
})

it('isolates saved positions across rotations and restores them after reopening',()=>{
 const {container}=render(<TacticsBoard/>)
 const press=(key:string)=>fireEvent.click(container.querySelector('[data-sketch="'+key+'"]')!)
 const practice=()=>fireEvent.click(screen.getByRole('button',{name:'Practice copy'}))
 practice()
 fireEvent.keyDown(token('S'),{key:'ArrowDown'})
 const point=at(token('S'))
 press('save')
 fireEvent.click(screen.getByRole('button',{name:'R2'}))
 practice()
 expect(container.querySelector('[data-sketch="load"]')).toBeDisabled()
 fireEvent.click(screen.getByRole('button',{name:'R1'}))
 practice()
 press('load')
 expect(at(token('S'))).toEqual(point)
 press('delete')
})

import { TeamPlay } from '@/components/next-touch/team-play';
import { isFront, zoneOf } from '@/lib/next-touch/tactics-model';

describe('Three touches',()=>{
  for(const rotation of ROTATIONS) it('uses the front outside, six roles and both blocks in R'+rotation,async()=>{
    const {container}=render(<TeamPlay locale="en" rotation={rotation} reduced stopBoard={()=>{}}/>)
    fireEvent.click(screen.getByText('Three touches'))
    const next=await screen.findByText(/3 · Attack/)
    expect(container.querySelectorAll('[data-player]')).toHaveLength(6)
    expect(container.querySelector('[data-player="L"]')).toBeTruthy()
    expect(screen.queryByText('Run play')).toBeNull()
    const wing=isFront(zoneOf(rotation,'OH1'))?'OH1':'OH2'
    expect(screen.getByText('L → S → '+wing)).toBeTruthy()
    fireEvent.click(next)
    expect(container.querySelector('[data-player="'+wing+'"]')?.getAttribute('style')).toContain(rotation===1?'98px':'22px')
    fireEvent.click(screen.getByText('Line'))
    fireEvent.click(screen.getByText('Try again'))
    fireEvent.click(screen.getByText('Cross-court'))
    fireEvent.click(screen.getByText('Switch block'))
    fireEvent.click(next)
    expect(container.querySelector('[data-block="cross"]')).toBeTruthy()
    fireEvent.click(screen.getByText('Line'))
    expect(screen.getByText('Switch block')).toBeTruthy()
  })
  it('pauses, resumes and waits for a decision',async()=>{
    render(<TeamPlay locale="en" rotation={1} reduced={false} stopBoard={()=>{}}/>)
    fireEvent.click(screen.getByText('Three touches'))
    const run=await screen.findByText('Run play')
    vi.useFakeTimers()
    fireEvent.click(run)
    act(()=>vi.advanceTimersByTime(1900))
    fireEvent.click(screen.getByText('Stop play'))
    act(()=>vi.advanceTimersByTime(4000))
    expect(screen.getByText('2 · Set')).toHaveAttribute('aria-pressed','true')
    fireEvent.click(run)
    act(()=>vi.advanceTimersByTime(2000))
    expect(screen.getByText('Line')).toBeTruthy()
  })
})

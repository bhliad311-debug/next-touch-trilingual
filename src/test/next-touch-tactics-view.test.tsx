import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { messages } from '@/lib/next-touch/locales';
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: 'he', t: (k: keyof typeof messages.en) => messages.en[k] ?? k }) }));
import { TacticsBoard } from '@/components/next-touch/tactics-board';
import { EXAMPLES } from '@/lib/next-touch/tactics-model';

const cap = () => screen.getByTestId('tb-caption').textContent ?? '';
const pick = (group: string, name: string) => fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name }));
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

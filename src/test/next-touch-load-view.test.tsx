import { describe, expect, it, vi, afterEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { messages } from '@/lib/next-touch/locales';
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: 'en', t: (k: keyof typeof messages.en) => messages.en[k] ?? k }) }));
import { WeeklyLoad } from '@/components/next-touch/weekly-load';
import { assignmentExecution } from '@/lib/next-touch/strength-model';
import type { LoadSession } from '@/lib/next-touch/load-model';

const NOW = Date.parse('2027-01-06T10:00:00Z');
const s = (id: string, kind: 'court' | 'gym', startedAt: string, minutes: number | null): LoadSession => ({ id, kind, startedAt, minutes, effort: null, jumps: null, source: kind === 'gym' ? 'recorded' : 'manual', revision: 1, history: [] });
const sessions = [s('c1', 'court', '2027-01-03T15:30:00Z', 60), s('g1', 'gym', '2027-01-05T16:00:00Z', 45), s('old', 'court', '2026-12-29T15:30:00Z', 90)];
const card = (title: string) => screen.getByText(title).parentElement?.textContent ?? '';
afterEach(() => vi.restoreAllMocks());

describe('weekly load cards', () => {
  it('shows minutes by kind, keeps jumps and load unknown, then 420 and 360 after a reasoned correction', () => {
    render(<WeeklyLoad userId="u-load-1" sessions={sessions} now={NOW} />);
    expect(card('Court minutes')).toMatch(/60/); expect(card('Gym minutes')).toMatch(/45/);
    expect(card('Recorded jumps')).toMatch(/—.*Not recorded/); expect(card('Session load')).toMatch(/—.*2 sessions missing effort/);
    const row = screen.getAllByRole('listitem')[0] as HTMLElement;
    const effort = within(row).getByLabelText('Whole-session effort (0–10)');
    fireEvent.change(effort, { target: { value: '7' } });
    expect(card('Session load')).toMatch(/420.*1 sessions missing effort/);
    const prompt = vi.spyOn(window, 'prompt').mockReturnValueOnce('x').mockReturnValueOnce('entered the wrong value');
    fireEvent.change(effort, { target: { value: '6' } });
    expect(card('Session load')).toMatch(/420/);
    fireEvent.change(effort, { target: { value: '6' } });
    expect(prompt).toHaveBeenCalledTimes(2);
    expect(card('Session load')).toMatch(/360/); expect(card('Session load')).not.toMatch(/420/);
    expect(row.textContent).toMatch(/Corrected: 7 → 6 · entered the wrong value/);
    const jumps = within(row).getByLabelText('Jump count');
    fireEvent.change(jumps, { target: { value: '38' } }); fireEvent.blur(jumps);
    expect(card('Recorded jumps')).toMatch(/38.*1 sessions with a count/);
  });
  it('another account sees none of the draft values and last week is separate', () => {
    render(<WeeklyLoad userId="u-load-2" sessions={sessions} now={NOW} />);
    expect(card('Session load')).toMatch(/—/); expect(card('Recorded jumps')).toMatch(/—/);
    expect((screen.getByRole('button', { name: 'Next week' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(card('Court minutes')).toMatch(/90/); expect(card('Gym minutes')).toMatch(/^Gym minutes0/);
  });
  it('an assigned program is executable only when a separate reviewer approved it and it names the athlete', () => {
    expect(assignmentExecution({ status: 'pending', reviewer_id: null, requested_by: 'c' }, { athleteLinked: true })).toBe('not_approved');
    expect(assignmentExecution({ status: 'rejected', reviewer_id: 'r', requested_by: 'c' }, { athleteLinked: true })).toBe('not_approved');
    expect(assignmentExecution({ status: 'approved', reviewer_id: 'c', requested_by: 'c' }, { athleteLinked: true })).toBe('not_approved');
    expect(assignmentExecution({ status: 'approved', reviewer_id: 'r', requested_by: 'c' }, { athleteLinked: false })).toBe('needs_athlete_link');
    expect(assignmentExecution({ status: 'approved', reviewer_id: 'r', requested_by: 'c' }, { athleteLinked: true })).toBe('ready');
  });
});

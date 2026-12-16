import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { messages } from '@/lib/next-touch/locales';

const calls = vi.hoisted(() => ({ command: vi.fn(), court: { data: { plans: [] as unknown[], runs: [] as unknown[] } } }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: 'en', t: (k: keyof typeof messages.en) => messages.en[k] ?? k }) }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: { id: 'u1' }, ready: true }) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, search }: { children: ReactNode; search?: unknown }) => <a href="#" data-search={JSON.stringify(search ?? {})}>{children}</a> }));
vi.mock('@tanstack/react-start', async (orig) => ({ ...(await orig<typeof import('@tanstack/react-start')>()), useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => calls.court, useQueryClient: () => ({ invalidateQueries: async () => {} }) }));
vi.mock('@/lib/next-touch/court.functions', () => ({ getCourtWorkspace: vi.fn(), saveCourtPlan: vi.fn(), commandCourtRun: calls.command, saveCourtDraft: vi.fn(), discardCourtDraft: vi.fn(), correctCourtRun: vi.fn(), sendCourtHandoff: vi.fn(), assignSelfCourtCoach: vi.fn() }));
import { useCourtActions } from '@/components/next-touch/court-workspace';
import { WeekSchedule } from '@/components/next-touch/week-schedule';

const START = '2027-01-03T15:30:00.000Z';
const NOW = Date.parse('2027-01-03T14:00:00Z');
const session = { id: 's1', team_id: 't1', title: 'Sunday practice', starts_at: START, minutes: 60, location: 'Court 1', cancelled_at: null as string | null };
const athletes = [{ id: 'a1', name: 'Player One', active: true }, { id: 'a2', name: 'Player Two', active: true }];
const start = { planId: 'p1', revision: 0, action: 'start' as const, note: '', focus: '' };
beforeEach(() => { calls.command.mockReset(); calls.court.data = { plans: [], runs: [] }; });

describe('coach session workflow on screen', () => {
  it('a double tap on Start sends one command, and a retry after a failure reuses the same operation id', async () => {
    let release: () => void = () => {};
    calls.command.mockImplementationOnce(() => new Promise<void>((_, reject) => { release = () => reject(new Error('offline')); }));
    const { result } = renderHook(() => useCourtActions());
    let first: Promise<boolean> = Promise.resolve(false); let second: Promise<boolean> = Promise.resolve(true);
    act(() => { first = result.current.command(start); second = result.current.command(start); });
    expect(await second).toBe(false);
    expect(calls.command).toHaveBeenCalledTimes(1);
    await act(async () => { release(); await first; });
    expect(result.current.error).toBe(true);
    calls.command.mockResolvedValueOnce({ id: 'r1' });
    await act(async () => { expect(await result.current.command(start)).toBe(true); });
    expect(calls.command).toHaveBeenCalledTimes(2);
    expect(calls.command.mock.calls[1]?.[0].data.operationId).toBe(calls.command.mock.calls[0]?.[0].data.operationId);
    expect(result.current.error).toBe(false);
  });
  it('week → Sunday → session shows venue time, detail and one next step', () => {
    calls.court.data = { plans: [{ id: 'p1', team_id: 't1', title: 'Sunday plan', starts_at: START, minutes: 60, participants: 12, equipment: '8 balls' }], runs: [] };
    render(<WeekSchedule teamName="Team A" staff sessions={[session]} athletes={athletes} attendance={[]} run={async () => true} busy={false} now={NOW} />);
    expect(screen.getByRole('button', { name: 'Jump to today' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /17:30–18:30 · Sunday practice/ }));
    const detail = screen.getByRole('region', { name: 'Session detail' });
    expect(detail.textContent).toMatch(/Team A/); expect(detail.textContent).toMatch(/Court 1/); expect(detail.textContent).toMatch(/8 balls/);
    expect(detail.textContent).toMatch(/Attended 0 · Absent 0 · Not marked 2/);
    expect(within(detail).getByRole('link', { name: 'Open plan and start' }).getAttribute('data-search')).toContain('"session":"p1"');
    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.queryByRole('region', { name: 'Session detail' })).toBeNull();
    expect(screen.getAllByText('No sessions')).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: 'Jump to today' }));
    expect(screen.getByRole('button', { name: /Sunday practice/ })).toBeTruthy();
  });
  it('a failed attendance save keeps the mark unmarked and offers a retry', async () => {
    const run = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<WeekSchedule teamName="Team A" staff sessions={[session]} athletes={athletes} attendance={[]} run={run} busy={false} now={NOW} />);
    fireEvent.click(screen.getByRole('button', { name: /Sunday practice/ }));
    const row = screen.getByRole('group', { name: 'Player One' });
    await act(async () => { fireEvent.click(within(row).getByRole('button', { name: 'Attended' })); });
    expect(screen.getByRole('alert').textContent).toMatch(/not saved/);
    expect(within(row).getByRole('button', { name: 'Not marked' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('region', { name: 'Session detail' }).textContent).toMatch(/Attended 0/);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(run).toHaveBeenCalledTimes(2); expect(run.mock.calls[1]?.[0]).toMatchObject({ kind: 'attendance', athleteId: 'a1', state: 'attended', sessionId: 's1' });
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('a cancelled session offers no start and no attendance; a finished one opens its summary', () => {
    calls.court.data = { plans: [{ id: 'p1', team_id: 't1', title: 'Sunday plan', starts_at: START, minutes: 60, participants: 12, equipment: '' }], runs: [{ plan_id: 'p1', state: 'completed' }] };
    const { unmount } = render(<WeekSchedule teamName="Team A" staff sessions={[session]} athletes={athletes} attendance={[]} run={async () => true} busy={false} now={NOW} />);
    fireEvent.click(screen.getByRole('button', { name: /Sunday practice/ }));
    expect(screen.getByRole('link', { name: 'Session summary' })).toBeTruthy(); expect(screen.queryByRole('link', { name: 'Open plan and start' })).toBeNull();
    unmount(); calls.court.data = { plans: calls.court.data.plans, runs: [] };
    render(<WeekSchedule teamName="Team A" staff sessions={[{ ...session, cancelled_at: '2027-01-02T10:00:00Z' }]} athletes={athletes} attendance={[]} run={async () => true} busy={false} now={NOW} />);
    fireEvent.click(screen.getByRole('button', { name: /Sunday practice/ }));
    expect(screen.getByText('This session is cancelled, so it cannot be started.')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull(); expect(screen.queryByRole('group', { name: 'Player One' })).toBeNull();
  });
});

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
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
  // The calendar, attendance and grouping views moved to next-touch-batch-a-view.test.tsx with the Day/Week/Month calendar.
});

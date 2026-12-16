import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages, type Locale, type TranslationKey } from '@/lib/next-touch/locales';
import type { TodayContext, TodayDetail, TodayResult } from '@/lib/next-touch/today-model';

// Synthetic fixtures only: the server function, router links, account and language are replaced in-process.
const state = vi.hoisted(() => ({ user: null as { id: string } | null, ready: true, locale: 'he' as 'he' | 'ru' | 'en', load: (() => Promise.reject(new Error('unset'))) as (input: { data: { context?: string; locale: string } }) => Promise<unknown> }));
vi.mock('@/lib/next-touch/today.functions', () => ({ getToday: 'getToday' }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => (input: { data: { context?: string; locale: string } }) => state.load(input) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ to, search, children, ...rest }: { to: string; search?: unknown; children?: ReactNode }) => <a href={to} data-search={JSON.stringify(search ?? null)} {...rest}>{children}</a> }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: state.user, ready: state.ready }) }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: state.locale, t: (key: TranslationKey) => messages[state.locale as Locale][key] }) }));
import { TodayNext, type TodayView } from '@/components/next-touch/today-next';

const T1 = '00000000-0000-4000-8000-0000000000a1'; const T2 = '00000000-0000-4000-8000-0000000000a2'; const C1 = '00000000-0000-4000-8000-0000000000b1';
const staff = (id: string, name: string): TodayContext => ({ key: `staff:${id}`, kind: 'staff', teamId: id, athleteId: null, label: name, teamName: name });
const child: TodayContext = { key: `guardian:${C1}`, kind: 'guardian', teamId: T1, athleteId: C1, label: 'Synthetic Child', teamName: 'Team One' };
const result = (requested: string | null, contexts: TodayContext[], selectedKey: string | null, detail: TodayDetail | null, extra: Partial<TodayResult> = {}): TodayResult => ({ requested, state: 'approved', owner: false, contexts, selectedKey, denied: false, detail, ...extra });
// 18:00 at the venue (Asia/Jerusalem, UTC+2 in December): practice times are shown in venue time on every device.
const start = '2026-12-16T16:00:00.000Z';
const staffDetail = (title: string, run?: 'running' | 'completed'): TodayDetail => ({ kind: 'staff', plans: [{ id: 'plan-' + title, title, startsAt: new Date(Date.now() + 3600000).toISOString(), minutes: 75 }], runs: run ? [{ planId: 'plan-' + title, title, minutes: 75, state: run, startedAt: new Date(Date.now() - 1800000).toISOString(), finishedAt: run === 'completed' ? new Date(Date.now() - 60000).toISOString() : null, nextFocus: '' }] : [] });
const deferred = <T,>() => { let resolve!: (v: T) => void; const promise = new Promise<T>(r => { resolve = r; }); return { promise, resolve }; };

let client: QueryClient; let views: TodayView[];
function Screen({ context, onContext }: { context?: string; onContext?: (k: string | undefined) => void }) {
  return <QueryClientProvider client={client}><TodayNext context={context} onContext={onContext ?? (() => {})} onView={v => { views.push(v); }} /></QueryClientProvider>;
}
beforeEach(() => { client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); views = []; state.user = { id: 'user-a' }; state.ready = true; state.locale = 'he'; localStorage.clear(); localStorage.setItem('next-touch-intro-dismissed', '1'); });
afterEach(() => { cleanup(); client.clear(); });

describe('Today view', () => {
  it('guest: sign-in with return to Today, and no request is made', () => {
    state.user = null; const load = vi.fn(); state.load = load;
    render(<Screen />);
    const link = screen.getByRole('link', { name: messages.he.signIn });
    expect(link).toHaveAttribute('href', '/auth'); expect(link).toHaveAttribute('data-search', JSON.stringify({ from: 'today' }));
    expect(load).not.toHaveBeenCalled();
  });
  it('loading state before the account is known makes no request', () => {
    state.user = null; state.ready = false; const load = vi.fn(); state.load = load;
    render(<Screen />);
    expect(screen.getByRole('status')).toHaveTextContent(messages.he.todayLoading); expect(load).not.toHaveBeenCalled();
  });
  it('pending account: explanation and account link only', async () => {
    state.load = async () => result(null, [], null, null, { state: 'pending' });
    render(<Screen />);
    expect(await screen.findByText(messages.he.todayPendingTitle)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: messages.he.todayAccount })).toHaveAttribute('href', '/auth');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(views.at(-1)).toBeNull();
  });
  it('owner without a team: no team data, a setup action instead', async () => {
    state.load = async () => result(null, [], null, null, { owner: true });
    render(<Screen />);
    expect(await screen.findByText(messages.he.todayNoTeamTitle)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: messages.he.todayOwnerSetup })).toBeInTheDocument();
  });
  it('failure: alert with retry, then the loaded state', async () => {
    let fail = true; state.load = async () => { if (fail) throw new Error('x'); return result(null, [staff(T1, 'Team One')], `staff:${T1}`, { kind: 'staff', plans: [], runs: [] }); };
    render(<Screen />);
    expect(await screen.findByRole('alert')).toHaveTextContent(messages.he.todayError);
    fail = false; fireEvent.click(screen.getByRole('button', { name: messages.he.retry }));
    expect(await screen.findByText(messages.he.todayStaffNone)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: messages.he.todayPlan })).toHaveAttribute('data-search', JSON.stringify({ mode: 'court', create: true }));
  });
  it('scheduled → running → finished: label changes, the same session opens, no draft is created', async () => {
    const contexts = [staff(T1, 'Team One')]; let detail = staffDetail('Serve');
    state.load = async () => result(null, contexts, `staff:${T1}`, detail);
    render(<Screen />);
    const target = JSON.stringify({ mode: 'court', session: 'plan-Serve' });
    expect(await screen.findByRole('link', { name: messages.he.todayOpenSession })).toHaveAttribute('data-search', target);
    detail = staffDetail('Serve', 'running'); await act(() => client.invalidateQueries());
    expect(await screen.findByRole('link', { name: messages.he.todayResume })).toHaveAttribute('data-search', target);
    detail = staffDetail('Serve', 'completed'); await act(() => client.invalidateQueries());
    expect(await screen.findByRole('link', { name: messages.he.todayReview })).toHaveAttribute('data-search', target);
    expect(screen.getByRole('navigation').querySelectorAll('a').length).toBeLessThanOrEqual(3);
  });
  it('switching context during a delayed response never shows the old result under the new header', async () => {
    const contexts = [staff(T1, 'Team One'), staff(T2, 'Team Two')]; const slow = deferred<TodayResult>(); const stale = deferred<TodayResult>();
    let firstCalls = 0;
    state.load = ({ data }) => data.context === `staff:${T2}` ? slow.promise : (firstCalls++ === 0 ? Promise.resolve(result(`staff:${T1}`, contexts, `staff:${T1}`, staffDetail('Alpha session'))) : stale.promise);
    const view = render(<Screen context={`staff:${T1}`} />);
    expect(await screen.findByText('Alpha session')).toBeInTheDocument();
    view.rerender(<Screen context={`staff:${T2}`} />);
    expect(screen.queryByText('Alpha session')).toBeNull();
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe(`staff:${T2}`);
    expect(screen.getByRole('status')).toHaveTextContent(messages.he.todayLoading);
    expect(views.at(-1)).toBeNull();
    // A late answer for the previous context arrives while the new one is still loading.
    await act(async () => { void client.invalidateQueries({ queryKey: ['today', 'user-a', `staff:${T1}`] }); stale.resolve(result(`staff:${T1}`, contexts, `staff:${T1}`, staffDetail('Alpha late'))); await Promise.resolve(); });
    expect(screen.queryByText(/Alpha/)).toBeNull();
    await act(async () => { slow.resolve(result(`staff:${T2}`, contexts, `staff:${T2}`, staffDetail('Beta session'))); });
    expect(await screen.findByText('Beta session')).toBeInTheDocument();
    expect(screen.queryByText(/Alpha/)).toBeNull();
    expect(views.at(-1)).toMatchObject({ kind: 'staff', teamId: T2 });
  });
  it('a response labelled for a different context than the one requested is not rendered', async () => {
    state.load = async () => result(`staff:${T1}`, [staff(T1, 'Team One'), staff(T2, 'Team Two')], `staff:${T1}`, staffDetail('Wrong team session'));
    render(<Screen context={`staff:${T2}`} />);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByText('Wrong team session')).toBeNull();
  });
  it('guardian losing access: the child disappears and nothing is substituted', async () => {
    const key = `guardian:${C1}`; let lost = false; const onContext = vi.fn();
    state.load = async () => lost ? result(key, [], null, null, { denied: true }) : result(key, [child], key, { kind: 'guardian', session: { title: 'Synthetic practice', startsAt: start, minutes: 75, location: '' }, consent: { available: false, pending: 0, granted: 0 } });
    render(<Screen context={key} onContext={onContext} />);
    expect(await screen.findByText('Synthetic Child')).toBeInTheDocument();
    expect(screen.getByText(messages.he.todayConsentUnavailable)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: messages.he.todayConsent })).toBeNull();
    lost = true; await act(() => client.invalidateQueries());
    expect(await screen.findByRole('alert')).toHaveTextContent(messages.he.todayDeniedTitle);
    expect(screen.queryByText(/Synthetic/)).toBeNull();
    expect(views.at(-1)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: messages.he.todayDeniedBack }));
    expect(onContext).toHaveBeenCalledWith(undefined);
  });
  it('changing account clears what the previous account saw before the new answer arrives', async () => {
    const slow = deferred<TodayResult>();
    state.load = () => state.user?.id === 'user-a' ? Promise.resolve(result(null, [staff(T1, 'Team One'), staff(T2, 'Team Two')], `staff:${T1}`, staffDetail('Private A session'))) : slow.promise;
    const view = render(<Screen />);
    expect(await screen.findByText('Private A session')).toBeInTheDocument();
    state.user = { id: 'user-b' }; view.rerender(<Screen />);
    expect(screen.queryByText('Private A session')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByText(/Team One/)).toBeNull();
    state.user = null; view.rerender(<Screen />);
    expect(screen.queryByText(/Team|Private/)).toBeNull();
  });
  it('Hebrew: the time range is isolated left-to-right and keeps start before end', async () => {
    const key = `guardian:${C1}`;
    state.load = async () => result(key, [child], key, { kind: 'guardian', session: { title: 'Synthetic practice', startsAt: start, minutes: 75, location: '' }, consent: { available: true, pending: 2, granted: 0 } });
    render(<Screen context={key} />);
    const range = await screen.findByText('18:00–19:15');
    expect(range.tagName).toBe('BDI'); expect(range).toHaveAttribute('dir', 'ltr');
    expect(screen.getByRole('link', { name: messages.he.todayConsent })).toHaveAttribute('href', '/team');
    expect(screen.getByText('2').tagName).toBe('BDI');
  });
  it('Russian: long labels are rendered in full, not cut', async () => {
    state.locale = 'ru';
    state.load = async () => result(null, [staff(T1, 'Команда')], `staff:${T1}`, { kind: 'staff', plans: [], runs: [] });
    render(<Screen />);
    expect(await screen.findByRole('link', { name: messages.ru.todayPlan })).toBeInTheDocument();
    for (const k of ['todayAttendance', 'todayLibrary'] as const) expect(screen.getByRole('link', { name: messages.ru[k] })).toHaveClass('today-secondary');
  });
  it('introduction: shown on first visit, dismissible, reopenable, and focus is restored', async () => {
    localStorage.clear(); state.user = null;
    render(<Screen />);
    const heading = await screen.findByRole('heading', { name: messages.he.introTitle });
    fireEvent.keyDown(heading, { key: 'Escape' });
    const reopen = await screen.findByRole('button', { name: messages.he.introReopen });
    expect(reopen).toHaveFocus(); expect(localStorage.getItem('next-touch-intro-dismissed')).toBe('1');
    fireEvent.click(reopen);
    expect(await screen.findByRole('heading', { name: messages.he.introTitle })).toHaveFocus();
    fireEvent.click(screen.getAllByRole('button', { name: messages.he.introDismiss })[0] as HTMLElement);
    expect(await screen.findByRole('button', { name: messages.he.introReopen })).toHaveFocus();
  });
});

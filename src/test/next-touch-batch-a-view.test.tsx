// These calendar/attendance cases model the optional session-tools service as unavailable; its enabled path has separate harness/SQL coverage.
vi.mock('@/lib/next-touch/session-tools', async original => ({...await original<typeof import('@/lib/next-touch/session-tools')>(), SESSION_TOOLS_READY:false}));
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages, type Locale, type TranslationKey } from '@/lib/next-touch/locales';
import type { TodayContext, TodayResult } from '@/lib/next-touch/today-model';

// MOCKED AUTHENTICATED COMPONENT TESTS: real components, synthetic fixtures, no network, no backend.
const state = vi.hoisted(() => ({ locale: 'en' as 'he' | 'ru' | 'en', user: { id: 'user-a' } as { id: string } | null, load: (() => Promise.reject(new Error('unset'))) as (input: unknown) => Promise<unknown> }));
vi.mock('@/lib/next-touch/today.functions', () => ({ getToday: 'getToday' }));
vi.mock('@tanstack/react-start', async orig => ({ ...(await orig<typeof import('@tanstack/react-start')>()), useServerFn: () => (input: unknown) => state.load(input) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ to, search, children, ...rest }: { to: string; search?: unknown; children?: ReactNode }) => <a href={to} data-search={JSON.stringify(search ?? null)} {...rest}>{children}</a> }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: state.user, ready: true }) }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: state.locale, t: (key: TranslationKey) => messages[state.locale as Locale][key] }) }));
import { TodayNext } from '@/components/next-touch/today-next';
import { WeekSchedule, type CalNav, type MarkResult } from '@/components/next-touch/week-schedule';

const TA = '00000000-0000-4000-8000-0000000000a1'; const TB = '00000000-0000-4000-8000-0000000000a2'; const S1 = '00000000-0000-4000-8000-0000000000c1'; const KID = '00000000-0000-4000-8000-0000000000b1';
const NOW = Date.parse('2027-01-03T14:00:00Z'); const DAY = '2027-01-03';
const session = { id: S1, team_id: TA, title: 'Sunday practice', starts_at: '2027-01-03T15:30:00.000Z', minutes: 60, location: 'Court 1', cancelled_at: null as string | null };
const other = { id: 'other', team_id: TB, title: 'Other team practice', starts_at: '2027-01-03T16:30:00.000Z', minutes: 120, location: 'Court 2', cancelled_at: null };
const athletes = Array.from({ length: 12 }, (_, i) => ({ id: `a${i + 1}`, name: `Player ${String(i + 1).padStart(2, '0')}`, active: true }));
const attendance = [...athletes.slice(0, 8).map(a => ({ session_id: S1, athlete_id: a.id, state: 'attended' })), { session_id: S1, athlete_id: 'a9', state: 'absent' }];
const en = messages.en;
function Cal(p: { records?: typeof attendance; staff?: boolean; sessions?: typeof session[]; openId?: string; view?: 'day' | 'week' | 'month'; mark?: (a: unknown) => Promise<MarkResult>; onNav?: (n: CalNav, push?: boolean) => void }) {
  return <WeekSchedule teamId={TA} teamName="Team A" staff={p.staff ?? true} sessions={p.sessions ?? [session]} athletes={p.staff === false ? [] : athletes} attendance={p.staff === false ? [] : p.records ?? attendance} mark={p.mark ?? (async () => true)} view={p.view ?? 'day'} date={DAY} openId={p.openId} onNav={p.onNav ?? (() => {})} now={NOW} />;
}
beforeEach(() => { state.locale = 'en'; state.user = { id: 'user-a' }; localStorage.clear(); localStorage.setItem('next-touch-intro-dismissed', '1'); });
afterEach(cleanup);

describe('calendar and attendance on screen', () => {
  it('12 players show 8 present, 1 absent, 3 unmarked, with large labelled controls', () => {
    render(<Cal openId={S1} />);
    const detail = screen.getByRole('region', { name: en.wfSessionDetail }); const totals = within(detail).getByRole('group', { name: en.attendanceLabel });
    expect(totals.textContent).toMatch(/8.*Attended.*1.*Absent.*3.*Not marked/);
    expect(detail.textContent).toContain('17:30–18:30'); expect(detail.textContent).toContain('Court 1'); expect(document.activeElement?.textContent).toBe('Sunday practice');
    expect(within(detail).getAllByRole('button', { name: en.attended })).toHaveLength(12);
  });
  it('a double tap writes once; a failed save changes nothing, says so and retries with one more write', async () => {
    let fail: () => void = () => {}; const mark = vi.fn<(a: unknown) => Promise<MarkResult>>().mockImplementationOnce(() => new Promise(resolve => { fail = () => resolve('wfMarkNotSaved'); })).mockResolvedValueOnce(true);
    const { rerender } = render(<Cal openId={S1} mark={mark} />);
    const row = screen.getByRole('group', { name: 'Player 10' }); const tap = within(row).getByRole('button', { name: en.attended });
    await act(async () => { fireEvent.click(tap); fireEvent.click(tap); });
    expect(mark).toHaveBeenCalledTimes(1); expect(within(row).getByRole('status').textContent).toContain(en.atSaving); expect((tap as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { fail(); });
    expect(within(row).getByRole('alert').textContent).toContain(en.atFailed); expect(within(row).getByRole('button', { name: en.not_marked }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: en.attendanceLabel }).textContent).toMatch(/8.*Attended.*1.*Absent.*3.*Not marked/);
    await act(async () => { fireEvent.click(within(row).getByRole('button', { name: en.wfRetry })); });
    expect(mark).toHaveBeenCalledTimes(2); expect(mark.mock.calls[1]?.[0]).toMatchObject({ kind: 'attendance', teamId: TA, sessionId: S1, athleteId: 'a10', state: 'attended', reason: '' });
    rerender(<Cal openId={S1} mark={mark} records={[...attendance, {session_id:S1, athlete_id:'a10', state:'attended'}]} />);
    expect(within(row).queryByRole('alert')).toBeNull(); expect(within(row).getByRole('status').textContent).toContain(en.atSaved);
    rerender(<Cal openId={S1} mark={mark} />);
    expect(within(row).queryByRole('status')).toBeNull();
  });
  it('the grouping preview covers the 8 present exactly once, writes nothing and changes no mark', () => {
    const mark = vi.fn(async () => true as const); render(<Cal openId={S1} mark={mark} />);
    expect(screen.queryByRole('list', { name: en.grTitle })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: en.grPairs })); let groups = within(screen.getByRole('list', { name: en.grTitle })).getAllByRole('listitem'); expect(groups).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: en.grSides })); groups = within(screen.getByRole('list', { name: en.grTitle })).getAllByRole('listitem'); expect(groups).toHaveLength(2);
    const text = groups.map(g => g.textContent).join(' '); for (const a of athletes.slice(0, 8)) expect(text.split(a.name)).toHaveLength(2); for (const a of athletes.slice(8)) expect(text).not.toContain(a.name);
    expect(mark).not.toHaveBeenCalled(); expect(screen.getByRole('group', { name: en.attendanceLabel }).textContent).toMatch(/8.*Attended.*1.*Absent.*3.*Not marked/);
  });
  it('no plan is linked by title or date: the coach gets an explicit, labelled plan choice', () => {
    render(<Cal openId={S1} />);
    expect(screen.getByText(en.plNoLink)).toBeTruthy(); const link = screen.getByRole('link', { name: en.plChoose }); expect(link.getAttribute('href')).toBe('/training'); expect(link.getAttribute('data-search')).toBe(JSON.stringify({ mode: 'court' }));
  });
  it('a cancelled practice offers no attendance marking, no grouping and no plan start', () => {
    render(<Cal openId={S1} sessions={[{ ...session, cancelled_at: '2027-01-02T10:00:00Z' }]} />);
    expect(screen.getByText(en.wfCancelledNoStart)).toBeTruthy(); expect(screen.getByText(en.plCancelledUi)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull(); expect(screen.queryByRole('group', { name: 'Player 01' })).toBeNull(); expect(screen.queryByRole('button', { name: en.grPairs })).toBeNull();
    expect(screen.getByRole('button', { name: /17:30–18:30/ }).textContent).toContain(en.calCancelled);
  });
  it('a player or guardian sees the event only: no roster, attendance, grouping or plan', () => {
    render(<Cal staff={false} openId={S1} />);
    const detail = screen.getByRole('region', { name: en.wfSessionDetail }); expect(detail.textContent).toContain('Court 1');
    expect(within(detail).queryByRole('group')).toBeNull(); expect(detail.textContent).not.toContain('Player'); expect(within(detail).queryByRole('link')).toBeNull(); expect(detail.textContent).not.toContain(en.grTitle);
  });
  it('another team\'s practice in the same response is never drawn, and cannot be opened by address', () => {
    render(<Cal sessions={[session, other]} openId="other" view="week" />);
    expect(screen.queryByText('Other team practice')).toBeNull(); expect(screen.queryByRole('region', { name: en.wfSessionDetail })).toBeNull(); expect(screen.getByRole('button', { name: /17:30–18:30/ })).toBeTruthy();
  });
  it('Day, Week and Month, Today and previous/next report the new address; an empty day says so', () => {
    const onNav = vi.fn(); const { rerender } = render(<Cal view="month" onNav={onNav} />);
    expect(screen.getByRole('button', { name: /Sunday, January 3, Today, 1 practices/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Monday, January 4, 0 practices/ })); expect(onNav).toHaveBeenLastCalledWith({ date: '2027-01-04', session: undefined });
    fireEvent.click(screen.getByRole('button', { name: en.calWeek })); expect(onNav).toHaveBeenLastCalledWith({ view: 'week' }, true);
    fireEvent.click(screen.getByRole('button', { name: `${en.calNext}: ${en.calMonth}` })); expect(onNav).toHaveBeenLastCalledWith({ date: '2027-02-03', session: undefined });
    fireEvent.click(screen.getByRole('button', { name: /17:30–18:30/ })); expect(onNav).toHaveBeenLastCalledWith({ session: S1 }, true);
    rerender(<Cal view="week" sessions={[]} onNav={onNav} />); expect(screen.getByText(en.calNoEvents)).toBeTruthy(); expect(screen.getAllByRole('button', { name: /practices/ })).toHaveLength(7);
    expect((screen.getByRole('button', { name: en.calToday }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('Hebrew keeps clock text left-to-right and long Russian titles are rendered whole', () => {
    state.locale = 'he'; const { unmount } = render(<Cal openId={S1} />); const time = screen.getAllByText('17:30–18:30')[0]; expect(time?.getAttribute('dir')).toBe('ltr'); unmount();
    state.locale = 'ru'; const long = 'Очень длинное название воскресной тренировки для старшей группы девушек'; render(<Cal sessions={[{ ...session, title: long, location: '' }]} view="week" />);
    const event = screen.getByRole('button', { name: /17:30–18:30/ }); expect(event.textContent).toContain(long); expect(event.textContent).toContain(messages.ru.npNoLocation);
  });
});

describe('Today next practice', () => {
  const starts = '2027-01-03T15:30:00.000Z'; const practice = { id: S1, title: 'אימון ראשון', startsAt: starts, minutes: 60, location: 'אולם הספורט' };
  const coach: TodayContext = { key: `staff:${TA}`, kind: 'staff', teamId: TA, athleteId: null, label: 'קבוצה א', teamName: 'קבוצה א' };
  const player: TodayContext = { key: `trainee:${KID}`, kind: 'trainee', teamId: TA, athleteId: KID, label: 'שחקנית', teamName: 'קבוצה א' };
  const parent: TodayContext = { ...player, key: `guardian:${KID}`, kind: 'guardian' };
  const result = (c: TodayContext, detail: TodayResult['detail']): TodayResult => ({ requested: null, state: 'approved', owner: false, contexts: [c], selectedKey: c.key, denied: false, detail });
  const show = async (r: TodayResult) => { state.locale = 'he'; state.load = async () => r; const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); render(<QueryClientProvider client={client}><TodayNext context={undefined} onContext={() => {}} onView={() => {}} /></QueryClientProvider>); return screen.findByRole('heading', { level: 2, name: r.detail && 'session' in r.detail && r.detail.session ? practice.title : messages.he.todayNoSession }); };
  const calendarLink = (name: string) => { const link = within(document.querySelector('.practice-card') as HTMLElement).getByRole('link', { name }); return { href: link.getAttribute('href'), search: JSON.parse(link.getAttribute('data-search') ?? 'null') as Record<string, unknown> }; };
  it('a coach goes from the next practice to that event\'s attendance in one tap', async () => {
    await show(result(coach, { kind: 'staff', plans: [], runs: [], session: practice, update: null }));
    const card = screen.getByRole('region', { name: practice.title }); expect(card.textContent).toContain('17:30–18:30'); expect(card.textContent).toContain('אולם הספורט'); expect(card.textContent).toContain(`60 ${messages.he.todayMinutes}`); expect(card.textContent).toContain('יום ראשון');
    expect(calendarLink(messages.he.npAttendance)).toEqual({ href: '/team', search: { tab: 'calendar', team: TA, view: 'day', date: '2027-01-03', session: S1 } });
  });
  it('a youth player sees the next practice, venue, own published focus and one action; never staff actions', async () => {
    await show(result(player, { kind: 'trainee', focus: { title: 'קבלה נמוכה ויציבה', dueOn: null }, task: null, reviewed: null, session: practice, update: { title: 'להביא בקבוק מים', at: '2027-01-02T10:00:00Z' } }));
    expect(screen.getByRole('region', { name: practice.title }).textContent).toContain('אולם הספורט'); expect(screen.getByRole('heading', { name: 'קבלה נמוכה ויציבה' })).toBeTruthy(); expect(screen.getByText(/להביא בקבוק מים/)).toBeTruthy();
    expect(calendarLink(messages.he.npOpenEvent).search).toMatchObject({ tab: 'calendar', team: TA, session: S1 });
    expect(screen.queryByRole('link', { name: messages.he.npAttendance })).toBeNull(); expect(screen.queryByRole('link', { name: messages.he.todayPlan })).toBeNull(); expect(screen.queryByRole('link', { name: messages.he.todayAttendance })).toBeNull();
  });
  it('a linked guardian opens the child\'s team calendar; with no practice the card stays actionable', async () => {
    await show(result(parent, { kind: 'guardian', session: null, consent: { available: false, pending: 0, granted: 0 } }));
    expect(calendarLink(messages.he.npOpenCalendar)).toEqual({ href: '/team', search: { tab: 'calendar', team: TA } }); expect(screen.queryByRole('link', { name: messages.he.npAttendance })).toBeNull();
  });
});

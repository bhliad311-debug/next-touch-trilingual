import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { messages } from '@/lib/next-touch/locales';
import type { Admin } from '@/lib/next-touch/owner-model';

// Mocked UI: the real Owner center with stubbed server actions and a synthetic in-memory backend.
// No network, no accounts. This is not proof of saved end-to-end behaviour.
const h = vi.hoisted(() => ({ locale: 'en' as 'he' | 'en' | 'ru', user: null as { id: string } | null, access: vi.fn(), load: vi.fn(), review: vi.fn(), revoke: vi.fn(), team: vi.fn() }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: h.locale, t: (k: keyof typeof messages.en) => messages[h.locale][k] ?? k }) }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: h.user, ready: true }) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a> }));
vi.mock('@tanstack/react-start', async orig => ({ ...(await orig<typeof import('@tanstack/react-start')>()), useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/next-touch/admin.functions', () => ({ getOwnerAccess: h.access, getAdministration: h.load, reviewAccount: h.review, revokeScope: h.revoke, createTeam: h.team }));
import { OwnerCenter, OwnerEntry } from '@/components/next-touch/owner-center';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OWNER = U(1), OWNER2 = U(2), PEND = 'aaaaaaaa-0000-4000-8000-000000000003', COACH = 'bbbbbbbb-0000-4000-8000-000000000004'; const TA = U(101), TB = U(102);
const LONG = 'קבוצת נערות ותיקה עם שם ארוך במיוחד לבדיקת גלישה במסך צר מאוד מאוד';
let db: Admin;
const fresh = (): Admin => ({ accounts: [{ user_id: OWNER, state: 'approved', created_at: '2027-01-01T00:00:00Z' }, { user_id: PEND, state: 'pending', created_at: '2027-01-02T00:00:00Z' }], teams: [{ id: TA, name: 'Team A' }, { id: TB, name: LONG }], memberships: [], roles: [{ id: 'r1', user_id: OWNER, role: 'owner' }], events: [] });
/** Mirrors the database function's refusals closely enough for the screen: scope needed to approve, team needed for a team role. */
function applyReview({ data }: { data: { userId: string; state: Admin['accounts'][number]['state']; role?: string; teamId?: string } }) {
  const acc = db.accounts.find(a => a.user_id === data.userId); if (!acc) throw new Error('Review denied');
  if (data.role === 'adult_player') db.roles.push({ id: `r${db.roles.length + 1}`, user_id: data.userId, role: 'adult_player' });
  else if (data.role) { if (!data.teamId) throw new Error('Review denied'); db.memberships.push({ id: `m${db.memberships.length + 1}`, user_id: data.userId, role: data.role, team_id: data.teamId }); }
  if (data.state === 'approved' && !db.roles.some(r => r.user_id === data.userId && r.role === 'adult_player') && !db.memberships.some(m => m.user_id === data.userId)) throw new Error('Review denied');
  acc.state = data.state; return Promise.resolve({ ok: true });
}
function applyRevoke({ data }: { data: { userId: string; role: string; teamId?: string } }) {
  db.memberships = db.memberships.filter(m => !(m.user_id === data.userId && m.role === data.role && m.team_id === data.teamId)); if (data.role === 'adult_player') db.roles = db.roles.filter(r => !(r.user_id === data.userId && r.role === 'adult_player'));
  const acc = db.accounts.find(a => a.user_id === data.userId); if (acc && acc.state === 'approved' && !db.memberships.some(m => m.user_id === data.userId) && !db.roles.some(r => r.user_id === data.userId && r.role === 'adult_player')) acc.state = 'pending';
  return Promise.resolve({ ok: true });
}
const mount = (ui: ReactNode) => { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); const view = render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>); return { client, ...view, again: (next: ReactNode) => view.rerender(<QueryClientProvider client={client}>{next}</QueryClientProvider>) }; };
const row = (ref: string) => screen.getByRole('article', { name: new RegExp(ref) });
const coachOf = (userId: string) => db.memberships.filter(m => m.user_id === userId && m.role === 'coach').map(m => m.team_id);

beforeEach(() => { db = fresh(); h.locale = 'en'; h.user = { id: OWNER }; for (const f of [h.access, h.load, h.review, h.revoke, h.team]) f.mockReset(); h.access.mockImplementation(async () => h.user?.id === OWNER); h.load.mockImplementation(async () => structuredClone(db)); h.review.mockImplementation(applyReview); h.revoke.mockImplementation(applyRevoke); h.team.mockResolvedValue({ ok: true }); vi.stubGlobal('fetch', vi.fn(() => { throw new Error('network blocked in tests'); })); });

describe('Owner center (mocked UI)', () => {
  it('a guest makes no request at all', async () => {
    h.user = null; mount(<><OwnerEntry /><OwnerCenter /></>);
    expect(screen.getByText(/only after signing in/)).toBeTruthy();
    await act(async () => {}); expect(h.access).not.toHaveBeenCalled(); expect(h.load).not.toHaveBeenCalled();
  });
  it('a signed-in coach or pending user is denied without any administration request and sees no entry under More', async () => {
    h.user = { id: COACH }; mount(<><OwnerEntry /><OwnerCenter /></>);
    expect(await screen.findByText(/only to an approved owner/)).toBeTruthy();
    expect(h.access).toHaveBeenCalled(); expect(h.load).not.toHaveBeenCalled();
    expect(screen.queryByText('Join requests, accounts and coach assignments', { exact: false })).toBeNull(); expect(screen.queryByRole('tab')).toBeNull();
  });
  it('an owner sees the entry with a pending count, references instead of names, and a warning when more than one owner exists', async () => {
    db.accounts.push({ user_id: OWNER2, state: 'approved', created_at: '2027-01-03T00:00:00Z' }); db.roles.push({ id: 'r2', user_id: OWNER2, role: 'owner' });
    mount(<><OwnerEntry /><OwnerCenter /></>);
    expect((await screen.findByTestId('owner-pending-count')).textContent).toMatch(/^1 pending/);
    expect(screen.getByRole('alert').textContent).toMatch(/^2 accounts carry the owner permission/);
    expect(screen.getByRole('tab', { name: /Requests/ }).textContent).toMatch(/\(1\)/);
    expect(row('AAAAAAAA')).toBeTruthy(); expect(screen.queryByRole('article', { name: /00000000/ })).toBeNull();
    expect(screen.getByText(/cannot see the name or email/)).toBeTruthy();
  });
  it('pending → approval (no coaching) → assign team A → team A only → revoke → access lost', async () => {
    mount(<OwnerCenter />);
    fireEvent.click(within(await waitFor(() => row('AAAAAAAA'))).getByRole('button', { name: 'Approve account' }));
    const panel = () => screen.getByRole('group', { name: 'Review before confirming' }); const confirm = () => within(panel()).getByRole('button', { name: 'Confirm' }) as HTMLButtonElement;
    expect(confirm().disabled).toBe(true); expect(screen.getByTestId('owner-why').textContent).toMatch(/refuses to approve an account with no access/);
    expect(within(panel()).queryByRole('option', { name: 'Coach' })).toBeNull();
    fireEvent.change(within(panel()).getByLabelText(/Initial access/), { target: { value: 'adult_player' } });
    expect(confirm().disabled).toBe(true); expect(screen.getByTestId('owner-why').textContent).toMatch(/Tick the box/);
    fireEvent.click(within(panel()).getByRole('checkbox'));
    expect(panel().textContent).toMatch(/Approval does not grant coaching/); expect(panel().textContent).toContain(PEND);
    await act(async () => { fireEvent.click(confirm()); });
    expect(h.review).toHaveBeenCalledTimes(1); expect(h.review.mock.calls[0]?.[0]).toEqual({ data: { userId: PEND, state: 'approved', role: 'adult_player' } });
    expect(db.accounts.find(a => a.user_id === PEND)?.state).toBe('approved'); expect(coachOf(PEND)).toEqual([]);
    expect(await screen.findByText('Saved.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Accounts' }));
    fireEvent.click(within(row('AAAAAAAA')).getByRole('button', { name: 'Assign as coach' }));
    expect(confirm().disabled).toBe(true); expect(screen.getByTestId('owner-why').textContent).toBe('Choose a team.');
    fireEvent.change(within(panel()).getByLabelText('Team'), { target: { value: TA } });
    expect(panel().textContent).toMatch(/Coach.*Team A.*coach of this team only/s);
    await act(async () => { fireEvent.click(confirm()); });
    expect(h.review.mock.calls[1]?.[0]).toEqual({ data: { userId: PEND, state: 'approved', role: 'coach', teamId: TA } }); expect(coachOf(PEND)).toEqual([TA]);
    fireEvent.click(screen.getByRole('tab', { name: 'Coaches by team' }));
    expect(within(screen.getByRole('region', { name: 'Team A' })).getByText('AAAAAAAA')).toBeTruthy(); expect(within(screen.getByRole('region', { name: LONG })).getByText('No coach assigned')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('region', { name: 'Team A' })).getByRole('button', { name: 'Remove' }));
    await act(async () => { fireEvent.click(confirm()); });
    expect(h.revoke).toHaveBeenCalledWith({ data: { userId: PEND, role: 'coach', teamId: TA } }); expect(coachOf(PEND)).toEqual([]);
    expect(within(await screen.findByRole('region', { name: 'Team A' })).getByText('No coach assigned')).toBeTruthy();
  });
  it('a failed write shows no success, keeps the panel, and a double tap sends one request', async () => {
    db.roles.push({ id: 'r5', user_id: PEND, role: 'adult_player' });
    let release: () => void = () => {}; h.review.mockImplementationOnce(() => new Promise((_, reject) => { release = () => reject(new Error('offline')); }));
    mount(<OwnerCenter />);
    fireEvent.click(within(await waitFor(() => row('AAAAAAAA'))).getByRole('button', { name: 'Reject' }));
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    fireEvent.click(confirm); fireEvent.click(confirm);
    expect(h.review).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Not saved. Nothing changed/); expect(screen.queryByText('Saved.')).toBeNull();
    expect(screen.getByRole('group', { name: 'Review before confirming' })).toBeTruthy(); expect(db.accounts.find(a => a.user_id === PEND)?.state).toBe('pending');
  });
  it('a state that changed underneath an open action is refused as stale', async () => {
    const { client } = mount(<OwnerCenter />);
    fireEvent.click(within(await waitFor(() => row('AAAAAAAA'))).getByRole('button', { name: 'Reject' }));
    db.accounts.find(a => a.user_id === PEND)!.state = 'rejected';
    await act(async () => { await client.invalidateQueries(); });
    fireEvent.click(screen.getByRole('tab', { name: 'Accounts' }));
    expect(screen.queryByRole('group', { name: 'Review before confirming' })).toBeNull(); expect(within(row('AAAAAAAA')).getByText('Request rejected')).toBeTruthy();
  });
  it('switching to another account shows none of the owner data and asks for none', async () => {
    const view = mount(<OwnerCenter />); await waitFor(() => row('AAAAAAAA')); const before = h.load.mock.calls.length;
    h.user = { id: COACH }; view.again(<OwnerCenter />);
    expect(await screen.findByText(/only to an approved owner/)).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull(); expect(screen.queryByText('AAAAAAAA')).toBeNull(); expect(h.load.mock.calls.length).toBe(before);
  });
  it('load failure offers a retry; search and filter narrow the list; long team names and all three languages render', async () => {
    h.load.mockRejectedValueOnce(new Error('down')); mount(<OwnerCenter />);
    fireEvent.click(within(await screen.findByRole('alert')).getByRole('button'));
    await waitFor(() => row('AAAAAAAA'));
    fireEvent.click(screen.getByRole('tab', { name: 'Accounts' }));
    fireEvent.change(screen.getByLabelText('Search by ID or team name'), { target: { value: 'zzzz' } }); expect(screen.getByText('No accounts match the search.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search by ID or team name'), { target: { value: 'aaaa' } }); expect(row('AAAAAAAA')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Filter by state'), { target: { value: 'suspended' } }); expect(screen.getByText('No accounts match the search.')).toBeTruthy();
    for (const l of ['he', 'ru'] as const) { h.locale = l; const v = mount(<OwnerCenter />); await v.findAllByText(messages[l].ocTitle);
      fireEvent.click(v.getAllByRole('tab', { name: messages[l].ocTabCoaches }).at(-1) as HTMLElement); expect(v.getAllByText(LONG).length).toBeGreaterThan(0); expect(v.getAllByText(messages[l].ocNoCoaches).length).toBeGreaterThan(0); v.unmount(); }
  });
});

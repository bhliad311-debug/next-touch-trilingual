import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { messages } from '@/lib/next-touch/locales';
import { authorizeDecision, type Admin, type DecisionInput, type RpcArgs, type ScopeRole } from '@/lib/next-touch/owner-model';

// MOCKED UI: the real Owner center with stubbed server actions and a synthetic in-memory backend that
// runs the real server check (authorizeDecision) and imitates the database function's effects.
// Network is blocked. No accounts. This is not database execution and not a signed-in browser.
const h = vi.hoisted(() => ({ locale: 'en' as 'he' | 'en' | 'ru', user: null as { id: string } | null, access: vi.fn(), load: vi.fn(), pending: vi.fn(), decide: vi.fn(), revoke: vi.fn(), team: vi.fn() }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: h.locale, t: (k: keyof typeof messages.en) => messages[h.locale][k] ?? k }) }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: h.user, ready: true }) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a> }));
vi.mock('@tanstack/react-start', async orig => ({ ...(await orig<typeof import('@tanstack/react-start')>()), useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/next-touch/admin.functions', () => ({ getOwnerAccess: h.access, getAdministration: h.load, getOwnerPending: h.pending, decideAccount: h.decide, revokeScope: h.revoke, createTeam: h.team }));
import { OwnerCenter, OwnerEntry } from '@/components/next-touch/owner-center';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OWNER = U(1), OWNER2 = U(2), PEND = 'aaaaaaaa-0000-4000-8000-000000000003', COACH = 'bbbbbbbb-0000-4000-8000-000000000004', SUSP = 'cccccccc-0000-4000-8000-000000000005', REJ = 'dddddddd-0000-4000-8000-000000000006'; const TA = U(101), TB = U(102);
const LONG = 'קבוצת נערות ותיקה עם שם ארוך במיוחד לבדיקת גלישה במסך צר מאוד מאוד';
let db: Admin;
const fresh = (): Admin => ({ accounts: [{ user_id: OWNER, state: 'approved', created_at: '2027-01-01T00:00:00Z' }, { user_id: PEND, state: 'pending', created_at: '2027-01-02T00:00:00Z' }, { user_id: COACH, state: 'approved', created_at: '2027-01-03T00:00:00Z' }, { user_id: SUSP, state: 'suspended', created_at: '2027-01-04T00:00:00Z' }, { user_id: REJ, state: 'rejected', created_at: '2027-01-05T00:00:00Z' }], teams: [{ id: TA, name: 'Team A' }, { id: TB, name: LONG }], memberships: [{ id: 'm1', user_id: COACH, role: 'coach', team_id: TA }, { id: 'm2', user_id: SUSP, role: 'coach', team_id: TB }], roles: [{ id: 'r1', user_id: OWNER, role: 'owner' }, { id: 'r2', user_id: REJ, role: 'adult_player' }], events: [], roster: [[PEND,'Alex Example'],[COACH,'Chris Example'],[SUSP,'Sam Example'],[REJ,'Dana Example']].map(([user_id,name],i)=>({id:U(300+i),user_id,name,team_id:TA,active:true})) });
const scopes = (id: string) => [...db.memberships.filter(m => m.user_id === id).map(m => ({ role: m.role as ScopeRole, teamId: m.team_id as string | null })), ...(db.roles.some(r => r.user_id === id && r.role === 'adult_player') ? [{ role: 'adult_player' as const, teamId: null }] : [])];
function rpc(a: RpcArgs) { const acc = db.accounts.find(x => x.user_id === a._user_id)!; if (a._role === 'adult_player') db.roles.push({ id: `r${db.roles.length + 9}`, user_id: a._user_id, role: 'adult_player' }); else if (a._role) db.memberships.push({ id: `m${db.memberships.length + 9}`, user_id: a._user_id, role: a._role, team_id: a._team_id as string }); acc.state = a._state; }
async function serverDecide({ data }: { data: DecisionInput }) { const acc = db.accounts.find(x => x.user_id === data.userId); const d = authorizeDecision(acc ? { state: acc.state, owner: db.roles.some(r => r.user_id === data.userId && r.role === 'owner'), scopes: scopes(data.userId) } : null, data); if (!d.ok) return { ok: false as const, reason: d.reason }; rpc(d.rpc); return { ok: true as const }; }
async function serverRevoke({ data }: { data: { userId: string; role: string; teamId?: string } }) { db.memberships = db.memberships.filter(m => !(m.user_id === data.userId && m.role === data.role && m.team_id === data.teamId)); if (data.role === 'adult_player') db.roles = db.roles.filter(r => !(r.user_id === data.userId && r.role === 'adult_player')); const acc = db.accounts.find(a => a.user_id === data.userId); if (acc && acc.state === 'approved' && !scopes(data.userId).length) acc.state = 'pending'; return { ok: true }; }
const mount = (ui: ReactNode) => { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); const view = render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>); return { client, ...view, again: (next: ReactNode) => view.rerender(<QueryClientProvider client={client}>{next}</QueryClientProvider>) }; };
const row = (ref: string) => screen.getByRole('article', { name: new RegExp(ref) });
const panel = () => screen.getByRole('group', { name: messages[h.locale].ocConfirmTitle });
const confirm = () => within(panel()).getByRole('button', { name: messages[h.locale].ocConfirm }) as HTMLButtonElement;
const tick = (name: string) => fireEvent.click(within(panel()).getByRole('checkbox', { name }));
const why = () => screen.getByTestId('owner-why').textContent;
const coachOf = (id: string) => db.memberships.filter(m => m.user_id === id && m.role === 'coach').map(m => m.team_id);
const state = (id: string) => db.accounts.find(a => a.user_id === id)?.state;
const openAccounts = async () => { fireEvent.click(await screen.findByRole('tab', { name: messages[h.locale].ocTabAccounts })); await waitFor(() => row('Alex Example')); };

beforeEach(() => { db = fresh(); h.locale = 'en'; h.user = { id: OWNER }; for (const f of [h.access, h.load, h.pending, h.decide, h.revoke, h.team]) f.mockReset(); h.access.mockImplementation(async () => h.user?.id === OWNER); h.load.mockImplementation(async () => structuredClone(db)); h.pending.mockImplementation(async () => (h.user?.id === OWNER ? { owner: true, pending: db.accounts.filter(a => a.state === 'pending').length } : { owner: false })); h.decide.mockImplementation(serverDecide); h.revoke.mockImplementation(serverRevoke); h.team.mockResolvedValue({ ok: true }); vi.stubGlobal('fetch', vi.fn(() => { throw new Error('network blocked in tests'); })); });

describe('Owner center (mocked UI, network blocked)', () => {
  it('a guest makes no request at all', async () => {
    h.user = null; mount(<><OwnerEntry /><OwnerCenter /></>);
    expect(screen.getByText(/only after signing in/)).toBeTruthy();
    await act(async () => {}); for (const f of [h.access, h.load, h.pending]) expect(f).not.toHaveBeenCalled();
  });
  it('a signed-in coach is denied with no administration request and no entry under More', async () => {
    h.user = { id: COACH }; mount(<><OwnerEntry /><OwnerCenter /></>);
    expect(await screen.findByText(/only to an approved owner/)).toBeTruthy();
    expect(h.load).not.toHaveBeenCalled(); expect(screen.queryByText(/Join requests/)).toBeNull(); expect(screen.queryByRole('tab')).toBeNull();
  });
  it('the More entry shows the pending count from one small request and never loads the directory or history', async () => {
    mount(<OwnerEntry />);
    expect((await screen.findByTestId('owner-pending-count')).textContent).toMatch(/^1 pending/);
    expect(h.pending).toHaveBeenCalledTimes(1); expect(h.load).not.toHaveBeenCalled(); expect(h.access).not.toHaveBeenCalled();
  });
  it('the More entry still appears without a count when the count is unavailable', async () => {
    h.pending.mockResolvedValue({ owner: true, pending: null }); mount(<OwnerEntry />);
    expect(await screen.findByText('Owner center')).toBeTruthy(); expect(screen.queryByTestId('owner-pending-count')).toBeNull();
  });
  it('an owner sees linked names instead of raw IDs, state counts without owners, and a warning when more than one owner exists', async () => {
    db.accounts.push({ user_id: OWNER2, state: 'approved', created_at: '2027-01-06T00:00:00Z' }); db.roles.push({ id: 'r3', user_id: OWNER2, role: 'owner' });
    mount(<OwnerCenter />); await openAccounts();
    expect(screen.getByRole('alert').textContent).toMatch(/^2 accounts carry the owner permission/);
    expect(screen.getByTestId('owner-counts').textContent).toBe('Awaiting approval: 1 · Approved: 1 · Request rejected: 1 · Account suspended: 1');
    expect(screen.queryByRole('article', { name: /00000000/ })).toBeNull(); expect(screen.getAllByRole('article')).toHaveLength(4); expect(row('Alex Example')).toBeTruthy(); expect(screen.queryByText(PEND)).toBeNull();
  });
  it('ordinary approval: names what becomes active, states that no coaching does, and sends exactly that', async () => {
    mount(<OwnerCenter />); await openAccounts();
    fireEvent.click(within(await waitFor(() => row('Alex Example'))).getByRole('button', { name: 'Approve account' }));
    expect(confirm().disabled).toBe(true); expect(why()).toMatch(/refuses to approve an account with no access/);
    expect(within(panel()).queryByRole('option', { name: 'Coach' })).toBeNull();
    fireEvent.change(within(panel()).getByLabelText(/Initial access/), { target: { value: 'trainee' } }); expect(why()).toBe('Choose a team.');
    fireEvent.change(within(panel()).getByLabelText('Team'), { target: { value: TA } });
    expect(screen.getByTestId('owner-effect').textContent).toBe('What becomes active when you confirmTrainee · Team ANo coaching access becomes active.This decision approves the account.');
    expect(confirm().disabled).toBe(true); expect(why()).toMatch(/Tick the box/);
    tick(messages.en.ocIdentity);
    await act(async () => { fireEvent.click(confirm()); });
    expect(h.decide.mock.calls[0]?.[0]).toEqual({ data: { kind: 'approve', userId: PEND, expectedState: 'pending', expectedScopes: [], grant: { role: 'trainee', teamId: TA }, acknowledgedCoachTeamIds: [], identityConfirmed: true } });
    expect(state(PEND)).toBe('approved'); expect(coachOf(PEND)).toEqual([]); expect(await screen.findByText('Saved.')).toBeTruthy();
  });
  it.each(['he', 'ru', 'en'] as const)('pre-existing coaching is shown by team and must be confirmed team by team before approval (%s wording)', async l => {
    h.locale = l; const m = messages[l];
    db.memberships.push({ id: 'm7', user_id: PEND, role: 'coach', team_id: TA }, { id: 'm8', user_id: PEND, role: 'coach', team_id: TB });
    mount(<OwnerCenter />); await openAccounts();
    fireEvent.click(within(await waitFor(() => row('Alex Example'))).getByRole('button', { name: m.ocApprove }));
    const effect = screen.getByTestId('owner-effect').textContent ?? '';
    expect(effect).toContain(`${m.coach} · Team A — ${m.ocCoachExisting}`); expect(effect).toContain(`${m.coach} · ${LONG} — ${m.ocCoachExisting}`);
    expect(effect).not.toContain(m.ocNoCoaching); expect(effect).toContain(m.ocSumApprove);
    tick(m.ocIdentity); expect(confirm().disabled).toBe(true); expect(why()).toBe(m.ocWhy_confirmCoaching);
    tick(m.ocAckCoach.replace('{team}', 'Team A')); expect(confirm().disabled).toBe(true);
    tick(m.ocAckCoach.replace('{team}', LONG)); expect(confirm().disabled).toBe(false);
    await act(async () => { fireEvent.click(confirm()); });
    expect(h.decide.mock.calls[0]?.[0].data).toMatchObject({ kind: 'approve', grant: null, expectedScopes: [`coach:${TA}`, `coach:${TB}`], acknowledgedCoachTeamIds: [TA, TB] });
    expect(state(PEND)).toBe('approved'); expect(await screen.findByText(m.ocSaved)).toBeTruthy();
  });
  it.each(['he', 'ru', 'en'] as const)('coach-only onboarding approves the account and one named team in a single confirmed decision, with no other role (%s wording)', async l => {
    h.locale = l; const m = messages[l];
    mount(<OwnerCenter />); await openAccounts();
    fireEvent.click(within(await waitFor(() => row('Alex Example'))).getByRole('button', { name: m.ocApproveCoach }));
    expect(why()).toBe(m.ocWhy_teamRequired);
    fireEvent.change(within(panel()).getByLabelText(m.ocTeam), { target: { value: TA } });
    const effect = screen.getByTestId('owner-effect').textContent ?? '';
    expect(effect).toContain(`${m.coach} · Team A — ${m.ocCoachNew}`); expect(effect).toContain(m.ocSumApproveCoach.replace('{team}', 'Team A')); expect(effect).not.toContain(m.ocNoCoaching);
    tick(m.ocAckCoach.replace('{team}', 'Team A')); expect(why()).toBe(m.ocWhy_confirmIdentity); tick(m.ocIdentity);
    await act(async () => { fireEvent.click(confirm()); });
    expect(h.decide.mock.calls[0]?.[0]).toEqual({ data: { kind: 'approveCoach', userId: PEND, expectedState: 'pending', expectedScopes: [], teamId: TA, acknowledgedCoachTeamIds: [TA], identityConfirmed: true } });
    expect(state(PEND)).toBe('approved'); expect(coachOf(PEND)).toEqual([TA]); expect(db.roles.some(r => r.user_id === PEND)).toBe(false);
    fireEvent.click(screen.getByRole('tab', { name: m.ocTabCoaches }));
    expect(within(screen.getByRole('region', { name: 'Team A' })).getByText('Alex Example')).toBeTruthy(); expect(within(screen.getByRole('region', { name: LONG })).queryByText('Alex Example')).toBeNull();
  });
  it('reactivating a suspended coach names the team and needs it confirmed; a rejected account without coaching says so', async () => {
    mount(<OwnerCenter />); await openAccounts();
    fireEvent.click(within(row('Sam Example')).getByRole('button', { name: 'Approve account' }));
    expect(screen.getByTestId('owner-effect').textContent).toBe(`What becomes active when you confirmCoach · ${LONG} — coaching already assigned to this accountThis decision reactivates the account.`);
    tick(messages.en.ocIdentity); expect(confirm().disabled).toBe(true); tick(`I confirm coaching access to team: ${LONG}`);
    await act(async () => { fireEvent.click(confirm()); });
    expect(state(SUSP)).toBe('approved'); expect(h.decide.mock.calls[0]?.[0].data).toMatchObject({ expectedState: 'suspended', acknowledgedCoachTeamIds: [TB] });
    fireEvent.click(within(row('Dana Example')).getByRole('button', { name: 'Approve account' }));
    expect(screen.getByTestId('owner-effect').textContent).toBe('What becomes active when you confirmAdult player · privateNo coaching access becomes active.This decision reactivates the account.');
  });
  it('no generic coach grant: absent for pending, suspended and rejected accounts, disabled with the reason for approved ones', async () => {
    mount(<OwnerCenter />); await openAccounts();
    for (const ref of ['Alex Example', 'Sam Example', 'Dana Example']) expect(within(row(ref)).queryByRole('button', { name: 'Add a coach team' })).toBeNull();
    const add = within(row('Chris Example')).getByRole('button', { name: 'Add a coach team' }) as HTMLButtonElement;
    expect(add.disabled).toBe(true); expect(add.title).toBe(messages.en.ocWhy_grantDisabled); fireEvent.click(add); expect(screen.queryByRole('group', { name: 'Review before confirming' })).toBeNull();
    for (const ref of ['Chris Example', 'Sam Example', 'Dana Example']) expect(within(row(ref)).queryByRole('button', { name: 'Approve as coach of a team' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Coaches by team' })); expect(screen.getByText(messages.en.ocGrantDisabled)).toBeTruthy();
    expect(h.decide).not.toHaveBeenCalled();
  });
  it('a concurrent change is refused at write time: an unseen coach team is not activated and a suspension is not undone', async () => {
    mount(<OwnerCenter />); await openAccounts();
    fireEvent.click(within(await waitFor(() => row('Alex Example'))).getByRole('button', { name: 'Approve account' }));
    fireEvent.change(within(panel()).getByLabelText(/Initial access/), { target: { value: 'adult_player' } }); tick(messages.en.ocIdentity);
    db.memberships.push({ id: 'm9', user_id: PEND, role: 'coach', team_id: TB }); // another decision lands after this screen was loaded
    await act(async () => { fireEvent.click(confirm()); });
    expect((await screen.findByRole('alert')).textContent).toBe(messages.en.ocStaleServer); expect(screen.queryByText('Saved.')).toBeNull();
    expect(state(PEND)).toBe('pending'); expect(db.roles.some(r => r.user_id === PEND)).toBe(false);
    fireEvent.click(screen.getByRole('tab', { name: 'Accounts' }));
    fireEvent.click(within(row('Dana Example')).getByRole('button', { name: 'Approve account' })); tick(messages.en.ocIdentity);
    db.accounts.find(a => a.user_id === REJ)!.state = 'suspended'; // suspended elsewhere meanwhile
    await act(async () => { fireEvent.click(confirm()); });
    expect((await screen.findByRole('alert')).textContent).toBe(messages.en.ocStaleServer); expect(state(REJ)).toBe('suspended');
    expect(within(row('Dana Example')).getByText('Account suspended')).toBeTruthy();
  });
  it('revocation removes one named team; removing the last access is announced and returns the account to pending', async () => {
    mount(<OwnerCenter />); await openAccounts();
    fireEvent.click(within(row('Chris Example')).getByRole('button', { name: 'Remove' }));
    expect(panel().textContent).toMatch(/Coach · Team A.*The assignment will be removed\. This is the last access: the account returns to pending\./s);
    await act(async () => { fireEvent.click(confirm()); });
    expect(h.revoke).toHaveBeenCalledWith({ data: { userId: COACH, role: 'coach', teamId: TA } }); expect(coachOf(COACH)).toEqual([]); expect(state(COACH)).toBe('pending');
  });
  it('a failed write shows no success, keeps the panel, and a double tap sends one request', async () => {
    let release: () => void = () => {}; h.decide.mockImplementationOnce(() => new Promise((_, reject) => { release = () => reject(new Error('offline')); }));
    mount(<OwnerCenter />); await openAccounts();
    fireEvent.click(within(await waitFor(() => row('Alex Example'))).getByRole('button', { name: 'Reject' }));
    fireEvent.click(confirm()); fireEvent.click(confirm());
    expect(h.decide).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Not saved. Nothing changed/); expect(screen.queryByText('Saved.')).toBeNull();
    expect(panel()).toBeTruthy(); expect(state(PEND)).toBe('pending');
  });
  it('switching to another account shows none of the owner data and asks for none', async () => {
    const view = mount(<><OwnerEntry /><OwnerCenter /></>); await openAccounts(); const before = h.load.mock.calls.length;
    h.user = { id: COACH }; view.again(<><OwnerEntry /><OwnerCenter /></>);
    expect(await screen.findByText(/only to an approved owner/)).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull(); expect(screen.queryByText('Alex Example')).toBeNull(); expect(screen.queryByTestId('owner-pending-count')).toBeNull(); expect(h.load.mock.calls.length).toBe(before);
  });
  it('load failure offers a retry; search and filter narrow the list', async () => {
    h.load.mockRejectedValueOnce(new Error('down')); mount(<OwnerCenter />);
    fireEvent.click(within(await screen.findByRole('alert')).getByRole('button')); await openAccounts();
    fireEvent.change(screen.getByLabelText('Full name, team or ID'), { target: { value: 'zzzz' } }); expect(screen.getByText('No accounts match the search.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Full name, team or ID'), { target: { value: 'alex example' } }); expect(screen.getAllByRole('article')).toHaveLength(1); expect(row('Alex Example')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Full name, team or ID'), { target: { value: 'team a' } }); expect(screen.getAllByRole('article')).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Full name, team or ID'), { target: { value: '' } }); fireEvent.change(screen.getByLabelText('Filter by state'), { target: { value: 'suspended' } }); expect(row('Sam Example')).toBeTruthy(); expect(screen.getAllByRole('article')).toHaveLength(1);
  });
});

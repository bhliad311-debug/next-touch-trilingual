import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { messages } from '@/lib/next-touch/locales';
import type { Admin } from '@/lib/next-touch/owner-model';
import type { Invitation } from '@/lib/next-touch/invite-model';

// MOCKED UI: the real entry gate, invitation screen and Owner center tab with stubbed server functions and a stubbed
// account-state read. No network, no accounts, no database. The "enabled" backend state exists only inside this file.
const h = vi.hoisted(() => ({ locale: 'he' as 'he' | 'en' | 'ru', ready: true, user: null as { id: string } | null, state: 'pending' as string | null, signOut: vi.fn(), claim: vi.fn(), mine: vi.fn(), list: vi.fn(), issue: vi.fn(), revoke: vi.fn(), decide: vi.fn() }));
vi.mock('@/lib/next-touch/invite-readiness', () => ({ get INVITES_BACKEND_READY() { return h.ready; } }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: h.locale, t: (k: keyof typeof messages.en) => messages[h.locale][k] ?? k }) }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: h.user, ready: true, signOut: h.signOut }) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a> }));
vi.mock('@tanstack/react-start', async orig => ({ ...(await orig<typeof import('@tanstack/react-start')>()), useServerFn: (fn: unknown) => fn }));
vi.mock('@/components/next-touch/practice-preview', () => ({ PracticePreview: () => <div data-testid="demo" /> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => { const chain: Record<string, unknown> = {}; for (const m of ['select', 'eq', 'abortSignal']) chain[m] = () => chain; chain['single'] = () => Promise.resolve(h.state === null ? { data: null, error: { message: 'offline' } } : { data: { state: h.state }, error: null }); return chain; } } }));
vi.mock('@/lib/next-touch/invite.functions', () => ({ claimInvitation: h.claim, getMyInvitation: h.mine, getInvitations: h.list, issueInvitation: h.issue, revokeInvitation: h.revoke, decideInvitation: h.decide }));
import { EntryGate } from '@/components/next-touch/entry-gate';
import { InviteEntry, inviteCopy } from '@/components/next-touch/invite-entry';
import { OwnerInvites } from '@/components/next-touch/owner-invites';

const c = inviteCopy.he; const CODE = 'ABCD-EFGH-JKMN'; const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const mount = (ui: ReactNode) => { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); const wrap = (n: ReactNode) => <QueryClientProvider client={client}>{n}</QueryClientProvider>; const view = render(wrap(ui)); return { ...view, again: (n: ReactNode) => view.rerender(wrap(n)) }; };
const gate = (path = '/') => <EntryGate path={path} language={null} outlet={<div data-testid="public-page" />}><div data-testid="protected">roster</div></EntryGate>;
const open = async () => fireEvent.click(await screen.findByRole('button', { name: c.open }));
const input = () => screen.getByLabelText(c.label) as HTMLInputElement;
beforeEach(() => { h.locale = 'he'; h.ready = true; h.user = null; h.state = 'pending'; for (const f of [h.claim, h.mine, h.list, h.issue, h.revoke, h.decide, h.signOut]) f.mockReset(); h.mine.mockResolvedValue({ status: 'none' }); window.history.replaceState(null, '', '/'); localStorage.clear(); sessionStorage.clear(); });

describe('invitation screen (mocked UI)', () => {
  it('a guest on a deep link sees the preview and, behind the code button, only how to reach the owner: no input, nothing sent', async () => {
    mount(gate('/owner')); await open();
    expect(screen.getByText(c.contact)).toBeTruthy(); expect(screen.queryByRole('textbox')).toBeNull(); expect(screen.queryByTestId('protected')).toBeNull(); expect(h.claim).not.toHaveBeenCalled(); expect(h.mine).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: c.back })); expect(await screen.findByRole('button', { name: c.open })).toBeTruthy(); expect(screen.getByRole('link', { name: 'כבר יש לי חשבון' }).getAttribute('href')).toBe('/auth');
  });
  it('with the backend not installed, a pending account gets an explanation instead of an input', async () => {
    h.ready = false; h.user = { id: U(2) }; mount(gate()); await open();
    expect(screen.getByText(c.notReady)).toBeTruthy(); expect(screen.queryByRole('textbox')).toBeNull(); expect(h.mine).not.toHaveBeenCalled(); expect(screen.queryByTestId('protected')).toBeNull();
  });
  it('a pending account submits a valid code once on a double tap, is told approval is separate, and stays outside the app', async () => {
    h.user = { id: U(2) }; let done: (v: unknown) => void = () => {}; h.claim.mockReturnValue(new Promise(r => { done = r; })); mount(gate('/auth')); await open();
    expect(screen.getByText(c.explain)).toBeTruthy(); expect(input().getAttribute('dir')).toBe('ltr');
    fireEvent.change(input(), { target: { value: 'abcd efgh jkmn' } }); expect(input().value).toBe(CODE);
    const send = screen.getByRole('button', { name: c.submit }); fireEvent.click(send); fireEvent.click(send); fireEvent.submit(input().closest('form') as HTMLFormElement);
    expect(h.claim).toHaveBeenCalledTimes(1); expect(h.claim).toHaveBeenCalledWith({ data: { code: CODE } });
    await act(async () => { done({ ok: true }); });
    expect((await screen.findByRole('status')).textContent).toBe(c.received); expect(screen.queryByRole('textbox')).toBeNull(); expect(screen.queryByTestId('protected')).toBeNull(); expect(screen.queryByTestId('public-page')).toBeNull();
    expect(window.location.href).not.toContain('ABCD'); expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('ABCD');
  });
  it('a wrong, expired, revoked or used code gets one generic message and keeps the typed code for correction', async () => {
    h.user = { id: U(2) }; h.claim.mockResolvedValue({ ok: false, reason: 'invalid' }); mount(gate()); await open();
    fireEvent.change(input(), { target: { value: CODE } }); fireEvent.click(screen.getByRole('button', { name: c.submit }));
    expect((await screen.findByRole('alert')).textContent).toBe(c.invalid); expect(input().value).toBe(CODE); expect(c.invalid).toMatch(/שגוי.*פג תוקפו.*שימוש/);
    h.claim.mockResolvedValue({ ok: false, reason: 'tooMany' }); fireEvent.click(screen.getByRole('button', { name: c.submit })); await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(c.tooMany));
    h.claim.mockRejectedValue(new Error('network')); fireEvent.click(screen.getByRole('button', { name: c.submit })); await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(c.failed));
  });
  it('an incomplete code cannot be sent, and paste fills the input from the clipboard', async () => {
    const readText = vi.fn().mockResolvedValue(' abcd-efgh-jkmn\n'); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText } });
    render(<InviteEntry mode="form" onBack={() => {}} onReceived={() => {}} />);
    fireEvent.change(input(), { target: { value: 'ABCD-EF' } }); expect((screen.getByRole('button', { name: c.submit }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: c.paste })); await waitFor(() => expect(input().value).toBe(CODE)); expect((screen.getByRole('button', { name: c.submit }) as HTMLButtonElement).disabled).toBe(false);
    readText.mockRejectedValue(new Error('denied')); fireEvent.click(screen.getByRole('button', { name: c.paste })); expect(await screen.findByText(c.pasteFailed)).toBeTruthy(); expect(h.claim).not.toHaveBeenCalled();
  });
  it('a waiting request is shown instead of the code button; suspended and rejected accounts are never offered the screen', async () => {
    h.user = { id: U(2) }; h.mine.mockResolvedValue({ status: 'waiting' }); const view = mount(gate());
    expect(await screen.findByText(c.waiting)).toBeTruthy(); expect(screen.queryByRole('button', { name: c.open })).toBeNull(); view.unmount();
    for (const state of ['suspended', 'rejected']) { h.state = state; h.user = { id: U(3) }; const v = mount(gate('/owner')); expect(await screen.findByText('הגישה לחשבון חסומה')).toBeTruthy(); expect(screen.queryByRole('button', { name: c.open })).toBeNull(); expect(screen.queryByTestId('protected')).toBeNull(); expect(screen.queryByTestId('demo')).toBeNull(); v.unmount(); }
  });
  it('an unknown account state or a failed check shows a retry and neither the code screen nor protected content', async () => {
    for (const state of [null, 'something-new']) { h.state = state; h.user = { id: U(2) }; const v = mount(gate('/team')); expect(await screen.findByRole('button', { name: state === null ? messages.he.retry : 'בדיקת מצב הבקשה' })).toBeTruthy(); expect(screen.queryByRole('button', { name: c.open })).toBeNull(); expect(screen.queryByTestId('protected')).toBeNull(); v.unmount(); }
  });
  it('switching accounts or signing out closes the screen and drops the typed code', async () => {
    h.user = { id: U(2) }; const view = mount(gate()); await open(); fireEvent.change(input(), { target: { value: CODE } });
    h.user = { id: U(3) }; view.again(gate()); expect(await screen.findByRole('button', { name: c.open })).toBeTruthy(); expect(screen.queryByRole('textbox')).toBeNull(); expect(document.body.textContent).not.toContain('ABCD');
    await open(); expect(input().value).toBe('');
    h.user = null; view.again(gate()); expect(await screen.findByRole('link', { name: 'כבר יש לי חשבון' })).toBeTruthy(); expect(screen.queryByRole('textbox')).toBeNull(); expect(h.claim).not.toHaveBeenCalled();
  });
  it('an approved account sees the app and no invitation screen; the three languages carry the same keys', async () => {
    h.state = 'approved'; h.user = { id: U(4) }; mount(gate('/owner')); expect(await screen.findByTestId('protected')).toBeTruthy(); expect(screen.queryByRole('button', { name: c.open })).toBeNull();
    expect(Object.keys(inviteCopy.en)).toEqual(Object.keys(inviteCopy.he)); expect(Object.keys(inviteCopy.ru)).toEqual(Object.keys(inviteCopy.he));
  });
});

describe('Owner center invitations (mocked UI)', () => {
  const OWNER = U(1), KID = 'aaaaaaaa-0000-4000-8000-000000000002', TA = U(101);
  const data: Admin = { accounts: [{ user_id: OWNER, state: 'approved', created_at: '' }, { user_id: KID, state: 'pending', created_at: '' }], teams: [{ id: TA, name: 'קבוצת הדגמה' }], memberships: [], roles: [{ id: 'r', user_id: OWNER, role: 'owner' }], events: [] };
  const row = (over: Partial<Invitation> = {}): Invitation => ({ id: U(900), team_id: TA, role: 'trainee', ref: 'ABC234', expires_at: '2027-01-12T12:00:00Z', created_at: '2027-01-10T10:00:00Z', revoked_at: null, claimed_by: null, claimed_at: null, resolved_at: null, resolution: null, ...over });
  const listed = (invitations: Invitation[]) => ({ ready: true as const, invitations, serverNow: '2027-01-10T12:00:00Z' });
  beforeEach(() => { h.user = { id: OWNER }; });
  it('while the backend is not installed the form is read-only and nothing is requested', async () => {
    h.list.mockResolvedValue({ ready: false }); mount(<OwnerInvites data={data} />);
    expect(await screen.findByTestId('invites-not-ready')).toBeTruthy(); for (const el of screen.getAllByRole('combobox')) expect((el as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'יצירת קוד' }) as HTMLButtonElement).disabled).toBe(true); fireEvent.submit(screen.getByRole('form', { name: 'יצירת קוד' })); expect(h.issue).not.toHaveBeenCalled();
  });
  it('issues one code for one team and role with 48 hours suggested, shows it once left-to-right, copies it, and forgets it on close', async () => {
    h.list.mockResolvedValue(listed([])); h.issue.mockResolvedValue({ ok: true, id: U(900), ref: 'ABC234', code: CODE, expiresAt: '2027-01-12T12:00:00Z' }); const writeText = vi.fn().mockResolvedValue(undefined); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    mount(<OwnerInvites data={data} />); const [team, role, expiry] = await screen.findAllByRole('combobox') as HTMLSelectElement[];
    expect([...(role as HTMLSelectElement).options].map(o => o.value)).toEqual(['trainee', 'parent']); expect((expiry as HTMLSelectElement).value).toBe('48'); expect([...(expiry as HTMLSelectElement).options].map(o => o.value)).toEqual(['24', '48', '72', '168']);
    const create = screen.getByRole('button', { name: 'יצירת קוד' }) as HTMLButtonElement; expect(create.disabled).toBe(true);
    fireEvent.change(team as HTMLSelectElement, { target: { value: TA } }); fireEvent.click(create); fireEvent.click(create);
    const panel = await screen.findByTestId('issued-code'); expect(h.issue).toHaveBeenCalledTimes(1); expect(h.issue).toHaveBeenCalledWith({ data: { teamId: TA, role: 'trainee', hours: 48 } });
    const shown = within(panel).getByTestId('code'); expect(shown.textContent).toBe(CODE); expect(shown.getAttribute('dir')).toBe('ltr'); expect(panel.textContent).toContain('פעם אחת בלבד');
    fireEvent.click(within(panel).getByRole('button', { name: 'העתקת הקוד' })); await waitFor(() => expect(writeText).toHaveBeenCalledWith(CODE)); expect(await within(panel).findByText('הועתק')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'סגירה' })); expect(screen.queryByTestId('issued-code')).toBeNull(); expect(document.body.textContent).not.toContain(CODE);
    expect(window.location.href).not.toContain('ABCD'); expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('ABCD');
  });
  it('lists every status by safe reference only and revokes after a confirmation', async () => {
    const rows = [row({ id: U(1), ref: 'AAAAAA' }), row({ id: U(2), ref: 'BBBBBB', expires_at: '2027-01-10T11:00:00Z' }), row({ id: U(3), ref: 'CCCCCC', revoked_at: 'x' }), row({ id: U(4), ref: 'DDDDDD', claimed_by: KID, claimed_at: '2027-01-10T11:00:00Z' }), row({ id: U(5), ref: 'EEEEEE', claimed_by: KID, claimed_at: 'x', resolved_at: 'y', resolution: 'declined' })];
    h.list.mockResolvedValue(listed(rows)); h.revoke.mockResolvedValue({ ok: true }); mount(<OwnerInvites data={data} />);
    const all = await screen.findByRole('region', { name: 'כל ההזמנות' }); expect([...all.querySelectorAll('[data-status]')].map(e => e.getAttribute('data-status'))).toEqual(['issued', 'expired', 'revoked', 'claimed', 'resolved']);
    expect(all.textContent).toContain('נדחתה'); expect(all.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/); expect(within(all).getAllByRole('button', { name: 'ביטול ההזמנה' })).toHaveLength(3);
    fireEvent.click(within(all).getAllByRole('button', { name: 'ביטול ההזמנה' })[0] as HTMLElement); expect(h.revoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'כן, לבטל' })); await waitFor(() => expect(h.revoke).toHaveBeenCalledWith({ data: { invitationId: U(1) } })); expect(h.revoke).toHaveBeenCalledTimes(1);
  });
  it('a request names the exact invitation, account reference, team and role; approval stays locked and declining needs the identity tick', async () => {
    const req = row({ id: U(4), ref: 'DDDDDD', role: 'parent', claimed_by: KID, claimed_at: '2027-01-10T11:00:00Z' }); h.list.mockResolvedValue(listed([req])); h.decide.mockResolvedValue({ ok: true }); mount(<OwnerInvites data={data} />);
    const card = await screen.findByRole('article', { name: /DDDDDD/ }); expect(card.textContent).toContain('AAAAAAAA'); expect(card.textContent).toContain('קבוצת הדגמה'); expect(card.textContent).toContain(messages.he.parent); expect(card.textContent).not.toContain(KID);
    expect(within(card).getByTestId('approval-locked')).toBeTruthy(); expect(card.textContent).toContain('לא מקשר אותו לילד');
    const approve = within(card).getByRole('button', { name: 'אישור הבקשה' }) as HTMLButtonElement; const decline = within(card).getByRole('button', { name: 'דחיית הבקשה' }) as HTMLButtonElement; expect(approve.disabled).toBe(true); expect(decline.disabled).toBe(true);
    fireEvent.click(within(card).getByRole('checkbox')); expect(approve.disabled).toBe(true); expect(decline.disabled).toBe(false); fireEvent.click(approve);
    fireEvent.click(decline); fireEvent.click(decline); await waitFor(() => expect(h.decide).toHaveBeenCalledTimes(1));
    expect(h.decide).toHaveBeenCalledWith({ data: { invitationId: U(4), decision: 'decline', expectedUser: KID, expectedTeam: TA, expectedRole: 'parent', expectedScopes: [], identityConfirmed: true } });
  });
  it('a refusal from the server is reported as stale and never as saved', async () => {
    h.list.mockResolvedValue(listed([row({ id: U(4), ref: 'DDDDDD', claimed_by: KID, claimed_at: 'x' })])); h.decide.mockResolvedValue({ ok: false, reason: 'stale' }); mount(<OwnerInvites data={data} />);
    const card = await screen.findByRole('article', { name: /DDDDDD/ }); fireEvent.click(within(card).getByRole('checkbox')); fireEvent.click(within(card).getByRole('button', { name: 'דחיית הבקשה' }));
    expect((await screen.findByRole('alert')).textContent).toContain('המצב השתנה'); expect(screen.queryByText('נשמר.')).toBeNull();
  });
});

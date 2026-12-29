vi.mock('@/lib/next-touch/legal-status', () => ({ LEGAL_STATUS: {wordingApproved:false,operatorDetailsSet:false,receiptStorageProven:false,signupEnforcedByProvider:true,ownerVerified:true} }));
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { pastedCode, privateInviteText } from '@/lib/next-touch/invite-handoff';
import { messages } from '@/lib/next-touch/locales';
import type { Admin } from '@/lib/next-touch/owner-model';
import type { Invitation } from '@/lib/next-touch/invite-model';

// MOCKED UI: the real entry gate, invitation screen and Owner center tab with stubbed server functions and a stubbed
// account-state read. No network, no accounts, no database. The "enabled" backend state exists only inside this file.
const h = vi.hoisted(() => ({ locale: 'he' as 'he' | 'en' | 'ru', ready: true, user: null as { id: string } | null, state: 'pending' as string | null, signOut: vi.fn(), claim: vi.fn(), mine: vi.fn(), accept: vi.fn(), list: vi.fn(), issue: vi.fn(), revoke: vi.fn(), decide: vi.fn(), access: vi.fn(), ack: vi.fn(), childAccept: vi.fn(), childStatus: vi.fn(), band: vi.fn() }));
vi.mock('@/lib/next-touch/invite-readiness', () => ({ get INVITES_BACKEND_READY() { return h.ready; } }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: h.locale, t: (k: keyof typeof messages.en) => messages[h.locale][k] ?? k }) }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: h.user, ready: true, signOut: h.signOut }) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a> }));
vi.mock('@tanstack/react-start', async orig => ({ ...(await orig<typeof import('@tanstack/react-start')>()), useServerFn: (fn: unknown) => fn }));
vi.mock('@/components/next-touch/practice-preview', () => ({ PracticePreview: () => <div data-testid="demo" /> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => { const chain: Record<string, unknown> = {}; for (const m of ['select', 'eq', 'abortSignal']) chain[m] = () => chain; chain['single'] = () => Promise.resolve(h.state === null ? { data: null, error: { message: 'offline' } } : { data: { state: h.state }, error: null }); return chain; } } }));
vi.mock('@/lib/next-touch/invite.functions', () => ({ claimInvitation: h.claim, getMyInvitation: h.mine, acceptNotices: h.accept, getInvitations: h.list, issueInvitation: h.issue, revokeInvitation: h.revoke, decideInvitation: h.decide, getMyAccess: h.access, acknowledgeExplanation: h.ack, acceptChildDocuments: h.childAccept, getChildDocuments: h.childStatus, verifyEligibility: h.band }));
beforeEach(() => { h.access.mockReset(); h.access.mockResolvedValue({ open: true }); h.ack.mockReset(); h.ack.mockResolvedValue({ ok: true }); });
import { EntryGate } from '@/components/next-touch/entry-gate';
import { InviteEntry, inviteCopy } from '@/components/next-touch/invite-entry';
import { OwnerInvites } from '@/components/next-touch/owner-invites';
import { GuardianNext, NoticesStep, familyCopy, stepCopy } from '@/components/next-touch/family-next';

const c = inviteCopy.he; const CODE = 'ABCD-EFGH-JKMN'; const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const mount = (ui: ReactNode) => { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); const wrap = (n: ReactNode) => <QueryClientProvider client={client}>{n}</QueryClientProvider>; const view = render(wrap(ui)); return { ...view, again: (n: ReactNode) => view.rerender(wrap(n)) }; };
const gate = (path = '/') => <EntryGate path={path} language={null} outlet={<div data-testid="public-page" />}><div data-testid="protected">roster</div></EntryGate>;
const open = async () => fireEvent.click(await screen.findByRole('button', { name: c.open }));
const input = () => screen.getByLabelText(c.label) as HTMLInputElement;
beforeEach(() => { h.locale = 'he'; h.ready = true; h.user = null; h.state = 'pending'; for (const f of [h.accept, h.claim, h.mine, h.list, h.issue, h.revoke, h.decide, h.signOut]) f.mockReset(); h.mine.mockResolvedValue({ status: 'none' }); window.history.replaceState(null, '', '/'); localStorage.clear(); sessionStorage.clear(); });

describe('invitation screen (mocked UI)', () => {
  it('extracts one code from a private copy in all languages and refuses ambiguous messages', () => {
    for (const locale of ['he','en','ru'] as const) for (const role of ['trainee','parent','coach'] as const) for (const delivery of ['pending','new'] as const) {
      const note = privateInviteText(locale,{code:CODE,role,delivery});
      expect(pastedCode(note.replaceAll('\n','\r\n'))).toBe(CODE);
      expect(pastedCode(note+'\n'+CODE)).toBeNull();
      expect(pastedCode('other\n'+CODE)).toBeNull();
      expect(note).not.toMatch(/https?:|@/);
    }
  });
  it('moves from pasted message directly to the child explanation without granting access', async () => {
    h.user = { id: U(5) }; h.claim.mockResolvedValue({ok:true}); mount(gate()); await open();
    h.mine.mockResolvedValue({status:'waiting',role:'trainee',next:'you',step:'acknowledge'});
    fireEvent.paste(input(),{clipboardData:{getData:()=>privateInviteText('he',{code:CODE,role:'trainee',delivery:'new'})}});
    expect(input().value).toBe(CODE); expect(h.claim).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:c.submit}));
    expect(await screen.findByTestId('ack-step')).toBeTruthy();
    expect(screen.queryByTestId('notices-step')).toBeNull();
    expect(screen.queryByTestId('protected')).toBeNull();
  });
  it('a guest on a deep link sees the preview and, behind the code button, only how to reach the owner: no input, nothing sent', async () => {
    mount(gate('/owner')); await open();
    expect(screen.getByText(c.contact)).toBeTruthy(); expect(screen.queryByRole('textbox')).toBeNull(); expect(screen.queryByTestId('protected')).toBeNull(); expect(h.claim).not.toHaveBeenCalled(); expect(h.mine).not.toHaveBeenCalled();
    expect(screen.getByRole('link',{name:'פנייה למאמן במייל'}).getAttribute('href')).toMatch(/^mailto:/); expect(screen.getByRole('link',{name:c.signInLink}).getAttribute('href')).toBe('/auth');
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
    h.user = { id: U(2) }; h.mine.mockResolvedValue({ status: 'waiting', role: 'trainee', next: 'owner' }); const view = mount(gate());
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
  const OWNER = U(1), KID = 'aaaaaaaa-0000-4000-8000-000000000002', TA = U(101), ATH = U(300);
  const data: Admin = { accounts: [{ user_id: OWNER, state: 'approved', created_at: '' }, { user_id: KID, state: 'pending', created_at: '' }], teams: [{ id: TA, name: 'קבוצת הדגמה' }], memberships: [], roles: [{ id: 'r', user_id: OWNER, role: 'owner' }], events: [] };
  const row = (over: Partial<Invitation> = {}): Invitation => ({ id: U(900), team_id: TA, athlete_id: ATH, role: 'trainee', ref: 'ABC234', expires_at: '2027-01-12T12:00:00Z', created_at: '2027-01-10T10:00:00Z', revoked_at: null, claimed_by: null, claimed_at: null, resolved_at: null, resolution: null, ...over });
  const roster = [{ id: ATH, teamId: TA, name: 'שחקנית סינתטית', minor: true, bound: false }];
  const listed = (invitations: Invitation[], blockers: Record<string, string[]> = {}) => ({ ready: true as const, canIssue: true, invitations, blockers, roster, serverNow: '2027-01-10T12:00:00Z' });
  beforeEach(() => { h.user = { id: OWNER }; });
  it('prepares the selected roster row without an address, identity assertion or write', async () => {
    h.list.mockResolvedValue(listed([]));
    mount(<OwnerInvites data={data} initial={{team:TA,athlete:ATH}}/>);
    expect(await screen.findByTestId('invite-athlete')).toHaveValue(ATH);
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByTestId('issue-personal')).toBeDisabled();
    expect(h.issue).not.toHaveBeenCalled();
  });
  it('refuses an outdated selection even if a recipient is entered', async () => {
    h.list.mockResolvedValue({...listed([]),roster:[{...roster[0],bound:true}]});
    mount(<OwnerInvites data={data} initial={{team:TA,athlete:ATH}}/>);
    expect(await screen.findByTestId('invite-athlete')).toHaveValue('');
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'test@example.invalid'}});
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByTestId('issue-personal')).toBeDisabled();
    expect(h.issue).not.toHaveBeenCalled();
  });
  it('separates expired requests from active guardian work without exposing resolved requests', async () => {
    const common = {claimed_by:KID,claimed_at:'2027-01-09T11:00:00Z'};
    h.list.mockResolvedValue(listed([row({...common,id:U(5),expires_at:'2027-01-09T13:00:00Z'}),row({...common,id:U(6)}),row({...common,id:U(7),revoked_at:'x'})],{[U(5)]:[],[U(6)]:['guardian_link']}));
    mount(<OwnerInvites data={data}/>);
    expect(await screen.findByRole('button',{name:/אצל ההורה/})).toHaveTextContent('1');
    expect(screen.getByRole('button',{name:/פג תוקף/})).toHaveTextContent('1');
    expect(screen.queryByRole('button',{name:/לטיפולך/})).toBeNull();
  });
  it('while the backend is not installed the form is read-only and nothing is requested', async () => {
    h.list.mockResolvedValue({ ready: false }); mount(<OwnerInvites data={data} />);
    expect(await screen.findByTestId('invites-not-ready')).toBeTruthy(); fireEvent.click(screen.getByText('תצוגה מקדימה של ההזמנה')); for (const el of screen.getAllByRole('combobox')) expect((el as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByTestId('issue-personal') as HTMLButtonElement).disabled).toBe(true); fireEvent.submit(screen.getByRole('form', { name: 'יצירת קוד' })); expect(h.issue).not.toHaveBeenCalled();
  });
  it('explains a disabled invite and preserves confirmation until a recipient field actually changes', async () => {
    h.list.mockResolvedValue(listed([])); mount(<OwnerInvites data={data}/>);
    const [team]=await screen.findAllByRole('combobox');
    expect(screen.getByTestId('invite-required')).toHaveTextContent('קבוצה');
    fireEvent.change(team!,{target:{value:TA}});
    fireEvent.change(screen.getByTestId('invite-athlete'),{target:{value:ATH}});
    const email=screen.getByLabelText('כתובת המייל של מקבל ההזמנה');
    fireEvent.change(email,{target:{value:'synthetic@example.test'}});
    const box=screen.getByRole('checkbox');fireEvent.click(box);fireEvent.blur(box);
    expect(box).toBeChecked();expect(screen.getByTestId('issue-personal')).toBeEnabled();
    expect(screen.queryByTestId('invite-required')).toBeNull();
    fireEvent.change(email,{target:{value:'different@example.test'}});
    expect(box).not.toBeChecked();expect(screen.getByTestId('issue-personal')).toBeDisabled();
    expect(screen.getByTestId('invite-required')).toHaveTextContent('בדקתי את הכתובת');
    fireEvent.click(box);expect(screen.getByTestId('issue-personal')).toBeEnabled();
  });
  it('offers coaching for the selected team without a child selector and sends the explicit coach role once', async () => {
    h.list.mockResolvedValue({...listed([]),roster:[]});
    h.issue.mockResolvedValue({ok:true,id:U(900),ref:'ABC234',code:CODE,expiresAt:'2027-01-12T12:00:00Z'});
    mount(<OwnerInvites data={data}/>);
    const [team,role]=await screen.findAllByRole('combobox');
    fireEvent.change(team!,{target:{value:TA}});fireEvent.change(role!,{target:{value:'coach'}});
    expect(screen.queryByTestId('invite-athlete')).toBeNull();
    expect(screen.getByText(/האישור יפתח את החשבון/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('כתובת המייל של מקבל ההזמנה'),{target:{value:'coach@example.test'}});
    fireEvent.click(screen.getByRole('checkbox'));
    const send=screen.getByTestId('issue-personal');fireEvent.click(send);fireEvent.click(send);
    await screen.findByTestId('issued-code');
    expect(h.issue).toHaveBeenCalledTimes(1);
    expect(h.issue).toHaveBeenCalledWith({data:{teamId:TA,athleteId:null,role:'coach',hours:48,email:'coach@example.test',delivery:'new',confirmed:true}});
  });
  it('issues one personal code after email and identity confirmation for one team and role with 48 hours suggested, shows it once left-to-right, copies it, and forgets it on close', async () => {
    h.list.mockResolvedValue(listed([])); h.issue.mockResolvedValue({ ok: true, id: U(900), ref: 'ABC234', code: CODE, expiresAt: '2027-01-12T12:00:00Z' }); const writeText = vi.fn().mockResolvedValue(undefined); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    mount(<OwnerInvites data={data} />); const [team, role, expiry] = await screen.findAllByRole('combobox') as HTMLSelectElement[];
    expect([...(role as HTMLSelectElement).options].map(o => o.value)).toEqual(['trainee', 'parent', 'coach']); expect((expiry as HTMLSelectElement).value).toBe('48'); expect([...(expiry as HTMLSelectElement).options].map(o => o.value)).toEqual(['24', '48', '72', '168']);
    const create = screen.getByTestId('issue-personal') as HTMLButtonElement; expect(create.disabled).toBe(true);
    fireEvent.change(team as HTMLSelectElement, { target: { value: TA } }); expect(create.disabled).toBe(true); fireEvent.change(screen.getByTestId('invite-athlete'), { target: { value: ATH } }); expect(create.disabled).toBe(true); fireEvent.change(screen.getByLabelText('כתובת המייל של מקבל ההזמנה'), {target:{value:'parent@example.test'}}); expect(create.disabled).toBe(true); fireEvent.click(screen.getByLabelText('בדקתי את הכתובת, התפקיד והשיוך בסגל')); expect(create.disabled).toBe(false); fireEvent.click(create); fireEvent.click(create);
    const panel = await screen.findByTestId('issued-code'); expect(h.issue).toHaveBeenCalledTimes(1); expect(h.issue).toHaveBeenCalledWith({ data: { teamId: TA, athleteId: ATH, role: 'trainee', hours: 48, email:'parent@example.test',delivery:'new',confirmed:true } });
    const shown = within(panel).getByTestId('code'); expect(shown.textContent).toBe(CODE); expect(shown.getAttribute('dir')).toBe('ltr'); expect(panel.textContent).toContain('פעם אחת בלבד');
    fireEvent.click(within(panel).getByRole('button', { name: 'העתקת הקוד' })); await waitFor(() => expect(writeText).toHaveBeenCalledWith(CODE)); expect(await within(panel).findByText('הועתק')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'העתקת הודעה פרטית עם הקוד' }));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith(privateInviteText('he',{code:CODE,role:'trainee',delivery:'new'})));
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
    const card = await screen.findByRole('article', { name: /DDDDDD/ }); expect(card.textContent).toContain('נדרש זיהוי'); expect(card.textContent).not.toContain('AAAAAAAA'); expect(card.textContent).toContain('קבוצת הדגמה'); expect(card.textContent).toContain(messages.he.parent); expect(card.textContent).not.toContain(KID);
    expect(within(card).getByTestId('approval-locked')).toBeTruthy(); expect(card.textContent).toContain('קוד הזמנה אינו הוכחה לקשר משפחתי'); expect(card.textContent).toContain('שחקנית סינתטית');
    const approve = within(card).getByRole('button', { name: 'אישור הבקשה' }) as HTMLButtonElement; const decline = within(card).getByRole('button', { name: 'דחיית הבקשה' }) as HTMLButtonElement; expect(approve.disabled).toBe(true); expect(decline.disabled).toBe(true);
    fireEvent.click(within(card).getByRole('checkbox')); expect(approve.disabled).toBe(true); expect(decline.disabled).toBe(false); fireEvent.click(approve);
    fireEvent.click(decline); fireEvent.click(decline); await waitFor(() => expect(h.decide).toHaveBeenCalledTimes(1));
    expect(h.decide).toHaveBeenCalledWith({ data: { invitationId: U(4), decision: 'decline', expectedUser: KID, expectedTeam: TA, expectedRole: 'parent', expectedScopes: [], expectedAthlete: ATH, identityConfirmed: true } });
  });
  it('a refusal from the server is reported as stale and never as saved', async () => {
    h.list.mockResolvedValue(listed([row({ id: U(4), ref: 'DDDDDD', claimed_by: KID, claimed_at: 'x' })], { [U(4)]: [] })); h.decide.mockResolvedValue({ ok: false, reason: 'stale' }); mount(<OwnerInvites data={data} />);
    const card = await screen.findByRole('article', { name: /DDDDDD/ }); fireEvent.click(within(card).getByRole('checkbox')); fireEvent.click(within(card).getByRole('button', { name: 'דחיית הבקשה' }));
    expect((await screen.findByRole('alert')).textContent).toContain('המצב השתנה'); expect(screen.queryByText('נשמר.')).toBeNull();
  });
});

describe('family access: who acts next (mocked UI)', () => {
  const f = familyCopy.he; const OWNER = U(1), KID = 'aaaaaaaa-0000-4000-8000-000000000002', TA = U(101), ATH = U(300);
  const data: Admin = { accounts: [{ user_id: OWNER, state: 'approved', created_at: '' }, { user_id: KID, state: 'pending', created_at: '' }], teams: [{ id: TA, name: 'קבוצת הדגמה' }], memberships: [], roles: [{ id: 'r', user_id: OWNER, role: 'owner' }], events: [] };
  const req = (role: 'trainee' | 'parent'): Invitation => ({ id: U(4), team_id: TA, athlete_id: ATH, role, ref: 'DDDDDD', expires_at: '2027-01-12T12:00:00Z', created_at: '2027-01-10T10:00:00Z', revoked_at: null, claimed_by: KID, claimed_at: '2027-01-10T11:00:00Z', resolved_at: null, resolution: null });
  const listed = (role: 'trainee' | 'parent', blockers: Record<string, string[]>) => ({ ready: true as const, invitations: [req(role)], blockers, roster: [{ id: ATH, teamId: TA, name: 'שחקנית סינתטית', minor: true, bound: false }], serverNow: '2027-01-10T12:00:00Z' });
  it('a waiting applicant is told who acts next; only their own step shows the two separate, unticked boxes, and still nothing protected', async () => {
    for (const next of ['guardian', 'owner'] as const) { h.user = { id: U(2) }; h.mine.mockResolvedValue({ status: 'waiting', role: 'trainee', next }); const v = mount(gate('/team')); expect((await screen.findByTestId('request-next')).textContent).toBe(f.next[next]); expect(screen.queryByTestId('notices-step')).toBeNull(); expect(screen.queryByTestId('protected')).toBeNull(); v.unmount(); }
    h.user = { id: U(2) }; h.mine.mockResolvedValue({ status: 'waiting', role: 'parent', next: 'you' }); h.accept.mockResolvedValue({ ok: true }); mount(gate('/team'));
    const step = await screen.findByTestId('notices-step'); const boxes = within(step).getAllByRole('checkbox') as HTMLInputElement[]; expect(boxes.map(b => b.checked)).toEqual([false, false]);
    const accept = within(step).getByRole('button', { name: f.accept }) as HTMLButtonElement; expect(accept.disabled).toBe(true); fireEvent.click(boxes[0] as HTMLElement); expect(accept.disabled).toBe(true); expect(h.accept).not.toHaveBeenCalled();
    fireEvent.click(boxes[1] as HTMLElement); fireEvent.click(accept); fireEvent.click(accept); await waitFor(() => expect(h.accept).toHaveBeenCalledTimes(1)); expect(h.accept).toHaveBeenCalledWith({ data: { terms: true, privacy: true, locale: 'he' } });
    expect(within(step).getByRole('link', { name: f.read }).getAttribute('href')).toBe('/legal'); expect(screen.queryByTestId('protected')).toBeNull(); expect(JSON.stringify({ ...localStorage, ...sessionStorage })).toBe('{}');
  });
  it('a refused acceptance is reported as not recorded, never as accepted', async () => {
    h.accept.mockResolvedValue({ ok: false, reason: 'notReady' }); render(<NoticesStep onAccepted={() => { throw new Error('must not be called'); }} />);
    for (const b of screen.getAllByRole('checkbox')) fireEvent.click(b); fireEvent.click(screen.getByRole('button', { name: f.accept })); expect((await screen.findByRole('alert')).textContent).toBe(f.notReady); expect(screen.queryByText(f.accepted)).toBeNull();
  });
  it('the owner sees each blocker by name and cannot approve while one is open or while what is missing is unknown', async () => {
    h.user = { id: OWNER }; h.list.mockResolvedValue(listed('trainee', { [U(4)]: ['guardian_link', 'permission_participation', 'permission_data'] })); const first = mount(<OwnerInvites data={data} />);
    let card = await screen.findByRole('article', { name: /DDDDDD/ }); const box = within(card).getByTestId('request-blockers'); expect(box.getAttribute('data-next')).toBe('guardian'); expect(box.textContent).toContain(f.who.guardian);
    for (const b of ['guardian_link', 'permission_participation', 'permission_data'] as const) expect(box.textContent).toContain(f.blockers[b]); expect(card.textContent).toContain('שחקנית סינתטית');
    fireEvent.click(within(card).getByRole('checkbox')); expect((within(card).getByRole('button', { name: 'אישור הבקשה' }) as HTMLButtonElement).disabled).toBe(true); first.unmount();
    h.list.mockResolvedValue(listed('trainee', {})); mount(<OwnerInvites data={data} />); card = await screen.findByRole('article', { name: /DDDDDD/ });
    expect(within(card).getByTestId('request-blockers').textContent).toContain(f.unknown); fireEvent.click(within(card).getByRole('checkbox')); expect((within(card).getByRole('button', { name: 'אישור הבקשה' }) as HTMLButtonElement).disabled).toBe(true); expect(h.decide).not.toHaveBeenCalled();
  });
  it('a parent request asks for the owner’s own verification note and says a code is not proof; approval stays locked in the product', async () => {
    h.user = { id: OWNER }; h.list.mockResolvedValue(listed('parent', { [U(4)]: [] })); mount(<OwnerInvites data={data} />); const card = await screen.findByRole('article', { name: /DDDDDD/ });
    expect(within(card).getByTestId('request-blockers').textContent).toContain(f.clear); const note = within(card).getByRole('textbox') as HTMLTextAreaElement; expect(note.value).toBe('');
    fireEvent.click(within(card).getByRole('checkbox')); fireEvent.change(note, { target: { value: 'Synthetic: met in person' } });
    expect(within(card).getByTestId('approval-locked')).toBeTruthy(); expect((within(card).getByRole('button', { name: 'אישור הבקשה' }) as HTMLButtonElement).disabled).toBe(true); expect(h.decide).not.toHaveBeenCalled();
  });
  it('a guardian is told their own step until both required permissions are given; optional ones never change it', () => {
    const v = render(<GuardianNext states={{ participation: 'granted', data: 'waiting', internal_filming: 'declined', publication: 'waiting' }} />);
    const line = screen.getByTestId('guardian-next'); expect(line.getAttribute('data-next')).toBe('decide'); expect(line.textContent).toContain(f.purpose.data); expect(line.textContent).not.toContain(f.purpose.participation + ','); expect(line.textContent).toContain(f.optional); v.unmount();
    render(<GuardianNext states={{ participation: 'granted', data: 'granted', internal_filming: 'declined', publication: 'withdrawn' }} />); expect(screen.getByTestId('guardian-next').getAttribute('data-next')).toBe('owner'); expect(screen.getByTestId('guardian-next').textContent).toContain(f.guardianOwner);
  });
  it('the three languages carry the same family keys', () => {
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map(x => `${k}.${x}`) : [k]));
    expect(keys(familyCopy.en)).toEqual(keys(familyCopy.he)); expect(keys(familyCopy.ru)).toEqual(keys(familyCopy.he));
  });
});

describe('build 02B: a closed account and the child\'s own step (mocked UI)', () => {
  it('an approved account the rule closes sees a reason, its next step, the contact and sign-out, and nothing protected is mounted', async () => {
    h.state = 'approved'; h.user = { id: U(4) }; h.access.mockResolvedValue({ open: false, state: 'approved', next: 'guardian', reason: 'guardian' }); mount(gate('/team'));
    const box = await screen.findByTestId('access-blocked'); expect(box.getAttribute('data-reason')).toBe('guardian'); expect(screen.queryByTestId('protected')).toBeNull();
    expect(screen.getByRole('button', { name: messages.he.signOut })).toBeTruthy(); expect(screen.getByRole('link', { name: stepCopy.he.contactLink }).getAttribute('href')).toBe('/legal'); expect(screen.queryByRole('checkbox')).toBeNull();
  });
  it('a failed access check is closed, not open', async () => {
    h.state = 'approved'; h.user = { id: U(4) }; h.access.mockRejectedValue(new Error('offline')); mount(gate('/team'));
    expect((await screen.findByTestId('access-blocked')).getAttribute('data-reason')).toBe('unknown'); expect(screen.queryByTestId('protected')).toBeNull();
  });
  it('a waiting child is shown the short explanation with one unticked box, never the adult notices', async () => {
    h.state = 'pending'; h.user = { id: U(5) }; h.mine.mockResolvedValue({ status: 'waiting', role: 'trainee', next: 'you', step: 'acknowledge' }); mount(gate('/'));
    const step = await screen.findByTestId('ack-step'); expect(screen.queryByTestId('notices-step')).toBeNull(); const box = within(step).getByRole('checkbox') as HTMLInputElement; expect(box.checked).toBe(false);
    const go = within(step).getByRole('button', { name: stepCopy.he.ack }) as HTMLButtonElement; expect(go.disabled).toBe(true); fireEvent.click(box); fireEvent.click(go); fireEvent.click(go);
    await waitFor(() => expect(h.ack).toHaveBeenCalledTimes(1)); expect(h.ack).toHaveBeenCalledWith({ data: { understood: true, locale: 'he' } }); expect(screen.queryByTestId('protected')).toBeNull();
  });
  it('the three languages carry the same step keys', () => {
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map(x => `${k}.${x}`) : [k]));
    expect(keys(stepCopy.en)).toEqual(keys(stepCopy.he)); expect(keys(stepCopy.ru)).toEqual(keys(stepCopy.he));
  });
});

import { PUBLICATION_VERSION } from '@/lib/next-touch/publication-model';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages, type TranslationKey } from '@/lib/next-touch/locales';
import { LEGAL_DOCS, LEGAL_DRAFTS } from '@/lib/next-touch/legal-drafts';
import { LEGAL_STATUS, LEGAL_VERSION, OPTIONAL_PURPOSES, PURPOSES, activation, activationBlockers, invitationState, permits, purposeState, signupGate, type ConsentRow, type LegalStatus } from '@/lib/next-touch/legal-model';
import { current, readable, record, type ReceiptContext, type ReceiptRequest, type ReceiptStore } from '@/lib/next-touch/legal-receipts';
import { TOUR_VERSION, tourKey, tourStep, tourSteps } from '@/lib/next-touch/tour-model';
import { GUEST, guideFor } from '@/lib/next-touch/guide-model';
import { todayActions } from '@/lib/next-touch/today-model';

// OFFLINE, SYNTHETIC ONLY. These test rules and a draft storage contract; none of it is enforcement by a database or sign-in provider.
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children?: unknown }) => <a href="#">{children as never}</a> }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: 'he', t: (k: TranslationKey) => messages.he[k] }) }));
import { SignupNotice } from '@/components/next-touch/legal-view';
afterEach(cleanup);
const L = ['he', 'ru', 'en'] as const; const READY: LegalStatus = { wordingApproved: true, operatorDetailsSet: true, receiptStorageProven: true, signupEnforcedByProvider: true, ownerVerified: true };

describe('draft terms, privacy notice and child explanation', () => {
  it('are complete and parallel in Hebrew, Russian and English', () => {
    for (const doc of LEGAL_DOCS) { const ids = LEGAL_DRAFTS.he[doc].sections.map(s => s.id); expect(new Set(ids).size).toBe(ids.length);
      for (const l of L) { const text = LEGAL_DRAFTS[l][doc]; expect(text.title.trim(), `${l} ${doc}`).not.toBe(''); expect(text.sections.map(s => s.id)).toEqual(ids);
        for (const sec of text.sections) { const he = LEGAL_DRAFTS.he[doc].sections.find(x => x.id === sec.id)!; expect(sec.h.trim()).not.toBe(''); expect(sec.p.length, `${l} ${doc} ${sec.id}`).toBe(he.p.length); for (const p of sec.p) expect(p.trim().length).toBeGreaterThan(10);
          expect(sec.p.join(' ').split('[[').length, `${l} ${doc} ${sec.id} open items`).toBe(he.p.join(' ').split('[[').length); expect(sec.p.join(' ').split('[[').length).toBe(sec.p.join(' ').split(']]').length); } } }
    expect(LEGAL_DRAFTS.en.privacy.sections.map(s => s.id)).toEqual(expect.arrayContaining(['operator', 'collected', 'why', 'recipients', 'storage', 'retention', 'choices', 'media', 'ai', 'children', 'rights', 'changes']));
    expect(LEGAL_DRAFTS.en.terms.sections.map(s => s.id)).toEqual(expect.arrayContaining(['operator', 'accounts', 'approval', 'conduct', 'guidance', 'media', 'ai', 'ending', 'changes']));
  });
  it('are labelled drafts, identify the operator, preserve open legal and retention decisions, and claim no approval or blanket waiver', () => {
    expect(LEGAL_VERSION).toBe(RELEASE_ACTIVE ? PUBLICATION_VERSION : '0.1-draft'); expect(LEGAL_STATUS).toEqual({ wordingApproved: RELEASE_ACTIVE, operatorDetailsSet: RELEASE_ACTIVE, receiptStorageProven: RELEASE_ACTIVE, signupEnforcedByProvider: true, ownerVerified: true });
    for (const l of L) { for (const doc of LEGAL_DOCS) expect(LEGAL_DRAFTS[l][doc].title).toMatch(/טיוטה|draft|черновик/i);
      const sec = (doc: 'terms' | 'privacy', id: string) => LEGAL_DRAFTS[l][doc].sections.find(s => s.id === id)!.p.join(' ');
      for (const doc of LEGAL_DOCS) for(const section of LEGAL_DRAFTS[l][doc].sections) expect(section.p.join(' ')).not.toContain('[[');
      expect(sec('terms', 'operator')).toContain('ליעד בן הרוש');
      expect(sec('privacy', 'operator')).toContain('b.h.liad311@gmail.com');
      expect(sec('terms', 'ending')).toContain('7');
      expect(sec('terms', 'ending')).not.toContain('[[');
      expect(sec('terms', 'changes')).not.toContain('[[');
      expect(sec('privacy', 'rights')).toContain('7');
      expect(sec('privacy', 'rights')).not.toContain('[[');
      expect(sec('privacy', 'children')).toContain('10–17');
      expect(sec('privacy', 'children')).not.toContain('[[');
      for (const p of LEGAL_DRAFTS[l].kids.sections.flatMap(s => s.p)) expect(p).not.toContain('[['); }
    const all = JSON.stringify(LEGAL_DRAFTS.en).toLowerCase(); for (const banned of ['waive', 'no liability', 'not liable', 'at your own risk', 'approved by', 'gdpr compliant', 'legally binding agreement']) expect(all, banned).not.toContain(banned);
  });
});

describe('signup notices and activation', () => {
  it('both boxes start unchecked, are separate, and say that a draft tick is not saved', () => {
    const onTicks = vi.fn(); render(<SignupNotice ticks={{ terms: false, privacy: false }} onTicks={onTicks} required={false} missing={false} />);
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[]; expect(boxes).toHaveLength(2); for (const b of boxes) expect(b.checked).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: messages.he.legalTickTerms })); expect(onTicks).toHaveBeenCalledWith({ terms: true, privacy: false });
    expect(screen.getByText(messages.he.legalTickDraft)).toBeTruthy(); expect(screen.getByText(messages.he.legalOptional)).toBeTruthy(); expect(screen.getByText(messages.he.legalDocTerms, {selector:'summary'})).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull(); expect(document.querySelectorAll('details[open]')).toHaveLength(0);
  });
  it('a draft never requires or records a tick; approved wording needs both, separately, for email and for a provider', () => {
    expect(signupGate({ ...LEGAL_STATUS, wordingApproved:false }, { terms: false, privacy: false })).toEqual({ allowed: true, missing: [], recorded: false });
    expect(signupGate(READY, { terms: false, privacy: false })).toEqual({ allowed: false, missing: ['terms', 'privacy'], recorded: false });
    expect(signupGate(READY, { terms: true, privacy: false }).missing).toEqual(['privacy']); expect(signupGate(READY, { terms: false, privacy: true }).missing).toEqual(['terms']);
    expect(signupGate(READY, { terms: true, privacy: true })).toEqual({ allowed: true, missing: [], recorded: false });
  });
  it('activation is locked today, and afterwards comes only from server receipts of the current version', () => {
    expect(activation(LEGAL_STATUS, LEGAL_VERSION, { terms: LEGAL_VERSION, privacy: LEGAL_VERSION })).toBe(RELEASE_ACTIVE ? 'active' : 'locked');
    for (const k of ['wordingApproved', 'operatorDetailsSet', 'receiptStorageProven'] as const) expect(activation({ ...READY, [k]: false }, '1', { terms: '1', privacy: '1' })).toBe('locked');
    // First use by email or by a provider both arrive with no receipts; a returning account with old receipts is stale, not locked out of sign-in.
    expect(activation(READY, '2', { terms: null, privacy: null })).toBe('needsAcceptance'); expect(activation(READY, '2', { terms: '2', privacy: null })).toBe('needsAcceptance');
    expect(activation(READY, '2', { terms: '1', privacy: '2' })).toBe('stale'); expect(activation(READY, '2', { terms: '2', privacy: '2' })).toBe('active');
    expect(activationBlockers()).toEqual(RELEASE_ACTIVE ? [] : ['lgBlockWording', 'lgBlockOperator', 'lgBlockStorage']); expect(activationBlockers({ wordingApproved: false, operatorDetailsSet: false, receiptStorageProven: false, signupEnforcedByProvider: false, ownerVerified: false })).toEqual(['lgBlockWording', 'lgBlockOperator', 'lgBlockStorage', 'lgBlockBypass', 'lgBlockOwner']); expect(activationBlockers(READY)).toEqual([]);
    for (const l of L) for (const b of activationBlockers()) expect(messages[l][b]).toBeTruthy();
  });
});

describe('guardian purposes', () => {
  const G = 'guardian-1'; const KID = 'child-1'; const link = { guardianId: G, athleteId: KID, revokedAt: null };
  const row = (o: Partial<ConsentRow>): ConsentRow => ({ purpose: 'internal_filming', version: 2, granted: true, signedAt: '2027-01-01T10:00:00Z', athleteId: KID, signerId: G, ...o });
  const state = (o: Partial<Parameters<typeof purposeState>[0]> = {}) => purposeState({ actorId: G, athleteId: KID, purpose: 'internal_filming', link, approvedVersion: 2, history: [], ...o });
  it('only the verified guardian of that very child can decide; missing wording blocks the purpose', () => {
    expect(state()).toBe('waiting'); expect(state({ link: null })).toBe('blockedLink'); expect(state({ link: { ...link, revokedAt: '2027-01-01T00:00:00Z' } })).toBe('blockedLink');
    expect(state({ link: { ...link, athleteId: 'child-2' } })).toBe('blockedLink'); expect(state({ actorId: 'owner-1' })).toBe('blockedLink'); expect(state({ actorId: 'guardian-2' })).toBe('blockedLink');
    expect(state({ approvedVersion: null })).toBe('blockedText'); expect(state({ approvedVersion: null, history: [row({})] })).toBe('blockedText');
  });
  it('granted, declined, withdrawn and stale are distinct, and only granted is permission', () => {
    expect(state({ history: [row({})] })).toBe('granted'); expect(state({ history: [row({ granted: false })] })).toBe('declined');
    expect(state({ history: [row({}), row({ granted: false, signedAt: '2027-01-02T10:00:00Z' })] })).toBe('withdrawn'); expect(state({ history: [row({ version: 1 })] })).toBe('stale');
    expect(state({ history: [row({ athleteId: 'child-2' })] })).toBe('waiting');
    for (const s of ['blockedLink', 'blockedText', 'waiting', 'stale', 'declined', 'withdrawn'] as const) expect(permits(s)).toBe(false); expect(permits('granted')).toBe(true);
  });
  it('refusing an optional media purpose leaves the other purposes exactly as they were', () => {
    expect(OPTIONAL_PURPOSES).toEqual(['internal_filming', 'publication']); expect(PURPOSES).toHaveLength(4);
    const history = [row({ purpose: 'participation' }), row({ purpose: 'data' }), row({ purpose: 'internal_filming', granted: false }), row({ purpose: 'publication', granted: false })];
    expect(PURPOSES.map(purpose => state({ purpose, history }))).toEqual(['granted', 'granted', 'declined', 'declined']);
  });
  it('an invitation is waiting, expired, used or revoked', () => {
    const now = Date.parse('2027-01-03T00:00:00Z'); const i = { expires_at: '2027-01-04T00:00:00Z', consumed_at: null, revoked_at: null };
    expect(invitationState(i, now)).toBe('waiting'); expect(invitationState({ ...i, expires_at: '2027-01-02T00:00:00Z' }, now)).toBe('expired'); expect(invitationState({ ...i, consumed_at: 'x' }, now)).toBe('used'); expect(invitationState({ ...i, revoked_at: 'x' }, now)).toBe('revoked');
  });
});

describe('receipt contract (reference behaviour for the SQL draft; not connected to the app)', () => {
  let n = 0; const ctx = (o: Partial<ReceiptContext> = {}): ReceiptContext => ({ now: `2027-01-03T10:00:${String(n).padStart(2, '0')}Z`, newId: () => `r${++n}`, approvedVersion: () => '1.0', mayDecide: (actor, subject, purpose) => actor === subject || (actor === 'guardian-1' && subject === 'child-1' && purpose !== 'terms' && purpose !== 'privacy'), ...o });
  const req = (o: Partial<ReceiptRequest> = {}): ReceiptRequest => ({ operationId: 'op-1', actorId: 'user-1', subjectId: 'user-1', purpose: 'terms', version: '1.0', locale: 'he', decision: 'accepted', ...o });
  const empty: ReceiptStore = { receipts: [] };
  it('a duplicate submit writes once; a reused operation id with other content is a conflict', () => {
    const a = record(empty, req(), ctx()); expect(a.ok && a.written).toBe(true); if (!a.ok) return;
    const again = record(a.store, req(), ctx()); expect(again).toMatchObject({ ok: true, written: false }); expect(again.store.receipts).toHaveLength(1);
    expect(record(a.store, req({ decision: 'declined' }), ctx())).toMatchObject({ ok: false, error: 'conflict' });
    const sameDecision = record(a.store, req({ operationId: 'op-2' }), ctx()); expect(sameDecision).toMatchObject({ ok: true, written: false }); expect(sameDecision.store.receipts).toHaveLength(1);
  });
  it('a refused write leaves the store unchanged: wrong child, someone else\'s terms, no approved text, stale version', () => {
    for (const [r, c, error] of [[req({ actorId: 'guardian-1', subjectId: 'child-2', purpose: 'publication' }), ctx(), 'forbidden'], [req({ actorId: 'guardian-1', subjectId: 'child-1', purpose: 'terms' }), ctx(), 'forbidden'], [req({ actorId: 'owner-1', subjectId: 'child-1', purpose: 'publication' }), ctx(), 'forbidden'],
      [req({ locale: 'ru' }), ctx({ approvedVersion: (_p, l) => (l === 'ru' ? null : '1.0') }), 'noApprovedText'], [req({ version: '0.9' }), ctx(), 'staleVersion'], [req({ decision: 'withdrawn' }), ctx(), 'nothingToWithdraw']] as const) {
      const out = record(empty, r, c); expect(out).toMatchObject({ ok: false, error }); expect(out.store).toBe(empty); }
  });
  it('a new decision supersedes the previous one; withdrawal is its own receipt; reads never cross children', () => {
    const g = (o: Partial<ReceiptRequest>) => req({ actorId: 'guardian-1', subjectId: 'child-1', purpose: 'publication', ...o });
    const a = record(empty, g({ operationId: 'a' }), ctx()); if (!a.ok) throw new Error('setup'); const b = record(a.store, g({ operationId: 'b', decision: 'withdrawn' }), ctx()); if (!b.ok) throw new Error('setup');
    expect(b.receipt.supersedes).toBe(a.receipt.id); expect(current(b.store, 'child-1', 'publication')?.decision).toBe('withdrawn'); expect(b.store.receipts).toHaveLength(2); expect(a.store.receipts).toHaveLength(1);
    expect(b.receipt.at).toBe(ctx().now.slice(0, 17) + b.receipt.at.slice(17)); expect(Object.keys(b.receipt).sort()).toEqual(['actorId', 'at', 'decision', 'id', 'locale', 'operationId', 'purpose', 'subjectId', 'supersedes', 'version']);
    expect(readable(b.store, 'guardian-2', () => false)).toEqual([]); expect(readable(b.store, 'guardian-1', () => false)).toHaveLength(2); expect(readable(b.store, 'coach-1', (_v, s) => s === 'child-9')).toEqual([]);
  });
});

describe('first use, guide and installation', () => {
  it('the tour is three steps ending at the Guide, keyed per account, context and version', () => {
    for (const kind of ['staff', 'trainee', 'guardian', 'adult'] as const) { const steps = tourSteps(kind); expect(steps).toHaveLength(3); expect(steps[2]).toBe('tourGuide'); for (const l of L) for (const s of steps) expect(messages[l][s]).toBeTruthy(); }
    expect(tourSteps('trainee')).toEqual(['tourPractice', 'tourFocus', 'tourGuide']);
    expect(tourKey('a', 'trainee:x')).not.toBe(tourKey('b', 'trainee:x')); expect(tourKey('a', 'trainee:x')).not.toBe(tourKey('a', 'guardian:x')); expect(tourKey('a', 'adult')).toContain(`v${TOUR_VERSION}`);
    expect([tourStep(0, -1), tourStep(0, 1), tourStep(2, 1)]).toEqual([0, 1, 2]);
  });
  it('the tour is offered only to approved contexts; terms and install help are open to everyone; no RSVP entry exists', () => {
    const ids = (a: Parameters<typeof guideFor>[0]) => guideFor(a, 'he').flatMap(s => s.items.map(i => i.id));
    expect(ids(GUEST)).toEqual(expect.arrayContaining(['legal', 'install'])); expect(ids(GUEST)).not.toContain('tour'); expect(ids({ signedIn: true, state: 'pending', owner: false, kinds: [] })).not.toContain('tour');
    expect(ids({ signedIn: true, state: 'approved', owner: false, kinds: ['trainee'] })).toContain('tour');
    expect(JSON.stringify(guideFor({ signedIn: true, state: 'approved', owner: true, kinds: ['staff', 'trainee', 'guardian', 'adult'] }, 'en')).toLowerCase()).not.toMatch(/rsvp|going|unable/);
  });
  it('a player always has a route to their own progress history, with or without a published focus', () => {
    expect(todayActions({ kind: 'trainee', focus: null, task: null, reviewed: null, session: null }, new Date()).primary).toEqual({ label: 'todayMyProgress', target: 'progress' });
  });
  it('the manifest is neutral and its icons exist with the stated sizes, with a separate maskable icon', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { start_url: string; display: string; icons: { src: string; sizes: string; purpose: string }[]; name: string };
    expect(m.start_url).toBe('/'); expect(m.display).toBe('standalone'); expect(m.name).toBe('NEXT TOUCH'); expect(m.icons.map(i => i.purpose).sort()).toEqual(['any', 'any', 'maskable']);
    const size = (file: string) => { const b = readFileSync(`public${file}`); expect(b.subarray(1, 4).toString()).toBe('PNG'); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };
    for (const i of m.icons) expect(size(i.src), i.src).toBe(i.sizes); expect(size('/apple-touch-icon.png')).toBe('180x180');
    const root = readFileSync('src/routes/__root.tsx', 'utf8'); for (const ref of ['/manifest.webmanifest', '/apple-touch-icon.png', '/favicon.svg', 'theme-color']) expect(root).toContain(ref);
    for (const f of readFileSync('src/routes/__root.tsx', 'utf8').matchAll(/serviceWorker|workbox/g)) throw new Error(`unexpected ${f[0]}`);
  });
});

const RELEASE_ACTIVE = String(LEGAL_VERSION) === PUBLICATION_VERSION;

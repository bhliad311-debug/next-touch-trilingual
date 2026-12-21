import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { messages } from '@/lib/next-touch/locales';
import { MediaWorkspace } from '@/components/next-touch/media-workspace';

const h = vi.hoisted(() => ({ owner: false, locale: 'en' as 'he' | 'ru' | 'en', denied: false, add: vi.fn(async () => ({ id: 'note' })) }));
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: h.locale, t: (k: keyof typeof messages.en) => messages[h.locale][k] }) }));
vi.mock('@/components/next-touch/auth-provider', () => ({ useAuth: () => ({ user: { id: 'viewer' } }) }));
vi.mock('@tanstack/react-start', async original => ({ ...(await original<typeof import('@tanstack/react-start')>()), useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: async () => {} }),
  useQuery: () => ({ data: {
    userId: 'viewer', accountState: 'approved', canPrivate: false, staffTeams: [],
    clips: [{ id: 'clip', owner_id: h.owner ? 'viewer' : 'someone-else', context: 'adult_private', status: 'available', title: 'Synthetic private clip', duration_ms: 3000 }],
    subjects: [], viewers: [], athletes: [], history: [],
    notes: [{ id: 'note', clip_id: 'clip', author_id: 'viewer', body: 'Historical synthetic note', at_ms: 100, visibility: 'learner', revision: 1 }],
    links: { goal: [], exercise_version: [], learn_version: [] },
  } }),
}));
vi.mock('@/lib/next-touch/media.functions', () => ({
  getMediaWorkspace: vi.fn(),
  addClipNote: h.add, cleanupMyStaleUploads: vi.fn(), correctClipNote: vi.fn(), finishClipUpload: vi.fn(),
  grantClipViewer: vi.fn(), removeClip: vi.fn(), revokeClipViewer: vi.fn(), setClipSharing: vi.fn(), startClipUpload: vi.fn(),
}));
vi.mock('@/lib/next-touch/media-playback', () => ({ sendClip: vi.fn(), loadClip: vi.fn(async () => { if (h.denied) throw new Error('permission withdrawn'); return ''; }) }));
afterEach(() => { cleanup(); h.add.mockClear(); h.locale = 'en'; h.denied = false; });
describe('private video view-only grants', () => {
  it('viewer sees historical notes but cannot add or correct them', async () => {
    h.owner = false;
    render(<MediaWorkspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Watch' }));
    expect(await screen.findByText('Historical synthetic note')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Add note' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Correct' })).toBeNull();
    expect(h.add).not.toHaveBeenCalled();
  });
  it('owner retains annotation and correction controls', async () => {
    h.owner = true;
    render(<MediaWorkspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Watch' }));
    expect(await screen.findByRole('button', { name: 'Add note' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Correct' })).toBeVisible();
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), { target: { value: 'Owner synthetic feedback' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add note' })); });
    expect(h.add).toHaveBeenCalledWith({ data: expect.objectContaining({ id: 'clip', body: 'Owner synthetic feedback' }) });
  });
});
// 06A functional component evidence, mocked media delivery: the actual screen after the next request is refused.
// This does not exercise hosted storage or real sign-in, and never claims to remove an already downloaded copy.
describe('withdrawal wording in the actual media screen', () => {
  for (const locale of ['he', 'ru', 'en'] as const) {
    it(`${locale}: the next viewing request is refused and the corrected withdrawal note remains visible`, async () => {
      h.locale = locale; h.denied = true; h.owner = false;
      render(<MediaWorkspace />);
      fireEvent.click(screen.getByRole('button', { name: messages[locale].clipPlay }));
      expect(await screen.findByRole('alert')).toHaveTextContent(messages[locale].clipDenied);
      expect(screen.getByText(messages[locale].clipWithdrawNote)).toBeVisible();
      expect(document.querySelector('video')).toBeNull();
    });
  }
});

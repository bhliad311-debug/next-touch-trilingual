import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { messages } from '@/lib/next-touch/locales';
vi.mock('@/components/next-touch/locale-provider', () => ({ useLocale: () => ({ locale: 'en', t: (k: keyof typeof messages.en) => messages.en[k] ?? k }) }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: ReactNode }) => <a href="#">{children}</a> }));
import { ReviewQueue } from '@/components/next-touch/review-queue';
import { buildQueue } from '@/lib/next-touch/review-queue';
import { receptionLessonHe } from './fixtures/reception-lesson.he';

const texts = { he: receptionLessonHe, ru: { ...receptionLessonHe, title: 'Приём в цель' } };
const versions = [{ id: 'v2', version: 2, created_by: 'author', texts: { he: { ...receptionLessonHe, summary: 'changed' }, ru: texts.ru } }, { id: 'v1', version: 1, created_by: 'author', texts }];
const rows = buildQueue('learn', [{ id: 'i1', slug: 'reception_target', versions }], [{ version_id: 'v1', locale: 'he', decision: 'approved', created_at: '2027-01-01T00:00:00Z', note: 'ok' }]);

describe('review queue on screen', () => {
  it('shows scope, why review is unavailable for Russian, what learners see and what changed; it offers no approve control', () => {
    const open = vi.fn();
    render(<ReviewQueue rows={rows} scopes={[{ domain: 'learn', locale: 'he', revoked_at: null }]} userId="rev" textOf={(id, l) => (versions.find(v => v.id === id)?.texts as Record<string, unknown>)[l]} openLesson={open} />);
    expect(screen.getByText(/Your review permission: Learn · he/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /approve/i })).toBeNull();
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'ru' } });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByText('You have no review permission for this area and language.')).toBeTruthy();
    expect(screen.getByText('Learners see nothing in this language')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'he' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByText('You can review this: open the version and decide there.')).toBeTruthy();
    expect(screen.getByText('Learners currently see version 1')).toBeTruthy();
    expect(screen.getByText(/Changed parts: summary/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
    expect(open).toHaveBeenCalledWith('reception_target');
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'rejected' } });
    expect(screen.getByText('Nothing matches the filter.')).toBeTruthy();
  });
  it('the lesson loader strips answers for anyone who is not an author or learn reviewer, and grades on the server', () => {
    const src = readFileSync('src/lib/next-touch/learn.functions.ts', 'utf8');
    expect(src).toMatch(/author\.data===true\|\|\(scopes\.data\?\?\[\]\)\.some\(s=>s\.domain==='learn'\)\?\(versions\.data\?\?\[\]\):\(versions\.data\?\?\[\]\)\.map\(v=>\(\{\.\.\.v,texts:approvedTexts\(v\.id,v\.texts,reviews\.data\?\?\[\]\)\}\)\)/);
    expect(src).toMatch(/rpc\('complete_learn_lesson'/);
    expect(readFileSync('src/components/next-touch/learn-workspace.tsx', 'utf8')).not.toMatch(/\.a===|score\(/);
  });
});

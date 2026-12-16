import { describe, expect, it } from 'vitest';
import { buildQueue, changedParts, filterQueue, pickVersion, reviewGate, stateOf, type QReview, type QVersion } from '@/lib/next-touch/review-queue';
import { formatGaps, gradeDetail, localeLessonSchema, nextLesson, percent, stripAnswers } from '@/lib/next-touch/learn-model';
import { receptionLessonHe } from './fixtures/reception-lesson.he';

const v = (id: string, version: number, locales: string[], by = 'author'): QVersion => ({ id, version, created_by: by, texts: Object.fromEntries(locales.map(l => [l, { ...receptionLessonHe, title: `${receptionLessonHe.title} ${l} v${version}` }])) });
const rev = (version_id: string, locale: string, decision: string, at: string): QReview => ({ version_id, locale, decision, created_at: at, reviewer_id: 'rev', note: 'n' });
const v1 = v('v1', 1, ['he', 'ru']); const v2 = v('v2', 2, ['he', 'ru']);
const heScope = [{ domain: 'learn', locale: 'he', revoked_at: null }];

describe('content review queue', () => {
  it('a Hebrew reviewer cannot approve a Russian version; own work, missing text and revoked scope are refused with a reason', () => {
    const rows = buildQueue('learn', [{ id: 'i1', slug: 'reception_target', topic: 'reception', versions: [v1] }], []);
    const he = rows.find(r => r.locale === 'he')!; const ru = rows.find(r => r.locale === 'ru')!; const en = rows.find(r => r.locale === 'en')!;
    expect(reviewGate(he, 'rev', heScope)).toEqual({ allowed: true, reason: null });
    expect(reviewGate(ru, 'rev', heScope)).toEqual({ allowed: false, reason: 'noScope' });
    expect(reviewGate(he, 'rev', [{ domain: 'court', locale: 'he' }])).toEqual({ allowed: false, reason: 'noScope' });
    expect(reviewGate(he, 'rev', [{ domain: 'learn', locale: 'he', revoked_at: '2027-01-01' }])).toEqual({ allowed: false, reason: 'noScope' });
    expect(reviewGate(he, 'author', heScope)).toEqual({ allowed: false, reason: 'ownWork' });
    expect(en.state).toBe('missing'); expect(reviewGate(en, 'rev', [{ domain: 'learn', locale: 'en' }])).toEqual({ allowed: false, reason: 'missing' });
    expect(reviewGate(he, 'rev', [])).toEqual({ allowed: false, reason: 'noScope' });
  });
  it('a missing translation, a rejected version and a draft are never visible to a learner, including by direct link', () => {
    const reviews = [rev('v1', 'he', 'rejected', '2027-01-01')];
    expect(stateOf(v1, 'he', reviews)).toBe('rejected'); expect(stateOf(v1, 'ru', reviews)).toBe('draft'); expect(stateOf(v1, 'en', reviews)).toBe('missing');
    for (const l of ['he', 'ru', 'en']) expect(pickVersion([v1], l, reviews, false)).toBeUndefined();
    expect(pickVersion([v1], 'he', reviews, true)?.id).toBe('v1');
    expect(pickVersion([v1], 'he', [rev('v1', 'ru', 'approved', '2027-01-02')], false)).toBeUndefined();
  });
  it('a revised draft neither replaces the approved version nor inherits its approval', () => {
    const reviews = [rev('v1', 'he', 'approved', '2027-01-01')];
    expect(pickVersion([v1, v2], 'he', reviews, false)?.id).toBe('v1');
    expect(stateOf(v2, 'he', reviews)).toBe('draft');
    const row = buildQueue('learn', [{ id: 'i1', versions: [v1, v2] }], reviews).find(r => r.locale === 'he')!;
    expect(row).toMatchObject({ versionId: 'v2', state: 'draft', liveVersion: 1, previousVersionId: 'v1' }); expect(row.history).toHaveLength(1);
    const later = [...reviews, rev('v2', 'he', 'changes_requested', '2027-01-03')];
    expect(pickVersion([v1, v2], 'he', later, false)?.id).toBe('v1');
    expect(pickVersion([v1, v2], 'he', [...later, rev('v2', 'he', 'approved', '2027-01-04')], false)?.id).toBe('v2');
    expect(pickVersion([v1, v2], 'he', [...reviews, rev('v1', 'he', 'rejected', '2027-01-05')], false)).toBeUndefined();
  });
  it('filters by domain, language and state and lists changed parts', () => {
    const rows = [...buildQueue('learn', [{ id: 'i1', versions: [v1] }], [rev('v1', 'he', 'approved', '2027-01-01')]), ...buildQueue('court', [{ id: 'e1', versions: [v('x1', 1, ['he'])] }], [])];
    expect(rows).toHaveLength(6);
    expect(filterQueue(rows, { domain: 'learn', locale: '', state: '' })).toHaveLength(3);
    expect(filterQueue(rows, { domain: '', locale: 'he', state: 'approved' }).map(r => r.domain)).toEqual(['learn']);
    expect(filterQueue(rows, { domain: 'court', locale: '', state: 'missing' })).toHaveLength(2);
    expect(changedParts(receptionLessonHe, { ...receptionLessonHe, summary: 'x', easier: undefined })).toEqual(['easier', 'summary']);
    expect(changedParts(receptionLessonHe, receptionLessonHe)).toEqual([]);
  });
  it('the Hebrew reception fixture fits the lesson format and 7/10 shows as 70%', () => {
    expect(localeLessonSchema.safeParse(receptionLessonHe).success).toBe(true);
    expect(receptionLessonHe.title).toBe('קבלה למטרה'); expect(receptionLessonHe.steps[0]).toBe('כוון את משטח האמות למטרה');
    expect(formatGaps(receptionLessonHe)).toEqual([]);
    expect(formatGaps({ title: 't', summary: 's', steps: ['one'] })).toEqual(['cues', 'mistake', 'practice', 'quiz']);
    expect(percent(7, 10)).toBe(70); expect(percent(0, 0)).toBeNull(); expect(percent(11, 10)).toBeNull();
  });
  it('the correct answer is absent from learner data, including hidden fields, and grading explains after submission', () => {
    const payload = stripAnswers({ he: { ...receptionLessonHe, quiz: receptionLessonHe.quiz.map(q => ({ ...q, correct: q.a, explanation: 'secret', answerKey: [q.a] })) }, ru: { title: 't', summary: 's', steps: ['a'] } });
    const json = JSON.stringify(payload);
    expect(json).not.toMatch(/"a":|correct|answerKey|secret/);
    expect(payload.he.quiz.map(q => Object.keys(q))).toEqual([['q', 'o'], ['q', 'o']]);
    expect(payload.he.quiz[0]?.o).toHaveLength(3); expect(payload.ru).toEqual({ title: 't', summary: 's', steps: ['a'] });
    expect(gradeDetail(receptionLessonHe.quiz, [0, 0])).toEqual({ correct: 1, total: 2, results: [false, true], key: [1, 0] });
  });
  it('continue learning picks the first lesson without a completion', () => {
    const rows = [{ version: { id: 'a' } }, { version: { id: 'b' } }];
    expect(nextLesson(rows, [{ version_id: 'a' }])?.version.id).toBe('b'); expect(nextLesson(rows, [{ version_id: 'a' }, { version_id: 'b' }])).toBeUndefined();
  });
});

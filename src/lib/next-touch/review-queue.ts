/**
 * Content review queue rules. Pure and deterministic; nothing here approves, grants a scope or publishes.
 * A review belongs to one exact version in one language, so a revised draft never inherits an approval
 * and never replaces the version learners currently see.
 */
export type Locale = 'he' | 'ru' | 'en';
export const QUEUE_LOCALES: Locale[] = ['he', 'ru', 'en'];
export type QueueDomain = 'learn' | 'court' | 'strength' | 'wellness';
export type QueueState = 'missing' | 'draft' | 'approved' | 'changes_requested' | 'rejected';
export type QReview = { version_id: string; locale: string; decision: string; note?: string | null; created_at: string; reviewer_id?: string | null };
export type QVersion = { id: string; version: number; texts: unknown; created_by: string | null };
export type QueueRow = { domain: QueueDomain; itemId: string; slug: string | null; topic: string | null; versionId: string; version: number; locale: Locale; state: QueueState; title: string; authorId: string | null; previousVersionId: string | null; liveVersion: number | null; history: QReview[] };
export type Scope = { domain: string; locale: string; revoked_at?: string | null };

const text = (v: QVersion, l: string) => (v.texts && typeof v.texts === 'object' ? (v.texts as Record<string, unknown>)[l] : undefined);
export function stateOf(v: QVersion, locale: string, reviews: QReview[]): QueueState {
  if (!text(v, locale)) return 'missing';
  const last = reviews.filter(r => r.version_id === v.id && r.locale === locale).sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1);
  return last?.decision === 'approved' || last?.decision === 'changes_requested' || last?.decision === 'rejected' ? last.decision : 'draft';
}
/** The version a learner gets in a language: the newest one approved in that language, or nothing. Staff authors get the newest version. */
export function pickVersion<V extends QVersion>(versions: V[], locale: string, reviews: QReview[], author: boolean): V | undefined {
  const sorted = [...versions].sort((a, b) => b.version - a.version);
  return author ? sorted[0] : sorted.find(v => stateOf(v, locale, reviews) === 'approved');
}
/** One row per item and language for its newest version, with what learners currently see beside it. */
export function buildQueue<V extends QVersion>(domain: QueueDomain, items: { id: string; slug?: string | null; topic?: string | null; versions: V[] }[], reviews: QReview[]): QueueRow[] {
  return items.flatMap(item => {
    const sorted = [...item.versions].sort((a, b) => b.version - a.version); const newest = sorted[0]; if (!newest) return [];
    return QUEUE_LOCALES.map(locale => {
      const t = (text(newest, locale) ?? text(newest, 'en') ?? text(newest, 'he') ?? {}) as { title?: string };
      return { domain, itemId: item.id, slug: item.slug ?? null, topic: item.topic ?? null, versionId: newest.id, version: newest.version, locale, state: stateOf(newest, locale, reviews), title: t.title ?? '—', authorId: newest.created_by, previousVersionId: sorted[1]?.id ?? null, liveVersion: pickVersion(sorted, locale, reviews, false)?.version ?? null, history: reviews.filter(r => r.locale === locale && sorted.some(v => v.id === r.version_id)).sort((a, b) => b.created_at.localeCompare(a.created_at)) };
    });
  });
}
export type QueueFilter = { domain: QueueDomain | ''; locale: Locale | ''; state: QueueState | '' };
export function filterQueue(rows: QueueRow[], f: QueueFilter): QueueRow[] { return rows.filter(r => (!f.domain || r.domain === f.domain) && (!f.locale || r.locale === f.locale) && (!f.state || r.state === f.state)); }
export type GateReason = 'noScope' | 'ownWork' | 'missing';
/** May this user decide on this row? Needs an active scope for exactly this domain and language, and it cannot be their own work. */
export function reviewGate(row: Pick<QueueRow, 'domain' | 'locale' | 'state' | 'authorId'>, userId: string, scopes: Scope[]): { allowed: boolean; reason: GateReason | null } {
  if (!scopes.some(s => s.domain === row.domain && s.locale === row.locale && !s.revoked_at)) return { allowed: false, reason: 'noScope' };
  if (row.state === 'missing') return { allowed: false, reason: 'missing' };
  if (row.authorId === userId) return { allowed: false, reason: 'ownWork' };
  return { allowed: true, reason: null };
}
/** Top-level parts of a language's text that differ between two versions. */
export function changedParts(prev: unknown, next: unknown): string[] {
  const a = (prev ?? {}) as Record<string, unknown>; const b = (next ?? {}) as Record<string, unknown>;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort();
}

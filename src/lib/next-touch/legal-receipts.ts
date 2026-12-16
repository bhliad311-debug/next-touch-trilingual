/**
 * Reference behaviour for versioned legal receipts, mirrored by docs/drafts/sprint-17-legal-receipts.sql.
 * Pure and NOT connected to any screen or backend: it defines and tests the contract a server function must keep
 * (actor, subject, purpose, document version and language, server time, decision, supersession, withdrawal).
 * No signature image and no device identifier is part of a receipt.
 */
import type { Purpose } from './legal-model';

export type ReceiptPurpose = 'terms' | 'privacy' | Purpose;
export type Decision = 'accepted' | 'declined' | 'withdrawn';
export type Receipt = { id: string; operationId: string; actorId: string; subjectId: string; purpose: ReceiptPurpose; version: string; locale: 'he' | 'ru' | 'en'; decision: Decision; at: string; supersedes: string | null };
export type ReceiptRequest = Omit<Receipt, 'id' | 'at' | 'supersedes'>;
export type ReceiptStore = { receipts: Receipt[] };
/** Supplied by the server at write time: never by the browser. */
export type ReceiptContext = { now: string; newId: () => string; approvedVersion: (purpose: ReceiptPurpose, locale: Receipt['locale']) => string | null; mayDecide: (actorId: string, subjectId: string, purpose: ReceiptPurpose) => boolean };
export type ReceiptError = 'forbidden' | 'noApprovedText' | 'staleVersion' | 'conflict' | 'nothingToWithdraw';
const same = (a: ReceiptRequest, b: Receipt) => a.actorId === b.actorId && a.subjectId === b.subjectId && a.purpose === b.purpose && a.version === b.version && a.locale === b.locale && a.decision === b.decision;
/** Newest receipt for a subject and purpose: the one no other receipt supersedes. */
export function current(store: ReceiptStore, subjectId: string, purpose: ReceiptPurpose): Receipt | null {
  const superseded = new Set(store.receipts.map(r => r.supersedes));
  return store.receipts.filter(r => r.subjectId === subjectId && r.purpose === purpose && !superseded.has(r.id)).sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
}
/**
 * Writes one receipt or changes nothing. A repeated operation id with the same payload returns the first receipt
 * (a retry, not a second write); with a different payload it is a conflict. The same decision for the same version
 * is not written twice. Only the approved current version in the stated language can be answered.
 */
export function record(store: ReceiptStore, req: ReceiptRequest, ctx: ReceiptContext): { ok: true; store: ReceiptStore; receipt: Receipt; written: boolean } | { ok: false; store: ReceiptStore; error: ReceiptError } {
  const fail = (error: ReceiptError) => ({ ok: false as const, store, error });
  const replay = store.receipts.find(r => r.operationId === req.operationId);
  if (replay) return same(req, replay) ? { ok: true, store, receipt: replay, written: false } : fail('conflict');
  if ((req.purpose === 'terms' || req.purpose === 'privacy') && req.actorId !== req.subjectId) return fail('forbidden');
  if (!ctx.mayDecide(req.actorId, req.subjectId, req.purpose)) return fail('forbidden');
  const approved = ctx.approvedVersion(req.purpose, req.locale); const latest = current(store, req.subjectId, req.purpose);
  if (req.decision === 'withdrawn') { if (!latest || latest.decision !== 'accepted') return fail('nothingToWithdraw'); }
  else { if (approved === null) return fail('noApprovedText'); if (req.version !== approved) return fail('staleVersion'); }
  if (latest && same(req, latest)) return { ok: true, store, receipt: latest, written: false };
  const receipt: Receipt = { ...req, id: ctx.newId(), at: ctx.now, supersedes: latest?.id ?? null };
  return { ok: true, store: { receipts: [...store.receipts, receipt] }, receipt, written: true };
}
/** Receipts a viewer may read: their own, and a subject's only where the server says this viewer may read that subject. */
export function readable(store: ReceiptStore, viewerId: string, mayRead: (viewerId: string, subjectId: string) => boolean): Receipt[] {
  return store.receipts.filter(r => r.actorId === viewerId || r.subjectId === viewerId || mayRead(viewerId, r.subjectId));
}

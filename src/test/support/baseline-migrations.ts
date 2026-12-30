import type { Journal } from './disposable-stack';

/** Reviewed changes recorded after the installed bundle, in order. Anything else after entry 42 is refused. */
export const FOLLOW_UPS = ['0043_narrow_suspended_and_permission_reads', '0044_beta_weekly_missions', '0045_staff_record_integrity', '0046_beta_smart_training'];
/** Canonical tests exercise the original schema before the separately tested installed bundle. */
export function baselineJournal(journal: Journal, read: (path: string) => string | null): Journal {
  if (journal.entries.length <= 32) return journal;
  if (journal.entries.length < 43 || journal.entries.length > 43 + FOLLOW_UPS.length) throw new Error('Unexpected installed migration chain');
  const manifest = JSON.parse(read('docs/install/stage-16b/MANIFEST.json') ?? '');
  if (!Array.isArray(manifest.install) || manifest.install.length !== 11) throw new Error('Invalid bundle manifest');
  for (let i = 0; i < journal.entries.length; i++) {
    const entry = journal.entries[i]!;
    if (entry.idx !== i) throw new Error('Migration order mismatch');
    if (i < 32) continue;
    if (i >= 43) { if (entry.tag !== FOLLOW_UPS[i - 43] || !read('drizzle/migrations/' + entry.tag + '.sql')) throw new Error('Unexpected follow-up migration'); continue; }
    const item = manifest.install[i - 32];
    if (entry.tag + '.sql' !== item.file) throw new Error('Bundle migration order mismatch');
    const source = read('drizzle/migrations/' + entry.tag + '.sql');
    const reviewed = read('docs/install/stage-16b/' + item.file);
    if (!source || source !== reviewed) throw new Error('Installed migration differs from reviewed bundle');
  }
  return { ...journal, entries: journal.entries.slice(0, 32) };
}

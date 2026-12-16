/**
 * The pinned database baseline: 13 suites, 87 database cases. These numbers are the expectation the
 * isolated run is judged against; they are not edited to fit a result or a draft.
 * A database case is one that the offline run skips (it needs a target). Everything else in those
 * files is a pure test and is reported separately.
 */
export const DB_BASELINE: Record<string, number> = {
  'next-touch-account-security.test.ts': 1, 'next-touch-catalog.test.ts': 6, 'next-touch-court-advanced.test.ts': 4, 'next-touch-court.test.ts': 9,
  'next-touch-development.test.ts': 7, 'next-touch-family.test.ts': 8, 'next-touch-habits.test.ts': 4, 'next-touch-learn.test.ts': 5, 'next-touch-media.test.ts': 7,
  'next-touch-owner-security.test.ts': 10, 'next-touch-progress.test.ts': 8, 'next-touch-strength.test.ts': 3, 'next-touch-team-security.test.ts': 15,
};
export const DB_BASELINE_TOTAL = 87;
export type VitestJson = { testResults?: { name: string; assertionResults?: { fullName: string; status: string }[] }[] };
export type SuiteReport = { suite: string; expected: number; classified: number; passed: number; failed: number; skipped: number; missing: number; pureTotal: number; purePassed: number; added: number; firstFailure: string | null };
export type BaselineReport = { ok: boolean; suites: SuiteReport[]; totals: { expected: number; passed: number; failed: number; skipped: number; missing: number; pure: number; purePassed: number; added: number }; problems: string[] };

const base = (p: string) => p.split('/').pop() as string;
const index = (j: VitestJson | null) => new Map((j?.testResults ?? []).map(r => [base(r.name), r.assertionResults ?? []]));
/** Titles only, shortened, with anything that looks like an id, address or token masked. Never messages or logs. */
export const sanitize = (title: string) => title.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22,}/gi, '<id>').replace(/\b[a-z]+:\/\/\S+/gi, '<address>').replace(/[A-Za-z0-9_-]{32,}/g, '<redacted>').replace(/[|`<>]/g, m => (m === '<' || m === '>' ? m : ' ')).slice(0, 140);

/**
 * `offline` is the same 13 files run with no target (database cases skipped): it classifies which cases are
 * database cases. `db` is the unchanged `test:db` run. The baseline holds only if every expected database
 * case was collected and passed; a missing, skipped, uncollected or failed case fails it.
 */
export function evaluateBaseline(offline: VitestJson | null, db: VitestJson | null): BaselineReport {
  const off = index(offline); const run = index(db); const problems: string[] = [];
  if (!offline) problems.push('classification run produced no result'); if (!db) problems.push('database run produced no result');
  const suites = Object.entries(DB_BASELINE).map(([suite, expected]): SuiteReport => {
    const o = off.get(suite); const r = run.get(suite);
    if (!o) problems.push(`${suite}: not collected in the classification run`); if (!r) problems.push(`${suite}: not collected in the database run`);
    const dbNames = (o ?? []).filter(a => a.status !== 'passed' && a.status !== 'failed').map(a => a.fullName); const pureNames = (o ?? []).filter(a => a.status === 'passed' || a.status === 'failed').map(a => a.fullName);
    if (o && dbNames.length !== expected) problems.push(`${suite}: ${dbNames.length} database cases classified, ${expected} expected`);
    const status = new Map((r ?? []).map(a => [a.fullName, a.status]));
    const passed = dbNames.filter(n => status.get(n) === 'passed').length; const failedNames = dbNames.filter(n => status.get(n) === 'failed'); const missing = dbNames.filter(n => !status.has(n)).length;
    const skipped = dbNames.length - passed - failedNames.length - missing; const purePassed = pureNames.filter(n => status.get(n) === 'passed').length;
    const known = new Set([...dbNames, ...pureNames]); const added = (r ?? []).filter(a => !known.has(a.fullName)).length;
    if (failedNames.length) problems.push(`${suite}: ${failedNames.length} database case(s) failed`); if (skipped) problems.push(`${suite}: ${skipped} database case(s) skipped`); if (missing && r) problems.push(`${suite}: ${missing} database case(s) not collected`);
    if (r && purePassed !== pureNames.length) problems.push(`${suite}: ${pureNames.length - purePassed} pure test(s) did not pass`);
    return { suite, expected, classified: dbNames.length, passed, failed: failedNames.length, skipped, missing, pureTotal: pureNames.length, purePassed, added, firstFailure: failedNames[0] ? sanitize(failedNames[0]) : null };
  });
  const sum = (k: keyof SuiteReport) => suites.reduce((n, s) => n + (s[k] as number), 0);
  const totals = { expected: sum('expected'), passed: sum('passed'), failed: sum('failed'), skipped: sum('skipped'), missing: sum('missing'), pure: sum('pureTotal'), purePassed: sum('purePassed'), added: sum('added') };
  if (totals.expected !== DB_BASELINE_TOTAL) problems.push('pinned baseline total is inconsistent');
  if (totals.passed !== DB_BASELINE_TOTAL && !problems.length) problems.push('not every expected database case passed');
  return { ok: problems.length === 0, suites, totals, problems };
}
/** Sanitized job summary: suite names, counts and first failing titles only. */
export function baselineSummary(r: BaselineReport, meta: { migrations: number; revision: string }): string {
  return [`## NEXT TOUCH database baseline — ${r.ok ? 'PASS' : 'FAIL'}`, '', `Revision ${sanitize(meta.revision).slice(0, 12)} · ${meta.migrations} repository migrations applied to a disposable local stack, plus one test-only sentinel that is not a migration.`, '',
    '| Suite | Database cases expected | Passed | Failed | Skipped | Not collected | Pure tests passed | Newly added tests |', '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...r.suites.map(s => `| ${s.suite.replace('next-touch-', '').replace('.test.ts', '')} | ${s.expected} | ${s.passed} | ${s.failed} | ${s.skipped} | ${s.missing} | ${s.purePassed}/${s.pureTotal} | ${s.added} |`),
    `| **Total** | **${r.totals.expected}** | **${r.totals.passed}** | **${r.totals.failed}** | **${r.totals.skipped}** | **${r.totals.missing}** | **${r.totals.purePassed}/${r.totals.pure}** | **${r.totals.added}** |`, '',
    ...(r.problems.length ? ['### Problems', ...r.problems.map(p => `- ${sanitize(p)}`), ''] : []),
    ...(r.suites.some(s => s.firstFailure) ? ['### First failing case per suite (title only)', ...r.suites.filter(s => s.firstFailure).map(s => `- ${s.suite}: ${s.firstFailure}`), ''] : []),
  ].join('\n');
}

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
/**
 * Database cases added after the baseline was pinned. They are judged by the same rules and must all pass, but they are
 * counted and reported apart: they never fill a gap in the pinned 87 and the pinned numbers above never change for them.
 */
export const DB_ADDITIONS: Record<string, number> = { 'next-touch-match.test.ts': 10 };
export const DB_ADDITIONS_TOTAL = 10;
export type VitestJson = { success?: unknown; numFailedTestSuites?: unknown; numRuntimeErrorTestSuites?: unknown; testResults?: { name: string; status?: string; assertionResults?: { fullName: string; status: string }[] }[] };
/** Exit status of each Vitest process. `null` means the process did not complete; an absent status is treated the same way. */
export type RunExits = { offline: number | null; db: number | null };
export type RunHealth = { exit: number | null; report: 'ok' | 'missing' | 'malformed' | 'failed' };
export type SuiteReport = { suite: string; expected: number; classified: number; passed: number; failed: number; skipped: number; missing: number; pureTotal: number; purePassed: number; added: number; firstFailure: string | null };
export type BaselineReport = { ok: boolean; process: { offline: RunHealth; db: RunHealth }; suites: SuiteReport[]; additions: SuiteReport[]; totals: { expected: number; passed: number; failed: number; skipped: number; missing: number; pure: number; purePassed: number; added: number }; problems: string[] };

const base = (p: string) => p.split('/').pop() as string;
const index = (j: VitestJson | null) => new Map((j?.testResults ?? []).map(r => [base(r.name), r.assertionResults ?? []]));
/** Titles only, shortened, with anything that looks like an id, address or token masked. Never messages or logs. */
export const sanitize = (title: string) => title.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22,}/gi, '<id>').replace(/\b[a-z]+:\/\/\S+/gi, '<address>').replace(/[A-Za-z0-9_-]{32,}/g, '<redacted>').replace(/[|`<>]/g, m => (m === '<' || m === '>' ? m : ' ')).slice(0, 140);

const wellFormed = (j: unknown): j is VitestJson & { testResults: NonNullable<VitestJson['testResults']> } => {
  if (typeof j !== 'object' || j === null) return false; const r = (j as { testResults?: unknown }).testResults; if (!Array.isArray(r) || typeof (j as { success?: unknown }).success !== 'boolean') return false;
  return r.every(x => typeof x === 'object' && x !== null && typeof (x as { name?: unknown }).name === 'string' && Array.isArray((x as { assertionResults?: unknown }).assertionResults)
    && ((x as { assertionResults: unknown[] }).assertionResults).every(a => typeof a === 'object' && a !== null && typeof (a as { fullName?: unknown }).fullName === 'string' && typeof (a as { status?: unknown }).status === 'string'));
};
/**
 * Process and report health of one run, judged before any case is counted. A run is healthy only when its process
 * exited with status 0 and its report is well formed, says it succeeded and names no failed suite or runtime error.
 * Passing assertion rows never outweigh an unsuccessful process or report.
 */
function runHealth(label: string, report: unknown, exit: number | null, problems: string[]): { health: RunHealth; usable: VitestJson | null } {
  if (exit === null || !Number.isInteger(exit)) problems.push(`${label} run process did not complete`); else if (exit !== 0) problems.push(`${label} run process exited unsuccessfully`);
  const status = exit === null || !Number.isInteger(exit) ? null : exit;
  if (report === null || report === undefined) { problems.push(`${label} run produced no result`); return { health: { exit: status, report: 'missing' }, usable: null }; }
  if (!wellFormed(report)) { problems.push(`${label} run result is malformed`); return { health: { exit: status, report: 'malformed' }, usable: null }; }
  let failed = false;
  if (report.success !== true) { problems.push(`${label} run reported failure`); failed = true; }
  const failedSuites = Math.max(report.testResults.filter(r => r.status !== undefined && r.status !== 'passed').length, typeof report.numFailedTestSuites === 'number' ? report.numFailedTestSuites : 0);
  if (failedSuites > 0) { problems.push(`${label} run has ${failedSuites} failed suite(s)`); failed = true; }
  if (report.numFailedTestSuites !== undefined && typeof report.numFailedTestSuites !== 'number') { problems.push(`${label} run result is malformed`); failed = true; }
  if (report.numRuntimeErrorTestSuites !== undefined && report.numRuntimeErrorTestSuites !== 0) { problems.push(`${label} run had runtime errors`); failed = true; }
  for (const r of report.testResults) { const names = (r.assertionResults ?? []).map(a => a.fullName); if (new Set(names).size !== names.length) { problems.push(`${base(r.name)}: duplicate case title in the ${label} run`); failed = true; } }
  const files = report.testResults.map(r => base(r.name)); if (new Set(files).size !== files.length) { problems.push(`${label} run lists a suite more than once`); failed = true; }
  return { health: { exit: status, report: failed ? 'failed' : 'ok' }, usable: report };
}

/**
 * `offline` is the same 13 files run with no target (database cases skipped): it classifies which cases are
 * database cases. `db` is the unchanged `test:db` run. The baseline holds only if every expected database
 * case was collected and passed; a missing, skipped, uncollected or failed case fails it. It also fails closed
 * when either process was unsuccessful or either report is missing, malformed or says it failed, whatever the rows say.
 * Raw reports are never printed: only suite names, counts and sanitized titles leave this module.
 */
export function evaluateBaseline(offlineReport: unknown, dbReport: unknown, exits: RunExits = { offline: null, db: null }): BaselineReport {
  const problems: string[] = [];
  const o = runHealth('classification', offlineReport, exits.offline, problems); const d = runHealth('database', dbReport, exits.db, problems);
  const offline = o.usable; const db = d.usable; const off = index(offline); const run = index(db);
  const judge = ([suite, expected]: [string, number]): SuiteReport => {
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
  };
  const suites = Object.entries(DB_BASELINE).map(judge); const additions = Object.entries(DB_ADDITIONS).map(judge);
  const sum = (k: keyof SuiteReport) => suites.reduce((n, s) => n + (s[k] as number), 0);
  const totals = { expected: sum('expected'), passed: sum('passed'), failed: sum('failed'), skipped: sum('skipped'), missing: sum('missing'), pure: sum('pureTotal'), purePassed: sum('purePassed'), added: sum('added') };
  if (totals.expected !== DB_BASELINE_TOTAL) problems.push('pinned baseline total is inconsistent');
  if (totals.passed !== DB_BASELINE_TOTAL && !problems.length) problems.push('not every expected database case passed');
  const extra = additions.reduce((n, x) => n + x.passed, 0);
  if (additions.reduce((n, x) => n + x.expected, 0) !== DB_ADDITIONS_TOTAL) problems.push('added database case total is inconsistent');
  if (extra !== DB_ADDITIONS_TOTAL && !problems.length) problems.push('not every added database case passed');
  return { ok: problems.length === 0, process: { offline: o.health, db: d.health }, suites, additions, totals, problems };
}
const show = (h: RunHealth) => `exit ${h.exit === null ? 'none' : h.exit === 0 ? '0' : 'non-zero'}, report ${h.report}`;
/** Sanitized job summary: suite names, counts and first failing titles only. */
export function baselineSummary(r: BaselineReport, meta: { migrations: number; revision: string }): string {
  return [`## NEXT TOUCH database baseline — ${r.ok ? 'PASS' : 'FAIL'}`, '', `Revision ${sanitize(meta.revision).slice(0, 12)} · ${meta.migrations} repository migrations applied to a disposable local stack, plus one test-only sentinel that is not a migration.`, '',
    `Process: classification ${show(r.process.offline)} · database ${show(r.process.db)}.`, '',
    '| Suite | Database cases expected | Passed | Failed | Skipped | Not collected | Pure tests passed | Newly added tests |', '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...r.suites.map(s => `| ${s.suite.replace('next-touch-', '').replace('.test.ts', '')} | ${s.expected} | ${s.passed} | ${s.failed} | ${s.skipped} | ${s.missing} | ${s.purePassed}/${s.pureTotal} | ${s.added} |`),
    `| **Total** | **${r.totals.expected}** | **${r.totals.passed}** | **${r.totals.failed}** | **${r.totals.skipped}** | **${r.totals.missing}** | **${r.totals.purePassed}/${r.totals.pure}** | **${r.totals.added}** |`, '',
    '### Database cases added after the pinned baseline (counted apart, all required)', '', '| Suite | Database cases expected | Passed | Failed | Skipped | Not collected | Pure tests passed |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...r.additions.map(x => `| ${x.suite.replace('next-touch-', '').replace('.test.ts', '')} | ${x.expected} | ${x.passed} | ${x.failed} | ${x.skipped} | ${x.missing} | ${x.purePassed}/${x.pureTotal} |`), '',
    ...(r.problems.length ? ['### Problems', ...r.problems.map(p => `- ${sanitize(p)}`), ''] : []),
    ...([...r.suites, ...r.additions].some(s => s.firstFailure) ? ['### First failing case per suite (title only)', ...[...r.suites, ...r.additions].filter(s => s.firstFailure).map(s => `- ${s.suite}: ${s.firstFailure}`), ''] : []),
  ].join('\n');
}

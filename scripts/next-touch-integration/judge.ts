// Judges one scratch run with the repository's own pinned-baseline evaluator (unchanged). Prints counts and sanitized
// titles only. Usage: bun judge.ts <classification.json> <database.json> <classification exit> <database exit>
import { readFileSync } from 'node:fs';
import { evaluateBaseline } from '../../src/test/support/db-baseline';
const [off, db, eo, ed] = process.argv.slice(2); const read = (p: string) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const r = evaluateBaseline(read(off as string), read(db as string), { offline: Number(eo), db: Number(ed) });
console.log(JSON.stringify({ ok: r.ok, totals: r.totals, process: r.process, suites: [...r.suites, ...r.additions].map(s => ({ suite: s.suite, expected: s.expected, passed: s.passed, failed: s.failed, skipped: s.skipped, missing: s.missing })), problems: r.problems }));

# src/test
- Tests: `bun run test` is offline only; database suites get their target solely from `dbTarget()` after the `db-target.ts` gate (`bun run test:db`), never from app credentials — tests once wrote to the live backend.
- Disposable stack: only `scripts/next-touch-test-db.ts` creates or removes it, from plans accepted by pure `support/disposable-stack.ts`; teardown needs a marker + manifest match, and schema drafts live in `docs/drafts/`, never in `drizzle/migrations`, until proven on that stack.
- Stack orchestration lives in `support/stack-runner.ts` with injected effects (test with fakes); the pinned 13-suite / 87-case baseline in `support/db-baseline.ts` is never edited to fit a result; stack CLI output is never forwarded.
- The baseline fails closed: both Vitest exit statuses and report health (success flag, failed suites, runtime errors, shape, duplicates) are judged before any row is counted; raw reports are never printed.

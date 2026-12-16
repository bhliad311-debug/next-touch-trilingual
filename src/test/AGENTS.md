# src/test
- Tests: `bun run test` is offline only; database suites get their target solely from `dbTarget()` after the `db-target.ts` gate (`bun run test:db`), never from app credentials — tests once wrote to the live backend.
- Disposable stack: only `scripts/next-touch-test-db.ts` creates or removes it, from plans accepted by pure `support/disposable-stack.ts`; teardown needs a marker + manifest match, and schema drafts live in `docs/drafts/`, never in `drizzle/migrations`, until proven on that stack.

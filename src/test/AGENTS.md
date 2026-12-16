# src/test
- Tests: `bun run test` is offline only; database suites get their target solely from `dbTarget()` after the `db-target.ts` gate (`bun run test:db`), never from app credentials — tests once wrote to the live backend.

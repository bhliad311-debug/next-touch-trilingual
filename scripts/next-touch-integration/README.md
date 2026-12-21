# NEXT TOUCH · 06A integration rehearsal

This folder is test tooling, never imported by the app. It does not contact Cloud, read app configuration, change a
release gate, install hosted SQL or run a GitHub workflow. Use **existing local binaries**; the commands fetch nothing.

- `suites.py`: scratch PostgreSQL + PostgREST + stand-in auth gateway, pinned suites unchanged. Reports baseline 87 and
  added match 10 separately via the existing evaluator. Four environments: original migrations, five drafts with old
  fixtures, drafts plus own-receipt fixture, fresh drafts plus family-path fixture. Any unhealthy environment exits 1.
- `journey.py`: same local REST layer, a single family/workout flow with second-sign-in readbacks. Authentication is
  explicitly mocked. Trusted synthetic wording/reviewer/switch exceptions are printed. Media checks the DB permission,
  not actual storage bytes or production server functions.
- `impact.py`: pre-existing approved accounts, read-only aggregate preflight, impact, recovery, then all five rollbacks
  in reverse. Full catalog signatures and row digests, not just counts. `--sql-only` needs no PostgREST: socket-only
  PostgreSQL with session-setting auth. It cannot prove HTTP or real sign-in.
- `socket_db.py`: SQL-only fallback. `lib.py`: shared helpers. `judge.ts`: existing baseline evaluator bridge.
- `post-draft-receipts.setup.ts`, `synthetic-prerequisites.sql`, `synthetic-switch-override.sql`: separately labelled
  integration fixtures. No canonical suite/assertion or policy is altered. Family fixture adds extra linked synthetic
  athletes, so canonical exact-roster/link expectations legitimately fail. Do not interpret that as production leakage.
- `test_tools.py`: offline extraction/isolation regression tests.

```sh
# Set these to binaries ALREADY present locally. No install/download command belongs in this rehearsal.
PG=/path/to/postgresql/bin
PR=/path/to/postgrest
python3 -B scripts/next-touch-integration/test_tools.py
python3 -B scripts/next-touch-integration/suites.py --pg-bin "$PG" --postgrest "$PR"
# Exit 1 is expected until the full baseline is green; raw reports stay in /tmp/nt06a, never print them.
python3 -B scripts/next-touch-integration/journey.py --pg-bin "$PG" --postgrest "$PR"
python3 -B scripts/next-touch-integration/impact.py --pg-bin "$PG" --postgrest "$PR"
# When PostgREST is absent: SQL-only impact/rollback; HTTP suite/journey checks are NOT RUN.
python3 -B scripts/next-touch-integration/impact.py --pg-bin "$PG" --sql-only
python3 -B scripts/verify-beta-02b-03-drafts.py --pg-bin "$PG"
bun run test --maxWorkers=2
bun run build
```

All scratch processes are stopped and their temporary database removed in `finally`. `journey.py --keep` is for an
operator actively inspecting synthetic data; stop that target with `lib.stop(PG)` before ending a rehearsal. Do not
use it for unattended work. The socket-only fallback has no keep option. Python bytecode must not be committed.

The canonical manual GitHub workflow runs default-branch tracked migrations only. It was NOT invoked and cannot certify
the beta commit, these drafts or these scratch fixtures. No passing scratch result substitutes for that baseline.

## Stage 16B additions

- `bundle.py`: builds and checks `docs/install/stage-16b` from the 11 compatible drafts; refuses superseded ones.
- `install_rehearsal.py --pg-bin <dir>`: installation, four-account transition, owner access, backup and restore on a
  throwaway real PostgreSQL through Drizzle's migrator. `chain_on_pg.py --pg-bin <dir>`: `chain.mjs` on a real server
  with the bundle (`real_pg.mjs` is the loopback-only bridge). `suites.py --bundle`: pinned suites after the bundle.
- The stand-in sign-in now records a confirmed e-mail when asked, as the real service does; `0037` reads that field.
- None of this is the disposable full stack: no real sign-in, storage or API. Report it as database rehearsal evidence.


## Current full-stack journey

After `bun scripts/next-touch-test-db.ts setup` and a successful unchanged `test:db:isolated`, run
`bun scripts/next-touch-test-db.ts journey`. Only the verified disposable stack is accepted. It installs the current
bundle there (not Cloud), authenticates synthetic accounts through the real local Auth service, and exercises REST,
private Storage, family/coaching invitations, reviewed workouts and own youth-match counts/landings with withdrawal.
The new installed-stack checks are reported separately from the unchanged original 87+10. Teardown is still mandatory.
Do not call `full-stack.mjs` with app credentials; it has no app fallback and independently requires matching local
REST and SQL sentinels. `NEXT TOUCH beta gate` runs these steps automatically on the beta branch.


`node scripts/next-touch-integration/native-restore.mjs /absolute/path/to/pg-17.12/bin` runs a non-root,
loopback-only native PostgreSQL cluster, installs the original migration ledger plus current bundle, then verifies
stopped-cluster physical backups/restores before and after installation using catalog signatures and all-row digests.
Binaries must already be available. It creates/removes only its temporary cluster. These are local physical copies,
not evidence for the managed Cloud backup/export service.

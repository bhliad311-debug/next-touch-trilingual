# NEXT TOUCH — Sprint 10: owner approval accuracy and a runnable database verification path

Starting revision: `b226955` (as stated; working tree clean, no drift). No live or shared backend was contacted, no app credential or env file was read, nothing was published, deployed, sent, approved or provisioned, and the workflow was not triggered. No attempt was made to start Docker here.

| Part | Status |
| --- | --- |
| 1. Owner decision flow | **Done at rules, server-check and mocked-UI level. Database execution: UNTESTED (blocked).** One action deliberately disabled. |
| 2. Isolated runner and manual workflow | **Tooling Done and offline-tested. Run: BLOCKED here, never executed anywhere.** |
| 3. Signed-in synthetic browser flow | **UNTESTED** (needs the isolated stack) |

## 1. Owner decision flow

### Reproduced first (old code, before any change)
1. A coach grant was offered for a **suspended** account and produced a request.
2. The grant request carried the account state from the screen's cached copy, so the database function would rewrite the state — a stale grant could undo a suspension.
3. Approving an account that **already had a coach membership** produced a plain approval while the screen said "Approval does not grant coaching".

### What changed
- **Named effects.** Before approval or reactivation the review panel lists every role and named team that becomes active, marks coaching as already assigned or granted by this decision, and states plainly when no coaching becomes active. The generic sentence is gone.
- **Separate confirmations.** Identity is confirmed once; each coaching team that becomes active has its own tick. Confirm stays disabled, with the reason shown, until all are ticked.
- **Ordinary approval** (pending, rejected or suspended → approved) offers adult player, trainee or parent as initial access, or uses existing access. It can never add coaching.
- **Coach-only onboarding** is a distinct decision for a **pending** account: named team, coaching tick, identity tick, and a final sentence saying it approves the account and makes it a coach of that team. No other role is invented. It is one database call, so the membership and the approval are written together.
- **Generic coach grant removed.** It no longer exists for pending, suspended or rejected accounts at any layer of the app. For an already **approved** account it is shown but **disabled with the reason** (see below). An approved owner coaching a team still uses the existing dedicated self-assignment in the court screen, untouched.
- **Server check at write time.** `decideAccount` re-reads the account's state, owner role and access as the caller and compares them with what the owner was shown (`expectedState`, `expectedScopes`) and with the coaching teams acknowledged. Any difference returns "changed before saving" with nothing written; the screen then refreshes and says so. The browser never supplies the state for a coach grant.
- **More entry.** One small owner-authorized count request (pending account ids and owner ids only), keyed by account, not polled; no directory and no history. If the count is unavailable the entry shows without it. Nothing renders for non-owners.
- **Counts.** The accounts tab shows per-state counts that exclude owner accounts; the owner warning counts distinct owner accounts regardless of state.

### Disabled action
**Adding a coach team to an already approved account.** The only database path re-sends an account state, so it cannot be made safe on the current schema. It stays off (`COACH_GRANT_ENFORCED = false`) until `owner_grant_coach` in the draft is proven on the isolated stack. Consequence today: an approved account cannot gain a first or further coach team from the app.

### What is and is not enforced
| Guarantee | Screen | Server action | Live database (unchanged schema) |
| --- | --- | --- | --- |
| No coach grant for pending / suspended / rejected (outside onboarding) | no control | input schema cannot express it | **not enforced**: `owner_review_account` accepts it if called directly by an approved owner |
| Stale grant cannot undo a suspension | action disabled | no such request exists | **not enforced** on the direct path |
| Old approval cannot activate an unseen team | refused when the screen is stale | refused: access re-read and compared | **not atomic**: a second owner decision landing in the few milliseconds between the server's read and its write is not caught |
| Only an approved owner decides | owner check before any data | owner check first; runs as the caller | enforced (source review; not executed) |

The remaining gap needs the database: `docs/drafts/sprint-10-owner-decisions.sql` (expected-state and expected-access checks inside one locked transaction, a coach grant that writes no state, rollback, and a later step closing the old direct path). It is outside the migration folder, applied nowhere, and the app does not call it. The Sprint 09 scope draft was not applied either.

### Operator checklist — verifying the sole intended owner (trusted console only)
Do this yourself in the backend's own data view. Do not paste IDs or emails into chat, tickets or documents.
1. Sign in to the app as yourself and copy your account ID from your account screen. Keep it on your own device.
2. In the trusted console, open the roles table and filter to the owner role. Note **how many rows** there are.
3. Compare each row's account ID with yours, on screen only. Exactly one row matching yours is the intended result.
4. For any other row, open the account-access row for that ID and read its state and creation time. Then open the review-events table for that ID. An owner row with no trusted provisioning record is unexplained.
5. Decide outside the app what to do with an unexplained owner. Changing or removing an owner is a deliberate trusted operation; it is not available in the app and was not done here.
6. Reload the Owner center. The multi-owner warning should be absent when exactly one owner exists. Record the date and the count only.

## 2. Isolated runner

- **Preflight** before anything is created: Bun, psql, the stack CLI and a Docker daemon on a local socket. A network `DOCKER_HOST` or a remote Docker context is refused.
- **Checkout inventory.** Journal entries, SQL files on disk and files tracked by git must be the same set. This checkout has **27** of each. Sprint 09 wrote "28" in one sentence; that was my miscount of the folder listing (27 SQL files plus the `meta` folder) and is corrected there. The test sentinel is applied after the migrations and is **not** one of them.
- **Before any SQL:** the reported API address must equal the planned loopback origin; the reported database must be `127.0.0.1`, the planned port and the default database; every published port of this run's containers must be bound to loopback, and there must be at least one.
- **Failures:** any failure after the stack exists, including final verification, triggers the scoped teardown and a nonzero exit. If the stop fails or cannot be confirmed, marker, manifest and work folder are kept, the exit code is distinct, and teardown can be run again.
- **Teardown** removes files only after confirming no container of this run remains, and never touches a stack whose marker and manifest do not prove it was created by this tooling.
- **Output:** the stack CLI's output (which prints local keys) is always captured, never forwarded. Messages carry no key, marker, address or id.
- **Baseline** (`bun run test:db:isolated`): verifies the target, classifies the 13 files with no target, runs the unchanged `test:db`, and judges it against the pinned baseline of 13 suites and 87 database cases. It fails for any missing, skipped, uncollected or failed expected case; pure tests and newly added tests are counted separately; the first failing title per suite is kept. Draft evaluation is not part of it.
- **Structure:** rules in `disposable-stack.ts`, orchestration with injected effects in `stack-runner.ts`, baseline in `db-baseline.ts`; the script is thin wiring. `db-target.ts`, the global setup and `test:db` are unchanged.

### Manual workflow
`.github/workflows/next-touch-db-baseline.yml` — `workflow_dispatch` only, default-branch guard, read-only contents, 30-minute limit, fresh `ubuntu-24.04` runner, no inputs, secrets, deploy or upload. Actions pinned to full commits read from the upstream repositories: checkout v4.2.2, setup-bun v2.0.2, setup-cli v1.6.0; Bun 1.4.5 and CLI 2.121.0 (the versions in this workspace); frozen lockfile; checkout credentials not persisted; container ports bound to loopback by daemon default; teardown runs always; the job summary is the sanitized table.
Validated: YAML parses; `actionlint` 1.7.12 reports no issue. **Not run. A workflow file proves nothing until a run completes.**
Unverified until that run: that the CLI honours the daemon's loopback default (if not, setup refuses safely), the container label used to find this run's containers, the names in the CLI's status report, and that all 27 migrations apply to a fresh stack.

### Database result
**BLOCKED. 0 of 87 database cases executed.** `bun run test:db:check` → "BLOCKED … Nothing was created", exit 2. `env -i bun run test:db` → refused before any module loaded, exit 1. The per-suite table is unchanged from Sprint 09: 13 suites, 87 cases, 0 passed, 0 failed, 87 not collected.

## 3. Evidence by layer

| Layer | What ran | Result |
| --- | --- | --- |
| Rules (pure) | `next-touch-owner-access.test.ts` — decision rules (8) | pass |
| Server check (pure function + source) | same file — write-time check, input schema, action order, More count (8) | pass |
| Database rules as written (source only, **not executed**) | same file (6) and `next-touch-access-source.test.ts` | pass |
| **Mocked UI**, network blocked, synthetic in-memory backend running the real server check | `next-touch-owner-center-view.test.tsx` (19): pending, suspended, rejected, approved, multi-team, coach-only, ordinary approval, reactivation, pre-existing coach membership, concurrent change, revocation, failures, double tap, account switch, More count; exact confirmation wording in Hebrew, Russian and English | pass |
| Runner orchestration with fake processes | `next-touch-stack-runner.test.ts` (19), `next-touch-disposable-stack.test.ts` (12), unchanged `next-touch-test-isolation.test.ts` (26) | pass |
| Real browser, signed out, `/owner` and `/more`, three languages, 360 and 1280 | sign-in notice, no entry, no server call, no overflow | pass |
| Database execution | — | **BLOCKED** |
| Signed-in synthetic owner/coach browser flow | — | **UNTESTED** |

Totals: `env -i bun run test` → 34 files passed, 6 skipped; **265 passed, 87 skipped** (Sprint 09: 226 / 87). Type check clean. Platform build check OK.

## Changed paths
`src/lib/next-touch/owner-model.ts`, `admin.functions.ts`, `owner-locales.ts`; `src/components/next-touch/owner-center.tsx`; `scripts/next-touch-test-db.ts`; `src/test/support/disposable-stack.ts`, new `stack-runner.ts`, new `db-baseline.ts`; tests `next-touch-owner-access`, `next-touch-owner-center-view`, `next-touch-disposable-stack`, new `next-touch-stack-runner`; new `.github/workflows/next-touch-db-baseline.yml`; new `docs/drafts/sprint-10-owner-decisions.sql`; `docs/next-touch-sprint-09.md` (count correction), this file, `docs/next-touch-beta.md`, `roadmap.md`, two `AGENTS.md` notes.

## Release position
Adult pilot and use with minors remain **NO-GO**. Nothing in this sprint changes the blockers in `docs/next-touch-beta-report.md`.

## Backlog (not started)
iPhone-style day / week / month calendar; independent light / dark / system mode with volleyball / general palettes.

## The single next action
In GitHub, open **Actions → "NEXT TOUCH database baseline (manual)" → Run workflow** on the default branch, then read the job summary table. Everything else waits on that run.

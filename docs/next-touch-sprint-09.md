# NEXT TOUCH — Sprint 09: access proof tooling and Owner center

Starting revision: `3b902d4` (matches the stated baseline; working tree clean, no drift). No live or shared backend was contacted, no app credential was read, nothing was published, sent, approved or provisioned.

| Part | Status |
| --- | --- |
| A. Disposable local stack and database proof | **Tooling Done and offline-tested · Provisioning BLOCKED · Database proof BLOCKED** |
| B. Owner authority and coach access | **Partial** — rules, server input and source-level database rules tested offline; no database execution |
| C. Owner center | **Done at mocked-UI level** — signed-in browser run not possible without the stack |

## A. Disposable local stack

### Runtime finding (the blocker)
- The local stack CLI is present in this sandbox only as a global tool (v2.121.0); it is not a project dependency.
- No container runtime: `docker` and `podman` are absent. A bounded probe installed a Docker engine into a temporary folder and tried to start it; the daemon stopped with "failed to create NAT chain … iptables: Failed to initialize nft: Protocol not supported". The sandbox kernel has no packet-filter support, so container networking cannot start. Probe files were under `/tmp` only.
- A bare local PostgreSQL binary exists, but Auth, the REST layer and Storage do not, and plain SQL cannot prove the API suites. It was not used.
- Result: `bun run test:db:check` exits 2 with a one-line BLOCKED message and creates nothing.

### What was built
- `src/test/support/disposable-stack.ts` (pure): runtime decision; stack plan (fresh 128-bit run identity, project identity `nt-disposable-<run>`, work folder under the system temp folder and outside the repository, loopback API origin, free ports, generated config with Auth, REST and Storage on and realtime, studio, mail catcher, analytics and edge runtime off, no mail delivery settings, email confirmation off); every repository migration once in journal order; scan refusing migrations that would reach outside the stack; acceptance of the stack's reported address only if it equals the planned loopback origin; test-only sentinel SQL (row-level security on, no access for public roles, read for the privileged test role only); marker and manifest files; scoped teardown decision.
- `scripts/next-touch-test-db.ts`: `check | setup | verify | test | teardown`. Child processes receive only `PATH`, `HOME` and, if set, `DOCKER_HOST`. It never reads app variables, never links, resets or pushes, and prints no key or marker. On any setup failure it runs the same scoped teardown.
- `src/test/support/db-target.ts`, the global setup and the runtime accessor are unchanged. The explicit opt-in and test-only variables are unchanged.

### Commands (values never shown)
| Step | Command |
| --- | --- |
| Can a stack be created here? | `bun run test:db:check` |
| Create a fresh stack, apply migrations, write sentinel, marker and local env file, verify | `bun run test:db:setup` |
| Re-verify the target through the unchanged gate | `bun run test:db:verify` |
| Run the unchanged database suites against it with a clean environment | `bun run test:db:isolated` |
| Stop and remove only that stack | `bun run test:db:teardown` |

Files written by setup, all git-ignored by the existing `*.local` rule or outside the repository: `.next-touch-test-db.local` (marker), `.next-touch-test-db.env.local` (the four test-only variables, mode 600), and the work folder with its manifest.

### Clean-checkout handoff
1. On a machine with Docker running and the Supabase CLI installed: `bun install`, then `bun run test:db:check`.
2. `bun run test:db:setup`. Expect "Verified: the target is the disposable local stack created by this tooling."
3. `bun run test:db:isolated`. Keep the first full output unchanged as the baseline.
4. `bun run test:db:teardown`.
Unverified until someone runs it: that this CLI version accepts the generated config as written, binds its ports to loopback only, reports `API_URL`, `ANON_KEY`, `SERVICE_ROLE_KEY` and `DB_URL` under those names, and that all 27 migrations apply to a fresh local stack (an earlier version of this line said 28; the checkout has 27, see Sprint 10). The keys are whatever the local stack itself issues; they exist only for that stack.

### Database suites — result
Baseline 13 files, 87 database cases. **None ran. No pass is claimed.**

| Suite | Database cases | Passed | Failed | Skipped (offline run) | Not collected (`test:db` refused) | Pure tests in same file (passed offline) |
| --- | --- | --- | --- | --- | --- | --- |
| account-security | 1 | 0 | 0 | 1 | 1 | 0 |
| catalog | 6 | 0 | 0 | 6 | 6 | 8 |
| court-advanced | 4 | 0 | 0 | 4 | 4 | 8 |
| court | 9 | 0 | 0 | 9 | 9 | 4 |
| development | 7 | 0 | 0 | 7 | 7 | 0 |
| family (guardian revocation) | 8 | 0 | 0 | 8 | 8 | 0 |
| habits | 4 | 0 | 0 | 4 | 4 | 0 |
| learn | 5 | 0 | 0 | 5 | 5 | 3 |
| media | 7 | 0 | 0 | 7 | 7 | 0 |
| owner-security | 10 | 0 | 0 | 10 | 10 | 0 |
| progress | 8 | 0 | 0 | 8 | 8 | 5 |
| strength (adult workout privacy) | 3 | 0 | 0 | 3 | 3 | 8 |
| team-security | 15 | 0 | 0 | 15 | 15 | 2 |
| **Total** | **87** | **0** | **0** | **87** | **87** | **38** |

`bun run test:db` with an empty environment: refused before any module loaded ("explicit opt-in missing"), exit 1. Guardian revocation and adult workout privacy therefore have **no database evidence**; they remain pinned only by the stage 01 source tests. There is no draft-versus-baseline comparison because there is no baseline.

### Offline proof of the gate and tooling
`next-touch-disposable-stack.test.ts` (10) and the unchanged `next-touch-test-isolation.test.ts` (26): refusal with zero clients and zero network for missing opt-in, incomplete config, remote, non-literal loopback, ambiguous address, app-matching address or key, missing marker and marker/target mismatch; sentinel mismatch refused after exactly one loopback read; plan refusals (reused identity, folder inside the repository, app identity, bad ports, empty or hostile journal, existing folder, existing marker); teardown refused for a foreign, unreadable, relocated or mismatching marker or manifest; no repository migration reaches outside the stack; the sentinel is in no migration.

## B. Owner authority and coach access

### Scope by layer (actual, from source)
| Layer | Who counts as staff of a team | Evidence |
| --- | --- | --- |
| Today screen and its server function | Only an account with an explicit coach membership of that team. An owner alone gets no coaching context. | `today-model.ts`, `today.functions.ts`; `next-touch-today.test.ts`, `next-touch-owner-access.test.ts` |
| Other server functions (court, team, strength, progress, media, coach AI…) | Whatever the database function `is_team_staff` says | `rg is_team_staff src/lib/next-touch` |
| Database | An approved owner **or** a coach member of that team | migration 0002 |

**Flagged:** the database is broader than Today. An approved owner can read and write every team's records without being its coach. A least-privilege draft with rollback is in `docs/drafts/sprint-09-owner-staff-scope.sql`. It is outside the migration folder, applied nowhere, and must first run on the disposable stack with the full suite.

### Rules verified
| Rule | Screen | Server | Database (source only, not executed) |
| --- | --- | --- | --- |
| New account pending, no role | status shown from own row | — | default `pending`; sign-up trigger inserts no role or membership |
| Only an approved owner decides | Owner center renders and loads only after the owner check | all five actions behind sign-in, run as the caller; data refused before any read | the three owner functions raise Forbidden unless `is_approved_owner()`; not executable by the public role |
| No self-promotion | no control | input cannot name the owner role | no insert/update/delete policy or grant on states, roles or memberships for signed-in users |
| A coach cannot approve others | denied state, no admin request | same owner check | owner functions do not consult coach membership |
| Coach needs an explicit team | Confirm disabled until a team is chosen | **new:** input rejected when a team role has no team, the private role has a team, or a team has no role | "Team scope required" |
| No cross-team access | — | — | membership checked for the named team |
| Suspension and revocation on open sessions | every cached answer refetched after an owner action; 15 s refetch for the affected person | — | each check reads the current account row, never the sign-in token |
| No stale data on account switch | queries keyed by account; cache cleared on sign-out | — | — |

Tests: `next-touch-owner-access.test.ts` (15: 6 rules, 3 server/source, 6 database-source). The existing `next-touch-access-source.test.ts` was pointed at the file the review input now lives in; its assertions are unchanged.

### Owner identity — status: **not verified by the app, and not verifiable by it**
- The app never infers the owner from email, name, sign-up order or client data, and has no owner management action. Sole ownership is **not enforced**: the role can be held by several accounts.
- The earlier audit reported a second approved owner account. That was not re-checked in this sprint (no live access). If more than one account carries the owner role, the Owner center shows an owner-only warning with the count.
- How the operator verifies, outside the app: (1) Liad signs in and copies his own account ID from the account screen; (2) in the backend's data view, list the rows of the roles table whose role is owner and compare each ID with the copied one; (3) any other owner row is unexplained until its origin is established from the review history and the trusted provisioning record; (4) removing or changing an owner is a trusted, deliberate operation done by the operator after that check — never from the app and not done here.

### Database behaviour that shapes the screen
The database refuses to approve an account that has no access at all. So approval offers an initial access of adult player, trainee or parent — never coach — or uses access the account already has. Coaching is a separate action that always names a team and does not change the account state; it can be recorded for a pending account and takes effect only once the account is approved.

## C. Owner center

- New screen `/owner`, entry under More shown only to a verified owner, with the pending count. The account screen's administration button now opens the same screen. The old inline panel was removed; its server actions are reused unchanged apart from the stricter input.
- Sections: Requests (with count), Accounts (search by ID or team name, filter by state), Coaches by team (with team creation), History (readable labels).
- Identity: an owner cannot read other accounts' names or emails, so each account is shown by a short reference with its full ID available, a stated limitation, and a required "identity confirmed outside the app" tick before approval.
- Every action opens a review panel with the exact account, action, role, team and effect; Confirm is disabled with the reason shown; one request per tap; no success message on a failed write; the panel stays open on failure; all cached data is refetched after success. Owner accounts are never listed as targets.
- Hebrew, English and Russian strings (`owner-locales.ts`).

### Evidence
| Check | Kind | Result |
| --- | --- | --- |
| `next-touch-owner-center-view.test.tsx` (8) | **Mocked UI, network blocked, synthetic in-memory accounts** | guest: zero requests; coach/pending user: denied, no administration request, no entry; owner: entry with pending count, references not names, two-owner warning; pending → approve as adult player (no coaching) → assign coach of team A → listed under team A only → revoke → gone; failed write and double tap; stale state; account switch; load failure and retry; search and filter; long Hebrew team name; Hebrew and Russian render |
| Browser, signed out, `/owner` and `/more`, Hebrew / Russian / English at 360 and 1280 | **Real browser** | sign-in notice, no entry under More, no server call, no overflow, correct direction |
| Signed-in browser demonstration | **Not run** — no isolated stack to sign in to |

## Checks run
- `env -i bun run test`: 33 files passed, 6 skipped; 226 tests passed, 87 skipped (before this sprint: 30 / 193 / 87).
- `env -i bun run test:db`: refused, exit 1. `bun run test:db:check`: BLOCKED, exit 2.
- Type check clean; platform build check OK.

## Changed paths
`scripts/next-touch-test-db.ts`, `src/test/support/disposable-stack.ts`, `package.json` (five script entries), `src/lib/next-touch/owner-model.ts`, `owner-locales.ts`, `locales.ts`, `admin.functions.ts`, `src/components/next-touch/owner-center.tsx`, `account-summary.tsx`, `src/routes/owner.tsx`, `more.tsx`, removed `owner-administration.tsx`, tests `next-touch-disposable-stack`, `next-touch-owner-access`, `next-touch-owner-center-view`, one line in `next-touch-access-source`, `docs/drafts/sprint-09-owner-staff-scope.sql`, this file, `docs/next-touch-beta.md`, `roadmap.md`.

## Remaining risks
1. No database rule has been executed since stage 01 — including guardian revocation and adult workout privacy.
2. Owner count and the second owner account are unverified.
3. The database lets an owner act as staff of every team (draft prepared, not applied).
4. The stack tooling has never run end to end.
5. The Owner center has not been used signed in.
Adult pilot and use with minors stay **NO-GO**; the release decisions in `docs/next-touch-beta-report.md` are unchanged.

## First unverified dependency
Run `bun run test:db:setup` on a machine with a container runtime. Everything else waits on it.

## Deferred product requirements (recorded only, not built)
- iPhone-style day / week / month calendar with Today, Israel time, session detail and attendance.
- Independent light / dark / system mode and selectable volleyball / general colour palettes with accessible contrast and saved preferences.

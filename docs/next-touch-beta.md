# NEXT TOUCH beta log

Entries are appended per stage. Live findings stay **unconfirmed** until an operator verifies them; nothing here is a claim that an incident is resolved.

## Stage 01/08 — Test isolation and access review (2026-12-16) — status: Partial

Done in source: tests are isolated and fail closed; access rules reviewed and pinned by offline regression tests; operator checklist written.
Not done (blocked): database tests cannot run, because no project-created disposable local database exists yet (see "Next dependency").
No live database access, account, role, publication or data change was made in this stage.

### Commands

| Command | What it runs | Destination | Credentials | Writes |
| --- | --- | --- | --- | --- |
| `bun run test` (`vitest run`) | All deterministic tests. Database suites in the same files are skipped because no target is provided. `fetch` throws. | None (offline) | None read | None |
| `bun run test:watch` | Same, watch mode | None | None | None |
| `bun run test:db` (`vitest run --config vitest.integration.config.ts`) | The 13 database suites, serially, no retries | Only a verified disposable local database | Test-only variables below | Fixture rows in that database only |
| `bun run build`, `bun run lint` | Build / lint | None | None | None |

There are no CI workflows in the repository (no `.github/`), so nothing runs tests automatically.

`test:db` environment variable names (values are never committed or logged):

- `NEXT_TOUCH_DB_TESTS` — must be exactly `disposable-local` (explicit opt-in).
- `NEXT_TOUCH_TEST_DB_URL` — `http://127.0.0.1:<port>` or `http://[::1]:<port>` only; no path, credentials or host names.
- `NEXT_TOUCH_TEST_DB_PUBLISHABLE_KEY`, `NEXT_TOUCH_TEST_DB_SECRET_KEY` — keys of the disposable database.
- Marker file `.next-touch-test-db.local` (git-ignored) written by the provisioning step: `{ "createdBy": "next-touch-disposable-test-db", "origin": "<same origin>", "runMarker": "<32+ chars>" }`.
- The database must return exactly that `runMarker` from the table `next_touch_test_sentinel(run_marker)`, which exists only in a disposable database.

The app's own variables (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_*`, `SUPABASE_PROJECT_ID`) are never used as a test target. They are read only to refuse a test configuration that matches them.

### How the gate works

`src/test/support/db-target.ts` is the single gate. Order: opt-in → complete test-only configuration → literal loopback address with a port → not equal to any app value → marker file matches the target → one loopback-only read proving the database holds the same marker. Only then is a target (and any client) created. `src/test/support/db-global-setup.ts` runs the gate before any database test module loads; a refusal throws and the command exits nonzero with a one-line reason that contains no configured value. Database test files obtain their target only through `dbTarget()` (`src/test/support/db-target-runtime.ts`).

### Test entry-point map

Pure only (no network, no credentials): `app-routing`, `next-touch-auth`, `next-touch-coach-ai`, `next-touch-development-model`, `next-touch-habits-model`, `next-touch-locales`, `next-touch-media-model`, `next-touch-preference-queue`, `next-touch-recovery`, `next-touch-test-isolation`, `next-touch-access-source`. `src/test/setup.ts` is the only module-level setup: jsdom shims plus the network block.

Database suites (all previously read the app address and the privileged key from the environment and would write to whatever those pointed at — in this project that is the single live backend). Each creates temporary accounts through the admin API in `beforeAll`, writes rows as those accounts, and deletes by the ids it collected in `afterAll`:

| File | Pure tests kept in default command | Database suite writes |
| --- | --- | --- |
| `next-touch-account-security` | – | accounts, preferences |
| `next-touch-owner-security` | – | accounts incl. an owner role, teams, memberships, review events |
| `next-touch-team-security` | 2 | accounts incl. owner, teams, athletes, sessions, attendance, guardian invitations/links, consent |
| `next-touch-family` | – | as above plus notifications, record history |
| `next-touch-catalog` | 8 | accounts incl. owner, exercises/versions/reviews, favorites, reviewer scopes |
| `next-touch-court`, `next-touch-court-advanced` | 4 / 8 | accounts incl. owner, teams, court plans/runs/operations/drafts |
| `next-touch-strength` | 8 | accounts incl. owner, programs, workouts, reviews |
| `next-touch-progress` | 5 | accounts incl. owner, assessments, goals, journal |
| `next-touch-learn` | 3 | accounts incl. owner, lessons/versions/reviews |
| `next-touch-development` | – | accounts incl. owner, reports, evidence, plans |
| `next-touch-habits` | – | accounts incl. owner, habits, wellness versions/reviews, talk requests |
| `next-touch-media` | – | accounts incl. owner, clips, private storage objects |

Cleanup: every delete is filtered by ids collected in the same run (asserted by an offline test). Known gap: cleanup runs in `afterAll`, so an interrupted run leaves its fixtures behind; and deleting an account does not remove notifications addressed to it. On a disposable database this is harmless; it is the likely origin of the leftovers listed below.

### Access review (source only)

- **Owner provisioning.** Signed-in users have read-only access to roles; no policy or function lets a client write one. `owner_review_account` refuses any target that is an owner and any request for the owner role ("trusted-only"), and the app-side inputs cannot name `owner`. In source, an owner role can therefore only come from a privileged path outside the app: the documented founder provisioning, or the database suites, each of which created an approved owner fixture with the privileged key.
- **Guardian revocation.** `revoke_guardian_access` is staff-only for the row's own team and marks the row revoked (kept for audit). `is_linked_guardian` requires a non-revoked link **and** a current parent membership **and** an approved account. Base-table reads of `guardian_links` are staff-only; parents get the minimal summary function.
- **Team scope.** `is_team_staff` = approved account and (approved owner or explicit coach membership of that team). Team inputs are validated before any database call.
- No source defect found in these three areas. Not reviewed here: the other domains' functions, and whether the live database matches the migration files.

### Launch-risk table

| Finding | Evidence | Safe next action | Who must decide | Status |
| --- | --- | --- | --- | --- |
| Database tests wrote to the live backend | **Source:** 13 suites read app address + privileged key; one backend serves preview and published | Closed in source by the gate. Do not export test variables pointing anywhere but a disposable local database | Developer | Fixed in source; verified offline |
| Second approved owner account | **Prior report (16 Dec):** two approved owners, one matching a test e-mail pattern, created the day tests ran. **Source:** every database suite created an owner fixture | Operator checklist step 1. Require independent confirmation of the person's identity and of their intended membership before any change. No removal by the agent | Club owner | Unconfirmed live; not changed |
| Suspected test accounts and teams | **Prior report:** most accounts and five teams match fixture naming. **Source:** fixture e-mail/team name patterns in the suites | Checklist step 3: list, have the owner confirm each is not a person, then decide on removal as a separate reviewed task | Club owner | Unconfirmed live; not changed |
| Orphan notifications | **Prior report:** notification rows whose recipients no longer exist. **Source:** account deletion in test cleanup does not delete notifications | Checklist step 4: confirm none belongs to a real person; decide retention/cleanup separately | Club owner | Unconfirmed live; not changed |
| Site is published and reachable | **Prior report:** published address answers with the signed-out shell. **Source:** `robots.txt` allows indexing; all records are behind sign-in and per-row access rules | Checklist step 2. A reachable shell is not access to private records; decide whether the shell should be public/indexed before launch | Club owner | Intent unconfirmed; not changed |
| Recovery / confirmation e-mails | **Prior records:** delivery never verified end to end | Checklist step 5 with a real mailbox the owner controls | Club owner | Unverified |
| Security scan is stale | **Prior records:** last deep scan predates later fixes | Checklist step 6: rerun and review | Club owner | Unverified |
| Manual seed script writes with the privileged key | **Source:** `scripts/seed-catalog-drafts.py` reads the app address and privileged key | Not automatic; do not run without a reviewed target. Candidate for the same gate | Developer | Flagged; unchanged |
| Preview shares the live backend | **Project configuration:** one backend for preview and published | Treat every in-app action in preview as live. Use only real, intended accounts | Club owner / developer | Standing risk |
| Migration files vs live schema | **Source:** `drizzle/migrations` is platform-managed | Do not hand-edit; schema drafts for later stages go outside this folder | Developer | Standing rule |

Remaining automatic live-write paths found in source: **none**. Remaining manual ones: the seed script and any use of the app in preview.

### Operator checklist (no private data needed here; record only yes/no and dates)

1. **Owners.** In the app's administration screen, count accounts with the owner role. For each one you do not personally recognise: do not remove it yet. Confirm out of band who it is and whether they should be a member at all. Record "recognised / not recognised" only.
2. **Public visibility.** Open the published address signed out in a private window. Confirm you see only the sign-in shell and no names, teams or content. Decide: should this address be public and searchable before launch? Record the decision.
3. **Suspected test accounts.** In administration, note how many pending/approved accounts you do not recognise. Do not approve them. Record the count.
4. **Notifications.** Sign in as yourself and confirm your own notification list contains nothing you did not expect. Leftover rows for deleted accounts are not visible to anyone in the app.
5. **Recovery e-mail.** Request a password reset for an account whose mailbox you control; confirm the message arrives and the link works. Record delivered / not delivered.
6. **Security scan.** Run a fresh security scan from the project's security view and review every open finding. Record the date.
7. Bring the answers to the next stage; removals and publication changes are separate, reviewed tasks.

### Files

Added: `src/test/support/db-target.ts`, `db-target-runtime.ts`, `db-global-setup.ts`, `vitest.integration.config.ts`, `src/test/next-touch-test-isolation.test.ts`, `src/test/next-touch-access-source.test.ts`, this log.
Changed: the 13 database test files (target line only), `src/test/setup.ts` (network block), `package.json` (`test:db`), `src/lib/next-touch/court.functions.ts` (type-only fix of an existing typecheck error).

### Checks executed

- `bun run test` with an empty environment: 18 files passed, 6 files skipped; 102 tests passed, 87 database tests skipped; no network.
  - Isolation: 18 refusal cases (absent, app-credentials-only, missing opt-in, remote, look-alike, ambiguous, matching app values, missing/foreign marker) each with 0 client creations and 0 network requests; unproven local database refused with a single loopback request and 0 clients; one successful simulated configuration with exactly 1 client; entry-point and cleanup-scope source checks.
  - Access: 9 source regression tests.
- `bun run test:db` three times (empty environment; normal sandbox environment containing app variables; dummy loopback configuration without a marker): exited 1 each time with the refusal reason, no test module loaded.
- Platform typecheck and build after the change: OK (an existing type error in `court.functions.ts` was fixed, type-only).

### Unverified

- Database suites against a real disposable database (none exists).
- Whether the live database matches the migration files; all live findings above.
- Signed-in browser flows (not in scope).

### Manual actions

Operator checklist above. Nothing else.

### Next dependency

A provisioning step that creates a disposable local database from the migration files, writes the sentinel table and the marker file. No local database runtime was verified in this environment, so it was not built; until it exists `test:db` stays blocked by design.

## Stage 02/08 — Role-specific Today and mobile UX (2026-12-16) — status: Partial

Built and verified offline with synthetic roles. Not verified with real signed-in accounts (no live access in this stage). No schema, data, role or publication change. Stretch (manifest and icons) deferred: the project has no icon assets beyond the favicon.

### What changed

- **Today** now opens with a compact header (date + "viewing as"), one next-action card and at most three shortcuts, then the existing widgets. The court image and training tiles moved below.
- **Contexts** come only from explicit scope: coach membership (per team), private adult training, own roster entry, active guardian link (per child). Owner status alone creates no team context; such an owner sees a "set up a team" action. A person with several roles switches between them; nothing is merged. The selection lives in the address (`?ctx=`) and is cleared when the account changes.
- **Server side** (`getToday`): reads run as the caller under the existing access rules. Non-approved accounts get their state and nothing else. Detail is loaded only for the single selected, authorized context; an explicitly requested context that is not authorized returns "denied" and is never replaced by another.
- **Per role.** Staff: no session → Plan training; scheduled → Open session; in progress → Resume; finished → Review, always opening the existing session by its id. Adult: unfinished workout or private programs, next private goal. Trainee: published focus, open published task, last coach-reviewed task, next session; an explanation when nothing is published. Guardian: the chosen child's next session and consent status; the signing action appears only when approved wording exists and an answer is missing.
- **States:** guest, loading, pending, suspended, rejected, no team, denied, error with retry, empty.
- **Existing widgets** are mounted only for the context they belong to (court list filtered to the selected team; private strength and habits for adult/player; the older focus widget only when the account has a single context, because it is not context-scoped).
- **Sign-in gate with safe return** on `/habits`, `/clips` and the AI tab (previously a bare line or blank). Return is a fixed list of in-app destinations (`from=`), never a free address.
- **404 and error views** are localized (he/ru/en) and follow the page direction.
- **Introduction:** short, dismissible (button or Escape), reopenable; focus moves to the heading on open and back to the reopen button on close. The dismissal is a device-level flag in browser storage (no account data); `AGENTS.md` rule updated accordingly.

### Files

Added: `src/lib/next-touch/today-model.ts`, `today.functions.ts`, `today-locales.ts`, `return-path.ts`, `src/components/next-touch/today-next.tsx`, `sign-in-gate.tsx`, `src/test/next-touch-today.test.ts`, `src/test/next-touch-today-view.test.tsx`.
Changed: `src/routes/index.tsx`, `auth.tsx`, `habits.tsx`, `clips.tsx`, `training.tsx`, `__root.tsx`, `src/components/next-touch/locale-provider.tsx` (page-locale helper), `court-workspace.tsx` (optional team filter on the Today list), `src/lib/next-touch/locales.ts`, `src/styles.css`.

### Checks executed

- `bun run test` (offline, empty environment): 20 files passed, 6 database files skipped; 131 tests passed, 87 database tests skipped. New: 16 rule tests and 13 screen tests with in-process synthetic fixtures (server function, router links, account and language replaced).
  - Covered: scheduled → running → finished labels with the same session id; empty team; pending account; owner without team; guardian losing access (denied, nothing substituted); context switch during a delayed response including a late answer for the old context; mislabelled response not rendered; account change; error + retry; guest and not-ready make no request; Hebrew time range isolated left-to-right; Russian labels; consent action rules; safe return list; all strings present in three languages; introduction focus.
- Browser, signed-out only, at 360, 390 and 1280 px, Hebrew and Russian: next-action button inside the first screen, no horizontal overflow, five destinations present, introduction dismiss by keyboard with focus return and persistence after reload, gates on `/habits`, `/clips`, AI tab with keyboard activation to sign-in, invalid return value ignored, localized 404. No runtime errors.
- Platform typecheck and build: OK.

### Unverified

- Every signed-in state in a real browser (staff, adult, player, guardian, pending, suspended): verified only through the synthetic screen tests.
- `getToday` against a database (blocked with the stage 01 dependency). Its queries were checked against the generated types and the access rules in source only.
- Return after sign-in with Google or "Sign in with Lovable", and after e-mail confirmation: the destination is kept for password sign-in on the same page; social and confirmation round trips still land on the account page.
- Physical phones, screen readers, enlarged text.

### Known limits (not changed here)

- The database rule for "team staff" still treats an approved owner as staff of every team. Today does not use it, but other screens do. Changing it is schema work for a reviewed draft.
- The Attendance shortcut opens the Team screen, which has its own team picker; it does not yet receive the team selected on Today.
- The older focus widget is hidden for multi-context accounts instead of being made context-aware.
- A player with an adult roster entry is shown under the "Player" context; "Personal training" needs the private adult role.

### Manual actions

Sign in with one real account per role and confirm the card, the shortcuts and the context switcher; record yes/no per role.

### Next dependency

Disposable local test database (from stage 01) to exercise `getToday` under the real access rules; icon assets for the deferred manifest.

## Stage 03/08 — Athlete profiles and measurable progress (Partial)

**Shipped**
- `src/lib/next-touch/measure-model.ts` (pure): typed scalar protocols beside the unchanged success/attempt counts — unit (cm, s, kg, km/h, %), precision, higher/lower preference, version; built-in standing reach, approach touch, block touch, standing touch, sprint; validated custom protocols. Attempt parsing (finite, non-negative, plausible range, precision), real non-future dates, best valid attempt, comparable series (athlete + protocol version + method + footwear), latest / change / personal best, baseline for a single result, derived jump = touch − reach only for the same athlete and session with source ids and revisions, correction with reason and revision that keeps history, derived-jump history across corrections, targets with direction-aware remaining distance / Achieved / exceeded and edit history, `commit` that leaves the store untouched on a failed save.
- `src/components/next-touch/measure-panel.tsx`: Measurements section on Progress (staff view of a roster athlete; own private view). Profile details (position, dominant hand, hitting arm, optional reach) kept apart from test history. Add result → protocol-specific fields with units → review → explicit confirmation. Summary, next target, trend by observation date, history, corrections.
- Team → roster → **Progress** button opens that athlete (`/progress?athlete=<id>`); an athlete outside the caller's staff teams shows a refusal, never another athlete.
- Strings in Hebrew, English, Russian (`measure-locales.ts`).

**Storage is not connected (deliberate).** No table or database function was added: the disposable test database from stage 01 does not exist, so new write rules could not be tested without touching the live backend. `PERSISTENCE_READY = false`; "Save to account" is disabled; entries are an in-memory draft per signed-in account (no browser storage), cleared on reload, labelled "Draft · not saved", visibility fixed to private, nothing shared with team or guardians.

**Checks run**: `next-touch-measure.test.ts` (11 rule tests: 310−234=76, 12 cm to a 322 goal, missing/other-day/other-session reach → no jump, 310→314, corrected reach 80→76 with history, two athletes same day, approach vs block vs method/footwear separation, invalid values/dates/unit mismatch, sprint 1.90→1.82 = 0.08 s improvement, failed save keeps best at 310, counts 17/25 = 68% and zero attempts untested) and `next-touch-measure-view.test.tsx` (2 screen tests). Full offline suite passes.

**Not verified**: the section inside a signed-in browser session at phone width; Hebrew/Russian layout of the new section; the roster → Progress link with a real team.

**Known limits / next**: persistence (tables, write rules, sharing through the existing publishing rules) needs the disposable database first; a session is identified by its date in the draft; an adult's own draft and a coach's draft for the same person are separate; custom protocols and kg / km/h / % are supported by the calculations but not offered in the entry form yet; the existing count form is unchanged and sits below the new section.

## Stage 04/08 — Coach session workflow (Partial)

**Shipped (no schema change, existing commands and checks reused)**
- `src/lib/next-touch/session-flow.ts` (pure): venue time in Asia/Jerusalem, Sunday-first week, sessions by venue day, calendar session ↔ court plan matching (same team, start inside the session window — derived, not stored), one next action per session, `canStart`, attendance counts (unmarked ≠ absent), plan totals with overrun, `regroup` (keeps a coach grouping that still covers everyone; pairs/triads keep size, sides keep number; unassigned and ball warnings), `runSummary`.
- `src/components/next-touch/week-schedule.tsx`: Team → Calendar now opens with Week → day list → session detail (date, start–end, team, location, plan, equipment, attendance counts, one next step, three-state attendance with visible failure + retry). Week navigation and Jump to today. Existing session list, Sunday/Tuesday presets and forms unchanged below it.
- Today's staff Attendance / Calendar shortcut opens `/team?tab=calendar`.
- `court-workspace.tsx`: Start is disabled with a reason when the matching calendar session is cancelled; runner shows remaining time and the next block, large pause / next controls, and a "not synced" notice (with offline hint) after a failed command; summary lists skipped blocks. `useCourtActions` exported for testing only.
- `court-advanced.tsx` headcount change: current and proposed grouping side by side, also for manual blocks; kept coach groupings are labelled; confirmation still required.
- `getCourtWorkspace` reads two more existing columns of team sessions (`minutes`, `cancelled_at`).

**Checks run (offline)**: `next-touch-session-flow.test.ts` (9) — 17:30–18:30 venue time, 8+12+15+20+5 = 60 and overrun reported not trimmed, 12 → 8 gives four pairs and two sides of four with every player once per block, override kept, unassigned / ball warnings, unmarked ≠ absent, cancelled cannot start, completed opens summary only, pause/resume/reload read the same saved time, summary figures, duplicate has no attendance/notes/run and edits leave the original untouched. `next-touch-session-flow-view.test.tsx` (4) — double tap on Start sends one command and a retry reuses the same operation id, week → session → detail, failed attendance save leaves the mark unmarked with retry, cancelled session has no start or attendance. Correction history for finished runs is covered by the existing stage tests (database suites stay blocked). Full offline suite and typecheck pass.

**Not verified**: any of this in a signed-in browser; Hebrew/Russian layout of the week view; physical phone lock / backgrounding (manual); real loss of connectivity on a device.

**Findings / limits**
- The exact five-block example cannot be saved as a plan as is: the existing plan rule requires a water break and a transition block. The rule was left in place; the 60-minute total was verified on the five blocks in the calculations only.
- A cancelled calendar session blocks Start on screen only; the start command itself does not know the calendar, because plans and sessions are not linked in storage. A stored link needs a schema change (not done).
- Not built: planner as a three-step setup → blocks → review sequence (the existing single form already shows running total and overrun); level and goal fields on a plan (no place to store them); attendance counts on the summary screen (they are in the session detail); early-finish confirmation already existed and is unchanged.
- Stretch deferred: monthly view, recurrence preview.

**Next dependency**: disposable test database (stage 01) before any stored session ↔ plan link or new plan fields.

## Stage 05/08 — Strength log and weekly load (Partial)

**Already present and left as is (verified by reading and by the new tests)**: private adult programs → workout → summary; sets with reps, kg, load mode (external / bodyweight / assisted / not recorded) and set effort 1–10; server-timed rest; previous comparable set; corrections with reason and history; the program version stays attached to the workout; duplicate-submission guard with operation ids; bodyweight and unrecorded sets cannot carry kg.

**Shipped (no schema change)**
- `src/lib/next-touch/load-model.ts` (pure): session load = minutes × whole-session effort (0–10, half steps), unknown when either part is missing; venue-time Sunday–Saturday week; court vs gym minutes; jumps only from recorded counts; sessions missing effort; one count per session (a journal entry of the same kind on the same venue day as a recorded workout is the same session); reasoned correction with history and totals from current values only; `gymSessions` (completed workouts, active minutes), `journalSessions` (own private journal entries with minutes); personal bests per comparable exercise from checked sets of completed workouts.
- `src/components/next-touch/weekly-load.tsx`: private Weekly load section on Training → Strength — four cards (court minutes, gym minutes, recorded jumps, session load with the number of sessions missing effort), week navigation, per-session effort and jump entry. Built only from the signed-in user's own workouts and journal entries; nothing is added to any staff or guardian view.
- Workout summary shows the personal best next to the previous comparable performance.
- `assignmentExecution` in `strength-model.ts`: only a version approved by a separate reviewer and naming the athlete is executable.

**Disabled / blocked**
- Whole-session effort and jump counts have no storage: entered values are an in-memory draft per signed-in account (no browser storage), cleared on reload and labelled as such. Workout minutes and journal minutes are real saved data.
- Not built because the saved set format is validated in the database and cannot be extended without a tested schema change: RIR, seconds for holds, contacts for jumps, skip reason as its own field.
- Assigned-program execution stays blocked: assignments are team-level and store no athlete, due date or completion state.
- Not built: session preview before Start; duration + session effort step on Finish; +15 s on the rest timer.

**Checks run (offline)**: `next-touch-load.test.ts` (8) — 3 × 50 kg × 5 with two checked = 500 kg; hold adds no kg and cannot be given one; 60 × 7 = 420; corrected to 6 → 360, counted once, history kept; Saturday 23:30 vs Sunday 00:30 venue time fall in different weeks; court/gym separation, jumps and load unknown when not recorded; recorded workout and manual log of the same day counted once; personal bests. `next-touch-load-view.test.tsx` (3) — cards, 420 → 360 with a required reason, a second account sees none of the first account's draft, previous week, unapproved assignment not executable. Full offline suite and typecheck pass.

**Not verified**: the section in a signed-in browser; Hebrew/Russian layout; that staff accounts cannot read another adult's workouts (existing database rule; its suite stays blocked until the disposable database exists).

**Next dependency**: disposable test database → storage for session effort, jump counts, timed/contact sets and athlete-level assignments.

## Stage 06/08 — Academy and content review (Partial)

**Shipped (no schema change; no review, scope or content row created)**
- Quiz answers no longer reach learners through the app: `getLearn` returns quiz questions and options only (`stripAnswers`) unless the caller is a lesson author or holds a Learn review scope. `completeLesson` still grades through the existing database function and now returns per-question results after a submission; the lesson shows right / wrong with the correct answer, a percentage, and Try again.
- `src/lib/next-touch/review-queue.ts` (pure): state per version and language, the version learners currently get (`pickVersion`, now used by the lesson list), queue rows with previous version, live version and decision history, filters by area / language / state, `reviewGate` (active scope for exactly that area and language, not own work, text present) with a reason, changed parts between versions.
- `src/components/next-touch/review-queue.tsx`: staff-only, read-only Review queue under Training → Learn with the three filters, the caller's own scopes, why review is unavailable, what learners see now, changed parts, decision history, missing lesson-format parts, and a link to the version. Decisions stay in the existing per-version review box (reason required for changes / rejection).
- Lesson: "Preview as learner" for staff (hides review controls, states that learners cannot see an unapproved version). Learners get Continue learning → next lesson without a completion.
- Fixture only: `src/test/fixtures/reception-lesson.he.ts` ("קבלה למטרה"); not in any migration or seed.

**Checks run (offline)**: `next-touch-review-queue.test.ts` (7) and `next-touch-review-queue-view.test.tsx` (2) — Hebrew reviewer refused for Russian, wrong area, revoked scope, own work and missing text; draft / rejected / missing translation invisible to a learner including by direct link; revised draft neither replaces nor inherits approval; filters; fixture fits the lesson format; 7/10 = 70%; no answer index or hidden answer field in learner data; grading detail only after submission. Full offline suite and typecheck pass.

**Backend changes still needed (not done)**
- Approved lesson rows can still be read directly from the database by a signed-in learner, answers included; only the app's own loader strips them. Closing this needs answers moved out of the learner-readable row (or a learner-safe view) — a schema change that needs the disposable test database first.
- Difficulty level per lesson (beginner → elite paths) and a stable skill id shared by lessons and drills with localized names: no fields exist.

**Not built**: queue rows for drills and wellness cards (they keep their own review panels; the rules already support them); skill filter chips; adding an approved exercise to an existing court draft; resume position inside a lesson; the queue opens a lesson in the app's current language, not the row's.

**Not verified**: any of this in a signed-in browser; Hebrew/Russian layout; `getLearn` / `completeLesson` against a database.

**Next dependency**: disposable test database; a real Learn reviewer (manual, by the owner) before learners see anything.

## Stage 07/08 — 5–1 tactics board (Done for the required scope; stretch deferred)

**Shipped (client-side only; no backend, athlete data, storage or AI)**
- `src/lib/next-touch/tactics-model.ts` (pure): roles S, OPP, OH1, OH2, MB1, MB2; R1 = setter in zone 1 with zones 1–6 = S, OH1, MB2, OPP, OH2, MB1; one `slots(rotation)` function (2→1→6→5→4→3→2); physical court space (net y 0, front 4,3,2 and back 5,6,1 left to right) kept apart from tactical coordinates; 12 frozen examples (six rotations × serve / receive) with phases — receive: starting alignment → reception responsibility → attack transition; serve: service alignment (server behind the end line) → defensive base; captions (starting zone, row, destination, assignment); practice clamp.
- `src/components/next-touch/tactics-board.tsx`: new Training → Tactics tab (`/training?mode=tactics`). Separate selectors for player (OH1 / OH2), rotation strip R1–R6 with Previous / Next, situation and phase; persistent caption; SVG court that is never mirrored in Hebrew; visible movement arrows; Play / Replay / Reset; playback stops and resets when a selector changes; reduced motion shows static arrows and phase buttons; clearly marked practice copy with drag and arrow keys, clamped to the drawing, never changing rotation or the example data; role explanations; notes that examples are illustrative pending coach review, one coaching convention, no libero substitution, no claim about what the rules allow, and that a team winning the rally on its own serve keeps its rotation.
- Strings in Hebrew, English, Russian (`tactics-locales.ts`).

**Checks run**
- Offline: `next-touch-tactics.test.ts` (10) — stated lineup, R1 OH1 in 2 / OH2 in 5, R2 OH1 serving from 1 / OH2 in 4 / S in 6, six unique players, six rotations return to start, R6 → R1, opposite pairs three zones apart with opposite row status, physical zone layout, all 12 mode / rotation pairs in every phase (six distinct tokens inside bounds), starting alignments ordered, server behind the end line, back-row players behind the attack line in transition, captions and strings in three languages, frozen example data. `next-touch-tactics-view.test.tsx` (6) — right-to-left page keeps the court, captions for OH1 / OH2, every pair renders, Play / stop on switch, keyboard-only practice with clamp and Reset, reduced motion. Full offline suite and typecheck pass.
- Browser (Hebrew, signed out, 360 / 390 / 1280): no horizontal overflow, board fits the phone screen, zones not mirrored, keyboard activation of rotation and situation, pointer drag in the practice copy moves a token without changing the rotation, no console errors.

**Not verified**: a physical phone with real touch; a screen reader; Russian layout in a browser.

**Needs a coach**: the 12 tactical examples are generated from one simple convention and are marked illustrative on screen; they have not been reviewed.

**Deferred (stretch)**: saving board layouts on the device, drawing tools, undo.


## Stage 08/08 — Beta verification and release decision (Done)

Report: `docs/next-touch-beta-report.md` (revision `c764592`). Offline suite 193 passed / 87 database tests skipped; database suites refused as designed; type and build checks clean; signed-out browser sweep of 15 routes × 3 languages × 2 widths clean; tactics six-transition highlight verified in a browser. No regression needed a fix. Decisions: synthetic coach rehearsal GO with limits; adult pilot NO-GO; minors NO-GO. First incomplete step: disposable test database (stage 01). No signed-in browser flow was run in this stage.

## Sprint 09 — access proof tooling and Owner center

Details: `docs/next-touch-sprint-09.md`. A: disposable-stack tooling written and offline-tested; provisioning and database proof BLOCKED (no container runtime in the sandbox; 87 database cases still not run). B: Partial — owner and coach rules tested at rule, server-input and source level; database broader than Today for owners (draft in `docs/drafts/`, not applied); owner identity unverified. C: Owner center at `/owner` with entry under More, mocked-UI tested; signed-in browser run not possible. Offline suite 226 passed / 87 skipped. Pilots remain NO-GO.

Deferred product requirements (not built): day/week/month calendar with Today, Israel time, session detail and attendance; independent light/dark/system mode with selectable volleyball/general palettes, accessible contrast and saved preferences.

## Sprint 10 — owner approval accuracy and runnable database verification

Details: `docs/next-touch-sprint-10.md` (start `b226955`). Owner decisions now name every role and team that becomes active, confirm identity and each coaching team separately, offer a distinct coach-only onboarding for pending accounts, and are re-checked on the server against current state and access before the single write; adding a coach team to an already approved account is disabled until the drafted database function (`docs/drafts/sprint-10-owner-decisions.sql`, not applied) is proven. Runner hardened (preflight, local Docker only, exact database and loopback-binding checks, recovery-preserving teardown, pinned 13-suite / 87-case baseline judgement, 27 migrations derived from the checkout) and a manual-only workflow added but never run. Offline suite 265 passed / 87 skipped. Database execution BLOCKED; signed-in browser flow UNTESTED. Pilots remain NO-GO. Next action: trigger the manual workflow once.

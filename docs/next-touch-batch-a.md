# NEXT TOUCH — closed beta, batch A (sprints 11–14)

Start: `c306522` (no drift). Final SHA: see the commit that adds this file. Scope: source and synthetic fixtures only.
No live or shared backend access, no real accounts or data, no deploy, publish, workflow dispatch, Docker, paid call,
migration or production schema change. `COACH_GRANT_ENFORCED` is unchanged (`false`). No pilot or publication approval.

Credit limit: there is no control in this environment that can enforce a spend cap, and spend is not visible here.
The batch was done as one bounded pass over the required items; stretch work was omitted and no extra tasks were spawned.

## Evidence classes used in this report

| Class | Meaning here |
| --- | --- |
| Pure tests | Rules with no screen and no network |
| Component tests | Real components, synthetic signed-in fixtures, server functions replaced in-process, no network |
| Signed-out browser | Real Chromium against the running app, no account |
| Mocked authenticated browser | **Not done** (would need a debug route or request stubbing of the RPC protocol) |
| Isolated end-to-end | **Not done** — no disposable stack exists here; 0 of 87 database cases ran |

## Sprint 11 — Trustworthy verification and saved progress

### 11A — false PASS: Done (checkpoint 1)
- Reproduced on the old code first: a report with `success:false`, every suite `failed` and 87 `passed` rows returned `ok = true`; both `bun` exit statuses were discarded.
- `evaluateBaseline` now judges process and report health before counting rows: non-zero or missing exit status of either run, missing report, malformed report (shape, missing `success`), `success !== true`, failed suites, runtime-error suites, duplicated case titles or suites. Default exits are "did not complete", so an omitted status fails.
- `baseline()` passes both exit statuses. The summary prints `FAIL` with the complete table and a sanitized `Process:` line (exit 0 / non-zero / none, report ok / failed / malformed / missing). Raw reports are never printed.
- Pinned 13 files / 87 cases untouched. Pure tests in mixed files and newly added tests stay counted apart.
- Tests: 7 new cases (contradictory fixtures for both runs, exits 1 and null, failed suite with passed rows, runtime error, malformed/missing, duplicates, healthy pass with ordinary classification skips, the `baseline` command end to end with fakes).
- The workflow file was not edited or dispatched.

### 11B — saved reach + approach touch: Blocked on storage, draft stays unsaved (checkpoint 1)
- Inspected `progress.functions.ts`, `record_assessment` / `correct_assessment` and migration `0012`. Saved `assessments` hold success/attempt counts per (skill, difficulty) protocol. They have no value, no unit and no same-session pairing, so a reach/touch pair cannot be represented without overloading `conditions`. They were not reused.
- The measurement draft stays in memory and is labelled on screen as not saved and cleared on reload (`msNotSaved`, all three languages).
- Smallest missing contract: `docs/drafts/sprint-11-scalar-measurements.sql` (two tables, read policies, two write functions, required tests, rollback). Not a migration, not applied, not used.
- Rules already covered by existing pure tests: 234 reach + 310 touch = 76 cm; 322 goal → 12 cm remaining; no mixing of people, protocols, days or missing values; a correction replaces its own entry; a failed save leaves the record unchanged.
- Reload persistence: **blocked** (not proven, not mocked). "Latest" and "best" are therefore shown only from the unsaved draft, labelled as such. RPE and jump-count storage deferred.

## Sprint 12 — Today and app identity: Done, with limits (checkpoint 2)
- Tokens: Court Classic default (deep court blue, warm yellow highlight, light or ink-dark surfaces). New semantic tokens `court`, `highlight`, spacing and card radius. The stylesheet default is generated from `appearance.ts`; a test keeps them equal.
- Shell: lower top bar, labelled five-tab navigation unchanged, safe-area inset kept, desktop navigation kept, tabular time, reduced motion respected.
- Today: one next-practice card first (title, venue-time range, date, duration, location, one action), then the personal focus card, then a one-line latest team update. Action by context: coach → that event's attendance; player and linked guardian → that event in the calendar; no practice → add practice (coach) or open calendar. Existing widgets remain below. Players never receive staff data: each context loads only its own detail.
- Next practice is chosen by the pure `nextPractice` rule (never a cancelled session; a practice in progress still counts).
- Appearance: Light / Dark / Match device, and 12 palettes (6 volleyball, 6 general) as token sets with live previews. Light/dark stays in the account as before; palette and "match device" are stored on this device per account (`next-touch-appearance:<account>`), labelled so on screen, re-read on account change. All key pairs ≥ 4.5:1 in all 24 palette/mode combinations (lowest 6.3:1).
- Guide: book button in the top bar → `/guide` page (searchable, localized, Back works, search text kept in the address). One registry of 23 real features with purpose, 1–3 steps and a direct link; filtered by the account's own access from the same request Today makes. Selected context/team is carried into links.
- Limits: no onboarding carousel (by instruction). The Today page still has the photo banner and two training tiles lower down. Guide access for signed-in roles is covered by pure tests only, not a signed-in browser.

## Sprint 13 — Calendar: Done in component tests, not proven signed-in (checkpoint 3)
- `/team?tab=calendar` upgraded in place. Tab, team, view, date and open event are in the address, validated, so Today and the guide open the exact event even when Team is already open, and Back restores date and view.
- Day (time axis, overlap columns), Week (Sunday first), Month (indicators with spoken counts) with Today and previous/next, plus a selected-day agenda. Venue time (Asia/Jerusalem) throughout; clock text stays left-to-right in Hebrew.
- New `getTeamCalendar`: one team, bounded range (≤ 42 days), event fields only; roster and recorded attendance only for team staff. A team the caller cannot read is reported as unavailable and never replaced. `getTeamWorkspace` no longer reads memberships or session staff for non-staff.
- The old full event list under the calendar was removed; staff management (edit, cancel, staff, handoff) shows for the open event only.
- Handled: overlaps, long Russian titles, cancellation (text + icon), empty days, missing location, load failure with retry, midnight, DST, month edges.
- Acceptance: 17:30–18:30 and 18:30–20:30 on Sunday stay separate and each appears only for its own team; a cancelled event cannot be the next practice — both in tests.
- Not done: no RSVP (none invented). Player/guardian read scope relies on the existing `session_read` policy (`can_access_team`); it was read in the migration source but not exercised against a database.

## Sprint 14 — Coach on court: Done in component tests, not proven signed-in (checkpoint 4)
- Today → "Attendance" opens that event's detail with attendance: one tap (two allowed).
- Attendance: large labelled controls with icons, present / absent / unmarked totals, per-player saving / saved / not saved, retry. One write at a time per player: a double tap sends one request. A failed save changes nothing displayed as recorded. Corrections still need a reason. Session creation and cancellation unchanged.
- Tested with 12 players: 8 present, 1 absent, 3 unmarked.
- Grouping preview for those present: four pairs or two sides of four, each exactly once; not saved, attendance untouched.
- Plan link: `court_plans` has no stored relation to a calendar session, so **no plan is shown on an event**. The previous on-screen association by time window was removed from the calendar. The coach gets a separate, labelled "Choose a plan" action that opens the planner; nothing is saved as a link.
- Cancelled session: no attendance marking, grouping or plan action on screen. This is **screen-only prevention**; the database does not block starting a plan because of a cancelled event. (`court-workspace` still uses the older time-window match only to *withhold* Start.)
- 60-minute plan with water and transitions: unchanged planner, covered by the existing court test. No AI, messaging or gamification added.
- "Rescheduling" as such does not exist in the current app (edit changes the title only); nothing was added.

## Tests
- Offline suite: **294 passed**, 87 database cases skipped (was 265). Type check clean.
- Database baseline: **0 of 87** — not run.
- Signed-out browser, Chromium, 360 / 390 / 1280, Hebrew + Russian + English: Today, guide (search, link, Back), appearance (palette, reload, device mode, reset), Team signed-out. No page errors, no horizontal overflow.

## What survives a reload
| Item | Survives | Proof |
| --- | --- | --- |
| Palette, "match device" | Yes, this device and account only | Signed-out browser (public entry); per-account key in pure test |
| Light / dark | Yes, in the account (unchanged path) | Earlier sprints; not re-proven here |
| Calendar view, date, open event | Yes, in the address | Component tests; signed-out browser for the address only |
| Attendance marks | Through the existing checked action | Not re-proven against a database here |
| Reach / touch measurements | **No** | Blocked (11B) |
| Grouping preview | No, by design | Component test |

## Exact unverified paths
- Any signed-in browser path: Today cards per role, calendar with real sessions, attendance writes, guide per role.
- `getTeamCalendar` and the changed `getTeamWorkspace` / `getToday` queries against a real database and its access rules.
- Phone hardware (safe areas, device dark-mode switch) beyond Chromium emulation.
- The manual GitHub workflow.

## Remaining blockers
1. No disposable database run: 87 cases never executed; owner-decision draft unproven.
2. Scalar measurement storage (draft contract only).
3. No stored session ↔ plan link; cancelled-session start is not enforced by the database.
4. Owner verification and signed-in checks.

## Files
New: `src/lib/next-touch/{appearance,calendar-model,guide-model,guide-locales,batch-a-locales}.ts`, `src/components/next-touch/appearance-settings.tsx`, `src/routes/guide.tsx`, `src/test/next-touch-batch-a.test.ts`, `src/test/next-touch-batch-a-view.test.tsx`, `docs/drafts/sprint-11-scalar-measurements.sql`, this file.
Changed: `src/test/support/{db-baseline,stack-runner}.ts`, `src/styles.css`, `app-shell`, `locale-provider`, `today-next`, `week-schedule`, `team-workspace`, `routes/{team,more}.tsx`, `today.functions`, `today-model`, `team.functions`, `session-flow`, `locales`, three existing test files, three `AGENTS.md` files.

## Recorded for batch B only (not implemented)
Trilingual signup terms and privacy notice before collection; separate optional purposes; age-appropriate guardian verification and consent records with version, language, time and withdrawal; operator and legal review before activation; owner verification; signed-in checks; account rights; recovery; phone installation; first-use tour. A checkbox is never complete legal clearance.

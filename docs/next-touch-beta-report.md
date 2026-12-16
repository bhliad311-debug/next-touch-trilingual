# NEXT TOUCH — beta verification and release decision

Tested revision: `c764592` (plus this report). Date: 2026-12-16. Nothing was published, sent, signed, approved or deleted. No live database access was used in this stage.

## How to read the status column

- **Pass (browser)** — exercised in a real browser against the running app.
- **Pass (mocked UI)** — the real screen component rendered in a test with stubbed server calls. Not proof of saved end-to-end behaviour.
- **Pass (rules)** — pure calculation or permission rule tested offline.
- **Partial** — works on screen or in calculations, but its storage or a required step is not connected.
- **Untested** — not exercised in this stage.
- **Blocked** — cannot be run safely yet.

## Checks executed in this stage

| Check | Result | Evidence |
| --- | --- | --- |
| Offline test suite, empty environment (`env -i bun run test`) | 30 files passed, 6 skipped; 193 tests passed, 87 skipped | terminal run, this stage |
| Database suites (`bun run test:db`) | Refused, exit 1, no connection made (by design) | isolation gate from stage 01 |
| Type check | Clean | `oj typecheck -b --noEmit` |
| Build check | OK | platform build entry 19:34 UTC |
| Signed-out browser sweep: 15 routes × Hebrew / Russian / English × 390 and 1280 wide (90 page loads) | No horizontal overflow, correct `lang` and `dir` on every page, no runtime errors (only the expected 404 for the unknown page), no non-read request left the app, bottom navigation targets ≥ 40 px, first Tab lands on a control | `/tmp/browser/beta/check.py`, `rows.json` |
| Tactics: six Next presses per language and width | Selected OH1 stays highlighted, the other five stay normal, R6 → R1 | same script |
| Install files | `manifest.webmanifest` and `manifest.json` both 404 | same script |

The 87 skipped tests are the database suites. They have not run since stage 01, so every database rule below rests on source inspection and offline source tests only.

## Journey matrix

| # | Journey | Role | Setup | Steps | Expected | Observed | Evidence | Status | Severity | Next action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Guest sees no private data and can reach sign-in | Guest | Fresh browser, no session | Open all 15 routes in 3 languages | Sign-in panels, no data, no errors | As expected; `/habits`, `/clips`, AI tab show a sign-in panel | browser sweep | Pass (browser) | — | — |
| 2 | Safe return after sign-in | Guest | — | `/auth?from=ai`, invalid `from` | Only listed destinations accepted | Verified in stage 02 browser run; rule test passes now | `next-touch-today.test.ts` | Pass (rules); browser pass is from stage 02, not re-run | Low | Re-run with a real sign-in |
| 3 | Today shows one next action per role | Coach, adult, trainee, guardian, owner | Stubbed server answer | Render per role, switch context mid-load | Only the selected authorized context | As expected | `next-touch-today-view.test.tsx` (13) | Pass (mocked UI) | High | Signed-in browser rehearsal per role |
| 4 | Team switching never falls back to another team | Coach | Stubbed | Request an inaccessible team / context | Refusal, no substitute | As expected in Today rules; Team screen rule inspected, covered by a database suite | `next-touch-today.test.ts`; `team.functions.ts` | Pass (rules) for Today; Untested (browser) | Critical | Database suite + browser with two teams |
| 5 | Parent isolation | Guardian | Source only | Revoked link, unlinked child | No child data | Rules pinned from source; never run against a database since stage 01 | `next-touch-access-source.test.ts` (9) | Untested end-to-end | Critical | Run the family database suite on the disposable database |
| 6 | Unpublished content hidden from learners | Trainee | Fixtures | Draft, rejected, missing translation, direct link | Nothing shown | As expected | `next-touch-review-queue.test.ts` | Pass (rules) | High | Browser check with a learner account |
| 7 | Quiz answers not in learner data | Trainee | Fixtures | Inspect learner payload | No answer field | App loader strips answers; the stored lesson row itself is still readable with answers by a signed-in learner | same test; stage 06 log | Partial | High | Move answers out of the learner-readable row |
| 8 | Reviewer scope | Reviewer | Fixtures | Hebrew reviewer on Russian version | Refused with reason | As expected | `next-touch-review-queue-view.test.tsx` | Pass (mocked UI) | High | Database rule suite |
| 9 | Coach: week → session detail | Coach | Stubbed | Week, Sunday 17:30–18:30, open session | Israel time, detail, one next step | As expected | `next-touch-session-flow-view.test.tsx` | Pass (mocked UI) | Medium | Signed-in browser |
| 10 | Coach: 12 planned → 8 present → approve groups | Coach | Fixtures | Regroup | Four pairs, two sides of four, everyone once | As expected in rules; the confirm-and-save step was not exercised | `next-touch-session-flow.test.ts` | Pass (rules); save Untested | Medium | Signed-in browser |
| 11 | Coach: start → pause → reload → finish → review | Coach | Fixtures | Timing rules, double tap on Start | Same saved time, one command | As expected; the run commands themselves are database functions, not run | `next-touch-session-flow*.test`, `next-touch-recovery.test.ts` | Pass (rules + mocked UI); persisted run Untested | High | Database suite + signed-in browser |
| 12 | Coach: 60-minute five-block example | Coach | Fixture | 8+12+15+20+5 | Total 60 | Total verified; the exact plan cannot be saved because every plan must contain a water break and a transition | stage 04 log | Partial | Low | Decide whether the example should include them |
| 13 | Coach: duplicate leaves the original untouched | Coach | Fixture | Duplicate, edit copy | Original identical | As expected | `next-touch-session-flow.test.ts` | Pass (rules) | Medium | — |
| 14 | Cancelled session cannot start | Coach | Stubbed | Open cancelled session | No start | Blocked on screen only; the start command does not know the calendar | stage 04 log | Partial | Medium | Stored session ↔ plan link |
| 15 | Wrong-team results | Coach | Stubbed | Late answer for another context | Not shown | As expected on Today | `next-touch-today-view.test.tsx` | Pass (mocked UI) | Critical | Browser with two teams |
| 16 | 310 − 234 = 76 cm, 12 cm to a 322 goal | Coach / adult | Fixture | Enter both | 76 cm | As expected; results are a draft on the device, not saved | `next-touch-measure*.test` | Partial | Medium | Storage for measurements |
| 17 | Weekly load 60 × 7 = 420, corrected to 360 | Adult | Fixture | Enter effort, correct | 420 → 360 once | As expected; effort and jumps are a draft, minutes are real | `next-touch-load*.test` | Partial | Medium | Storage for session effort |
| 18 | Adult strength privacy | Adult, coach | Source | Coach reads adult workout | Denied | Database rule; suite not run | stage 05 log | Untested | Critical | Strength database suite |
| 19 | Six rotations, selected OH highlighted | Player | Browser | Next × 6, 3 languages, 2 widths | Highlight kept, R6 → R1 | As expected | browser sweep; `next-touch-tactics*.test` | Pass (browser) | — | Coach review of the 12 examples |
| 20 | Right-to-left and mobile navigation | Any | Browser | Hebrew at 390 | RTL, five tabs, court not mirrored | As expected | browser sweep, `/tmp/browser/tactics` | Pass (browser) | — | — |
| 21 | Russian and English | Any | Browser | 15 routes each | Correct language, no overflow | As expected signed out; signed-in screens Untested | browser sweep | Pass (browser, signed-out only) | Medium | Signed-in sweep |
| 22 | Reduced motion | Player | Stubbed | Tactics with reduced motion | Static arrows, no Play | As expected | `next-touch-tactics-view.test.tsx` | Pass (mocked UI) | Low | Device setting check |
| 23 | Long names, loading and error recovery | Any | — | — | — | Error + retry covered for Today and attendance; long names not exercised in this stage | view tests | Partial | Low | Add long-name fixtures |

## Non-code readiness

| Item | State | Evidence | Who acts |
| --- | --- | --- | --- |
| Install to home screen | Not available: no manifest, no icons | 404 on both manifest paths | Code, on request |
| Offline use | Not available: no offline support; failed writes are shown as not saved | source; stages 04–05 | Code, after install decision |
| Recovery email | Reset screen exists; delivery never verified; no email provider configured for other messages | `src/routes/reset-password.tsx`; stage 01 log | Owner to test with own address |
| Consent text per language | Four purposes exist only as drafts; signing stays blocked without approved wording | stage 01 and task 08 logs (not re-read from the database in this stage) | Legal review, then owner approval |
| Operator details and retention | Fields exist, values not set | task 08 log | Owner |
| Account export / deletion | No authorized backend support, so no request screen was added | source search | Code + owner policy |
| Reviewer access | No real reviewer in any area; all content is draft | audit after tasks 01–11 | Owner names reviewers; professionals review |
| Second approved owner account and leftover test accounts | Flagged in the earlier audit, unchanged | audit | Owner decision |
| Public address is live and indexable | Flagged in the earlier audit, unchanged | audit | Owner decision |
| Physical phone | Never tested | — | Owner / coach |

Physical-device actions still untested: screen lock during a run, interrupted connection, returning from the background, real touch drag on the tactics board, a screen reader, device reduced-motion setting, home-screen install.

## Release decisions

### 1. Synthetic coach rehearsal — GO, with limits
- Basis: offline suite and type check pass; signed-out browser sweep clean; coach workflow passes at rule and mocked-screen level.
- Limits: use only made-up names in a team created for the rehearsal; measurements, session effort and jump counts will not survive a reload; expect the five-block example to need a water break and a transition.
- Smallest fix before relying on it: none required to start.
- Retest: the five-minute walkthrough below, signed in, on the coach's own phone.

### 2. Adult pilot — NO-GO
- Blocking evidence: database rules (adult strength privacy, team scope) have not been run since stage 01 because the disposable test database does not exist; no account export or deletion; recovery email delivery unverified; operator details and retention unset; measurements and session effort are not saved.
- Smallest fix: provision the disposable test database and run the 13 database suites; set operator details and retention; verify one recovery email; add export / deletion requests.
- Retest: `bun run test:db` green on the disposable database, then a signed-in browser pass for adult and coach with two teams.

### 3. Use with minors — NO-GO (blocked)
- Blocking evidence: everything under 2, plus consent wording not legally approved in any language; guardian isolation untested end-to-end; no professional reviewer and no approved content; quiz answers still readable from the stored lesson row; cancelled-session block is screen-level only; public address live and indexable.
- Smallest fix: legal approval of the four consent texts per language; guardian database suite green; named reviewers and reviewed content; answers moved out of learner-readable rows; decide on the public address.
- Retest: guardian revoke / relink scenarios on the disposable database, a learner account opening a draft link and the lesson payload, consent signing with approved wording in a rehearsal team.

Order of importance: private-data exposure (rows 4, 5, 7, 18) and data loss (rows 16, 17) come before any layout work.

## Work split

- **Code**: disposable-database script and suites; storage for measurements, session effort, jump counts, timed / contact sets; session ↔ plan link; athlete-level assignments; quiz answer separation; lesson level and skill fields; drill and wellness rows in the review queue; add-to-draft from the library; three-step planner; export / deletion requests; install manifest if wanted.
- **Operator decisions**: public address, second owner account, leftover test accounts, operator details, retention, email provider, who reviews.
- **Professional review**: 25 exercises, 17 lessons, 8 wellness cards, assessment protocols, the 12 tactical examples, strength programs for youth.
- **Deployment prerequisites**: legal consent wording in three languages, recovery email verified, physical phone pass.

## Pending drafts and dependencies, in application order

1. Disposable local test database (stage 01 checklist) — unblocks everything below.
2. Run the 13 database suites unchanged; fix what they show.
3. Measurement storage (stage 03 draft: tested calculations, disabled save).
4. Session ↔ plan link and plan level / goal fields (stage 04).
5. Session effort, jump counts, timed and contact sets, athlete-level assignments (stage 05).
6. Quiz answer separation, lesson level and skill fields (stage 06).
7. Coach review of tactical examples (stage 07) — no code dependency.
8. Consent wording, operator details, retention, reviewers — owner and professionals, in parallel.

No draft above was applied to any database.

## First incomplete step and how to resume

First incomplete step: **stage 01 — the disposable local test database was never provisioned**, so no database rule has been re-verified since.
Resume instruction: "Provision the disposable test database described in docs/next-touch-beta.md stage 01, run `bun run test:db` against it only, and report each suite."

## Five-minute coach walkthrough (synthetic data only)

Use a rehearsal team with made-up player names. Do not enter real children's details.

1. **Today (30 s)** — sign in as coach. Confirm one next action and the "viewing as" team name.
2. **Week (45 s)** — Today → Attendance. Check the week strip, tap Sunday's session, read time (Israel), location and attendance counts.
3. **Attendance (45 s)** — mark eight players present, one absent, leave the rest unmarked. Counts should read 8 · 1 · rest.
4. **Plan (60 s)** — tap the next step to open or create the plan. Confirm the running total against the session length. Change the headcount to 8, view current and proposed groups, approve.
5. **Run (60 s)** — Start once. Check remaining time and the next block. Pause, reload the page, tap Continue: the time should be the same. Next, then skip one block.
6. **Finish (30 s)** — Finish, add one note and one next-session focus. The summary should list the skipped block. Reopen it: no new run starts.
7. **Duplicate (15 s)** — duplicate as a draft; it should have no attendance or notes.
8. **Tactics (30 s)** — Training → Tactics, pick OH2, press Next six times; OH2 stays highlighted and R6 returns to R1.
9. **Private parts (15 s)** — Progress → add reach 234 and touch 310 the same day: 76 cm. Reload: the draft is gone, as labelled.

Report anything that differs, with the step number.

# NEXT TOUCH — focused execution audit and guardian privacy correction

Date: 2026-11-17. No training modules implemented in this task. No publication or invitations to real participants.

## A. What actually happened to queued Stages 2–10

Available evidence: saved specification/status/release checklist, current source and database policies, Git history and available conversation history. Full per-message tool execution traces, queue scheduling/consumption telemetry and external delivery history are unavailable. A consumed/requested message is not implementation evidence. No stage can be labeled a failed execution solely because its workflow is absent; the previous release audit used FAILED for absent requirements.

| Stage | Actual execution classification | Reason and evidence |
|---|---|---|
| 2 — authentication/owner/permissions | Executed core; partially verified | Registration/sign-in, pending initialization, trusted owner provisioning, account decisions and scoped roles are implemented. Commits `4720c47`, `939c6fb`; existing direct API tests freshly pass. Saved founder UI evidence exists. External email confirmation/recovery delivery and full OAuth round trips remain unverified. |
| 3 — teams/guardians/calendar/permissions | Partially executed | Persisted rosters, minimal athletes, calendar, assigned staff, tri-state attendance, announcements, private handoffs and guardian/consent infrastructure exist (`ed24466`). Real consent collection remains blocked by missing approved wording; notifications are templates only. Previous tests did not assert revoked-link table visibility or verification-column privacy; both holes were found and corrected in this task. |
| 4 — volleyball library/planner/runner | Never started; previously marked blocked | `1240a5d`/`792d85d` recorded requests/status only. No versioned drill catalog, planner or runner exists. Missing real wording was incorrectly elevated from a real-use gate to a blanket engineering gate. |
| 5 — strength/set logging | Never started; previously marked blocked | `3e82ba9` recorded inspection/request only. Strength tab remains an empty shell; no program, sets, corrections or history. Held behind Stage 3 wording and unbuilt Stage 4; actual engineering dependencies still need checking individually, not blanket legal blockage. |
| 6 — progress/goals/journals | Never started for new module; existing handoffs only | `a938746` recorded inspection/request. Progress is an empty shell. Existing Stage 3 staff handoffs are not evidence of implemented assessment/goals/journal workflows. Arithmetic/protocol tests were never implemented. |
| 7 — AI | Never started; previously marked blocked | `af440a9` recorded inspection/request only; no SDK, inference or configured model exists. Provider availability was not checked, so credentials cannot honestly be labeled missing. Template/history dependencies absent. No live AI calls/tests occurred. |
| 8 — habits/manual media | Never started; previously marked blocked | `d2d93a4` recorded requirements only. No reviewed education/private plans, upload/annotations or private media objects; independent internal-feedback purpose missing. No media tests occurred. |
| 9 — PWA/offline/polish | Never started for PWA/offline; existing shared-shell polish only | `060391e` recorded inspection and PWA guidance only. No manifest, worker, queue/deduplication or sync. Domain records needed for meaningful replay absent. No airplane-mode or real-device checks occurred. |
| 10 — complete verification/fixes | Partially executed | `c535646` ran 30 tests, hardened internal routine grants, recorded release checklist/basic scan/linter and founder language/navigation simulations. Complete court/gym/AI/media/offline journeys cannot pass while absent. Deep scan was pending in saved audit; not rechecked here. Focused correction now extends fresh suite to 36 passing tests. |

The broad wording blocker was an implementation-process error, not a provider/runtime failure. Prior documentation-only turns did not build the requested training workflows.

## B. Precise privacy correction

- Live `guardian_links.link_read` previously allowed any approved guardian to read their own row even after revocation. Full-table SELECT also exposed `verification_note`, `verified_by` and `invitation_id`; frontend hiding was not protection.
- Base-table reads now require `is_team_staff(team_id)`: currently approved owner or approved coach explicitly assigned to that team. Legitimate staff can read active/revoked records and original internal evidence. No existing relationship/signature/history rows were removed.
- New authenticated database RPC `get_guardian_relationships(uuid)` returns only `id`, `athlete_id`, `team_id`, `guardian_id`, `verified_at`, `revoked_at`. Parents receive only their own nonrevoked relationships while approved with current same-team/organization parent membership. Staff may receive active/revoked summaries for authorized teams. Anonymous execution revoked; fixed search path, deterministic caller checks, no arbitrary user ID argument.
- Team server workspace now uses that minimal RPC instead of `guardian_links SELECT *`. Caller-session authentication/RLS remains in place; no admin client introduced. Other server mutations return invitation data, link acceptance success or consent success, not raw internal notes.
- Approved wording SELECT previously queried the guardian base table; it now uses the authorized minimal summaries so legitimate parent wording access survives tightening the base table. Draft signing and owner-created approved text remain denied.
- Inspected all public functions referencing guardian links and related athlete/team/attendance/consent policies. Existing `is_linked_guardian`, `can_read_athlete`, `can_access_team`, permission helpers and signing already enforce active/current scope. Tests now explicitly verify their denial after revocation. Independent authorized staff/trainee access is not removed merely because a separate parent relationship is revoked.

## C. Tests actually run

`bunx vitest run`, 18:15 UTC: **36 tests passed across 6 files, none skipped**. Includes ordinary authenticated parent/coach API requests against actual Cloud data; service access used only for isolated fixture setup/cleanup and controlled state changes. Existing owner/auth/locales/routing tests rerun.

New/replaced concrete checks: exact six-field active parent projection; direct and embedded internal-note reads denied; Parent A/B linked child isolation; forged/unassigned team RPC input; pending/suspended parent denial with existing tokens; removed parent membership denial; authorized coach internal evidence access; unassigned/suspended coach denial; relationship revocation denies summaries, athletes, teams/calendar/announcements, attendance, wording/signature history and permission helpers; staff retain revoked relationship evidence and signature history.

Browser: synthetic approved parent, mobile simulation 402×725, English. Signed in via actual password form, accepted staff-issued single-use invitation through UI, read linked athlete and verified relationship back through the Team UI. Inspected server responses: no internal verification keys/note. Staff revoked relationship; reload showed no accessible team/child. Screenshots inspected, no runtime errors or horizontal overflow. Not a physical-device test or full three-language guardian mutation matrix. Existing he/ru/en resources untouched; locale tests pass.

Fresh build signal: build OK. All seven content routes inspected for unique app metadata. Fixtures cleaned after API/browser tests; founder preserved. The tests do not certify the entire application or all possible multi-role combinations.

## D. Development versus release gates / remaining blockers

**Engineering gates:** actual connected services, authorized persistence and isolated fixture access, concrete dependency data/contracts. Legal wording or professional qualification does not automatically block unrelated development/draft construction/synthetic tests. Sequence engineering around real dependencies, not completion of every real-world release check in the previous stage.

**Real-use/release gates remain mandatory:** approved purpose/version/locale consent wording and responsible legal/operator approval before real collection; suitable professional review per content/translation before youth assignment/material load changes; explicit media permissions/private access before real uploads; no publication or invitations during construction. Synthetic test approval is never real legal/professional approval.

Still absent: court/strength/progress/AI/habits/media/offline implementations, full language/accessibility/physical-device matrix, scoped export/deletion/retention fulfillment. External auth delivery and provider setup not verified. Saved deep security scan result not retrieved in this focused task. No missing credential blocked this privacy correction.

## E. Next smallest implementation task — not implemented here

One persisted volleyball session: authorized coach creates a single version-pinned draft plan with setup, drill blocks, transitions, water and closing included in total; saves/reopens it; manually starts a timestamp-based runner with pause/resume and refresh recovery; explicitly records performed/skipped blocks and observations without automatic advance; finishes and reopens a planned-versus-actual summary plus one practical next step/private staff handoff. Use isolated synthetic participants and clearly unreviewed draft content for engineering tests. Enforce suitable review and real consent separately before any real youth assignment. Do not expand into strength/AI/media/offline in that task.
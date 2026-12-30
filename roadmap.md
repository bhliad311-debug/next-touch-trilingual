# NEXT TOUCH roadmap
- [x] Selected security fixes: applied viewer-note, age-classification and server-only AI-accounting guards; seven isolated PostgreSQL checks passed. No accounts/activity rows changed; no publication. Other findings untouched.
- [ ] Selected playback-revocation finding: replacing transferable signed links with permission-checked playback waits for explicit confirmation because it changes the video delivery mechanism.
- [x] Beta stage 02/08 (Partial): role-specific Today (contexts, one next action, states), sign-in gates with safe return, localized 404/error, dismissible intro. Open: real signed-in verification per role; manifest/icons deferred; owner-as-staff database rule needs a reviewed schema draft.
- [x] Beta stage 01/08 (Partial): tests isolated and fail-closed, access rules pinned offline, launch-risk table and operator checklist in docs/next-touch-beta.md. Open: disposable local test database provisioning; operator checklist answers.
- [x] Focused correction: read-only saved-run Continue control; authorized Today/training content/create/goal shortcuts; serialized preferences and sign-out drain. Eight code tests passed; browser-isolated pause/running refresh, create, private goal, he logout/login, learner visibility and desktop checks passed. Three non-sensitive screenshots; aggregate historical provenance inspected. No real data/account/review changes, invitations or publication; hosted persistence not re-tested.
- [x] Owner court onboarding fix: actual founder approved owner with zero teams; separated empty/auth/load states, added explicit team creation/self-coach RPC and direct planner; 49 tests passed and synthetic-owner mobile no-team → saved/reopened session verified. Fixtures cleaned, founder unchanged, no publication.
- [x] Current court workflow: persisted coach-only manual planner, ordered blocks/transitions/water, timestamp runner/summary/Today links; 47 tests passed, synthetic-coach save/failure/retry/refresh/logout/login/double-submit/language/mobile end-to-end verified. Existing modules/restrictions preserved; no publication.
- [x] Focused audit correction: Stages 2–10 classified from saved evidence; guardian base-table/internal notes restricted, minimal active parent RPC and wording reads updated; 36 tests passed plus synthetic-parent invitation/read-back/revocation UI; history/founder preserved, fixtures cleaned. Development/release gates separated; no training modules/publication.
- [x] First engineering slice: persisted draft court session → manual timestamp execution/pause/refresh → performed/skipped records → reopen planned-versus-actual summary/focus; synthetic fixtures only, real-use reviews still required.
- [ ] Next court slice: reviewed immutable drill versions and deterministic equipment/grouping constraints using the existing planner; real professional qualification remains required before youth assignment.
- [x] Release audit: fresh 30-test pass, direct API forged-ID/organization/deletion checks, internal routine execution hardening, founder he/ru/en navigation/320px simulations, basic scan/linter and release checklist saved; fixtures cleaned. Overall not ready.
- [ ] Review pending deep security scan results (pre-fix revision); resolve material findings when returned. Full launch checklist remains blocked on approved consent and unbuilt domain workflows.
- [x] Verify hydration and module loading on direct navigation with saved locale/session state; prevent personalised-shell hydration races. All seven routes in he/ru/en and authenticated account reload passed without runtime/module errors.
- [x] Stage 1: multilingual mobile shell, metadata and locale checks.
- [x] Stage 2 foundation: mobile signup/sign-in, authenticated UUID copy, pending-account database gates and private preferences.
- [x] Current request: validated confirmed founder ID, provisioned only that owner, added owner review/scoped role-team controls and database gates. 17 tests passed; real-owner mobile UI approval/suspension and he/ru/en controls verified; stage status updated. No publication or invitations.
- [ ] External verification: real email confirmation/recovery delivery and social OAuth round trips remain unverified.
- [x] Current Stage 3 implementation: Stage 2 gates verified; persisted rosters/minimal athletes/staff, calendar, tri-state attendance, announcements/private handoffs, single-use guardian invitations and draft versioned consents implemented. 27 tests passed; he/ru/en team mutation workflows and English guardian acceptance/replay checked; status updated. No publication or real invitations.
- [ ] Approved consent wording: user confirmed draft-only controls; real signing awaits approved purpose-specific wording in each language.
- [ ] Remaining verification: full guardian/consent browser mutation matrix in he/ru/en awaits approved wording; email/push notification dispatch is not implemented.
- [ ] Stages 4–10: build against verified authorization and concrete engineering dependencies; wording/professional review blocks real collection/youth assignment/publication, not unrelated engineering or synthetic tests. Historical blocker wording in requested-stage entries below is superseded by this rule.
- [ ] Requested Stage 4: immutable drill/translation versions, constraints and role diagrams; persisted planner for 45/60/75 minutes and 8/10/11/12/13 attendees; coach-approved alternatives; timestamp runner with pause/refresh/manual advance, planned-versus-actual and observations. Blocked by the saved Stage 3 consent gate; no implementation started.
- [ ] Requested Stage 5: reviewed immutable exercise/program versions and ordered sessions; planned sets/reps/rest; actual per-set reps/kg with external/bodyweight/assisted/unknown and per-hand/total conventions; draft/in-progress/completed/skipped states, corrections/history/summary, private adult access and duplicate-write protection. Verify create/review/assign/log/correct/finish/history, authorization and he/ru/en numeric round trips. Blocked by unresolved Stage 3 consent checks and unbuilt Stage 4; existing Strength tab is an empty shell only.
- [ ] Requested Stage 6: persisted assessments/observations/self-reports, goals/assignments, private adult journals, focus/next steps/milestones and staff-only summaries; protocol/version/difficulty/conditions/recorder/date and correction history. Test 4/10 to 7/10 = +30 percentage points; pooled 4/10 + 3/5 = 7/15; incompatible protocols stay separate, unknown differs from zero, no gym-to-skill inflation, role isolation and he/ru/en. Blocked by Stage 3 consent checks and unbuilt Stages 4–5. Existing team staff handoff notes preserved; Progress remains an empty shell.
- [ ] Requested Stage 7: real authenticated server-side AI for reviewed-template court/week drafts, technique/adaptations, summaries/comparable history/next step, separate unapproved drill/diagram review queue; minimized he/ru/en inputs, deterministic IDs/time/capacity/equipment/output validation, safe diagrams, qualified youth review, quotas/timeouts/manual fallback. Verify real calls, wrong-user denial, invented IDs, malformed output, injection and provider failure. Blocked by Stage 3 consent checks and unbuilt Stages 4–6; no SDK/model integration exists and provider availability is not verified.
- [ ] Requested Stage 8: qualified, translation-reviewed nutrition/recovery education and private adult/professional plans; private short clips, timestamped human annotations linked to drills/goals, explicit filming/internal-feedback/publication permissions, authorized short-lived access, upload limits/retry/deduplication and withdrawal checks. No youth deficits/body competitions/supplement prescriptions/medical clearance or automatic analysis. Verify role/object boundaries, withdrawal/new-use denial, failed uploads, adult/youth separation and he/ru/en. Blocked by Stage 3 consent verification and unbuilt Stages 4–7; no habits/video workflow implemented.
- [ ] Requested Stage 9: installable PWA, narrow selected minimized reviewed-content/plan storage, documented retention/logout cleanup, UUID-deduplicated foreground result/set sync with current authorization and explicit pending/synced/failed/conflict states; no silent coach overwrites, background timer/upload dependency or unsafe updates. Test offline/refresh/lock/reconnect/revocation/conflicts/shared device/updates; he/ru/en active-workout switching, mixed scripts, Russian expansion, 320px/enlarged text/keyboard/screen reader; distinguish real-device evidence from simulations. Blocked by Stage 3 consent verification and unbuilt Stages 4–8; no manifest, service-worker registration or offline queue found.- [x] Beta stage 03/08 (partial): scalar measurements, jump estimate, targets and roster → Progress; storage for them waits on the disposable test database.
- [x] Beta stage 04/08 (partial): week → session → run workflow, regrouping view, runner controls; stored session ↔ plan link, plan level/goal fields and three-step planner still open.
- [x] Beta stage 05/08 (partial): weekly load cards and personal bests; storage for session effort, jump counts, timed/contact sets and athlete-level assignments still open.
- [x] Beta stage 06/08 (partial): quiz answers hidden from learner payloads, server feedback, staff review queue for lessons; database-level answer separation, level/skill fields, drill/wellness queue rows and add-to-draft still open.
- [x] Beta stage 07/08: 5–1 tactics board in Training (examples illustrative pending coach review; saved layouts, drawing tools and undo deferred).
- [x] Beta stage 08/08: release report written — coach rehearsal GO with limits, adult pilot and minors NO-GO; next: disposable test database.
- [x] Sprint 09: disposable-stack tooling (provisioning blocked: no container runtime), owner/coach access tests, Owner center under More. Next: run test:db:setup on a machine with Docker.
- [x] Sprint 10: corrected owner decision flow (generic coach grant to approved accounts disabled pending DB draft), hardened isolated runner, manual DB baseline workflow (never run). Next: owner triggers the workflow in GitHub.
- [x] Beta 1.0 build 01: invitation-only entry — code screen, Owner center invitations, server functions and SQL draft with rollback (docs/drafts/beta-01-invitations.sql, not applied; backend switch off). Next: owner reviews the draft; installing it and limiting sign-up at the provider are separate approved steps.
- [x] Match center data foundation: persistent roster numbers/positions, matches, sets, lineups, event log, undo/corrections, statistics and typed server functions. Next: run the GitHub database baseline (87 pinned + 10 added), then connect the existing match screens.
- [x] Beta 1.0 build 02A: family access behind disabled gates — one decision rule in a SQL draft with rollback (docs/drafts/beta-02a-family-access.sql, not applied), who-acts-next on entry, Owner center and guardian panel, synthetic family browser flow. Next: owner reads docs/next-touch-beta-02a-access.md and answers the operator decisions; nothing is installed until then.
- [x] Beta 1.0 build 02B: family flow finished behind disabled gates — guardian accepts child documents, child acknowledges separately, owner-verified eligibility bands, two-guardian conflicts, rule on every protected request, blocked screen, review/deletion request route (docs/drafts/beta-02b-family-eligibility.sql, not applied).
- [x] Beta 1.0 build 03: coach assigns → athlete schedules and completes → parent observes, behind a disabled gate (docs/drafts/beta-03-workout-assignments.sql, not applied); synthetic demo via harness/assign.py. Next: owner reads docs/next-touch-beta-02b-03.md; installing any draft is a separate approved step.

- [x] Build 04: shared court-side match UI over the existing nine operations, roster/lineup setup, scoring/correction/undo, substitutions/libero/sets/history/statistics, public tap-only synthetic demo and standalone offline HTML; 15 new offline cases, public HE/EN/RU browser flow, mocked authenticated reload/denial, 10 existing scratch database cases and 12 deny-only youth draft checks. Real-account/device verification remains unperformed; youth match authorization is undefined and denied. No connected data, flags, migrations, dependencies or publication changed.

- [x] Build 05: mobile experience — signed-out preview with original court linework and a visible demo action, one-tap synthetic ready set (same MatchCenter and commands), Training regrouped into three areas with games and tactics entries, readable team labels and one-row team navigation, row-based guide, approved-account screen without pending instructions, 5–1 lesson with plain role names, three answers, bench and labelled libero exchange, neutral Hebrew without slash forms. 468 offline cases pass, 97 database cases still not run; browser evidence is synthetic (harness/mobile.py). Real device, real account and Cloud remain unverified. Next: owner rehearses the demo in Preview; nothing is published.

- [x] Build 06A: isolated integration rehearsal and read-only preflight; 35 scratch HTTP family/workout checks, 15 socket SQL impact/rollback checks, existing 62 SQL cases, 471 offline cases, trilingual synthetic demo and media withdrawal checks. Pinned baseline not green; adult pilot and minor onboarding blocked, no rollout.

## Closed youth beta — personal performance is required for launch

- [x] Synthetic Match Center prototype (f316fc3). Log attempts by athlete, side, set, skill and contact zone independently of scoring. Two kills, one continued attack and one error show 2/4 (50%) and 25% efficiency. Reload discards the sample. This is not an athlete record.
- [ ] 06B integration evidence. Reproduce the original 87 and separate 10 on an isolated full stack with local storage and catalog fixtures, then repeat with the five drafts and eligible family fixtures. Preserve negative tests and report failures/skips separately. Recheck owner access, account impact and restore before any rollout.
- [ ] Persistent observations. Keep rally winners and attempts distinct. A rally can contain many attempts. Link the terminal action once, handle retries, undo and corrections without duplicate counts. Re-read after login. Show recorded sample coverage, omit unknown historical denominators, sum counts across matches by stable athlete and team before computing percentages. Keep contact and destination zones distinct.
- [ ] Youth access. Keep denial in force pending approved scope, texts and revocation behavior for match statistics. Test assigned coach, self-only athlete, linked guardian read-only and unrelated family denial, including revoke during an active session. No staff notes, other athlete rows or public rankings in family views.
- [ ] Acceptance on device. Use synthetic identities first. Verify invitation, decisions, reviewed workout, reschedule, completion, match reporting and withdrawal through real authentication in an isolated environment. Verify mobile install, resume, network interruption and recovery. Confirm approved content, notices, operator and release decision separately.

### 07B — isolated persistence checkpoint

- [x] Proposed observation journal and transport-independent session. Only synthetic PGlite evidence. Simulated auth, minimal match tables and mocked staff decision, real 02B age-band helper. Verified disk reopen, actor checks, lost response and same-operation retry, revision conflicts, correction, undo and recalculation. No new app dependency. Reproduce from the repository root with locally provisioned @electric-sql/pglite 0.6.3, esbuild and project dependencies via `node scripts/next-touch-integration/attempts-scratch.mjs`.
- [ ] Full stack. Run the draft after 02B on a disposable stack with the actual match tables, staff policies, concurrent connections and authenticated server wrappers. Validate correction attribution, match lifecycle, terminal-action linking and revoked access. No live integration, youth access, browser persistence or release flag changes. The public rehearsal still resets on reload.

### 07C — performance preview

- [x] Trilingual synthetic profile, six fictional matches, weighted sample counts, per-game selection, contact-zone map and temporary approach touch goal. Practice view uses only session observations in first-recorded order. No inferred attempts, no example measurements mixed with practice data.
- [ ] Real authenticated profiles, chronological match history and persistent paired measurements and goals remain gated. No access or storage changes in this step.

### 08A — family statistics, isolated proposal

- [x] In-memory rehearsal with 02B eligibility and family checks, 07B journal, synthetic identity, minimal tables and simulated document helpers. Reproduce via `node scripts/next-touch-integration/family-stats-scratch.mjs` using external PGlite 0.6.3 and esbuild. Counts only, no identifiers or roster. Current verified links and separate versioned decisions are required. The draft defaults off and contains no approved notices. The test alone supplies mock notices and enables its temporary session.
- [ ] Operator review of all-linked-guardian requirement, withdrawal, retention and prospective-only use. Approve texts in all three languages before activation. No changes to adult-only roster or scoring gates. Real family route, authenticated wrappers, permission UI, sign-out/revocation refresh and full-stack tests still pending. No release approval.

## Closed beta delivery plan (branch work, not a deployment)

1. In progress. Pre-point lineup picker and score-first attribution. Demo-only secondary contacts. Owner roster, identity search, email enquiry and login-only UI. Recheck owner access before promotion, especially accounts relying on OAuth.
2. Invite-only enrollment at the identity provider. Prove existing login and recovery first. Named legacy reconciliation, single-use invitation, guardian linkage and withdrawals. Verify denial outside the UI.
3. Restore storage and reference data on a disposable full stack. Exercise 87 baseline and 10 match cases before and after drafts. Test family access, backup restore, and content review.
4. Persist rally contacts with revisions, separate source and destination zones, tagged outcomes and coverage. Single recorder delegated by team, conflict handling, child-specific permissions, individual and aggregate maps with explicit denominators.
5. Coach workout and calendar integration, RSVP, attendance, timers, reviewed content and per-athlete creation permission.
6. Progress measurements with units and history, goals, player cards, avatars, jersey colors and achievements.
7. Weekly summaries, streaks and optional reminders. Accessibility, language, 5–1 teaching, motion and installed experience.
8. Real device and account acceptance, privacy and operator review, restore drill, staged rollout after approval and monitoring.

A step closes on verified evidence. No release flags or hosted settings changed here.

- 08C · Step 2 partial. Personal family invitation UI, owner-only provider adapter, verified identity binding draft and isolated checks. Provider settings, full stack, existing owner recovery, legacy reconciliation, coach delegation and hosted delivery still open. See docs/next-touch-08c.md.

- 08D · Landing maps and integrated SQL rehearsal. During guided scoring choose the actual contact and the opponent landing separately. The far court is 1–6–5 then 2–3–4 toward the net. Winning attack destinations are recorded observations only. Unknowns and block-outs are excluded. Reception and an opposing front-row block are optional. The starting role template, landing and supplemental observations live in the current view only. Reloading or leaving can lose them. A later event correction invalidates the old observations. Persistent data and youth statistics remain open.
- With @electric-sql/pglite@0.6.3 available externally, run node scripts/next-touch-integration/chain.mjs from the repository root. Fresh in-memory database, real migration journal, draft catalog, six draft install sections, synthetic identities and isolated positive switch fixture. Exercises binding, consent, withdrawal and isolation. Does not run the 87+10 stack, provider email, Storage or hosted login. Pre-existing trusted owner required. Legacy coach onboarding still needs a separate invitation flow.

- 09 · persistent statistics: seventh draft, atomic observation correction, independent observed contacts, current-revision readback, recent player history and gated authenticated adapter. Integrated SQL exercises passed on synthetic data. Cloud flag stays off. Youth authorization, observer delegation, full canonical suite and deployment remain blocked. See docs/next-touch-09-statistics.md.

- 10 · Paired jump tests: gated coach recording and corrections, publication to eligible player/linked guardian, true same-test reach/touch arithmetic, comparable history, retry and rollback checks on the synthetic SQL chain. See docs/next-touch-10-jump-tests.md. Numeric goals and other scalar persistence, calendar linkage and RSVP remain open. 03 workout scheduling unchanged. No hosted installation or release approval.

- 11 · Calendar integration: exact staff plan link with event/plan revision safety, self-only RSVP and spectator guardian, separate attendance, reschedule editor in venue time and exact fixed assignment entry. Gated SQL draft with synthetic full-chain checks and mocked browser component checks. No live installation, no activation. See docs/next-touch-11-session-tools.md.

- 12 · Athlete profile: real roster identity, role/shirt/hand metadata, private personalization, one comparable measured jump target, weekly attendance/workout/test milestones, and in-app updates with separate read receipts. SQL draft and false gate; synthetic chain and mocked component checks passed. External push/email, legal/retention and production release remain open. See docs/next-touch-12-athlete-card.md.

- 13 · Mobile shell, role-context guide, settings and owner visual hierarchy; native install-prompt capture at app mount and a network-only PWA worker with anonymous offline recovery. 81 focused cases + 3 worker cases and loopback Chromium with synthetic auth passed. No caching of private data, no offline writes, no real device install or production rollout. See docs/next-touch-13-experience-pwa.md.

- 14 · Release evidence: beta-only GitHub Actions gate. Run 50849025958 passed the real disposable Supabase baseline (87/87 original + 10/10 match), full typecheck, production build, synthetic browser, PWA worker and ten-draft integrated PGlite chain. The first offline suite exposed stale legacy test expectations for the redesigned owner/invitation UI and one incomplete module mock; correction pass pending CI. The assignment draft now denies revoked family access and filters ineligible recipients, with a tested withdrawal path. No Cloud changes. Full canonical stack with all ten draft fixtures, youth match consent and youth statistics, actual provider/physical-device acceptance, legal and content review, and safe deployment remain open.

- 15 · Youth match processing and private personal performance: new draft replaces 08A, not a migration. Dedicated versioned guardian decision, owner-verified age for every roster entry, shared match isolation on withdrawal, aggregate own-player counts and recorded landing destinations only. New guardian/child/player screens remain gated (YOUTH_MATCH_READY=false and SQL gate false). Full synthetic chain and focused schema checks pass locally; full CI pending. Adult legacy roster must be reverified before this draft is installed. No hosted activation. Remaining: Stage 16 staging, reviewed notices, real owner/invite/provider and safe restore; Stage 17 acceptance/device/rollout.

- 16B · Installation bundle prepared, not installed: 11 ordered files in docs/install/stage-16b (generated from the compatible drafts, superseded ones refused), updated read-only preflight for 32 originals + 11 files, rehearsal on throwaway PostgreSQL 17.12 (31 install/transition/backup-restore checks and the integrated chain pass). Open: full stack with Docker for 87 + 10, hosted backup confirmation and export, sign-in settings, notice to the four restricted accounts, explicit approval for 16C. See docs/install/stage-16b/README.md.

- 16C preparation (not deployed): explicit owner-issued team-coach onboarding added to the still-uninstalled 08C/0037 draft; no new-owner grants and no hidden pre-existing scope activation. Adult roster onboarding verified alongside it. Generated bundle and manifest revised; previous Stage 16B ZIP/restore evidence is historical. Full local offline suite: 556 passed, 97 DB cases skipped; typecheck, 3 PWA worker cases and expanded synthetic SQL chain passed. GitHub full-stack job now runs unchanged 87+10 before installing the bundle, followed by an additional real-local-Auth/REST/Storage family, workout and youth-statistics journey. CI result is required; provider, phone and hosted activation remain open.

- 16C evidence: implementation 6ca2346 passed run 50909200070 in full: 556 offline, original 87 + match 10, and 155 additional installed-bundle checks through real disposable Auth/REST/Storage. Local PostgreSQL 17.12 physical pre/post backup restore added: 38 checks, exact catalog and all-row digests. This closes the previous full-stack evidence gap for the exercised journey, not hosted/provider/device acceptance. Operator name supplied: ליעד בן הרוש, recorded in still-unapproved drafts. Current bundle supersedes the old 16B ZIP. Next: reviewed documents/content, actual provider owner/recovery/invite acceptance, Cloud backup/export and installation, then phone acceptance and rollout.
- [x] Stage 16C: bundle 0032–0042 installed on the connected backend, 11 of 11 verified; accounts unchanged; all switches off.
- [x] Stage 17A: installed-state check in bundle.py; proven facts recorded (sign-up blocked, single owner); operator approval document; invitation switch change prepared and tested, not applied.
- [ ] Stage 17B (waits on Liad's approved wording and decisions): publish approved documents, apply docs/install/stage-17a/0043, turn on invitation screens, first owner receipt, owner test procedure.
- [ ] install_rehearsal.py and native-restore.mjs still assume the journal holds only the 32 originals; the pinned 87+10 database suites need an owner approved before 0037.

## Closed beta • weekly summaries and player engagement (item 7)

- [x] 1.1 — Role-aware release dialog, version history and direct guide links.
- [x] 1.2 — Weekly progress with saved marks, quick practice and author-only bulk import of five trilingual draft lessons. Each language still requires independent review.
- [x] 1.3 — Five daily court decisions with targeted retries and first-attempt feedback. Three personal weekly badges derive from the existing weekly snapshot. No quiz scores stored, no new permissions or database writes.
- [x] 1.4 — Visual guide with five localized screenshots from the synthetic app, quick reading questions and direct links scoped to visible destinations. Weekly summary, mission badges and empty performance reports show labeled examples. Regenerate with harness/capture_examples.py and review before committing.
- [x] 1.5 — Player goal ring, weekly activity and next step on Today. Localized example plus a daily serve preview on the weekly card and in Learn. No new persistence.
- [x] 1.6 — Weekly XP from four confirmed milestones. Prior-week personal mark supports a two-week streak only. Guided, standard and advanced daily decisions with a first-try and retry skill map scoped to the current round. No device history or new tables.
- [ ] Field check with consenting beta participants. Confirm weekly marks on a second device and collect feedback on question clarity before expanding the challenge pool.

- [x] 1.7 — Three-touch court walkthrough in Learn. Compare line and cross-court from zone 4 in the same orientation across languages. No saved answers, added quiz items or changes to lesson approval. Included in the verified public 1.9 release.
- [x] 1.8 — Coach-only, editable single-court practice template with explicit replacement confirmation and group counts. Switch between attacks from zones 2 and 4 in Learn. No new persistence or review flags. Included in the verified public 1.9 release.
- [x] 1.9 — Next practice in the existing match report. Compare contact zones only with sufficient data and a unique high and low. Choose a skill-specific drill and track ten attempts in memory. Trilingual guide, release notes and synthetic demo included. Public 1.9 and its sample counter verified.

## 2.0 • Personal development

- [x] 2.0 — Self-only hub with weekly activity focus, position practice and last six comparable published measurements for the active coach goal. Personal focus is temporary. Six practice tracks in Learn offer 30 court reads across five venue weeks, three reads per round with targeted retries. No change to saved roles, XP, permissions or lesson approvals. Public 2.0 and the guest court challenge verified.
- [ ] Field check — Test the wing and court orientation with players, check the weekly goal wording and confirm that player and coach see consistent published measurements.

## 2.1 • Court reading feedback

- [x] Implement first-choice accuracy and a zone-by-zone review with a correction cue and targeted retries in all six tracks. Update the guide and release notes in all three languages.
- [ ] Verify release on the public site and test a full round with a signed-in player.
- [ ] Weekly journal and optional team sharing remain disabled. Review the draft in docs/drafts/court-read-history.sql before any cloud work. Check retention for inactive users, access after reassignment, consent coverage and revocation. The eight-week display window does not guarantee automatic deletion. Older results are pruned on subsequent saves.
- [ ] Rehearse the reviewed journal with sign-in on a disposable full stack. The isolated check uses NT_COURT_HISTORY=1 with scripts/next-touch-integration/chain.mjs. The synthetic browser check uses harness/court_history.py with NT_FAKE_COURT=1, and also runs with that variable unset to exercise the default build.

## Interface refresh • In parallel with player development

- [x] 2.1.1 • Journal, learning cards and review controls. Separate logging from settings. Surface all seven days without grading missed records. Keep review and consent decisions explicit. Add shared panels, role-aware links and empty media artwork. Update More, mobile navigation, the guide and release history.
- [ ] Verify the published build on physical phones, including Safari, text enlargement, keyboard focus, and the last control above the home indicator.
- [x] 2.1.2 • Today, Training, Progress and weekly calendar. Role shortcuts, illustrated rotation entry, goal ring and a weekly plan excluding cancellations. Physical device checks follow publication.
- [x] 2.1.3 • Team and owner roster filters, scoped invitation preparation, queue by next actor, family onboarding steps. Verify actual delivery and handoff separately on the approved build.
- [x] 2.1.4 • Live point sequence, mirrored comparisons and contact maps, exercise and lesson libraries, feedback and account.
- [ ] Cross-route acceptance on published devices and all themes, including email handoff and live permissions.

For every pass, preserve score and review logic. Check content at 320–402 CSS pixels and desktop, long text, empty/loading/error states, reduced motion, translated controls and a signed-in user change. Reuse field.css for panels, controls and spacing with the existing appearance tokens. Test with local fixtures, then repeat on the approved release.

## 2.2 • Find the gap

- [x] Three daily wing-attack reads on the venue calendar, with both wings, a block, one defender and a choice of line, cross-court or short tip. First-choice results stay fixed through targeted practice. The diagram represents a simplified drill, not a prediction of match outcomes.
- [x] Reuse the same exercise in the signed-out preview and Learn. Include a localized guide entry and version history link. No answer storage, XP, account, permissions or database changes.
- [ ] On a physical phone, confirm the defender and block are distinguishable on both wings and check the bottom action with large text. Ask players to explain their target before expanding the set.

## 2.3 • Serve receive challenge

- [x] Daily three-lane serve receive drill, with short/deep serves, fixed left-to-right receiving zones 5–6–1, two independent decisions (receiver and passing target), feedback, first-choice score and targeted retries. Simplified lane responsibilities are explicit; real seam responsibilities depend on the team system.
- [x] Signed-out preview and Learn, localized guide and update history. No stored answers, XP, permissions, backend or schema changes.
- [ ] Physical device and player comprehension check with a coach, especially the target at the setter area away from the net.

## 2.4 • Plan a play
- [x] Practice copy: drag or use arrow keys to sketch role movement from the selected phase. Undo, hide routes, explicitly save/load/delete one anonymous position layout per rotation, situation and phase in this browser. No roster, server or scoring changes.
- [ ] Verify drag alignment on a physical phone and test with a coach.

## 2.5 • Three touches
- [x] In receive mode, follow an illustrative libero pass, set and front-row outside attack for each rotation. Pause, step manually, choose an open lane and alternate blocks. No recorded decisions or match effects.
- [ ] Check timing and legibility with a player on a physical phone.

## 2.6 • Read the play
- [x] Two contrasting reads per position in Learn and the personal track, with a fixed-orientation diagram, immediate correction and first-choice results isolated from recorded zone attempts. No change to rotation basics.
- [ ] Check the cues and touch targets on a physical phone with players.

## 2.7 • Player DNA
- [x] Five-axis match profile with the latest three recorded matches, a separate prior window, pooled attempts, same-skill changes and a direct practice link. Reuses authorized counts and the isolated example.
- [ ] Check the drill handoff and radar readability on a physical phone with players.

## 2.8 • Smart Training
- [x] A weekly plan in Player DNA with a suggested skill, three ten-attempt sessions, a personal target and a baseline/retest comparison. Counts stay in the open profile, with explicit re-entry of past totals. No match writes or exercise assignments.
- [ ] Check a full week with a player on a physical phone.

## 2.9 • Smart Training history
- [x] Personal weekly stage totals, separate from match stats. Eight weeks with drill-down, including explicit gaps and zeroes. The public demo uses labeled fictional data.
- [x] Reviewed SQL candidate in docs/drafts/beta_smart_training.sql plus isolated permissions and conflict tests. The client stays temporary until the authenticated RPCs are available.
- [ ] Verify managed installation and a save, reopen and clear cycle with an authorized test player on a physical phone.

## 3.0 • Player Hub
- [x] Weekly mission status and the first unfinished training stage on Today for an authorized trainee. Choose among five skills and compare a single match with the last three pooled matches. Reuse existing authenticated reads, weekly check-ins and explicit stage saves.
- [x] Match snapshots for authorized performance views, separate fictional demo, guide destinations and localized release notes. No new database changes.
- [ ] Field test a returning player’s saved practice and mission handoff after a real session.

## 3.1 • Weekly recap and match trends
- [x] Personal recap inside Player Hub for each skill. Eight weeks of saved stage totals, explicitly missing weeks, target, baseline vs retest and adjacent retests. Private data and demo stay separate. No new writes.
- [x] Separate match context compares two consecutive three-match windows with the existing volume guard, never mixes practice totals into match results.
- [ ] Field check a save and return across a week boundary with an authorized athlete.

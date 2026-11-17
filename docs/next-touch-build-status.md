# NEXT TOUCH build status

## Inspection
The project contained only the TanStack template and no connected backend, accounts or user records. Existing router and query infrastructure preserved.

## Stage 1 — completed (signed-out shell scope)
Shared Hebrew/Russian/English resources, default Hebrew RTL, one mobile-first graphite/lime shell, five destinations, Court/Strength tabs, pre-login and settings language selection, light/dark appearance, explicit signed-out empty states, leaf metadata and anonymous browser preferences implemented. No fictional participant data or approved professional content.

Account-specific language/theme persistence is implemented in stage 2. No app-shell cache, install manifest or service worker introduced before stage 9. AI, owner approval, professional review and training record persistence are not represented as functional.

## Evidence
- Four focused unit/routing tests passed.
- Browser checks at 390×844: all five destinations, both training tabs, account dialog, theme changes, saved anonymous language and reload in he/ru/en passed; Hebrew RTL and Russian/English LTR confirmed.
- Desktop 1280×1800 and mobile screenshots inspected; no horizontal overflow or browser runtime errors found.
- Preview build reported `build OK` after resolving route-search typing.
- These are shell checks only, not authenticated training, approval, AI or sync workflow validation.

## Stage 2 — owner/access implementation completed; external delivery checks partial
Email/password registration, sign-in, confirmation guidance, recovery page, Google and Lovable sign-in controls, authenticated copyable UUID, sign-out, own-account status and private locale/theme preferences are preserved. Email confirmation remains enabled; no UUID is presented as authenticated when signup returns no session. Database signup trigger always creates pending accounts, ignores client role/admin claims and inserts no roles.

On 2026-11-17 Liad explicitly confirmed authenticated UUID `4704e0fc-e6f7-424e-858a-9b34deacc107`. Trusted auth inspection confirmed the account exists, its email is confirmed, it has signed in, and its profile/status records exist. Only this account was approved and given the owner role through trusted configuration; ownership is not assignable through the application. Existing records were preserved; no mass approval occurred.

The account menu now includes translated owner administration: create teams, approve/reject/suspend/return accounts to pending, add coach/trainee/parent team scopes or private adult-player scope, remove individual scopes, and read decision history. Approval requires explicit scope. Removing the final scope returns an approved account to pending. Existing other scopes are not overwritten. Same-organization team membership is enforced by composite foreign key. Global coach or parent flags do not authorize teams. Parent assignment is not guardian verification and grants no team/child-data access. Adult private scope does not grant team access. Owner status does not grant professional review qualification.

Authenticated server functions call transactional owner-checked database RPCs using the caller's session, not an admin client. RLS checks current account state on each request: pending/rejected/suspended accounts cannot access teams, even with a previously valid token. Own status/preferences remain readable for blocked accounts. Review events are immutable to application users. Owner self-demotion and app ownership grants are denied.

Browser verification used a temporary confirmed test account (deleted afterwards): real password sign-in, pending status, UUID copy, he/ru/en preferences across reload and sign-out passed with zero runtime errors. Public signup reached hosted auth but fictional example.com email domains are rejected, so real email signup/confirmation delivery is not end-to-end verified. No real participants were invited and confirmation settings were not relaxed. Social provider settings were successfully enabled; external OAuth round trips and email recovery delivery remain unverified.

### Current verification evidence
- 17 tests in 5 files passed: existing auth/locale/routing checks plus direct Cloud API security integration tests with isolated temporary accounts/teams.
- Direct API checks: approved owner allowed; pending user denied administration/team reads; self-status promotion and role insertion denied; approval without scope denied; app ownership grants denied; trainee sees assigned team A but not team B; rejected/pending/suspended access revoked using the same token; parent assignment alone grants no team data; private adult role grants no team data; final-scope removal restores pending; suspended fixture owner cannot create teams or review accounts.
- Browser signed in as the confirmed real owner at 402×725: owner administration in he/ru/en, correct RTL/LTR, no horizontal overflow, no runtime errors. Created an isolated team, approved an isolated trainee with explicit team scope and read back persisted approval, then suspended it and read back the persisted suspended status. Mutation flow exercised in English; translated controls/direction checked in all three languages, not a full three-language mutation matrix.
- Temporary fixtures, team assignments and test review events removed after verification; only the trusted founder setup remains. The owner's preference was restored to Hebrew.
- Latest preview check reported build OK. All content routes retain unique NEXT TOUCH title/description/OG metadata.

## Exact next stage
Stage 3 remaining gate: obtain approved purpose-specific consent wording in he/ru/en through trusted setup, then verify real permission collection before moving to Stage 4. User explicitly chose draft-only wording on 2026-11-17. Do not auto-approve generated consent text or professional content. External email/recovery/social round trips remain unverified, but Stage 2 owner/permission checks passed again and did not block this implementation.

## Stage 3 — persisted workflows completed; live consent blocked on approved wording
- Reused the existing Team route, account administration, staff/team assignments and shared locale/auth providers. Added persisted minimal athlete roster (name, optional grade, minor/adult group, optional approved same-team trainee account, active/inactive status). No photo, full birth date or body weight is requested or required.
- Calendar stores actual start timestamps, minutes and location. Sunday 60-minute and Tuesday 75-minute presets, per-session approved assigned staff and append-only private team-staff handoff notes support staff continuity. No direct, secret or disappearing adult-minor messaging exists.
- Attendance has explicit attended/absent/not_marked values, defaults missing marks honestly, and records correction history. Minor attended marking requires participation permission; parents read child attendance only with data permission. Adults do not need a guardian to have attendance recorded.
- Announcements are persistent team-scoped records with original language/author/timestamp. Notification templates for invitations, sessions, announcements and consent are translated in he/ru/en; email/push dispatch is not implemented or claimed operational.
- Staff manually verify the relationship and document evidence before issuing an invitation to one approved assigned parent account for one minor. Tokens contain 64 random hex characters, are stored only as SHA-256 hashes, expire after 48 hours and are consumed under a row lock. Wrong-account, expired, revoked and replayed invitations are denied server-side. Guardian links can be revoked separately from account approval. Parent account approval or team assignment alone never grants child access.
- Participation, data, internal filming and publication are independent consent purposes with immutable wording/version/locale and append-only signer, text snapshot, grant/withdrawal and timestamp history. Draft text cannot be signed; app-created approved wording is currently denied even for the owner. New approved versions invalidate older versions in that language. No real consent texts or signatures have been fabricated.
- RLS and composite foreign keys enforce team/organization scope for athletes, sessions, attendance and staff notes. Coach A cannot read/write unassigned team B; parent A cannot read unrelated child B, even within the same team. Suspended accounts lose access using existing tokens. Scope and attendance identity cannot be changed by corrections. Athlete account linkage requires an approved same-team trainee.

### Stage 3 verification
- 27 tests across 6 files passed, including the existing owner/auth/localization suite and 10 new concrete team/profile/security tests.
- Direct authenticated API tests covered unassigned coach denial, linked-child-only reads, unrelated-parent denial, staff-note isolation, token expiry/account binding/replay, draft signing/promotion denial, tri-state attendance, participation gating, separate data permission/withdrawal, independent filming/publication permissions, immutable signature snapshots, mismatched teams, unassigned staff denial and existing-token suspension/revocation.
- Real owner browser at 402×725 exercised persisted athlete creation, calendar creation, attendance marking, Sunday-to-Tuesday handoff, announcement and draft wording in each of he/ru/en, with data read back through the UI. RTL/LTR and no horizontal overflow verified. Desktop 1280×1800 screenshot inspected; no runtime errors.
- Separate browser flow: real owner issued a fictional guardian invitation; isolated approved parent signed in, accepted it, saw only its linked child, found live draft signing blocked, and received an error on token replay. Guardian browser flow was exercised in English; translated strings exist for all three languages, but a three-language guardian acceptance/signing matrix is not yet verified.
- All isolated accounts, teams, athletes, sessions, handoffs, invitations, links, signatures and test wording removed. Trusted owner and legitimate records preserved; owner language restored to Hebrew. Fresh database inspection confirmed zero fictional domain rows remain.
- Latest preview build reported build OK. No publication and no real participant invitations.

## Later stages
- Stage 5 continuation requested on 2026-11-17: inspected `src/routes/training.tsx`, existing test inventory and the saved specification/status. Strength currently renders only the translated empty-state tab; no exercise/program or workout/set persistence, review/assignment workflow, corrections or history exists. Recorded the full requested workflow and verification matrix in the roadmap. Sequential prerequisites remain unresolved: approved Stage 3 consent wording/collection checks and Stage 4 implementation/verification. No strength implementation or new tests ran; no professional review was fabricated. Existing screens, authentication, languages and legitimate records were preserved.
- Stage 4 continuation requested on 2026-11-17: saved specification and status re-read. Implementation paused at the explicit sequential gate: Stage 3 still requires approved purpose-specific consent wording and live collection verification. Requested versioned drill library, planner (45/60/75 minutes; 8/10/11/12/13 attendees), constraints/grouping alternatives, coach approval and timestamp courtside runner are recorded in the roadmap, not implemented or claimed tested. Existing screens, data, authentication and localization remain unchanged. No reviewer approvals were invented; no publication or invitations.
- Stage 3: persisted implementation and privacy tests complete; approved real consent wording/collection remains blocked, notification delivery and full guardian-language mutation matrix partial.
- Stages 4–6: not started; depend on verified team/participant authorization and reviewed volleyball/strength content. No training or progress records are claimed functional.
- Stage 7: not started; requires prerequisite workflows, protected live AI, validation, quotas and review gates.
- Stage 8: not started; requires reviewed habits and private-media consent/access.
- Stage 9: not started; PWA/offline synchronization waits for persisted domain workflows.
- Stage 10: partial cross-cutting auth/security/localization checks only; court, gym, parent-child, AI and exactly-once-sync end-to-end tests await their implementations.

Follow the ordered source specification and test each stage before proceeding. No publication or participant invitations.
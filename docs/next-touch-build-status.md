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
Stage 3: extend the existing team foundation with participant profiles, independently verified guardian links, purpose-specific consent, calendar, attendance and announcements. Child-data access remains locked until guardian and consent policies are implemented and tested. Real email delivery/recovery and external social OAuth round trips still require end-to-end verification; no missing founder setup remains.

## Later stages
- Stage 3: partial foundation only (teams/scoped memberships); guardian verification, calendar, attendance, announcements and consent are not implemented.
- Stages 4–6: not started; depend on verified team/participant authorization and reviewed volleyball/strength content. No training or progress records are claimed functional.
- Stage 7: not started; requires prerequisite workflows, protected live AI, validation, quotas and review gates.
- Stage 8: not started; requires reviewed habits and private-media consent/access.
- Stage 9: not started; PWA/offline synchronization waits for persisted domain workflows.
- Stage 10: partial cross-cutting auth/security/localization checks only; court, gym, parent-child, AI and exactly-once-sync end-to-end tests await their implementations.

Follow the ordered source specification and test each stage before proceeding. No publication or participant invitations.
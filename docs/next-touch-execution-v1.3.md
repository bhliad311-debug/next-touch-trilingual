# NEXT TOUCH — execution rules v1.3

v1.3 extends the v1.2 specification (`docs/next-touch-spec.md`); compatible v1.2 requirements remain in force.

## Task map
01 baseline · 02 exercise catalogs · 03 strength · 04 advanced court · 05 progress/private player · 06 learning academy · 07 collaborative personal plans · 08 team/families · 09 private video · 10 habits · 11 real coach AI · 12 personalized learning AI · 13 PWA/offline · 14 mobile/localization/accessibility · 15 data lifecycle/operations · 16 final acceptance and repairs.

## Mandatory rules
- Implementation = working UI + persistence + authorization + meaningful tests. Docs or empty tabs are not implementation. Reuse existing models/routes; no parallel duplicates.
- Ordinary signups stay pending until Liad explicitly approves role/team scope. Workspace switches never grant roles. Owner administration ≠ professional qualification ≠ access to every adult private journal.
- he (RTL), ru, en (LTR) in every new flow incl. validation/errors; records and in-progress work survive language changes.
- Development gates ≠ real-use gates. Missing legal wording, professional review, provider credentials or device testing never block unrelated engineering or synthetic tests; ship as draft/configuration-required. Never fabricate approval or live success. Youth consent for real use stays; no blanket consent gates for private coach planning or adult self-logging.
- Tests use isolated synthetic identities via trusted server/test tools only; no public bootstrap endpoint, no weakened RLS. Clean only test-owned IDs; never alter Liad's account. No real emails/push/invitations.
- No publication, real invitations, real consent acceptance, paid subscriptions or automatic youth load progression. No secrets in reports.
- Absent prerequisite → build everything independent, name the exact remaining setup. Each task reads actual status and repairs its own prerequisites; no cascading global block.
- Each task ends with a Hebrew report: what works, exact clicks, test evidence, gaps, changes/migrations. VERIFIED only for behavior actually tested; test doubles prove handling, not live integration.

## Requirement ledger (state at task 01, 2026-11-17)
States: implemented+tested · partial · missing · externally blocked. Earlier reports are history, not proof.

| # | Area | State | Evidence / gap |
|---|------|-------|----------------|
| 01 | Shell, he/ru/en, theme, auth, pending signup, owner, approvals/scopes, teams/rosters/calendar/attendance/announcements, handoffs, guardian invitations/privacy, consent history (draft wording), owner onboarding, manual court planner/runner/summary | implemented+tested | 49/49 Vitest (7 files) re-run in task 01; owner no-team→create→self-coach→saved session browser-verified earlier same day. Real consent wording, email/OAuth delivery, physical devices: externally blocked |
| 02 | Versioned drill/technique catalogs, review state, diagrams | implemented+tested | Library tab, 25 draft cards, reviewer scopes, planner link; real review externally pending |
| 03 | Strength | implemented+tested (partial: no coach-run athlete execution) | Private log/programs, team drafts, review queue |
| 04 | Advanced court (grouping/capacity/equipment alternatives, library-based plans, summary correction) | partial | Manual planner/runner done; no engine |
| 05 | Progress / private player (assessments, goals, journal) | missing | Progress screen empty |
| 06 | Learning academy | missing | — |
| 07 | Collaborative personal plans | missing | — |
| 08 | Team/families extensions | partial | Core team + guardian links done; family UX beyond that missing |
| 09 | Private video | done (partial) | Private bucket, server-validated MP4/MOV, short-lived playback, timestamped notes; no adult team-subject permission, no internal-feedback purpose distinct from internal filming |
| 10 | Habits / nutrition-recovery education | done (partial) | Private habits, 8 draft education cards with wellness review, adult private plans, talk-to-coach request; no approved content, no push |
| 11 | Coach AI | missing | No integration in code |
| 12 | Personalized learning AI | missing | Depends on 06/11 |
| 13 | PWA/offline | missing | No manifest/service worker |
| 14 | Mobile/localization/accessibility audit | partial | Simulated viewports only; no physical devices |
| 15 | Data lifecycle/operations (export/deletion) | missing | — |
| 16 | Final acceptance | missing | — |

# NEXT TOUCH v1.2 release audit

Audit date: 2026-11-17. **Overall: NOT READY FOR RELEASE.** Launch is a separate founder decision; nothing published and no real participants invited.

Focused follow-up: the earlier guardian linked-child tests did not cover internal verification columns or reading revoked relationship rows. Both defects are now corrected in the database and workspace; fresh 36-test pass and synthetic-parent acceptance/read-back/revocation UI verified. See `docs/next-touch-stage-audit-and-guardian-privacy.md`. This remains not ready for release. Legal/content review checks below are release/real-use gates, not blanket barriers to unrelated engineering or isolated tests.

`PASSED` means the stated check ran successfully, not that its entire module is complete. `FAILED` includes required functionality confirmed absent. `NOT TESTED` is not a pass. Historical evidence is explicitly distinguished from this audit.

## Fresh evidence
- Before changes: all 27 existing tests passed, none skipped. After hardening and three new direct-API tests: **30 tests passed across 6 files, none skipped** (`bunx vitest run`, 18:05 UTC).
- Isolated fictional auth fixtures used for API tests; test-only trusted setup does not constitute professional/legal approval. Fresh cleanup query: zero fictional test accounts, teams, athletes, guardian links or consent texts remain; zero storage buckets. Founder retained.
- Real founder session in browser simulation: all seven content destinations loaded in he/ru/en; desktop 1280×1800 and account screen 320×725, correct language, no horizontal overflow, no runtime errors. Hebrew/Russian screenshots inspected. This was navigation, not a complete three-language mutation matrix or real-device test. Founder preference restored to Hebrew.
- Current preview build reported `build OK`. Every content route has its own metadata helper invocation.

## Workflow matrix
| Requirement | Status | Actual evidence / limitation |
|---|---|---|
| Signup initialization → pending | PASSED (API fixture); NOT TESTED (public delivery) | Fresh auth-created fixtures ignore owner metadata, create pending status and no roles. Real email signup/confirmation/recovery and OAuth round trips remain unverified. |
| Owner approval → assigned team → suspension | PASSED (direct API) | Fresh tests exercise transactional approval, scope requirement, denied app ownership grants and access loss with existing tokens. Founder UI navigation checked; complete UI mutation path not rerun this audit. |
| Self-promotion/self-approval | PASSED | Status remains pending after own PATCH, role insert/self-approval denied; cross-user preferences isolated. |
| Forged account/team/organization IDs | PASSED (tested cases) | Random account/team RPC IDs rejected; mismatched organization athlete insert rejected. Composite team/session/athlete identity checks tested. Singleton organization means no real two-organization fixture matrix. |
| Guardian linked-child-only access | PASSED (API); NOT TESTED (full localized UI) | Wrong parent, expiry, replay, child B reads/signing, staff note access, revocation and suspension tested. Historical English browser acceptance only; no new guardian browser mutation test. |
| Attendance and consent history | PASSED (fictional API fixtures) | Three attendance states, separate participation/data gates, immutable text snapshot/version/signer, withdrawal and independent filming/publication denial. No approved real wording exists. |
| Court plan → runner → observation → next step | FAILED: absent | Court is an empty shell; no reviewed library, planner, execution or observations. |
| Reviewed strength → sets/load → correction/history | FAILED: absent | Strength is an empty shell; no reviewed programs, workout/set logging or history. |
| Assessments/goals/private journals | FAILED: absent | Progress is an empty shell; requested arithmetic/protocol behavior unimplemented and untested. |
| Adult private context | PASSED (role isolation only); FAILED (logs absent) | Adult role grants no team access; no private workout/journal workflow to verify. |
| Real AI and failure/manual fallback | FAILED: absent | No SDK/inference/model implementation; provider eligibility/setup not tested. No simulated successful AI. |
| Private media/object access/withdrawal | FAILED: absent; NOT TESTED (media API) | No buckets/upload/annotation/media authorization implementation. Existing consent logic is not proof of storage security. |
| Export/deletion | PASSED (cross-child DELETE denial); FAILED (product flow absent) | Parent deletion request cannot delete child B; no scoped export or account deletion workflow, retention policy or fulfillment process verified. |
| Offline exactly-once/revocation/conflicts/logout/updates | FAILED: absent | No manifest, worker, queue or server operation deduplication; no airplane-mode or update tests. |
| Complete he/ru/en journeys | NOT TESTED | Fresh signed-in navigation/320px checks passed; historical team mutations in all three languages are not full end-to-end coverage. Active-workout language switching impossible until workouts exist. |
| Enlarged text/keyboard/screen reader/physical devices | NOT TESTED | No new assistive technology, lock/background or real-device checks. Browser viewport checks are simulations. |

## Security review and fix
- Basic security scan: no findings; this is **not certification**.
- Database linter initially reported 25 execution-permission warnings. Six trigger-only routines had unnecessary public/signed-in execution grants. Revoked those grants, plus anonymous approval-check execution; preserved authenticated approval checks and trigger operation. Verified privileges with a fresh catalog read and API denial tests; all account/team tests still pass.
- Linter after fix: 16 signed-in security-definer warnings remain. These intentionally exposed authorization helpers and transactional RPCs require caller checks; definitions/policies inspected and API denials tested. Retaining these warnings is not a blanket assurance against undiscovered issues.
- Deep security scan started against pre-fix saved revision `060391e`; **result pending**. Do not treat it as passed or as covering the fix. Review its notification and address material findings.
- No data deleted outside isolated fixture cleanup; no mass account approval or policy widening.

## Smallest next actions, in order
1. Obtain approved participation/data/internal-filming/publication wording in he/ru/en, with version, reviewer/approval evidence and operator responsibility. Establish explicit internal-feedback permission requirements before media. Do not invent professional/legal approval.
2. Apply approved wording through trusted setup and verify real consent collection/withdrawal with each permitted role and language. Keep launch/invitations closed.
3. Resolve any material deep-scan findings and verify public signup/confirmation/recovery/OAuth delivery with controlled founder testing.
4. Independently continue engineering with one persisted draft volleyball session from planning through execution/summary using synthetic records; this does not wait for real legal wording. Then expand court/strength/progress against concrete dependencies. Qualified content review before real youth use remains distinct from owner identity.
5. Implement Stage 7 real AI, Stage 8 reviewed habits/private media, then Stage 9 minimized offline support, each with direct authorization/failure tests.
6. Establish scoped export/deletion and retention arrangements; complete three-language mutations, accessibility and physical-device matrices. Confirm professional reviews and legal/operator arrangements independently before founder launch decision.

No professional content reviews, legal/operator arrangements or real-device tests are certified complete by this audit.
# Build 12 — athlete card, measurable targets and private updates

Branch beta/player-attempts-06b; starts at 380a91c. Nothing installed or published; ATHLETE_CARD_READY remains false at both server and component. The draft depends on the existing family, assignment and jump-test drafts. Apply only after proving dependencies in the isolated release rehearsal and obtaining explicit installation approval. The rollback removes the new stored profile, goal, receipts and notifications; back up and verify recovery before production use.

## Experience

- Today opens a compact card for the exact selected trainee or guardian context. Progress opens that athlete by an ID checked against the current user's viewable list. Staff sees the full card in the roster progress context.
- Full name comes from the eligible roster record. Staff can set role, shirt number, handedness and hitting arm. The athlete can personalize the accent; a linked guardian cannot edit. No public athlete directory, ranking, or photo.
- One active measurable coach target at a time (approach/block touch or jump height), with optional date, recorded baseline and best, centimeters remaining and progress only when comparable published observations exist. Method and footwear must match. Missing or no-longer-published baseline is hidden; no fake percentage. Editing history is retained.
- Weekly attendance counts only marked, noncancelled sessions in venue time; assigned workout completions and published jump tests supply real milestones. No fake streak; goal status is separate from weekly activity.
- Private in-app updates for goal changes, first publication of a measurement and coach assignment. Separate per-account read receipts, current visibility checks, latest 20 updates and goal revisions. No sending of e-mail, push or SMS. Reminders are date indicators only while looking at the app, not scheduled or delivered notifications.
- HE/EN/RU strings, optional fields, revision and operation id for edits, retry on uncertain saves. No new browser storage.

## Evidence for this change

- 75/75 focused vitest cases (10 files); 5 new model cases. Scoped TypeScript check of model/tests/harness passed; syntax bundling of changed integration components passed. Not a full repository typecheck or production build.
- In-memory PostgreSQL (PGlite), 32 original migrations plus the earlier draft chain and this draft. Passed: card with no data, athlete accent only, coach edits, parent write denied, foreign approved coach denied, 310/322 comparable measurement goal, replay, stale revision denied, independent per-user notification receipts, unrelated account denied, withdrawal closes all reads, rollback drops added tables. Weekly attendance from the existing mark_attendance RPC, one synthetic completed workout fixture, one published jump test; three corresponding notifications exercised. The workout fixture is a direct trusted insertion to test aggregation rather than a real coach assignment flow. Synthetic identities only; no real auth, provider, Storage or Cloud. Does not replace 87+10 canonical DB cases.
- Chromium 390 HE staff, 360 EN athlete, 360 RU guardian: actual card component with mocked server responses, staff target edit, athlete accent and mark-read, guardian read-only, no horizontal overflow or page errors. Not a signed-in browser on the deployed app, and route integration was syntax-checked, not browser-verified end-to-end.
- Existing release blockers unchanged: legal approval, reviewed content, youth match authorization, canonical DB baseline, verified Cloud install, physical PWA and real sign-in. No member account, permission, package, migration or release flag changed.

## Follow-up

13 — UX polish, responsive mobile/PWA verification and a role-aware route guide; 14 — full integration and deployment readiness. Confirm production retention and account deletion handling for the new records before release.

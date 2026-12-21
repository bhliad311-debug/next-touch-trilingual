# 10 — Paired jump measurements

Branch-only work; no migration, merge, release toggle or connected service action.

## Functionality proposed
Progress → staff athlete selection → jump testing. One explicit test holds standing reach and up to six approach and six block touches; no inference from another day or profile. Each test has date, measurement method and footwear, private by default. One action saves it transactionally; the same operation retries without creating a duplicate; revision conflicts reject stale corrections. Each correction has an audit receipt with the previous value. Personal best/trend compare only same method and footwear. The linked guardian and player can read published rows, not edit. Up to 200 recent rows; historical best is the best within that window, not a lifetime guarantee. Non-jump scalar drafts remain labelled, unsaved, separate. No direct table access.

## Verification
- 66 focused Vitest cases (8 files) passed; 3 cases added for pairing, comparison and validation. Scoped TypeScript check passed. New TSX and server adapter parsed by esbuild; full app build and browser not executed.
- Existing offline PGlite integration chain (32 actual migrations, reference data, six existing draft sections and the match-observation proposal): paired tests installed after 02B; invalid height rejected; identical operation replay; conflicting payload denied; unpublished rows invisible to child and guardian; correction makes published; stale revision denied; 310−234=76; linked parent cannot write; unrelated account denied; withdrawal blocks parent and owner from child measurements; audit contains previous revision; rollback removes draft tables. Existing family and adult match checks still pass.
- Synthetic identities and document approval fixtures only; no real Supabase Auth, storage or network. Not the canonical 87+10 DB suite. Approved cross-team coach, parallel writers, durable restart, real login, backup restoration, and full UI verification remain open.

## Integration
Install only in disposable environment after 02B. Do not apply both sprint-11-scalar-measurements and this replacement pair contract for the same use case. Keep JUMP_TESTS_READY false until backend verification, schema review, approved legal texts, and release approval. Rollback removes saved measurements and receipts; production rollback requires backup and proven restore.

## Still missing
Persistent numeric goal and target history, profile measurements and sprint, calendar RSVP and explicit team-event-to-plan link, notifications, coach onboarding, youth match-stat permission, and all rollout gates. The existing workout assignment/schedule/parent workflow from 03 was not modified this step.

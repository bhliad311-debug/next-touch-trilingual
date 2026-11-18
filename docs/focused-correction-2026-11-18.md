# Focused correction — 2026-11-18

## Changes
- Court list highlights every accessible saved running/paused execution with Continue. Opening/reopening is read-only and uses the existing snapshot, revision, index and server timestamps. No new start request on reload.
- Today and Training expose capabilities returned by existing authorized reads: create court plan, exercise library, academy, private goal entry. Coach drafts remain explicitly unreviewed; learner review gates and database policies are unchanged.
- Goal shortcut opens the existing author-private journal in goal mode, not a published athlete target. Staff athlete goals remain in their existing scoped workspace.
- Account preference writes are serialized; an older profile fetch cannot override a new choice, and sign-out drains pending writes. No universal forced language.

## Fresh verification
- Eight code tests passed across recovery, preference queue, locales and routing.
- Browser at 402×725 used a synthetic account and service adapters entirely within the test browser, with no real auth/data mutations: paused 37 seconds survives reload; running state survives reload; same saved run, zero start commands; create shortcut opens planner without saving; goal opens private goal entry; rapid Russian→Hebrew then immediate logout/login restores Hebrew; isolated learner sees no unapproved lesson.
- Desktop 1280×1800 has no horizontal overflow. No page runtime errors on the final isolated run. Harness build OK.
- Three screenshots show isolated views, not the requesting account; exercise text/diagram copied read-only from the existing seed, lesson is synthetic test content. Hosted authentication/persistence and physical phone behavior were not freshly tested.

## Historical records: aggregate read-only inspection
- 24 existing auth accounts, created November 17–18, 2026; 23 match example-domain/test naming patterns used by the existing integration fixtures. This strongly indicates prior engineering fixtures, not 24 participants; naming alone is not a definitive identity audit.
- Seven existing teams; five match isolated/test naming patterns. Two cannot be reliably classified from aggregate evidence alone. Four create-team audit events exist; not enough to attribute all seven.
- 110 existing notifications: 55 guardian invitations, 25 consent records, 20 submitted reports, 10 active plans. All 110 recipient IDs no longer exist in auth.users. Application triggers create these generic events; notifications have no auth-user cascade, so fixture cleanup can leave them behind. These are internal event records, not proof of email/push delivery or current real activity.
- No deletion, backfill, approval, reviewer grant, invitation, AI call or publication in this correction.
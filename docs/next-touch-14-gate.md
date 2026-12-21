# NEXT TOUCH · 14 — Integrated beta evidence

Branch: beta/player-attempts-06b. First run: a148f2d. No hosted changes, release flags, deployments or real identities.

## Actual first GitHub Actions run

https://github.com/bhliad311-debug/next-touch-trilingual/actions/runs/50849025958

- Full frozen dependencies, typecheck, production build: PASS.
- Canonical disposable Supabase stack, five service identity checks, loopback ports and teardown: PASS. The original 87 cases passed; the independent match suite passed 10/10 (4/4 pure checks). The job used applied migrations, not the new drafts.
- Synthetic browser match scoring and rotations, three PWA worker checks: PASS.
- PGlite chain: PASS — 32 applied migrations plus ten compatible uninstalled drafts in sequence. In-memory synthetic identity only, not Auth/Storage delivery or hosted proof.
- Offline suite: FAIL, 20 assertions and one suite import failure. The correction updates the legacy UI fixtures to select the Accounts tab and use actual linked names, adds personal invitation email/confirmation requirements, preserves forbidden logging and restricts the privileged provider adapter source check to the single owner-checked send call. The old calendar mock now retains original TanStack exports. Run 50850083159 confirmed the invitation/source/calendar fixes, but surfaced the obsolete legacy approval scenarios and a typed fixture issue. The next correction tests the actual invitation-only policy, suspended-account reactivation with multiple confirmations, and stale state refusal. The old direct onboarding routes remain blocked; new grants are not offered on reactivation. A fresh run is required; no PASS claim for these fixes yet.

## Security fix in the draft

Previously a linked guardian could still read previously allocated workouts after mandatory consent withdrawal. The subject eligibility helper now gates staff/guardian reads, athlete scheduling and completion, coach assignment/replay and self-build authorization. Mixed staff assignments hide notes when any recipient is ineligible. Positive flows, withdrawal and rollback were exercised in the combined SQL chain. The draft is not installed.

## Release gates still outstanding

1. Complete the canonical Supabase suite with the new draft policies and compatible synthetic fixtures; do not confuse baseline green with draft-stack green.
2. Provide an explicit approved youth match-data consent scope and integrate its enforcement with persistent rally/attempt statistics, withdrawal and guardian-safe reads. Existing migration rules still forbid real youth match participants.
3. Review legal documents and professional youth content, verify sole owner and recovery, disable provider public signup, prove actual invitation email and authenticated role isolation on staging. Owner must approve any hosted action.
4. Prove backups and restore, then install reviewed SQL in the correct order on staging; explicitly activate flags only after evidence. Validate actual iPhone install/safe areas and auth/account switching.
5. Public synthetic demo is available without real records. Adult and youth onboarding are not authorized by this report.

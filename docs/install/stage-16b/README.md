> **Installed on the connected backend on 2026-12-22 (Stage 16C): 11 of 11, fingerprints verified; all release switches still off.** The text below is the pre-installation review record. `bundle.py --installed` checks the installed state.

> **Revision after Stage 16B:** this bundle now includes explicit owner-issued coach invitations in 0037. The 16B ZIP and its 31-case restore evidence describe the previous bytes. Re-run bundle verification and installation rehearsal for this revision; do not install from the older ZIP. Gates remain false. Adult athletes use the verified adult roster + trainee invitation path; the label in the owner UI explicitly says youth or adult. New coaching approvals require no pre-existing scopes, current personal notices, and a verification note for adult identity/staff assignment. No additional-owner path is introduced.

# NEXT TOUCH · Stage 16B · installation bundle (for review — nothing here is installed)

Lovable's migration tool applies a change to the connected database the moment it is called, so it was **not** used.
This folder is the reviewable bundle instead. Applying it is a separate, explicitly approved step (Stage 16C).

## Files, in install order

| # | File | From draft | Needs |
|---|---|---|---|
| 1 | `0032_beta_legal_receipts.sql` | `sprint-17-legal-receipts` | the 32 originals |
| 2 | `0033_beta_invitations.sql` | `beta-01-invitations` | the 32 originals |
| 3 | `0034_beta_family_access.sql` | `beta-02a-family-access` | 0032, 0033 |
| 4 | `0035_beta_family_eligibility.sql` | `beta-02b-family-eligibility` | 0034 |
| 5 | `0036_beta_workout_assignments.sql` | `beta-03-workout-assignments` | 0035 |
| 6 | `0037_beta_personal_entry.sql` | `beta-08c-personal-entry` | 0033–0036, no open invitation |
| 7 | `0038_beta_match_observations.sql` | `beta-09-match-observations` | 0035, 0037 |
| 8 | `0039_beta_jump_tests.sql` | `beta-10-jump-tests` | 0035 |
| 9 | `0040_beta_session_tools.sql` | `beta-11-session-tools` | 0035 |
| 10 | `0041_beta_athlete_card.sql` | `beta-12-athlete-card` | 0035, 0036, 0039 |
| 11 | `0042_beta_youth_match.sql` | `beta-15-youth-match` | 0035, 0038, 0041 |

`MANIFEST.json` holds the content fingerprints. `preflight-readonly.sql` is the updated read-only check.
Each file is the draft's install section with only its outer `BEGIN;`/`COMMIT;` removed (the tool supplies the
transaction) and one header line added. `python3 -B scripts/next-touch-integration/bundle.py` fails if a file and its
draft ever differ. Rollback text is never in a bundle file. The numbers are the ones the tool is expected to assign
after `0031`; it assigns them itself.

**Excluded:** `beta-04-youth-match-denial`, `beta-07b-player-attempts`, `beta-08a-match-privacy` (superseded by 0038/0042;
07B and 08A reuse the same table names and must never be installed alongside), `sprint-11-scalar-measurements`
(superseded by 0039), `sprint-09-owner-staff-scope` and `sprint-10-owner-decisions` (not in the compatible chain).
`selected-security-fixes.sql` is byte-identical to installed change `0027` and needs nothing.

## What installation does to existing accounts

Nothing is edited: no account state, role record or team scope changes, and no exemption is created.
From `0035` on, access is decided by one rule on every request, so:

- **The four approved non-owner accounts are restricted immediately** (2 coaches, 1 parent scope, 1 with no scope).
  They keep their approved state and their records. Each returns only by completing onboarding itself: accepting the
  published notices. The parent-scope account additionally needs a verified link to a child. Until approved notices
  are published, none of them can return. They should be told before installation.
- **The owner stays fully operational.**
- **From `0037`, a pending or rejected account can become approved only through a personal family invitation**
  (parent or trainee), and that path is locked while the invitation switch reads false. A trusted direct edit is
  refused too. The revised 0037 adds owner-issued team-coach invitations; verified adult players use the trainee roster path. Both remain locked until activation. Additional ownership is not offered. The 18 pending accounts stay pending.
- All release switches stay off: the app's code constants are untouched, the invitation switch and the youth-match
  switch in the database both read false, no notice is published, no self-build grant exists.

## Evidence (Stage 16B, synthetic accounts only)

Run on a throwaway **PostgreSQL 17.12** (the hosted version), loopback only:

- `install_rehearsal.py` — **31 passed, 0 failed.** 32 originals and then the 11 files, one at a time, through
  Drizzle's own migrator; preflight after every file; population shaped like the live aggregate counts (24 accounts,
  1 owner, 4 approved non-owners, 18 pending, 1 suspended, 7 teams); no pre-existing row changed; owner access; the
  four-account transition and onboarding; backup before and after; both backups restored into new databases and
  compared (catalog, every row digest, record of applied changes, behaviour); a file without its prerequisites fails
  whole; preflight STOPs on a superseded proposal and on changes the record does not list.
- `chain_on_pg.py` — the existing integrated checks (`chain.mjs`, assertions unchanged) **pass** on PostgreSQL 17.12
  with the bundle files: family path, default lock, session tools, jump tests, athlete card, assignments, youth match
  consent/withdrawal, observations, rollbacks.
- `preflight-readonly.sql` was run read-only against the connected database: 32 of 32 originals match, bundle absent,
  1 approved owner with a confirmed e-mail, 4 approved non-owners, no STOP.
- One harmless restore difference: after a dump and restore PostgreSQL prints the jump-test range rule with fewer
  redundant brackets. Same rule; tested to accept and refuse the same rows.

**Not full-stack evidence.** No container runtime exists in this workspace (`docker`, `podman`: not installed), so the
disposable full stack (real sign-in service, storage, API) could not be started. On a local stand-in (PostgreSQL 17.12
+ PostgREST 16.4 + a stand-in sign-in gateway, no storage):

- 32 originals: **80 of 87** pinned cases and **10 of 10** match cases pass. The 7 failures need what the stand-in
  lacks: file storage (5 media cases) and seeded catalogue/wellness content (2).
- After the bundle: **1 failed, 86 + 10 not run.** Every suite approves its own freshly created owner by a trusted
  edit; `0037` refuses that by design ("Personal invitation required"). The pinned suites cannot be adapted to that
  without either editing the pinned baseline or bypassing the rule, so neither was done. Post-install behaviour is
  covered by the two scripts above, not by the 87 + 10.

## Unresolved before installation

1. Full-stack run on a machine with Docker: 87 + 10 on the originals for this commit, then `install_rehearsal.py` and
   `chain_on_pg.py` against that stack's database.
2. Decision on how the 87 + 10 are exercised after installation (they need an owner approved before `0037`).
3. Hosted backup: newest daily backup timestamp confirmed by the owner, and a database export taken. A restore on the
   hosted service itself has not been rehearsed; there is no separate staging backend.
4. Sign-in settings (providers, public sign-up) are still unverified.
5. The four account holders are told; approved notice wording does not exist yet, so they stay restricted after install.
6. `0032` contains `REVOKE … TRUNCATE` and `0042` a scoped `DELETE` inside a function; the tool may pause for approval.
7. Real sign-in, storage, concurrency, the hosted roles' default privileges and the regenerated app types are unproven.

## Cloud installation procedure (Stage 16C — only after explicit approval)

1. Freeze: nobody uses the app; branch and commit match the reviewed bundle; `bundle.py` reports no drift.
2. Owner confirms the newest backup under More → Database → Manage → Backups, then takes an export under
   Manage → Settings → Export data. Storage holds no files today, so nothing else needs copying.
3. Run `preflight-readonly.sql`. Continue only on `NOT INSTALLED` with no STOP and the expected counts.
4. Apply file 1 with the migration tool, naming the file as the source so its bytes are used unchanged
   (`source_path: docs/install/stage-16b/0032_beta_legal_receipts.sql`, `name: beta_legal_receipts`).
5. Run the preflight. Expect `PARTIAL: 1 OF 11`, no STOP. Repeat steps 4–5 for files 2–11, one per call, in order.
6. After file 11 expect `INSTALLED 11 OF 11`, both gates `false`, 4 accounts restricted, 0 notices.
7. Sign in as the owner in the preview and confirm the owner screens work. Do not change any code switch.
8. If any file fails, it leaves nothing behind (each is one transaction): stop and report. If the result is wrong after
   several files, do not use the drafts' rollback sections on real data; restore the backup from step 2 (in place,
   loses later changes) and re-run the preflight, which must read `NOT INSTALLED`.
9. Enabling any feature is a later, separate decision per switch.

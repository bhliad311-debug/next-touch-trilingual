# Beta 1.0 — Build 01: invitation-only entry and owner review

Branch `beta/preview-before-access`, start `c7f02a8` (one later commit only regenerated `src/integrations/supabase/types.ts`).
Nothing was published or merged, no SQL ran on the connected backend, no real account, email or setting was touched.

## What exists
- **Entry screen** — "יש לי קוד הזמנה" on the public preview and on the waiting screen (no new tab or route). One code
  input, shown left-to-right in every language, with paste, back and the explanation that approval is separate.
  The code stays in component memory only.
- **Owner center → הזמנות** — issue one code for one existing team, role trainee or parent only, expiry 24/48/72 hours or
  7 days (48 suggested); the code is shown once with a copy button and is never sent. List with safe reference, team,
  role, expiry and status (issued, expired, revoked, claimed, resolved). A waiting request shows the exact invitation,
  the account reference, team and role, and needs an out-of-band identity confirmation before a decision.
- **Server functions** (`src/lib/next-touch/invite.functions.ts`): `getInvitations`, `issueInvitation`, `revokeInvitation`,
  `claimInvitation`, `getMyInvitation`, `decideInvitation`. All require sign-in; management functions check the owner
  first; all refuse before touching the database while `INVITES_BACKEND_READY` is false.
- **SQL draft with rollback**: `docs/drafts/beta-01-invitations.sql` (not in `drizzle/migrations`, not applied).

## What works today, on the real app
- Guest: preview, sample challenge, sign-in, password recovery, legal pages — unchanged. The code button opens an
  explanation of how to reach Liad; there is no input and nothing is collected.
- Pending account: waiting screen and sample challenge — unchanged. The code button explains that code entry is not
  active yet; no input.
- Owner: the הזמנות tab is visible but read-only, with a notice that the storage is not installed.
- Suspended, rejected and unknown-state accounts: never offered the code screen.

## What needs the backend installed
Issuing, listing and revoking invitations, submitting a code, and deciding on a request. Installing means applying the
draft to the connected backend and then setting `INVITES_BACKEND_READY` to true in code — two separate, approved steps.

## Rules enforced by the draft (database)
Owner-only issue/list/revoke/decide; trainee or parent only; hashed single-use expiring codes; five failed tries per
account per 15 minutes; one generic answer for wrong/expired/revoked/used; claim only by the signed-in pending caller,
never approving or granting; one waiting request per account; revoke invalidates a waiting request; the owner decision
is one transaction that re-checks account state, existing access, invitation, role, team and expiry, so a stale approval
cannot undo a suspension; a parent approval creates no family link and reads no child data.

## Deliberately locked or still open
- **Approval through an invitation is locked** (app and draft) until the legal prerequisites are true and guardian
  consent for minors is enforceable. `LEGAL_STATUS` was not changed. Declining works.
- **The existing owner review (`owner_review_account`) is unchanged** and still approves without these checks; the draft
  only closes a waiting request when that path is used. Tightening it is the separate Sprint 10 draft.
- **Sign-up is not restricted by this work.** Email and Google sign-up still create a pending account at the provider;
  hiding the form is not enforcement. Limiting it needs a provider-side setting, which was not changed.
- The connected backend already contains the Match Center tables (applied in the previous task from `main`); this branch
  does not contain those migration files. Nothing here applied them again.

## Evidence
| Layer | Result |
| --- | --- |
| Offline unit and mocked-UI tests (`bun run test`) | see the run in the report; new: 22 rule/source cases + 14 mocked-UI cases |
| Database cases, throwaway local PostgreSQL, stand-in sign-in (`scripts/verify-invitations-draft.py`) | 32 passed, including a two-account race, a double tap, and the rollback |
| Mocked browser, synthetic adapters, external traffic blocked (`harness/invites.py`) | 6 runs: 360 and 390 px × he/ru/en, no overflow, touch targets ≥ 44 px |
| Real app, signed out, 390 px | code button → contact explanation, no input; sign-in, recovery and legal reachable |
| Pinned 87-case baseline on the disposable stack | not run here (no container runtime) |
| Connected backend, real accounts, real email | not exercised, by instruction |

The mocked browser and mocked-UI runs prove screens and client rules only. They are not live evidence.
Screens: `docs/screens/beta-01-*.jpg` (synthetic rows; the issued code is masked).

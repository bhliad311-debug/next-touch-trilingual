# Beta 1.0 · Build 02A · Private beta access and parent consent

Branch `beta/preview-before-access`, started from `6f55e29` (main `aede973` included). Nothing was published, pushed to
main, applied to the connected backend or switched on. `INVITES_BACKEND_READY` and every `LEGAL_STATUS` value are still
`false`. All identities, rows and wording used in checks are synthetic.

## 1. Every way an account can exist or gain access

Source of truth in code: `ACCESS_PATHS` in `src/lib/next-touch/family-access-model.ts` (tested).

| Path | What it gives today | With the 02A draft installed |
| --- | --- | --- |
| Email sign-up, Google sign-in, sign-up metadata | A pending account with no role. Not blocked at the provider. | Unchanged. Identity is not access. |
| `claim_access_invitation` (redeeming a code) | Not installed. In the draft: a request only. | A request only; the account stays pending and reads nothing. |
| `owner_review_account` (approve, grant role, reactivate) | Approves any account with any scope, no consent or terms check. | Refused at commit unless the rule holds. Cannot open a trainee or parent scope at all. |
| Pending account that kept earlier memberships | Re-approval restores them unchecked. | Same commit check on everything the account holds. |
| Sprint-10 `owner_decide_account` / `owner_grant_coach` (draft) | Not installed. | Same commit check. |
| `accept_guardian_invitation` | Links an already approved parent. | Unchanged; parent membership without a link can no longer be created, so this path is reached only by accounts approved earlier. |
| Roster binding (`athletes.user_id`) | Owner only, needs an approved trainee. | Also needs guardian link and required permissions when the athlete is a minor. |
| Direct table writes by an app user | No write grant on accounts, roles, memberships, links, consent. | Unchanged (re-checked in the local run). |
| Trusted writes to accounts, memberships, roles | Unchecked. | Same commit check; a write that leaves an approved account ineligible is rolled back. |
| `owner_decide_family_invitation` (new) | — | The one decision for family access. |

## 2. The rule (draft, `docs/drafts/beta-02a-family-access.sql`)

- Every approval needs the account's own accepted terms and privacy receipts for the newest approved documents.
- Trainee: a roster athlete of that team is bound to the account. If that athlete is a minor: an active verified guardian
  (approved, parent of that team, current receipts) and both required permissions, participation and data.
- Parent: a verified, unrevoked link to a minor athlete of that team. The owner's decision records the owner's own
  out-of-band verification note and creates the link in the same transaction. A code is never proof of guardianship.
- A bound minor never holds the adult-player role, and an adult-player account cannot be activated as a minor.
- Anything that cannot be established counts as not eligible.
- A minor's account is re-checked on every protected request: a revoked link or a withdrawn required permission closes
  it at once, with the same sign-in. Filming and publication stay optional and are never part of the rule.
- The decision locks account, invitation and athlete, compares everything the owner was shown, and names what is missing.

Order without a circle: owner issues a parent code for one roster child → parent signs up, accepts terms and privacy,
redeems the code → owner verifies outside the app and approves (link created) → parent sees only that child and decides
each purpose separately → owner issues the child's code → child redeems it → owner approves once both required
permissions exist.

Install order, prerequisites and rollback are at the top and bottom of the draft. After install,
`access_invitation_prerequisites_met()` still returns `false`: approval through an invitation stays locked until a
separate trusted change.

## 3. What changed in the app (all behind the disabled gates)

- Entry screen: a waiting account is told who acts next. Its own step is two separate, unticked boxes for terms and
  privacy; only the server writes a receipt, and it refuses while the wording is a draft.
- Owner center → Invitations: an invitation names one roster athlete; each request shows the child, what is missing by
  name and who acts next; approving a parent needs the owner's verification note. Approval stays locked in the product.
- Team → Guardians: a linked parent sees whose step it is; required and optional purposes are labelled; decisions stay
  one per purpose.
- No new library, no dependency change, no migration, no change to generated types.

## 4. Checks

| Layer | Passed | Failed | Skipped / not run |
| --- | --- | --- | --- |
| Offline tests (`bun run test`) | 421 | 0 | 97 database cases skipped (87 pinned + 10 reported apart) |
| Typecheck | clean | — | — |
| Build | passed | — | — |
| Draft on a throwaway local PostgreSQL, stand-in sign-in (`scripts/verify-family-access-draft.py`) | 33 | 0 | — |
| Mocked browser, synthetic adapters (`harness/family.py`): full Hebrew flow at 390, first screens EN/RU at 360 | 3 runs | 0 | — |
| Mocked browser, earlier invitation script (`harness/invites.py`) | 6 runs | 0 | — |
| Mocked browser, older general script (`harness/check.py`) | — | 1 | fails on a Today link label it expects; not touched by this build, not fixed here |
| Pinned database baseline (87) and additions (10) on the disposable stack | — | — | not run: no container runtime here |
| Connected backend, real sign-in, real email or Google | — | — | not run, by instruction |

The local PostgreSQL run is not the pinned baseline and not live evidence. The browser runs use mocked sign-in and count
only as mocked browser evidence.

## 5. Draft versus applied

Applied: nothing. Drafts only: `sprint-17-legal-receipts.sql`, `beta-01-invitations.sql`, `beta-02a-family-access.sql`
(new). The match-center migrations 0028–0030 came with main and were applied in an earlier task.

## 6. Remaining bypasses (true today, on the connected backend)

1. `owner_review_account` still approves anyone, including a minor's account, with no terms, link or consent check.
   Only installing the draft closes it.
2. Sign-up by email or Google is not limited at the provider. It yields a pending account with no access.
3. Not covered even by the draft: a trusted write straight into guardian links, consent history or receipts; staff
   declaring a new roster athlete "adult" (no proof of age is collected); ongoing terms enforcement for accounts that
   are already approved when a new version is published (checked at decisions only).
4. Accounts approved before install are not re-validated; the draft carries a query that lists them.
5. After withdrawal the child's account keeps its "approved" label; it reads nothing, but by the code the entry
   screen still opens the app shell, which then shows load errors rather than an explanation (seen that way in the
   mocked run; not exercised against a real database).
6. With the draft installed, the existing database suites' fixtures (approval without receipts) need updating before
   the pinned baseline can run on top of it.

## 7. Operator decisions still open (nothing was invented for these)

- Approved wording for terms, privacy and the four consent purposes, in three languages.
- Whether a minor's own account accepts terms itself or the guardian does on its behalf (the draft requires the
  account's own receipt).
- Whether participation and data are the right two required permissions.
- Minimum age, and how an "adult" roster athlete is verified.
- Contact address and retention period for the notices. Liad is named as the contact person; no address was added.
- Who performs the trusted steps (approving wording, unlocking invitation approval) and when.

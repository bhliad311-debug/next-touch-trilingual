# Beta 1.0 · Builds 02B and 03

Branch `beta/preview-before-access`, started from `2ebdb1d`. Nothing was published, merged to main, applied to the
connected backend or switched on. `INVITES_BACKEND_READY`, `ASSIGNMENTS_BACKEND_READY` and every `LEGAL_STATUS` value are
`false` in the product. No dependency changed, no migration was added, no generated file was edited. Every identity,
row and wording used in checks is synthetic. This is a synthetic rehearsal and a reviewable implementation, not a
release and not legal sign-off.

## 02B · Family flow

What changed against 02A (`docs/drafts/beta-02b-family-eligibility.sql`):

- A minor never accepts adult terms. A verified, linked guardian accepts the child documents for the named child; the
  child separately acknowledges a short explanation. Adults accept their own notices.
- Eligibility is an owner-verified band per roster athlete (10–17, 18+, not eligible). No birth date is stored. Unknown,
  "not eligible" or a band that disagrees with the roster blocks activation, so a coach entering "adult" opens nothing.
- Order without a circle: parent code → parent's own notices → owner verifies band and relationship (link created) →
  child code → child's acknowledgement → guardian accepts child documents and decides each purpose → owner activates.
- Two guardians: a revoked or suspended guardian contributes nothing; disagreement blocks the child pending the owner's
  review; a refusal is never overridden by an older grant.
- The account gate applies the whole rule on every protected read and write for every non-owner account, including
  accounts approved earlier. Owner accounts are exempt, so recovery always works. A read-only inventory lists approved
  accounts the rule would close; nothing is edited in bulk. A count-only check reports whether exactly one approved
  owner exists; no owner address or id appears in code or SQL.
- App: the child's own step, the guardian's step for a named child, the owner's band buttons, and a localized
  "access is closed" screen (reason for this viewer, next step, contact, sign-out) that replaces load errors and drops
  everything the account had loaded. An unreadable status counts as closed.
- Drafts in three languages: private invitation-only beta, minimum age 10, guardian under 18, contact address,
  proposed retention (participation + 90 days after confirmed departure, no automatic deletion). Still explicitly
  open: operator identity details, effective date, legal basis, retention exceptions (receipts, backups, legal
  retention), response time, approvals. The legal page shows how a parent asks for review or deletion: the address, a
  copy button and an empty mail link; nothing is sent and no child detail is put in any link.

Trusted boundary (not enforceable from inside the database): direct privileged writes to links, consent history,
receipts, eligibility and `athletes.age_group`. App roles have no write grant on any of them.

## 03 · Coach assigns → athlete schedules and completes → parent observes

Storage draft `docs/drafts/beta-03-workout-assignments.sql`; rules in `assignment-model.ts`; screen `/assignments`.

- Templates are the existing ones: a team strength program version (needs its existing approved strength review) or a
  court plan. No second builder and no second calendar. The existing review-request table is not used as an assignment.
- An assignment freezes a player-visible snapshot and stores the source id and revision; the staff note is a separate
  staff-only row. Recipients are roster ids of that team; one operation id is one assignment.
- Fixed: tied to one team session by id; the athlete cannot move it; a cancelled session blocks starting.
  Flexible: the athlete picks a venue date and time inside the coach's window; the database converts in
  Asia/Jerusalem, refuses skipped daylight-saving times, past times, dates outside the window and a clash with a team
  practice. A team session is never written.
- Athlete: Today, the team calendar and Training show the next workout; `/assignments` lists open workouts with one next
  action each and the completed ones. Nothing is shown as saved before the server confirms; nothing is kept in browser
  storage.
- Coach sees assigned / scheduled / in progress / completed per athlete. A linked parent sees the child's workout, time
  and completion only.
- Youth receive reviewed content only. Self-building is off for everyone; only the owner grants it per bound athlete
  with a verified band; it allows personal drafts from reviewed catalog versions and is re-checked at each write.
- The Guide lists the feature only when the storage is installed, so it is not listed in the product today.

## Draft order (none applied)

1. `sprint-17-legal-receipts.sql` 2. `beta-01-invitations.sql` 3. `beta-02a-family-access.sql`
4. `beta-02b-family-eligibility.sql` 5. `beta-03-workout-assignments.sql`
6. trusted-only: approved notices, child explanation, consent wording 7. trusted-only, last: the invitation switch.
Each file ends with its rollback; the script applies both new rollbacks and compares object counts and function sources.

## Checks

| Layer | Result |
| --- | --- |
| Offline tests (`bun run test`) | 446 passed, 0 failed, 97 database cases skipped (87 pinned + 10 additions, unchanged and separate) |
| Typecheck / build | clean / passed |
| Disposable SQL (`scripts/verify-beta-02b-03-drafts.py`) | 38 cases for 02B, 24 for 03, both rollbacks |
| Disposable SQL, 02A alone (`scripts/verify-family-access-draft.py`) | 33 cases, unchanged |
| Mocked browser `harness/family.py` | Hebrew 390 full, English and Russian 360 first screens |
| Mocked browser `harness/assign.py` | Hebrew 390 full, English and Russian 360 first screens |
| Mocked browser `harness/invites.py`, `harness/check.py` | 6 runs; passes after repairing three stale selectors |
| Pinned database baseline (87) and additions (10) | not run: no container runtime here |
| Connected backend, real sign-in, real device | not run, by instruction |

Simulations in the SQL script (each printed as NOTE): the trusted invitation switch is overridden after the locked
default is asserted; approved notices, child explanation, consent wording, the reviewed exercise version, its reviewer
scope and the approved strength review are trusted fixtures; one "approved before installation" account is written
with triggers bypassed. The browser runs use synthetic adapters; the reload in `assign.py` reads the harness's own
session-storage copy, not a database.

`harness/check.py`: the failure was a stale selector (the Guide now makes the entry title itself the link). The
destination assertion was kept. Two more stale expectations behind it were repaired the same way (appearance settings
are inside a collapsed panel; a signed-out visitor now lands on the closed-beta entry).

## Remaining blockers

- Nothing is installed; all five drafts need review and a run on the disposable stack first.
- With 02B installed every approved non-owner account without current receipts closes at once, and the existing
  database suites' fixtures (approval without receipts) must be updated before the pinned baseline can sit on top.
- The rule runs on every protected request; its cost on real data volumes is unmeasured.
- Wording is unapproved; no real reviewer exists, so no youth assignment is possible in reality.
- Sign-up is still not limited at the provider. Whether the connected backend holds exactly one approved owner was not
  read (no live operation was made).
- An invitation is bound to the account the owner verifies at decision time, not to a recipient named in advance.
- The assignment screen takes its context from Today's first context when opened from the calendar or Training.
- The legal drafts' media section still describes short-lived clip links, which were replaced earlier.

## Two-minute synthetic demo

`bunx vite --config harness/vite.config.ts`, open `http://127.0.0.1:8099/`, then in the browser console:

1. `__harness.signIn('coach'); __go('/assignments')` — choose the first template, one athlete ("שחקנית לדוגמה"),
   keep the window, add a staff note, read the preview, confirm.
2. `__harness.signOut(); __harness.signIn('player'); __go('/')` — the workout is on Today. Open it, choose a time: the
   practice day at 17:30 is refused; pick the next day 17:30, then change to 18:00. Start, tick exercises, finish.
3. Reload the page: the completed workout is still in history.
4. `__harness.signIn('coach')` → completed for that athlete, with the staff note. `__harness.signIn('guardian')` →
   read-only view with 18:00 and completion, no note. `__harness.signIn('guardian2')` → nothing.
5. `__harness.work.closed.push('player')` while signed in as the player → the blocked screen replaces the workouts.

Everything in the demo is invented and lives in that browser tab only.

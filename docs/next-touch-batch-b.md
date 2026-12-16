# NEXT TOUCH — closed beta, batch B (sprints 15–17)

Start: `a72ef78`, no drift. Final SHA: the commit that adds this file (reported in chat).
Scope kept: source, local tests and synthetic fixtures. No sign-in, no real account or data, no email, no external
messaging, no paid call, no Docker, no Actions dispatch, no deploy, no publication, no migration, no change to owner
roles or auth settings. `COACH_GRANT_ENFORCED` unchanged (`false`). Nobody's terms or consent were accepted.
The 13-suite / 87-case database baseline is untouched and was not run (0 of 87). No infrastructure work was repeated.

Credits: no reliable spend control or visible spend exists here. One scoped pass was made, without retry loops or extra tasks.

## Evidence levels

| Level | What it is here |
| --- | --- |
| Pure tests | Rules only |
| Component tests | Real components, in-process fakes |
| **Mocked signed-in browser** | New: `harness/` — real routes, shell, providers and components in Chromium, synthetic adapters, every non-local request denied (0 attempted) |
| Signed-out browser | The real app on the dev server, no sign-in, no form submitted. It performs its normal anonymous session check against the backend, as in every earlier sprint |
| True database end-to-end | **None** |

## Sprint 15 — Player home, first use, browser evidence: Done (checkpoint 1)
- Player Today: next practice first (day, venue time, duration, place, one tap to the exact event), then the own published focus and task, one team update title, and an always-present "My progress" route. Nothing invented: no attendance, ranking, streak, measurement or zero-filled metric. The unsaved-measurement notice from Sprint 11 stays.
- First-use tour: 3 steps (next practice → focus or the role's equivalent → Guide button), Back / Skip / Next / Finish, Escape, focus moves with the step, no animation. Approved contexts only. It never navigates and never changes team or child. One versioned flag per account and context on this device; replay from the Guide. It replaces the older welcome card for approved contexts, so there is never more than one prompt.
- Pending accounts: the existing card now also says nothing needs doing and how to sign out.
- RSVP: **not built.** No per-player/session reply storage exists (no table, column or function; searched source and migrations). It is absent from the UI and the Guide. Missing contract, recorded once: a separate `session_replies(session, athlete, reply going|unable|unsure, by, at)` with own-row/guardian write and staff read, never derived from `attendance`.
- Harness (`harness/`, see its README): separate Vite config; swaps the auth provider, backend client, root route and every `*.functions.ts` module at bundler level in the harness only. Not imported by `src/`, not in the build, no flag, route or seed user in the product.
- Exercised in Chromium at 390px, Hebrew, fixed clock: player tour (once, not repeated after reload); Today → exact event → Back; Guide → calendar; month view and Back; sign-out clears player content and none appears for the coach; coach Today → attendance in one tap, 12 players, 8 / 1 / 3, double tap = one write, pairs = 4 groups, sides = 2, grouping writes nothing; failed save changes nothing and says so, retry writes once; guardian with one linked child sees the event only; another team id is refused, not replaced.
- Limits of the harness: it proves screens, navigation and client rules only. It proves nothing about access rules in the database, real sign-in, or real server responses.

## Sprint 16 — Phone installation: Done (checkpoint 2)
- Original icon (ball with seams over a line, court blue and yellow): `favicon.svg`, 192 and 512 PNG, a separate maskable 512, Apple touch icon 180. Manifest with standalone display, theme colour and neutral `start_url: "/"`. Head links added; old `favicon.ico` removed.
- Checked: each asset returns 200 with the right content type; PNG dimensions match the manifest (test).
- Install help in More and the Guide for iPhone Safari and Android Chrome. The install button appears only if the browser itself offers the prompt.
- Not claimed: installation on a physical phone was not performed; there is no offline support, no service worker and no caching of private data.
- Practical checks: 360px without horizontal overflow in HE/RU/EN on the new screens (one Russian overflow on the legal tabs was found and fixed); clock text left-to-right; attendance duplicate-write and false-success guards re-proven in the harness. No offline queue was added.

## Sprint 17 — Signup, privacy, guardians, account rights: Partial by design (checkpoint 3)
Built and tested:
- Draft terms, privacy notice and child-friendly explanation in HE/RU/EN: source `src/lib/next-touch/legal-drafts.ts`, reviewable copy `docs/next-touch-legal-drafts.md` (generated from the source). Version `0.1-draft`. 16 open items per language are marked `[[…]]`: operator, contact, effective date, minimum age, legal basis, retention, server location, provider list, AI fields, age/guardian verification, response time, liability wording.
- Data uses and recipients were taken from source only: backend database/sign-in/storage, hosting, Google sign-in, the site font loaded from Google, the AI gateway for the staff assistant. Hosting visit data is listed as "to verify".
- `/legal` page (three documents, draft badge, activation blockers); linked from More and the Guide; on sign-up the documents open in place above the fields and provider buttons — the form is kept and nothing goes into the address.
- Sign-up: two separate, unchecked boxes (terms acceptance, privacy acknowledgement) and a line that filming and publication are optional and not part of sign-up. **While wording is a draft the boxes are a preview: not required, not sent, not stored, and labelled so.** Sign-in, recovery and existing accounts are unchanged.
- Rules (`legal-model.ts`): a tick, URL or auth metadata is never acceptance; activation reads server receipts only and is `locked` until wording, operator details and proven storage exist; email and provider first use both start with no receipts.
- Guardian purposes: each of the four existing purposes now shows a state to the linked guardian — waiting, approved, declined, withdrawn, wording updated, blocked (no approved wording in this language), blocked (no active link). Media purposes are labelled optional. Owner status gives no ability to decide. Existing storage (`consent_texts`, `consent_history`) is reused unchanged.
- Minors: no age field was added. Design recorded for operator review: guardian-first — a minor's permissions come only from a signed-in guardian whom team staff verified and linked to that child; age is never taken from self-declaration alone, team or a link.
- Receipts for app terms/privacy: no fitting storage exists, so `docs/drafts/sprint-17-legal-receipts.sql` (tables, read policies, one write function, required tests, rollback) plus a typed reference `legal-receipts.ts` with tests (duplicate submit, conflicting replay, wrong child, someone else's terms, missing translation, stale version, withdrawal, supersession, no cross-child reads, refused write leaves the store unchanged). Not applied and not connected.
- Account rights: described in the privacy draft (access, correction, copy, deletion, withdrawal) with the contact left open. No submit or delete button exists.
- Owner: `/owner` and `/legal` list what blocks activation.

Not done / not proven:
- Email and Google first sign-in and return were **not** exercised (no sign-in is allowed here); they are covered at rule level only.
- No enforcement exists on the server. See blockers 1–2.

## Disabled or locked actions
- Consent-dependent activation: locked.
- Sign-up ticks: preview only, not recorded.
- Consent decisions without approved wording in the reader's language: blocked (existing behaviour, now labelled).
- RSVP: absent. Add coach team to an approved account: still disabled (Sprint 10). Linked plan on an event: absent (Sprint 14).

## What survives a reload
| Item | Survives | Evidence |
| --- | --- | --- |
| Tour completed (per account + context, this device) | Yes | Mocked signed-in browser |
| Calendar view, date, open event | Yes (address) | Mocked signed-in browser |
| Palette, device mode | Yes (this device) | Batch A |
| Sign-up ticks | **No, by design** | Signed-out browser |
| Attendance marks | Only in the harness's memory here | Not proven against a database |
| Terms/privacy receipts | **Do not exist** | — |

## Release blockers
1. **Sign-up can bypass the notices.** The sign-in provider creates the user and the signup trigger creates a pending account before any receipt exists; direct API use skips the screen. The app alone does not enforce acceptance, and no provider-level enforcement is claimed.
2. Receipt storage is a draft; activation has nothing trustworthy to read.
3. Wording is not approved; operator, contact, retention, minimum age and legal basis are unknown.
4. No isolated database run: 0 of 87, and the new database cases listed in the SQL drafts are unwritten.
5. Single owner not verified in a trusted environment.
6. No RSVP contract; no stored session ↔ plan link; scalar measurements unsaved.
7. No physical-phone install check.

## Operator checklist (before any activation)
- [ ] Confirm the single owner account from a trusted console; remove or disable test accounts.
- [ ] Name the operator and an authorised contact address; decide who answers account requests and how fast.
- [ ] Decide minimum age and how age and guardianship are verified.
- [ ] Set retention per data type, including consent history and video.
- [ ] Confirm providers, server location and what hosting records about visits; confirm exactly which fields the AI assistant sends.
- [ ] Legal and club review of all three documents in all three languages; set version and effective date.
- [ ] Verify provider account recovery (email delivery, reset) with a non-owner test account in an isolated environment.
- [ ] Prove the receipt storage on a disposable database, then gate activation on the server.
- [ ] Decide public visibility of the site and whether guest pages stay free of any child data (they are today).

## Files
New: `harness/` (README, config, entry, root, fakes, adapters, `check.py`), `public/{favicon.svg,icon-192.png,icon-512.png,icon-maskable-512.png,apple-touch-icon.png,manifest.webmanifest}`, `src/lib/next-touch/{legal-model,legal-drafts,legal-receipts,tour-model,batch-b-locales}.ts`, `src/components/next-touch/legal-view.tsx`, `src/routes/legal.tsx`, `src/test/next-touch-batch-b.test.tsx`, `docs/next-touch-legal-drafts.md`, `docs/drafts/sprint-17-legal-receipts.sql`, this file.
Changed: `src/routes/{__root,auth,index,guide,more,owner}.tsx`, `today-next`, `team-workspace`, `today-model`, `guide-model`, `guide-locales`, `locales`, `styles.css`, three existing test files, two `AGENTS.md` files. Removed: `public/favicon.ico`.

## Tests
Offline suite: **310 passed**, 87 database cases skipped (was 294). Type check clean. New database tests: none written (listed in the SQL drafts).

## הדרכה קצרה לליעד (נתונים סינתטיים בלבד)
1. בטרמינל של הפרויקט: `bunx vite --config harness/vite.config.ts` ואז לפתוח `http://127.0.0.1:8099`. זו סביבת הדגמה מקומית; אין בה חשבון אמיתי ואין חיבור למסד.
2. נפתחים כ"שחקנית לדוגמה". מופיע סיור של שלושה צעדים — אפשר לדלג. אחריו: כרטיס "האימון הבא" (יום ראשון 17:30–18:30), הדגש "קבלה נמוכה ויציבה", ועדכון קבוצה.
3. "פתיחה בלוח" פותח את האירוע עצמו. "חזרה" בדפדפן מחזיר להיום. כפתור הספר למעלה פותח את המדריך.
4. למעבר למאמן: בקונסול של הדפדפן `__harness.signOut()` ואז `__harness.signIn("coach")`. בכרטיס האימון לוחצים "נוכחות": 12 שחקניות, סיכום נכח/נעדר/לא סומן, ותצוגה מקדימה לזוגות או לשני צדדים.
5. להורה: `__harness.signOut()` ואז `__harness.signIn("guardian")`. רואים את האימון של הילדה בלבד, בלי סגל ובלי נוכחות.
6. באפליקציה הרגילה (בלי להתחבר): "עוד" → "תנאים ופרטיות (טיוטה)" לקריאת הטיוטות, ו"עוד" → "הוספה למסך הבית" להוראות. במסך ההרשמה מופיעות שתי תיבות לא מסומנות — הן תצוגה בלבד ואינן נשמרות.
7. אין לאשר, לחתום או להזמין אף אחד: שום דבר מזה אינו מאושר או פעיל.

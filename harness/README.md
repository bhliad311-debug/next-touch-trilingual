# Local browser harness (test only)

A separate Vite app that mounts the **real** routes, app shell, providers and components against **synthetic adapters**.
It exists only to get signed-in browser evidence without a backend.

- Not part of the production app: nothing under `src/` imports it, it has its own Vite config and is never built or published.
- No auth bypass in the product: the real `auth-provider`, backend client and every `*.functions.ts` module are replaced
  **at the bundler level in this harness only**. The production bundle is unchanged and has no flag, route or seed user.
- All data is invented in `adapters.ts`. Every server function not listed there rejects.
- The browser script denies every request that does not go to the harness's own local address.

Run: `bunx vite --config harness/vite.config.ts` (port 8099), then `python3 harness/check.py`.

Limits: this proves screens, navigation and client rules. It proves nothing about database access rules, real sign-in,
or what a real server function returns. It is **mocked browser evidence**, not end-to-end proof.

Invitations: `python3 harness/invites.py` runs invitation-only entry (guest, owner issue and copy, player submit, request review) at 360 and 390 px in Hebrew, Russian and English. In the harness only, `fakes/invite-readiness.ts` pretends the invitation backend is installed; the product constant stays false.

Family access: `python3 harness/family.py` runs one synthetic family at 390 px in Hebrew (parent code, own terms step, owner verification and link, per-purpose decisions, child activation, withdrawal) and the first screens at 360 px in English and Russian. In the harness only, `fakes/legal-status.ts` opens the legal prerequisites when a script sets `window.__harness.family.legalOpen`; the product constant stays false.

Assigned workouts: `python3 harness/assign.py` runs coach → athlete → parent at 390 px in Hebrew (assign, 17:30 → 18:00, complete, real reload, coach follow-up, read-only parent, second family, team assignment, refusals, self-build, access closed in the same session) and the first screens at 360 px in English and Russian. In the harness only, `fakes/assignment-readiness.ts` pretends the storage is installed and the synthetic rows are kept in this tab's session storage so that a reload shows the same record; the product constant stays false and the product screens store nothing in the browser.

Match center (Build 04): `python3 harness/match.py` checks the **public synthetic demo in the actual Preview**, at 390 Hebrew and 360 English/Russian, with all non-local requests denied; legal three-rally flow, undo/correction, libero/substitution, duplicate taps, failed-save retry, two-game statistics and next set. The demo itself calls no service, and it intentionally resets on refresh. `python3 harness/match-auth.py` checks the authenticated adapter in **this harness only**: the same synthetic engine answers the existing nine functions; invented rows and synthetic account choice stay in this tab's session storage so reload can reopen the same row. This is mocked reload evidence, not database proof. Neither the harness nor its storage is imported by the app.

`rehearsal.tsx` imports the same MatchDemo and MatchCenter as the app, but no auth or server module. `bunx vite build --config harness/rehearsal.config.ts` emits `/tmp/nt-match-offline/NEXT-TOUCH-Match-Demo.html`, with all code and styles in that one HTML. It is a synthetic-only, no-console, offline rehearsal (no persistence, no real records). This config is never used to build or publish the app.

Mobile experience (Build 05): `python3 harness/mobile.py`. Part A drives the **actual signed-out Preview** on the dev server (main action visible at 390 px, one tap to the demo, the one-tap ready set with B #9 serving, the Build 04 scoring sequence, reset, back and refresh; the correction sheet at 360×640 in Hebrew, English and Russian). Part B drives this harness (Today, Training navigation and deep links, the 5–1 lesson with bench and libero exchange, guide rows, calendar, account, coach and guardian) and then 360×640 / 390 / 1280 in three languages with dark appearance and reduced motion. Synthetic rows only; every non-local request is denied.

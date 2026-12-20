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

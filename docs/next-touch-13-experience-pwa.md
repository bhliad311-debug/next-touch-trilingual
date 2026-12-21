# Build 13 — experience and network-only PWA

Branch beta/player-attempts-06b, parent 572191e. No production deployment or database changes; all prior readiness flags unchanged.

## Experience
- Responsive app chrome: recognizable active marker, palette-aware bottom navigation, readable compact guide button, safe-area padding, accessible skip link, and navigation hidden when a text field is active and the visual viewport indicates an on-screen keyboard. Reduced-motion override. Desktop nav remains available.
- Guide: grouped icon-led sections and searchable rows. Exact selected server-confirmed context narrows the role list and carries the specific authorized team/athlete to calendar/progress. If several contexts are available, all-roles mode does not silently choose a team/child. Invalid explicit contexts fail closed; the user may choose another context. Existing backend checks are unchanged.
- Settings grouped, owner tabs visible in a grid with readable status/account rows. The owner workflow, identities, invitation state and permission rules are unchanged. No fake features or data added.
- Root no longer requests Google Fonts; existing font stack falls back to the device. No new assets or packages.

## PWA
- Manifest and icons already existed; kept unchanged. Provider captures available native install prompt at app mount, not only when More is opened. It also recognizes the iOS home screen flag and standalone media query. Instructions remain when a prompt is unavailable; user decides whether to install.
- Production secure top-level registration only. A network-only service worker handles same-origin GET document navigations with a no-store network fetch. A network rejection returns an anonymous localized offline page (503, no-store, no scripts). No caching, private HTML replay, background write queue, push, storage or API interception. Current open page gets a browser connection-status warning (not a guarantee of server reachability). Users must verify the last write before retrying. No auto-reload or takeover from another worker.
- Offline operation is deliberately NOT supported: sensitive youth data and authenticated writes depend on a live connection. Existing browser/provider session behavior is unchanged.

## Evidence
- 81/81 focused Vitest cases (11 files), six new scope and PWA-platform cases; scoped TypeScript passed. Syntax transforms of changed TSX passed, Tailwind CSS compiled. This was a partial working checkout, not a full repository typecheck or production build.
- 3/3 Node worker checks: network-only navigation, no interception of non-navigation/writes/cross-origin, anonymous localized fallback including unknown locale and no-store response.
- Real Chromium on loopback using actual app shell, guide and PWA provider, stubbed account/server/router, actual worker. HE 390 / EN 360 / RU 320: no horizontal overflow or page errors; linked guardian context only, exact athlete progress link, five bottom destinations >=44px tall; synthetic browser install event captured exactly once; registered worker and refreshed to control; network disabled, connection warning, localized 503 fallback, no synthetic child name and empty CacheStorage, recovery online by home link. External account, real install UI, iOS, physical keyboard, real Cloud and signed-in screens were not tested. Device viewport/browser geometry checks do not establish native installability.
- Visual inspection of Hebrew guide at 390px. Owner and settings styling syntax-checked but not independently browser-tested in this stage. No new database tests or release approval; canonical 87+10 remain separate.

## Next
14: integrate and verify the whole release branch, including existing drafts and earlier commits, real gated user paths, deployment readiness. Before production: validate mature owner identity, legal wording/parent consents and professional review, confirm data retention and recovery, canonical DB test run and migration preflight/rollback rehearsal, physical iPhone and Android install + offline/foreground recovery, verified email recovery, and the youth match scope/consent decision. The release remains gated until the evidence and explicit approval exist.

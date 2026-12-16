# NEXT TOUCH — MVP freeze C (release candidate for testing only)

Start: `9f77b29`, no drift. Final SHA: the commit that adds this file (reported in chat).
Not done here, by instruction: publish, deployment, workflow dispatch, Docker, live/shared backend, secrets, real accounts, paid calls,
email, approvals, production migrations, legal activation, role changes. `COACH_GRANT_ENFORCED` is unchanged (`false`). All 12 palettes and
the five tabs remain. Credits: no enforceable cap exists here; one scoped pass was made, no retry loops, no extra agents.
`NEXT_TOUCH_UI.html` was not attached, so the written direction alone was used.

## 1. Runner — the actual failure (fixed in code, not yet proven by a run)

Cause, confirmed against the pinned CLI installed in this checkout (2.121.0), using a stand-in `docker` that only recorded arguments:
the CLI cuts a project identity to **40 characters** before naming and labelling containers. Ours was `nt-disposable-<32 hex>` = 46.
The runner filtered on the full 46-character label, so the daemon answered with nothing: no containers, no bindings. The same empty
filter then "confirmed" removal, the marker was deleted, and step 11 refused the missing marker.

Changes (`src/test/support/disposable-stack.ts`, `stack-runner.ts`, tests):
- Identity is `ntd-<32 hex>` (36). A plan whose identity the CLI would rewrite is refused.
- No label filter anywhere. Every local container is listed, then inspected with a fixed format that requests only name, the two stack
  labels, running state and port bindings — no environment, mounts or commands.
- Before any SQL, all of this must hold: at least one container points at this run; each of them carries the exact identity in label and
  name (`supabase_<service>_<identity>`); a recorded work folder, if present, is this run's; `db`, `kong`, `auth`, `rest`, `storage` exist
  and run; the database publishes exactly the planned DB port and the gateway exactly the planned API port; every published binding is
  loopback. Unknown, empty, foreign, wildcard (`0.0.0.0`, `::`, empty), missing, duplicate or unreadable results fail.
- Output is one sanitized line: stage, matched services, published bindings, API confirmed, DB confirmed, reason.
- Cleanup: after `stop`, removal is confirmed from the unfiltered report plus the network and volume lists. If services were started but
  never identified, only an entirely empty daemon counts; otherwise recovery files are kept (exit 3). No global stop or prune.
- A repeated teardown succeeds only on this tooling's own cleanup receipt **and** a daemon that holds nothing of that run. A missing or
  foreign marker alone still refuses. A new setup discards the old receipt.
- Regressions with fake processes: the observed failure, valid bindings with foreign containers present, 15 unknown/wildcard/partial
  cases, never-identified start, second cleanup, forged receipt, unreadable daemon.
- Workflow file unchanged; 13 suites / 87 cases unchanged.

Open: whether the CLI records a work-folder label value that matches ours is unverified (it is only required to match when present).
**Database result: 0 of 87. No pass is claimed until a new manual run.**

## 2. Visual rebuild

Direction: sports editorial — full-width areas, fine rules, type-led hierarchy, one lime action. Court Classic light is ink on near-white
with cobalt and lime (generated: cobalt `#1943d0`, lime `#e3ff46`, ink `#0d1936`, paper `#fbfcff`; the requested hex values are approximated
by the palette model, not copied). All 12 palettes use the same tokens; lowest contrast across palettes and modes is 5.58:1 (tested ≥ 4.5).

- **Today** (`routes/index.tsx`, `today-next.tsx`): one edge-to-edge top area joined with the header — Guide, date, team context,
  event day, oversized 24-hour start, title, time range + duration, place, one lime action. Player and guardian open the exact event;
  coach goes straight to attendance. Original cropped ball-seam artwork sits in its own column (never under text) and flips for LTR.
  Below: one type-led focus, the real announcement when there is one, slim link rows. The repeated photo banner and the two promo tiles
  are gone; Training keeps those destinations. Multi-role switch, tour, pending/suspended/rejected, error + retry and empty states kept.
  Signed-out: a composed entrance with exactly one sign-in link.
- **Calendar** (`week-schedule.tsx`): segmented Day/Week/Month, airy seven-day strip with a filled selected date, hour rail on the
  reading-start side, blocks proportional to duration, cancelled = struck through + label + dashed outline. Sunday start, venue time,
  overlaps, exact event links, Back and selected team are unchanged logic.
- **Attendance**: sticky totals with a labelled count bar (solid / hatched / outline), one flat roster, 60×54 status controls with icon
  and text, saving/saved in a reserved line so rows do not move, failure text + retry. No reschedule, RSVP or stored plan link is implied.
- **Shared** (`styles.css`, `app-shell.tsx`): italic LTR wordmark, heading scale, flat ruled lists, form control sizes, bottom bar with
  a distinct active tab and safe-area padding — these reach auth, More, Guide, Training, Progress, legal and owner. Those screens were
  restyled through shared rules only; their composition was not rebuilt.
- Fonts: Heebo for Hebrew/Latin; Russian uses the system sans-serif (Heebo has no Cyrillic). No font was added.
- Known rough edges: a failed attendance save still adds a line under that row; Russian attendance stacks the controls under the name.

Screens (real captures from the harness, synthetic data): `docs/screens/mvp-c-before-after.jpg`, `docs/screens/mvp-c-more.jpg`.

## 3. Phone installation (online-first)

- Manifest: `id: "/"`, `start_url` and `scope` `/`, standalone, Hebrew description to match `lang: he`, portrait lock removed.
- Served by the local production build's static output: manifest `application/manifest+json`; icons 192/512/maskable 512 and Apple 180
  decode as PNG at the declared sizes; maskable artwork radius 0.35 of width (safe zone 0.40), opaque corners; `favicon.svg` correct type.
- `viewport-fit=cover` added; header, page sides and bottom bar use `env(safe-area-inset-*)`.
- `theme-color` now follows the resolved palette, mode and screen (court colour on Today, page background elsewhere) — observed changing.
- No service worker, no cache, no offline page: 0 registrations, 0 caches. Online-only with explicit unsaved/error states.
- The install button is rendered only when the browser offers the prompt and not in standalone (existing code, unchanged).

## 4. Evidence, kept separate

| Level | Result |
| --- | --- |
| Offline tests | 328 passed, 87 database cases skipped (was 310). Typecheck clean. Production build completes. |
| Mocked signed-in browser (`harness/check.py` + new `harness/layouts.py`) | All earlier flows pass on the new screens. New: 360/390/430/1280 × he/ru/en on Today and attendance — no horizontal overflow, no target under 44px, artwork never over text, last control not hidden by the bottom bar; next row does not move while saving; dark mode; one sign-in link signed out; reduced motion = no transition; Tab reaches the event action and Enter opens the exact event. 0 non-local requests. |
| Real app, local dev server, signed out, external hosts blocked | Entrance renders, reload and Back work, no page errors, theme colour follows the screen. Only the font host was requested. |
| Local production build | Built; static install files checked as above. The server part targets the hosting runtime and could not be served here (`vite preview` cannot load it), so the page itself was **not** exercised from the production build. |
| Database | **0 of 87. Not run.** |
| Physical phone | **Not performed.** Standalone display mode and safe-area insets could not be emulated in this browser. |

Not tested: connection loss during attendance on a real network (the harness proves a failed save changes nothing and a retry writes
once), return from background, real sign-in and sign-out, installed-app behaviour.

## Needs a manual run next

1. GitHub → Actions → "NEXT TOUCH database baseline (manual)" → Run on the default branch at the new SHA. Read the "Stack check" line.
2. Phone checklist over HTTPS (after a deliberate deployment you choose):
   - iPhone Safari: Share → Add to Home Screen; icon and name; opens without browser bars; header clear of the notch; bottom bar clear
     of the home indicator; status bar colour on Today and on another tab; rotate; background 1 minute and return; sign out; airplane
     mode during an attendance tap → "not saved" + retry writes once.
   - Android Chrome: install prompt or menu → Install app; maskable icon not clipped; splash colour; same checks as above; no install
     button inside the installed app.

## Unchanged blockers

Wording not approved and receipts not stored; sign-up can bypass notices; single owner unverified; no RSVP, no stored session ↔ plan
link, scalar measurements unsaved. Adult and minor pilots remain blocked.

## Changed files

`src/test/support/disposable-stack.ts`, `src/test/support/stack-runner.ts`, `src/test/next-touch-stack-runner.test.ts`,
`src/test/next-touch-disposable-stack.test.ts`, `src/test/next-touch-today-view.test.tsx`, `src/test/AGENTS.md`,
`src/lib/next-touch/appearance.ts`, `src/styles.css`, `src/routes/index.tsx`, `src/routes/__root.tsx`,
`src/components/next-touch/app-shell.tsx`, `today-next.tsx`, `week-schedule.tsx`, `public/manifest.webmanifest`,
`harness/check.py`, `harness/layouts.py`, `docs/screens/*`, this file.

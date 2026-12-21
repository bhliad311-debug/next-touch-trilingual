# Stage 15 — youth match data and personal performance

The preceding GitHub run 50850587787: canonical 87+10 PASS, typecheck/build/browser/PWA/ten-draft chain PASS, 546 offline tests passed, one 84-case tactics UI test timed out at 5s. Only its timeout was increased to 15s, retaining every assertion.

## New work
- **Draft only** `beta-15-youth-match.sql` (after 02B, 09, 12, no 07B/08A or 04 denial proposal). Dedicated append-only versioned notices and decisions; both server and UI processing gates false. No actual wording published. Guardian chooses separately; all currently linked guardians must grant the current version and subject must meet all family access prerequisites.
- Authenticated coach roster uses verified age bands. Minors use role and jersey from the existing athlete card; base adult-only profile fields are unchanged. Duplicate jersey numbers on one side are refused. Existing adult rosters lacking verified age will be withheld until owner checks eligibility.
- Shared match is blocked for staff and family statistics if any participant loses youth consent, binding or eligible age status. Raw rows, operation receipts, current events, correction/sample routes and aggregate match queries enforce the scope. Regrant opens future matches only. This intentionally freezes a whole affected game, rather than leaking a partial roster or event history. Start a new eligible match to continue. Archive/restore with real history requires a reviewed retention procedure, not a destructive rollback.
- Progress and linked parent view show actual completed-match attempts, successes/denominators/percentages by skill, trends, contact heatmap, and separate recorded attack landing zones; new match permission is visible only to the linked guardian when gated on. The parent/child receive no raw match rows, teammate IDs or staff notes. Unknown attempt coverage is not guessed; a recorded point alone isn't a full attempt history. No offline private storage.
- The personal totals endpoint uses completed matches only; live staff capture retains the current guided rallies and observation workflows.

## Evidence
- Fresh PGlite with 32 original migrations plus 11 compatible drafts: isolated synthetic legal/parent/child path, default lock, explicit match consent and replay, verified adult/youth roster, actual external match scoring, correction and defended sample, private 1/2 attack totals and known landing, unrelated actor denial, consent withdrawal and raw/RPC/aggregate closure, regrant without historical reopening; continued adult scoring/observations, workout and progress checks. Early empty rollback and refusal of destructive nonempty rollback. Scratch-only gate override; no hosted data.
- Focused unit tests: 10/10 passed (family aggregates, strict response and destination schemas). Full GitHub CI is required for final typecheck, build and all existing tests.
- Not proven: full Docker stack with all drafts, real Auth/Storage/provider, two-device concurrency, real minors, physical iPhone installation, approved legal wording and content. No deployment or flags activated.

## Next
Stage 16: stage reviewed install and rollback/restore, actual owner and invitation-only provider, notices and content approval. Stage 17: device and real role acceptance, then merge/sync/publish only with explicit approval.

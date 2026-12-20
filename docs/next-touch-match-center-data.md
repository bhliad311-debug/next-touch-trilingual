# Match center — persistent data foundation

Start revision `1009883`. Data layer and typed server functions only; the match screens are unchanged and still hold their
practice state in memory. Nothing was published; no real account or row was touched (the live roster and match tables are empty).

## Tables
- Modified: `athletes` — optional `jersey_number` (1–99), `primary_position`, `secondary_position` (S, OH, MB, OPP, L); unique number
  among **active** players of a team; adults only (a minor row cannot hold these fields). Restoring an archived player whose number
  was reused succeeds and releases the number.
- Created: `matches`, `match_participants` (roster snapshot frozen at start, keyed by athlete id), `match_sets`,
  `match_lineup_slots` (slots 1–6 = starting positions and serving order, slot 0 = libero), `match_events` (one ordered log:
  rally, substitution, libero_in, libero_out, timeout), `match_event_history` (undo and correction trail), `match_operations`
  (replay receipts).
- Access: read-only for an approved account with an explicit coach assignment to the team (`can_manage_matches`); no direct
  writes for anyone; no access for signed-out visitors, owners without an assignment, other coaches, players, parents, pending
  or suspended accounts.

## Migrations
- Applied: `0028_match_center_foundation`, `0029_match_center_lookup_indexes`, `0030_match_center_read_only_grants`.
- Drafted, not applied: none for this task.

## Server functions (`src/lib/next-touch/match.functions.ts`, contracts in `match-model.ts`)
All require sign-in and run as the caller. Writes take `operationId` (uuid, replay-safe) and `revision` (last seen).

| Function | Input | Output |
| --- | --- | --- |
| `getMatchWorkspace` | `{teamId}` | `{canManage, roster[], matches[]}` |
| `getMatch` | `{matchId}` | `{match, participants[], sets[] (with state), lineups[], events[]}` |
| `setAthleteMatchProfile` | `{athleteId, jerseyNumber\|null, primaryPosition\|null, secondaryPosition\|null, reason}` | `{ok:true}` or `{ok:false, error:'jersey_taken'\|'denied'}` |
| `saveMatch` | `{id, teamId, operationId, revision (0 = new), match:{kind, homeLabel, awayLabel, scheduledAt, participants[{athleteId, side}]}}` | `{id, status, revision}` |
| `commandMatch` | `{matchId, operationId, revision, command}` — `start` · `open_set {firstServingSide, lineups{home?,away?}:{slots[6], libero}}` · `finish_set` · `complete` · `cancel {reason}` | `{id, status, revision, set_id}` |
| `recordMatchEvent` | `{setId, operationId, revision (set), event}` — rally `{winnerSide, action, participantId?, contactArea zone\|service\|unknown, contactZone 1–6?}` · timeout `{side}` · substitution / libero_in / libero_out `{side, participantId, participantOutId}` | `{event_id, sequence, revision, state}` |
| `undoMatchEvent` | `{setId, operationId, revision (set), reason}` | `{event_id, sequence, revision, state}` |
| `correctMatchEvent` | `{eventId, operationId, revision (event), correction:{action, participantId, contactArea, contactZone}, reason}` | `{event_id, revision}` |
| `getMatchStatistics` | `{teamId, from?, to?, matchId?, setId?}` | `{matches, sets, sides[], players[]}` — counts and zone distributions only |

`state` = points, serving side, both rotations, current server, court positions, libero, time-outs, substitutions — rebuilt from the
starting lineup and the non-voided events on every write. Actions: `point` (no attribution), `attack_kill`, `block`, `ace`, `tip`,
`serve_error`, `other_error`; the winning side is stored apart from the side responsible. No efficiency percentages (attempts are not recorded).

## Tests
- Offline (`bun run test`): 352 passed, 97 database cases skipped (87 pinned + 10 added). Type check clean.
- New file `src/test/next-touch-match.test.ts`: 4 pure cases + **10 database cases** (roster identity, permissions, lineup, duplicate
  operations, event recording, substitutions/libero/time-outs, undo, corrections, cross-team isolation, historical statistics).
- Baseline accounting: the pinned 13 suites / 87 cases are unchanged. The 10 new cases are listed in `DB_ADDITIONS`, required to pass
  and reported in their own table; they cannot count toward or repair the 87.
- Executed here against a **local scratch PostgreSQL** (`scripts/next-touch-scratch-db/`, all 31 migration files, stand-in accounts
  and tokens): the 10 new cases passed; of the pinned 87, 80 passed and 7 could not run there (5 need the storage service, 2 need the
  catalog and wellness fixtures that only the disposable stack loads). This is a scratch check, not baseline evidence.

## Remaining blockers
- The GitHub database baseline has not been run with these migrations: run it and expect 87 pinned + 10 added.
- The match screens are not connected to this storage yet.
- Minor match data stays disabled by design.
- Internal practice matches report side A / side B apart from external matches; opponents in external matches have no player identities.

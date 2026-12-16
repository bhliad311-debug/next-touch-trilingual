# Selected security findings

## Changes
- Private clip annotations now require management permission in both creation and correction functions. Playback-only access no longer grants writes. Existing annotations and history are preserved. The screen hides creation/correction controls for viewers.
- Athlete classification changes from authenticated application callers are rejected by the existing row trigger. This also protects direct Data API updates, while ordinary roster edits remain allowed. Trusted service/console maintenance remains separate; no existing classifications were changed.
- AI finalization is callable only by the trusted server role, rejects negative usage and latency, and is invoked only from the authenticated team-checked AI handler for the reservation it just created. Monthly accounting clamps legacy negative values without rewriting historical rows.

## Evidence
- The original viewer-annotation flaw reproduced against a minimal, disposable PostgreSQL cluster.
- Seven focused PostgreSQL regression checks passed, including direct authenticated roster updates, denial of direct authenticated AI finalization, valid server usage, negative rejection and historical-negative quota protection.
- The regression runner is `scripts/next-touch-security-regression.py --pg-bin <local PostgreSQL bin directory>`. It uses a fresh Unix-socket-only cluster, an explicit local executable directory and a sanitized environment, and stops/removes the cluster. It does not use application credentials or the shared Cloud instance.
- These focused SQL checks stub surrounding authorization dependencies. They are not the full 87-case isolated application baseline, which was not run.
- The live definitions and execution grants were read back after the migration; no live account or activity mutations were used to test them.
- Basic security scan passed; it does not perform deep code analysis or penetration testing.
- Focused UI tests exercise viewer/owner controls using synthetic data. No real signed-in media or billable model call was exercised.
- The full code suite has three failures in unchanged disposable-stack/workflow/isolation tests. They were left untouched to respect the selected-findings-only scope.

## Playback after access is removed (fixed)
- The standalone timed viewing link is gone. `getClipPlayback` and `MEDIA_POLICY.playbackSeconds` were removed; nothing in the app creates a storage link for viewing.
- Clip bytes are served by `/api/media/$clipId`. Each request must carry the caller's session; `can_play_media_clip` is evaluated as that caller before storage is opened, so removing a viewer, withdrawing permission or deleting a clip applies to the next request. Responses are `private, no-store`; unknown, removed and not-permitted clips answer identically.
- The player loads the clip with the session and holds it only inside the open page. Trade-off: the clip (at most 30 MB / 60 s) loads fully before it plays, and seeking works after loading.
- Limit that no design removes: a copy already loaded on a device while access was valid stays on that device until the player closes.
- Evidence: six code tests of the delivery rule with a synthetic grant table (permitted, removed between two requests, no/malformed/other session, invalid id, failing check, missing storage, content type); the running preview answered 401 without a session and 404 for a forged one. Playback with a real signed-in account and a real clip was not exercised.

## Rollout
The shared Cloud guard is active. An older published version that still finalizes AI usage as an ordinary user will be denied until updated; the preview has the matching trusted-server change. No publication, invitations, content approvals or account changes were performed.
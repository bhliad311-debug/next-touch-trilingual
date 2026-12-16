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

## Remaining selected finding
Playback revocation still has the documented signed-link lifetime window. Replacing it with authenticated, permission-checked video delivery requires confirmation because it changes delivery, buffering and seeking behavior. This finding remains active; it was not ignored or marked fixed.

## Rollout
The shared Cloud guard is active. An older published version that still finalizes AI usage as an ordinary user will be denied until updated; the preview has the matching trusted-server change. No publication, invitations, content approvals or account changes were performed.
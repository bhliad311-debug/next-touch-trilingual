/**
 * Whether the invitation screens and server functions may talk to the connected backend. The database objects were
 * installed there on 2026-12-22 (changes 0032-0042) and checked read-only, but no signed-in call has been exercised
 * on it yet, so this stays false until the reviewed activation step (docs/install/stage-17a). While false every
 * invitation server function refuses before touching the database and the screens explain instead of collecting a code.
 * This is a code constant on purpose: no URL, setting, storage value or environment flag can turn it on.
 */
export const INVITES_BACKEND_READY: boolean = false;

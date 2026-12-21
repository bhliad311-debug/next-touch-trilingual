/**
 * Whether the invitation database objects (docs/drafts/beta-01-invitations.sql) are installed on the connected backend
 * and verified there. They are not: the draft has only run on a throwaway local database. While this is false every
 * invitation server function refuses before touching the database and the screens explain instead of collecting a code.
 * This is a code constant on purpose: no URL, setting, storage value or environment flag can turn it on.
 */
export const INVITES_BACKEND_READY: boolean = false;

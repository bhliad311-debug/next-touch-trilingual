/**
 * Whether the workout-assignment storage of docs/drafts/beta-03-workout-assignments.sql is installed and verified on the
 * connected backend. It is not. A code constant on purpose: no URL, setting, storage value or environment flag can
 * turn it on, and while it is false no assignment screen is offered and every server function refuses before reading.
 */
export const ASSIGNMENTS_BACKEND_READY: boolean = false;

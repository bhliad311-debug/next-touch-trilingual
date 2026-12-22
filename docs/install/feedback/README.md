# Private feedback center

Code: header button beside Guide; own reports and replies; Owner center → User reports.
Categories: interface, account, training/calendar, match, statistics, suggestion, other.
Owner controls: status (new / in progress / on hold / resolved / closed), priority, reply, filters, 30-item pages.
A reply is private to the reporter and owner. The in-app indicator refreshes every minute while open; this feature does not send email/push.

## One-time Cloud installation

1. Use Lovable Cloud → Database → SQL Editor with the project owner account.
2. Run `install-feedback.sql` exactly once. Expected final result: `FEEDBACK_INSTALLED`.
3. Refresh Preview, send a synthetic report, open Owner center → User reports, set priority/status and reply.
4. Open My reports from the same reporting account and verify the reply. Use a second synthetic account to confirm it sees none of the first account's reports. Publish the tested code.

The transaction creates three tables and five RPC/helper functions. It changes no existing account, role, legal notice, release gate or original migration. It refuses a second installation; a failed transaction must be rolled back before retrying. It is deliberately outside Lovable-managed migration folders. Record these exact objects through Lovable's schema workflow on the next managed schema update, rather than attempting to install them again. The existing 43-entry migration ledger remains unchanged, and original bundle checks are not a completeness inventory of these additional objects.

## Privacy and limits

Approved accounts only. Caller identity comes from auth.uid(); names are self-entered display labels, not verified identity. Every RPC rechecks current access. Owner queue and changes recheck approved ownership; no coach gets the queue merely from coaching permissions. Direct table access is revoked from authenticated and anonymous roles; RLS is enabled. No uploads, device fingerprint, query strings, invitation codes, automatic screenshots or local browser persistence. Report text is rendered as text, never HTML. Profile deletion cascades to associated reports; manual data requests must include feedback rows under the existing retention process. Audit receipts store owner operation payloads, never secrets.

Limits: five new reports per hour, 25 per day per account, enforced under a database advisory lock. Report UUID retries must carry the identical payload. Owner changes are revision-checked and replay-safe; status, priority, reply and action receipt commit atomically. Maximum 100 replies per case; no reporter follow-up chat or attachments in this version. Replies appear within the app, not in the general notification inbox.

## Verification

- `npx vitest run src/test/next-touch-feedback-view.test.tsx src/test/next-touch-invite-view.test.tsx --maxWorkers=2`
- `npx tsc --noEmit` and `npm run build`
- `node scripts/next-touch-integration/verify-feedback.mjs` after installing PGlite into a disposable tooling directory, as the existing CI does. It runs all 43 exact migrations plus this SQL on a fresh in-memory PostgreSQL engine. The access fixture is explicitly synthetic; it does not prove hosted auth or installation. Covers isolation, owner-only mutations, direct table refusal, duplicate replay, stale update refusal, atomic failure, unread receipts, quotas and suspension.

Cloud SQL has NOT been run by this code change. Real hosted invitation sending, physical mobile display and owner reply delivery must be checked after installation.

## Invitation form change

Confirmation resets only when the owner edits a recipient-defining field (team, role, athlete, email, delivery mode or expiry). It is no longer attached to a generic form-wide change event. A visible missing-fields line explains why the submit button is disabled; all server permission and identity requirements remain intact. Tests cover required fields, confirmation persisting through blur, re-confirmation after email change, and one submission despite double clicking. The reported grey button was not reproduced in the user's actual browser, so the explanatory line is also diagnostic if the problem remains.

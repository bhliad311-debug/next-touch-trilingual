# 08C · Personal family invitations

Branch implementation only. Do not deploy with current flags. Scope is one parent or trainee identity per invitation. No coach grants. Do not use the same email for two identities.

## Operator flow

1. Create a roster entry, check the selected team and full name, and verify the family relationship separately. Issue the parent invitation first.
2. For a new address, the owner explicitly confirms sending a provider invitation. For an existing pending account, choose code only. The server validates owner authority, readiness and roster selection before provider delivery. Only the provider sends mail. Its configured site URL must return to the correct application with a working session.
3. A separate app code becomes visible once after a successful binding to a pending provider user ID. Hand it to the intended person separately. No child details or app code are sent to the mail API. The recipient opens the email, then submits the code as the invited user. Account login by magic link requests no new identity.
4. Complete the existing 02B parent verification, notices, child invitation, explanation, parental decisions and final owner review. Code receipt grants no team access. The parent observes only linked children. Adult and coach onboarding are outside this change.

## Before enabling

- Test a disposable hosted environment with isolated sender, dummy accounts and an owner recovery path. Verify login and recovery before disabling any existing sign-in method. No production mail, secrets or names in test output.
- Apply the 01–03 prerequisites, then the personal-entry draft. Resolve outstanding invitations first. Review existing accounts before 02B. Restore from a verified backup in isolation. Test database permissions, direct prior review path, reactivation, and provider configuration separately.
- Confirm public signups, anonymous accounts and uninvited social provisioning are disabled at the actual identity provider. Test that existing sign-in and owner-issued admin invitations still work. The SQL guard does not prevent Auth provisioning. Keep signupEnforcedByProvider false until proven.
- Check owner uniqueness, legal text and receipt readiness, actual delivery and expiration, catalog review and full 87+10. Run real family flows including withdrawal and cross-team isolation. No gate was enabled here.
- A provider email cannot be rolled back. If sending or binding fails, inspect outstanding codes and pending identities before retrying. Code revocation does not delete an identity. No automatic retry. No automated provider cleanup.
- Binding is to the identity, not a permanent copy of the email. The owner must check the intended recipient. Existing pending accounts have no new provider email sent. A verified mailbox is required at claim. The transaction guard targets pending/rejected approvals only. Verify suspension and owner recovery separately.

## Reproduction

Run the focused Vitest file and scripts/next-touch-integration/personal-entry.mjs in a disposable checkout with @electric-sql/pglite@0.6.3 available externally. It uses memory only, minimal synthetic tables and simulated auth.uid. It tests the actual draft and its reverse, not all upstream drafts or GoTrue. Browser component tests used stubbed services. The updated family and invites Python journeys still require the complete harness.

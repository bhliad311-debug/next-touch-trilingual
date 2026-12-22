/**
 * Private-beta activation configuration. Apply only after publish-private-beta.sql reports READY.
 * Wording is approved under the operator's delegated instruction, without claiming independent legal review.
 * Hosted receipt storage is proven by that transaction writing and reading the operator's own receipts.
 */
export const LEGAL_STATUS = { wordingApproved: true, operatorDetailsSet: true, receiptStorageProven: true, signupEnforcedByProvider: true, ownerVerified: true } as const;

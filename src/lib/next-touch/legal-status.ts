/**
 * Facts only the operator can change. Every value is false until it is true in reality, not when a screen looks finished.
 * A code constant on purpose: no URL, setting, storage value or environment flag can turn one on.
 *
 * Proven on 2026-12-22 (Stage 17A), each from evidence, not from a report alone:
 * - signupEnforcedByProvider: the sign-in provider reports sign-up disabled and anonymous users off, and it refused a
 *   password sign-up and an e-mail-link sign-up for an unknown address ("signup_disabled"). Google uses the same setting.
 * - ownerVerified: the database holds exactly one approved owner with a confirmed e-mail, and the operator confirmed
 *   that the owner sign-in opens the Owner center.
 * Still false on purpose: wordingApproved (no approval exists), operatorDetailsSet (full identifying details are an
 * open operator decision), receiptStorageProven (storage is installed, but no receipt can be saved and read back on the
 * connected backend until an approved document is published).
 */
export const LEGAL_STATUS = { wordingApproved: false, operatorDetailsSet: false, receiptStorageProven: false, signupEnforcedByProvider: true, ownerVerified: true } as const;

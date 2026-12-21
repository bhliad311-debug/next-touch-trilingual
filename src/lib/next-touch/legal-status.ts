/**
 * Facts only the operator can change. Every value is false until it is true in reality, not when a screen looks finished.
 * A code constant on purpose: no URL, setting, storage value or environment flag can turn one on.
 */
export const LEGAL_STATUS = { wordingApproved: false, operatorDetailsSet: false, receiptStorageProven: false, signupEnforcedByProvider: false, ownerVerified: false } as const;

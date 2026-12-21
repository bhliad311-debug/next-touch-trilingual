// Harness-only stand-in for src/lib/next-touch/legal-status.ts. The product file stays false.
// Closed by default here too; only a browser script that sets window.__harness.family.legalOpen opens it, in memory.
import { family } from '../adapters';
const open = () => family.legalOpen;
export const LEGAL_STATUS = { get wordingApproved() { return open(); }, get operatorDetailsSet() { return open(); }, get receiptStorageProven() { return open(); }, get signupEnforcedByProvider() { return open(); }, get ownerVerified() { return open(); } } as unknown as { wordingApproved: false; operatorDetailsSet: false; receiptStorageProven: false; signupEnforcedByProvider: false; ownerVerified: false };

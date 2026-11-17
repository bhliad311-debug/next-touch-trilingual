import { describe, expect, it } from 'vitest';
import { validateCredentials, authErrorKey } from '@/lib/next-touch/auth-validation';
describe('Account validation', () => {
 it('rejects passwords shorter than eight characters', () => { expect(validateCredentials('player@example.com','1234567')).toBe('weakPassword'); expect(validateCredentials('player@example.com','12345678')).toBeNull(); });
 it('requires matching signup confirmation', () => { expect(validateCredentials('player@example.com','12345678','87654321')).toBe('mismatch'); });
 it('requires an email address', () => { expect(validateCredentials('player','12345678')).toBe('invalidEmail'); });
 it('treats unconfirmed accounts as not signed in', () => { expect(authErrorKey('email_not_confirmed')).toBe('unconfirmed'); });
});
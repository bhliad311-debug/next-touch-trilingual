export function validateCredentials(email: string, password: string, confirmation?: string) {
 if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'invalidEmail' as const;
 if (password.length < 8) return 'weakPassword' as const;
 if (confirmation !== undefined && password !== confirmation) return 'mismatch' as const;
 return null;
}
export function authErrorKey(code?: string) {
 if (code === 'invalid_credentials') return 'invalidCredentials' as const;
 if (code === 'email_not_confirmed') return 'unconfirmed' as const;
 if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') return 'rateLimited' as const;
 if (code === 'weak_password') return 'weakPassword' as const;
 return 'authFailed' as const;
}
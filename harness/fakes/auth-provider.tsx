// Harness-only stand-in for the real auth provider: a synthetic account chosen by the browser script. No credentials exist.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { call, family, invites, sessionsSig, state, work, type AccountKey } from '../adapters';

type AuthState = { user: { id: string; email: string } | null; ready: boolean; recovery: boolean; signOut: () => Promise<void> };
const Ctx = createContext<AuthState | null>(null);
const userOf = (key: AccountKey | null) => (key ? { id: `synthetic-${key}`, email: `${key}@synthetic.invalid` } : null);
const ACCOUNT_STORE = 'next-touch-harness-account';
const remembered = sessionStorage.getItem(ACCOUNT_STORE);
if (remembered && ['player','coach','guardian','guardian2','owner','pending','pending2','blocked'].includes(remembered)) state.account = remembered as AccountKey;
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient(); const [user, setUser] = useState(userOf(state.account));
  useEffect(() => {
    // Same order as the real provider: leaving an account clears everything it loaded before the next one appears.
    (window as unknown as { __harness: unknown }).__harness = { state, invites, family, work, call, sessionsSig, signOut: () => { state.account = null; sessionStorage.removeItem(ACCOUNT_STORE); client.clear(); setUser(null); }, signIn: (key: AccountKey) => { state.account = key; sessionStorage.setItem(ACCOUNT_STORE, key); setUser(userOf(key)); } };
  }, [client]);
  return <Ctx.Provider value={{ user, ready: true, recovery: false, signOut: async () => { state.account = null; sessionStorage.removeItem(ACCOUNT_STORE); client.clear(); setUser(null); } }}>{children}</Ctx.Provider>;
}
export function useAuth() { const v = useContext(Ctx); if (!v) throw new Error('AuthProvider required'); return v; }

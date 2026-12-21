import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
type AuthState = { user: User | null; ready: boolean; recovery: boolean; signOut: () => Promise<void> };
const AuthContext = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
 const [user, setUser] = useState<User | null>(null);
 const [ready, setReady] = useState(false);
 const [recovery, setRecovery] = useState(false);
 const client = useQueryClient(); const router = useRouter();
 useEffect(() => {
  let active = true;
  let receivedEvent = false;
  const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
   if (!active) return;
   receivedEvent = true;
   setUser(session?.user ?? null); setReady(true);
   if (event === 'PASSWORD_RECOVERY') setRecovery(true);
   if (event === 'SIGNED_OUT') { setRecovery(false); client.clear(); }
   if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
    void router.invalidate();
    if (event !== 'SIGNED_OUT') void client.invalidateQueries();
   }
  });
  void supabase.auth.getUser().then(({ data }) => { if (active && !receivedEvent) { setUser(data.user); setReady(true); } }).catch(() => { if (active && !receivedEvent) { setUser(null); setReady(true); } });
  if (new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery') setRecovery(true);
  return () => { active = false; listener.subscription.unsubscribe(); };
 }, [client, router]);
 async function signOut() {
  const wait: Promise<unknown>[] = [];
  window.dispatchEvent(new CustomEvent('next-touch-before-sign-out', { detail: { wait } }));
  await Promise.all(wait);
  await client.cancelQueries(); client.clear();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  await router.navigate({ to: '/auth', replace: true });
 }
 return <AuthContext.Provider value={{ user, ready, recovery, signOut }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('AuthProvider required'); return value; }
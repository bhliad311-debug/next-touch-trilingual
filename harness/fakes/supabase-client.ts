// Harness-only: there is no backend. The account-state read answers from the synthetic account; preference reads return
// fixed synthetic values; every other call fails.
import { accountState, state } from '../adapters';
const reply = (table: string) => (table === 'account_access' ? (state.account ? { data: { state: accountState[state.account] }, error: null } : { data: null, error: { message: 'signed out' } }) : { data: { id: 'synthetic', locale: 'he', theme: 'light' }, error: null });
function chainFor(table: string) {
  const chain: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(reply(table)).then(ok) };
  for (const m of ['select', 'eq', 'update', 'single', 'maybeSingle', 'order', 'limit', 'abortSignal']) chain[m] = () => chain;
  return chain;
}
export const supabase = { from: (table: string) => chainFor(table), auth: new Proxy({}, { get: () => () => Promise.reject(new Error('harness: no auth backend')) }), rpc: () => Promise.reject(new Error('harness: no backend')) };

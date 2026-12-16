// Harness-only: there is no backend. Preference reads return fixed synthetic values; every other call fails.
const result = { data: { id: 'synthetic', locale: 'he', theme: 'light' }, error: null };
const chain: Record<string, unknown> = { then: (ok: (v: typeof result) => unknown) => Promise.resolve(result).then(ok) };
for (const m of ['select', 'eq', 'update', 'single', 'maybeSingle', 'order', 'limit']) chain[m] = () => chain;
export const supabase = { from: () => chain, auth: new Proxy({}, { get: () => () => Promise.reject(new Error('harness: no auth backend')) }), rpc: () => Promise.reject(new Error('harness: no backend')) };

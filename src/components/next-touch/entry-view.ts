export function entryView(path: string, ready: boolean, signedIn: boolean, state?: string) {
  const route = path.replace(/\/+$/, '') || '/';
  if (route === '/legal' || route === '/reset-password') return 'public';
  if (!ready) return 'loading';
  if (!signedIn) return route === '/auth' ? 'public' : 'preview';
  if (state === 'approved') return 'app';
  if (state === 'pending') return 'waiting';
  if (state === 'suspended' || state === 'rejected') return 'blocked';
  return 'loading';
}

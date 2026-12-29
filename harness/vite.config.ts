// TEST-ONLY config for the local browser harness. Never used by `vite build` of the app and never published.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const here = import.meta.dirname; const repo = path.resolve(here, '..'); const src = path.join(repo, 'src');
const swap: Record<string, string> = {
  ...(process.env.NT_FAKE_COURT==='1'?{[path.join(src,'lib/next-touch/court-history-ready.ts')]:path.join(here,'fakes/court-history-ready.ts')}:{}),
  [path.join(src, 'components/next-touch/auth-provider.tsx')]: path.join(here, 'fakes/auth-provider.tsx'),
  [path.join(src, 'integrations/supabase/client.ts')]: path.join(here, 'fakes/supabase-client.ts'),
  [path.join(src, 'routes/__root.tsx')]: path.join(here, 'root.tsx'),
  // The invitation backend is installed nowhere; only this harness pretends it is, to exercise the enabled screens on synthetic rows.
  [path.join(src, 'lib/next-touch/invite-readiness.ts')]: path.join(here, 'fakes/invite-readiness.ts'),
  // The assignment storage is installed nowhere either; the harness pretends, to exercise the assign → schedule → complete screens.
  [path.join(src, 'lib/next-touch/assignment-readiness.ts')]: path.join(here, 'fakes/assignment-readiness.ts'),
  // Same idea for the legal prerequisites: closed unless a harness script opens them in memory for a synthetic family flow.
  [path.join(src, 'lib/next-touch/legal-status.ts')]: path.join(here, 'fakes/legal-status.ts'),
};
const FN = /\/src\/lib\/next-touch\/([a-z-]+)\.functions\.ts$/;
/** Replaces the auth provider, the backend client, the root route and every server-function module with synthetic stand-ins. */
function synthetic(): Plugin {
  return {
    name: 'next-touch-harness', enforce: 'pre',
    async resolveId(source, importer, options) {
      if (source === '@tanstack/react-start') return path.join(here, 'fakes/react-start.ts');
      if (!importer || source.startsWith('\0')) return null;
      const r = await this.resolve(source, importer, { ...options, skipSelf: true }); if (!r) return null; const id = r.id.split('?')[0] as string;
      if (importer.startsWith(here) && id === path.join(src, 'components/next-touch/auth-provider.tsx') && importer.endsWith('fakes/auth-provider.tsx')) return null;
      if (swap[id]) return swap[id];
      const m = FN.exec(id); return m ? `\0harness-fn:${id}` : null;
    },
    load(id) {
      if (!id.startsWith('\0harness-fn:')) return null;
      const names = [...readFileSync(id.slice('\0harness-fn:'.length), 'utf8').matchAll(/export const (\w+)\s*=\s*createServerFn/g)].map(m => m[1]);
      return `import { call } from ${JSON.stringify(path.join(here, 'adapters.ts'))};\n${names.map(n => `export const ${n} = input => call(${JSON.stringify(n)}, input);`).join('\n')}\n`;
    },
  };
}
export default defineConfig({
  root: here, publicDir: path.join(repo, 'public'), cacheDir: '/tmp/next-touch-harness-cache',
  plugins: [synthetic(), react(), tailwindcss()],
  resolve: { alias: { '@': src }, dedupe: ['react', 'react-dom', '@tanstack/react-router', '@tanstack/react-query'] },
  server: { port: 8099, strictPort: true, host: '127.0.0.1', fs: { allow: [repo] } },
});

/** Build a SINGLE offline HTML from the same shared match UI, without importing auth or server functions. */
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
const here = import.meta.dirname;
function single(): Plugin { return { name:'offline-single-html', enforce:'post', generateBundle(_o, bundle) {
  const html = Object.values(bundle).find(b => b.type === 'asset' && b.fileName.endsWith('.html')); if (!html || html.type !== 'asset') throw new Error('No rehearsal HTML');
  const js = Object.values(bundle).filter(b => b.type === 'chunk').map(b => b.type === 'chunk' ? b.code : '').join('\n');
  const css = Object.values(bundle).filter(b => b.type === 'asset' && b.fileName.endsWith('.css')).map(b => b.type === 'asset' ? String(b.source) : '').join('\n');
  let doc = String(html.source).replace(/<script\b[^>]*src=[^>]*><\/script>/g, '').replace(/<link\b[^>]*(?:stylesheet|modulepreload)[^>]*>/g, '');
  doc = doc.replace('</head>', `<style>${css}</style></head>`).replace('</body>', `<script>${js.replace(/<\/script/gi, '<\\/script')}</script></body>`);
  for (const k of Object.keys(bundle)) delete bundle[k]; bundle['NEXT-TOUCH-Match-Demo.html'] = { type:'asset', fileName:'NEXT-TOUCH-Match-Demo.html', name:'NEXT-TOUCH-Match-Demo.html', source:doc, names:[], originalFileName:null, originalFileNames:[], needsCodeReference:false };
} }; }
export default defineConfig({ root:here, publicDir:false, cacheDir:'/tmp/nt-match-offline-cache', plugins:[react(), tailwindcss(), single()], resolve:{alias:{'@':path.resolve(here,'../src')}}, build:{outDir:'/tmp/nt-match-offline', emptyOutDir:true, modulePreload:false, rollupOptions:{input:path.join(here,'rehearsal.html'), output:{inlineDynamicImports:true}}} });

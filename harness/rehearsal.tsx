/** Standalone, synthetic-only rehearsal. This imports the SAME match interface as the app, with no auth or server module. */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MatchDemo } from '../src/components/next-touch/match-demo-view';
import { Button } from '../src/components/ui/button';
import type { Locale } from '../src/lib/next-touch/locales';
import '../src/styles.css';
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
function Rehearsal() {
  const [locale, language] = useState<Locale>('he'); const [dark, theme] = useState(false);
  useEffect(() => { document.documentElement.lang = locale; document.documentElement.dir = locale === 'he' ? 'rtl' : 'ltr'; document.documentElement.classList.toggle('dark', dark); }, [locale, dark]);
  return <QueryClientProvider client={client}><main style={{ maxWidth: 780, margin: 'auto', padding: '16px 16px max(16px, env(safe-area-inset-bottom))' }}><header style={{ display:'flex', gap:8, alignItems:'center', justifyContent:'space-between' }}><b className="wordmark" dir="ltr">NEXT TOUCH.</b><select aria-label="Language" value={locale} onChange={e => language(e.target.value as Locale)} style={{ minHeight:44, background:'var(--background)', color:'var(--foreground)' }}><option value="he">עברית</option><option value="en">English</option><option value="ru">Русский</option></select><Button variant="outline" onClick={() => theme(!dark)} aria-label="Theme">◐</Button></header><MatchDemo locale={locale}/></main></QueryClientProvider>;
}
createRoot(document.getElementById('root')!).render(<Rehearsal/>);

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { preferenceQueue } from '@/lib/next-touch/preference-queue';
import { defaultLocale, isLocale, localeDirection, messages, type Locale, type TranslationKey } from '@/lib/next-touch/locales';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './auth-provider';

type Preferences = { locale: Locale; setLocale: (locale: Locale) => void; theme: 'light' | 'dark'; setTheme: (theme: 'light' | 'dark') => void; preferenceState: 'saved' | 'saving' | 'saveFailed'; t: (key: TranslationKey) => string };
const LocaleContext = createContext<Preferences | null>(null);
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const accountId = useRef(user?.id);
  accountId.current = user?.id;
  const revision = useRef(0);
  const enqueue = useRef(preferenceQueue());
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const [preferenceState, setPreferenceState] = useState<'saved' | 'saving' | 'saveFailed'>('saved');
  const [locale, updateLocale] = useState<Locale>(defaultLocale);
  const [theme, updateTheme] = useState<'light' | 'dark'>('dark');
  useEffect(() => {
    let active = true;
    const readRevision = revision.current;
    if (user) {
      setPreferenceState('saving');
      void supabase.from('profiles').select('locale,theme').eq('id',user.id).single().then(({data,error}) => {
        if (!active || revision.current !== readRevision) return;
        if (error || !data) { setPreferenceState('saveFailed'); return; }
        if (isLocale(data.locale)) updateLocale(data.locale);
        if (data.theme === 'light' || data.theme === 'dark') updateTheme(data.theme);
        setPreferenceState('saved');
      });
    } else {
      try { const saved = localStorage.getItem('next-touch-public-locale'); if(isLocale(saved)) updateLocale(saved); const appearance=localStorage.getItem('next-touch-public-theme'); if(appearance==='light'||appearance==='dark') updateTheme(appearance); } catch { /* Anonymous fallback only. */ }
    }
    return () => { active = false; };
  }, [user?.id]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = localeDirection(locale);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [locale, theme]);
  const setLocale = (next: Locale) => {
    revision.current += 1;
    updateLocale(next);
    if (user) { savePreference({ locale: next }); return; }
    try { localStorage.setItem('next-touch-public-locale', next); } catch { /* Keep the selected language for this visit. */ }
  };
  const setTheme = (next: 'light' | 'dark') => {
    revision.current += 1;
    updateTheme(next);
    if (user) { savePreference({ theme: next }); return; }
    try { localStorage.setItem('next-touch-public-theme', next); } catch { /* Keep the selected appearance for this visit. */ }
  };
  function savePreference(value: { locale?: Locale; theme?: 'light' | 'dark' }) {
    if (!user) return;
    const id = user.id;
    const writeRevision = revision.current;
    setPreferenceState('saving');
    pending.current = enqueue.current(async () => {
      if (accountId.current !== id) return;
      const { error } = await supabase.from('profiles').update(value).eq('id',id).select('id').single();
      if (accountId.current === id && revision.current === writeRevision) setPreferenceState(error ? 'saveFailed' : 'saved');
    }).catch(() => {
      if (accountId.current === id && revision.current === writeRevision) setPreferenceState('saveFailed');
    });
  }
  useEffect(() => {
    const wait = (event: Event) => {
      (event as CustomEvent<{ wait: Promise<unknown>[] }>).detail.wait.push(pending.current);
    };
    window.addEventListener('next-touch-before-sign-out', wait);
    return () => window.removeEventListener('next-touch-before-sign-out', wait);
  }, []);
  return <LocaleContext.Provider value={{ locale, setLocale, theme, setTheme, preferenceState, t: key => messages[locale][key] }}>{children}</LocaleContext.Provider>;
}
export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error('LocaleProvider is required');
  return value;
}
/** For the not-found and error views, which can render outside the provider: follows the language already applied to the page. */
export function usePageLocale(): Locale {
  const inside = useContext(LocaleContext)?.locale;
  const [fromPage, setFromPage] = useState<Locale>(defaultLocale);
  useEffect(() => { const lang = document.documentElement.lang; if (isLocale(lang)) setFromPage(lang); }, []);
  return inside ?? fromPage;
}

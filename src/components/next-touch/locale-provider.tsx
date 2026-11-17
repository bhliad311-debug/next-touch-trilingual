import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { defaultLocale, isLocale, localeDirection, messages, type Locale, type TranslationKey } from '@/lib/next-touch/locales';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './auth-provider';

type Preferences = { locale: Locale; setLocale: (locale: Locale) => void; theme: 'light' | 'dark'; setTheme: (theme: 'light' | 'dark') => void; preferenceState: 'saved' | 'saving' | 'saveFailed'; t: (key: TranslationKey) => string };
const LocaleContext = createContext<Preferences | null>(null);
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [preferenceState, setPreferenceState] = useState<'saved' | 'saving' | 'saveFailed'>('saved');
  const [locale, updateLocale] = useState<Locale>(defaultLocale);
  const [theme, updateTheme] = useState<'light' | 'dark'>('dark');
  useEffect(() => {
    let active = true;
    if (user) {
      setPreferenceState('saving');
      void supabase.from('profiles').select('locale,theme').eq('id',user.id).single().then(({data,error}) => {
        if (!active) return;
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
    try {
      const saved = localStorage.getItem('next-touch-public-locale');
      if (isLocale(saved)) updateLocale(saved);
      const appearance = localStorage.getItem('next-touch-public-theme');
      if (appearance === 'light' || appearance === 'dark') updateTheme(appearance);
    } catch { /* Browser storage may be disabled; in-memory preferences remain usable. */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = localeDirection(locale);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [locale, theme]);
  const setLocale = (next: Locale) => {
    updateLocale(next);
    if (user) { savePreference({ locale: next }); return; }
    try { localStorage.setItem('next-touch-public-locale', next); } catch { /* Keep the selected language for this visit. */ }
  };
  const setTheme = (next: 'light' | 'dark') => {
    updateTheme(next);
    if (user) { savePreference({ theme: next }); return; }
    try { localStorage.setItem('next-touch-public-theme', next); } catch { /* Keep the selected appearance for this visit. */ }
  };
  function savePreference(value: { locale?: Locale; theme?: 'light' | 'dark' }) {
    if (!user) return;
    setPreferenceState('saving');
    void supabase.from('profiles').update(value).eq('id',user.id).select('id').single().then(({error}) => setPreferenceState(error ? 'saveFailed' : 'saved'));
  }
  return <LocaleContext.Provider value={{ locale, setLocale, theme, setTheme, preferenceState, t: key => messages[locale][key] }}>{children}</LocaleContext.Provider>;
}
export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error('LocaleProvider is required');
  return value;
}
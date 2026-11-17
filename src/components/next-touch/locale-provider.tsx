import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { defaultLocale, isLocale, localeDirection, messages, type Locale, type TranslationKey } from '@/lib/next-touch/locales';

type Preferences = { locale: Locale; setLocale: (locale: Locale) => void; theme: 'light' | 'dark'; setTheme: (theme: 'light' | 'dark') => void; t: (key: TranslationKey) => string };
const LocaleContext = createContext<Preferences | null>(null);
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, updateLocale] = useState<Locale>(defaultLocale);
  const [theme, updateTheme] = useState<'light' | 'dark'>('dark');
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
    try { localStorage.setItem('next-touch-public-locale', next); } catch { /* Keep the selected language for this visit. */ }
  };
  const setTheme = (next: 'light' | 'dark') => {
    updateTheme(next);
    try { localStorage.setItem('next-touch-public-theme', next); } catch { /* Keep the selected appearance for this visit. */ }
  };
  return <LocaleContext.Provider value={{ locale, setLocale, theme, setTheme, t: key => messages[locale][key] }}>{children}</LocaleContext.Provider>;
}
export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error('LocaleProvider is required');
  return value;
}
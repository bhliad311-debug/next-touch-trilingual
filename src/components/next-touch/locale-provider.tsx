import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { preferenceQueue } from '@/lib/next-touch/preference-queue';
import { defaultLocale, isLocale, localeDirection, messages, type Locale, type TranslationKey } from '@/lib/next-touch/locales';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './auth-provider';
import { DEFAULT_PALETTE, DEFAULT_PREFS, modeOf, paletteOf, paletteVars, parsePrefs, prefsKey, resolveDark, type DevicePrefs, type Mode, type PaletteId } from '@/lib/next-touch/appearance';

type Form = 'neutral' | 'male' | 'female';
const forms: Partial<Record<TranslationKey, [string, string, string]>> = {
  tbIntro: ['בחירת תפקיד וסבב תציג את המסלול במגרש.', 'בחר תפקיד וסבב כדי לראות לאן לנוע.', 'בחרי תפקיד וסבב כדי לראות לאן לנוע.'],
  tbPlayer: ['תפקיד במגרש','שחקן','שחקנית'],
  todayRoleTrainee: ['בסגל','שחקן','שחקנית'],
  introTitle: ['כיף שהגעת ל־NEXT TOUCH','ברוך הבא ל־NEXT TOUCH','ברוכה הבאה ל־NEXT TOUCH'],
  tbServes: ['ההגשה שלך מאחורי קו הסיום.', 'אתה מגיש מאחורי קו הסיום.', 'את מגישה מאחורי קו הסיום.'],
  authFailed: ['הפעולה נכשלה. כדאי לבדוק את החיבור ולנסות שוב.', 'בדוק את החיבור ונסה שוב.', 'בדקי את החיבור ונסי שוב.'],
  saveFailed: ['השמירה נכשלה. אפשר לנסות שוב.', 'השמירה נכשלה. נסה שוב.', 'השמירה נכשלה. נסי שוב.'],
  todayGuestTitle: ['אחרי הכניסה יופיע כאן היום שלך','התחבר כדי לראות את היום שלך','התחברי כדי לראות את היום שלך'],
  tourAdultGoal: ['המטרה האישית גלויה רק לך.', 'רק אתה רואה את המטרה האישית שלך.', 'רק את רואה את המטרה האישית שלך.'],
  tourFocus: ['כאן מופיע הדגש מצוות האימון. מכאן אפשר לעבור להתקדמות שלי.', 'כאן תראה את הדגש מצוות האימון.', 'כאן תראי את הדגש מצוות האימון.'],
  confirmEmail: ['יש לאשר את כתובת המייל לפני הכניסה. לאחר מכן יופיע כאן המזהה שלך.', 'אשר את כתובת המייל לפני הכניסה. לאחר מכן יופיע כאן המזהה שלך.', 'אשרי את כתובת המייל לפני הכניסה. לאחר מכן יופיע כאן המזהה שלך.'],
  recoveryRequired: ['לאיפוס הסיסמה יש לפתוח את הקישור במייל.', 'פתח את הקישור במייל לאיפוס הסיסמה.', 'פתחי את הקישור במייל לאיפוס הסיסמה.'],
  rateLimited: ['יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.', 'נסה שוב בעוד כמה דקות.', 'נסי שוב בעוד כמה דקות.'],
};
type Preferences = { form?: Form; setForm?: (value: Form) => void; locale: Locale; setLocale: (locale: Locale) => void; theme: 'light' | 'dark'; setTheme: (theme: 'light' | 'dark') => void; preferenceState: 'saved' | 'saving' | 'saveFailed'; mode: Mode; setMode: (mode: Mode) => void; dark: boolean; palette: PaletteId; setPalette: (palette: PaletteId) => void; t: (key: TranslationKey) => string };
const LocaleContext = createContext<Preferences | null>(null);
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [choice, choose] = useState<{ id: string | undefined; form: Form } | null>(null);
  useEffect(() => { choose(null); }, [user?.id]);
  const form = choice && choice.id === user?.id ? choice.form : 'neutral';
  const accountId = useRef(user?.id);
  accountId.current = user?.id;
  const revision = useRef(0);
  const enqueue = useRef(preferenceQueue());
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const [preferenceState, setPreferenceState] = useState<'saved' | 'saving' | 'saveFailed'>('saved');
  const [locale, updateLocale] = useState<Locale>(defaultLocale);
  const [theme, updateTheme] = useState<'light' | 'dark'>('dark');
  // "Follow the device" and the palette are kept on this device, one entry per account, and re-read whenever the account changes.
  const [device, setDevice] = useState<DevicePrefs>(DEFAULT_PREFS);
  const [deviceDark, setDeviceDark] = useState(false);
  useEffect(() => { let raw: string | null = null; try { raw = localStorage.getItem(prefsKey(user?.id)); } catch { /* Defaults for this visit. */ } setDevice(parsePrefs(raw)); }, [user?.id]);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)'); const read = () => setDeviceDark(media.matches);
    read(); media.addEventListener('change', read); return () => media.removeEventListener('change', read);
  }, []);
  const storeDevice = (next: DevicePrefs) => { setDevice(next); try { localStorage.setItem(prefsKey(user?.id), JSON.stringify(next)); } catch { /* Kept for this visit only. */ } };
  const dark = resolveDark(device.system, theme, deviceDark);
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
    document.documentElement.classList.toggle('dark', dark);
  }, [locale, dark]);
  useEffect(() => {
    const root = document.documentElement; const vars = paletteVars(paletteOf(device.palette), dark);
    // The default palette is the stylesheet itself; any other palette sets the same tokens on the root element.
    for (const [name, value] of Object.entries(vars)) { if (device.palette === DEFAULT_PALETTE) root.style.removeProperty(name); else root.style.setProperty(name, value); }
    root.dataset['palette'] = device.palette;
  }, [device.palette, dark]);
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
  const setMode = (next: Mode) => { if (next === 'system') { storeDevice({ ...device, system: true }); return; } storeDevice({ ...device, system: false }); setTheme(next); };
  const setPalette = (palette: PaletteId) => storeDevice({ ...device, palette });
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
  return <LocaleContext.Provider value={{ locale, setLocale, theme, setTheme, preferenceState, mode: modeOf(device.system, theme), setMode, dark, palette: device.palette, setPalette, form, setForm: value => choose({ id: user?.id, form: value }), t: key => (locale === 'he' ? forms[key]?.[form === 'female' ? 2 : form === 'male' ? 1 : 0] : undefined) ?? messages[locale][key] }}>{children}</LocaleContext.Provider>;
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

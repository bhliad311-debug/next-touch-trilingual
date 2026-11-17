import { createFileRoute } from '@tanstack/react-router';
import { Moon, Sun, UserRound } from 'lucide-react';
import { PageHeading, LanguageSelector } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/more')({ head: () => pageHead('הגדרות', 'בחירת שפה, תצוגה ומצב החשבון ב־NEXT TOUCH.'), component: More });
function More() {
  const { t, theme, setTheme } = useLocale();
  return <><PageHeading title="settings" /><div className="settings-list"><section className="setting-row"><div><h2>{t('language')}</h2><p>{t('languageHint')}</p></div><LanguageSelector /></section><section className="setting-row"><div><h2>{t('appearance')}</h2><p>{t('appearanceHint')}</p></div><div className="theme-controls"><Button variant={theme === 'light' ? 'default' : 'outline'} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun />{t('light')}</Button><Button variant={theme === 'dark' ? 'default' : 'outline'} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon />{t('dark')}</Button></div></section><section className="setting-row"><div><h2>{t('accountStatus')}</h2><p>{t('signedOut')}</p></div><UserRound className="text-muted-foreground" /></section><p className="notice">{t('preferencesNote')}</p><section className="setting-row"><div><h2 dir="ltr">{t('about')}</h2><p>{t('aboutHint')}</p></div></section></div></>;
}
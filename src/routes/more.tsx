import { createFileRoute } from '@tanstack/react-router';
import { Moon, Sun, UserRound } from 'lucide-react';
import { PageHeading, LanguageSelector } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/next-touch/metadata';
import { Link } from '@tanstack/react-router';
import { useAuth } from '@/components/next-touch/auth-provider';
import { NotificationCenter, OrganizationSettings } from '@/components/next-touch/notification-center';
import { OwnerEntry } from '@/components/next-touch/owner-center';
export const Route = createFileRoute('/more')({ head: () => pageHead('הגדרות', 'בחירת שפה, תצוגה ומצב החשבון ב־NEXT TOUCH.'), component: More });
function More() {
  const { t, theme, setTheme, preferenceState } = useLocale();
  const { user } = useAuth();
  return <><PageHeading title="settings" /><div className="settings-list"><NotificationCenter /><section className="setting-row"><div><h2>{t('language')}</h2><p>{t('languageHint')}</p></div><LanguageSelector /></section><section className="setting-row"><div><h2>{t('appearance')}</h2><p>{t('appearanceHint')}</p></div><div className="theme-controls"><Button variant={theme === 'light' ? 'default' : 'outline'} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun />{t('light')}</Button><Button variant={theme === 'dark' ? 'default' : 'outline'} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon />{t('dark')}</Button></div></section><section className="setting-row"><div><h2>{t('accountStatus')}</h2><p>{user ? t('account') : t('signedOut')}</p></div><Button asChild variant="outline"><Link to="/auth"><UserRound />{t(user ? 'account' : 'signIn')}</Link></Button></section><p className="notice">{t(user ? 'privatePreferences' : 'preferencesNote')}{user && <span role="status"> · {t(preferenceState)}</span>}</p><section className="setting-row"><div><h2>{t('learn')}</h2><p>{t('learnHint')}</p></div><Button asChild variant="outline"><Link to="/training" search={{ mode: 'learn' }}>{t('openLearn')}</Link></Button></section><section className="setting-row"><div><h2>{t('habits')}</h2><p>{t('habitsPrivate')}</p></div><Button asChild variant="outline"><Link to="/habits">{t('habitsOpen')}</Link></Button></section><section className="setting-row"><div><h2>{t('clips')}</h2><p>{t('clipsHint')}</p></div><Button asChild variant="outline"><Link to="/clips">{t('clipsOpen')}</Link></Button></section>{user && <OwnerEntry />}{user && <OrganizationSettings />}<section className="setting-row"><div><h2 dir="ltr">{t('about')}</h2><p>{t('aboutHint')}</p></div></section></div></>;
}
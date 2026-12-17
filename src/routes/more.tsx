import { createFileRoute } from '@tanstack/react-router';
import { UserRound } from 'lucide-react';
import { PageHeading, LanguageSelector } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/next-touch/metadata';
import { Link } from '@tanstack/react-router';
import { useAuth } from '@/components/next-touch/auth-provider';
import { NotificationCenter, OrganizationSettings } from '@/components/next-touch/notification-center';
import { OwnerEntry } from '@/components/next-touch/owner-center';
import { AppearanceSettings } from '@/components/next-touch/appearance-settings';
import { InstallHelp } from '@/components/next-touch/legal-view';
export const Route = createFileRoute('/more')({ head: () => pageHead('הגדרות', 'בחירת שפה, תצוגה ומצב החשבון ב־NEXT TOUCH.'), component: More });
function More() {
  const { t, preferenceState, form, setForm, locale } = useLocale();
  const { user } = useAuth();
  return <><PageHeading title="settings" /><div className="settings-list"><NotificationCenter /><section className="setting-row"><div><h2>{t('language')}</h2><p>{t('languageHint')}</p></div><LanguageSelector /></section>{locale === 'he' && setForm && <section className="setting-row"><div><h2>לשון פנייה</h2><p>להפעלה הנוכחית בלבד, עד לרענון או להחלפת חשבון</p></div><div className="flex flex-wrap gap-1">{(['neutral','male','female'] as const).map((v,i) => <Button key={v} variant={form===v?'default':'outline'} aria-pressed={v===form} onClick={()=>setForm(v)}>{['ניטרלית','זכר','נקבה'][i]}</Button>)}</div></section>}<AppearanceSettings /><InstallHelp /><section className="setting-row"><div><h2>{t('accountStatus')}</h2><p>{user ? t('account') : t('signedOut')}</p></div><Button asChild variant="outline"><Link to="/auth"><UserRound />{t(user ? 'account' : 'signIn')}</Link></Button></section><p className="notice">{t(user ? 'privatePreferences' : 'preferencesNote')}{user && <span role="status"> · {t(preferenceState)}</span>}</p><section className="setting-row"><div><h2>{t('learn')}</h2><p>{t('learnHint')}</p></div><Button asChild variant="outline"><Link to="/training" search={{ mode: 'learn' }}>{t('openLearn')}</Link></Button></section><section className="setting-row"><div><h2>{t('habits')}</h2><p>{t('habitsPrivate')}</p></div><Button asChild variant="outline"><Link to="/habits">{t('habitsOpen')}</Link></Button></section><section className="setting-row"><div><h2>{t('clips')}</h2><p>{t('clipsHint')}</p></div><Button asChild variant="outline"><Link to="/clips">{t('clipsOpen')}</Link></Button></section>{user && <OwnerEntry />}{user && <OrganizationSettings />}<section className="setting-row"><div><h2>{t('legalTitle')}</h2><p>{t('legalHint')}</p></div><Button asChild variant="outline"><Link to="/legal">{t('legalOpen')}</Link></Button></section><section className="setting-row"><div><h2 dir="ltr">{t('about')}</h2><p>{t('aboutHint')}</p></div></section></div></>;
}
import { createFileRoute } from '@tanstack/react-router';
import { Users } from 'lucide-react';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
import { useAuth } from '@/components/next-touch/auth-provider';
import { TeamWorkspace } from '@/components/next-touch/team-workspace';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
export const Route = createFileRoute('/team')({ validateSearch: (search: Record<string, unknown>) => (search['tab'] === 'calendar' ? { tab: 'calendar' as const } : {}) as { tab?: 'calendar' }, head: () => pageHead('קבוצה', 'לוח אימונים, נוכחות ועדכונים לקבוצה שלך ב־NEXT TOUCH.'), component: Team });
function Team() { const { t } = useLocale(); const {user,ready}=useAuth(); const {tab}=Route.useSearch(); return <><PageHeading title="team" />{!ready?<p>{t('loading')}</p>:user?<TeamWorkspace initialTab={tab}/>:<section className="quiet-panel"><span className="tile-icon"><Users /></span><h2>{t('teamEmpty')}</h2><p>{t('teamHint')}</p><Button asChild><Link to="/auth">{t('signInTeam')}</Link></Button></section>}</>; }
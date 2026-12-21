import { createFileRoute } from '@tanstack/react-router';
import { Users } from 'lucide-react';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
import { useAuth } from '@/components/next-touch/auth-provider';
import { TeamWorkspace } from '@/components/next-touch/team-workspace';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { teamSearch, type TeamSearch } from '@/lib/next-touch/calendar-model';
export const Route = createFileRoute('/team')({ validateSearch: (search: Record<string, unknown>): TeamSearch & { film?: string } => ({ ...teamSearch(search), ...(search['film'] === 'schedule' ? { film: 'schedule' } : {}) }), head: () => pageHead('קבוצה', 'לוח אימונים, נוכחות ועדכונים לקבוצה שלך ב־NEXT TOUCH.'), component: Team });
function Team() { const { t } = useLocale(); const {user,ready}=useAuth(); const search=Route.useSearch(); const navigate=Route.useNavigate();
  // Team, tab, calendar view, date and open event live in the URL: links from Today and the guide open the exact event, and Back restores it.
  const go=(patch:{[K in keyof TeamSearch]?:TeamSearch[K]|undefined},push?:boolean)=>{void navigate({to:'.',search:prev=>{const out:Record<string,unknown>={...prev};for(const [k,v] of Object.entries(patch)){if(v===undefined)delete out[k];else out[k]=v;}return teamSearch(out);},replace:!push,resetScroll:false});}; return <><PageHeading title="team" />{!ready?<p>{t('loading')}</p>:user?<TeamWorkspace search={search} onSearch={go}/>:<section className="quiet-panel"><span className="tile-icon"><Users /></span><h2>{t('teamEmpty')}</h2><p>{t('teamHint')}</p><Button asChild><Link to="/auth">{t('signInTeam')}</Link></Button></section>}</>; }
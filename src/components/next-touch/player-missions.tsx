import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {getToday} from '@/lib/next-touch/today.functions';
import {useLocale} from './locale-provider';
import {WeeklyMission} from './weekly-mission';

/** Mount only after the server confirms that the profile is the signed-in athlete's. */
export function PlayerMissions({athlete,user}:{athlete:string;user:string}) {
 const {locale}=useLocale();
 const load=useServerFn(getToday);
 const context=`trainee:${athlete}`;
 const q=useQuery({queryKey:['today',user,context,locale],queryFn:()=>load({data:{context,locale}}),retry:false,refetchOnMount:'always',refetchInterval:30000});
 const message={he:'לא ניתן להציג את המשימות כרגע. אפשר לנסות שוב ממסך היום.',en:'Missions are unavailable right now. Try again from Today.',ru:'Задания сейчас недоступны. Попробуйте ещё раз на экране «Сегодня».'}[locale];
 if(q.isPending)return null;
 if(q.isError||!q.data||q.data.denied||q.data.state!=='approved'||q.data.selectedKey!==context)return <p className="text-sm text-muted-foreground">{message}</p>;
 const selected=q.data.contexts.find(c=>c.key===context&&c.kind==='trainee'&&c.athleteId===athlete);
 if(!selected?.teamId)return <p className="text-sm text-muted-foreground">{message}</p>;
 return <WeeklyMission key={`${user}:${selected.teamId}:${athlete}`} user={user} team={selected.teamId} athlete={athlete}/>;
}

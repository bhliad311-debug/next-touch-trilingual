import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
const fixture=vi.hoisted(()=>({query:{isPending:false,isError:false,data:null as unknown}}));
vi.mock('@tanstack/react-query',()=>({useQuery:()=>fixture.query}));
vi.mock('@tanstack/react-start',()=>({useServerFn:()=>vi.fn()}));
vi.mock('@/lib/next-touch/today.functions',()=>({getToday:vi.fn()}));
vi.mock('@/components/next-touch/locale-provider',()=>({useLocale:()=>({locale:'he'})}));
vi.mock('@/components/next-touch/weekly-mission',()=>({WeeklyMission:({team,athlete}:{team:string;athlete:string})=><div data-testid="mission">{team}/{athlete}</div>}));
import {PlayerMissions} from '@/components/next-touch/player-missions';
afterEach(cleanup);
const context='trainee:athlete-one';
it('only mounts missions for the exact authorized player and team',()=>{
 fixture.query.data={state:'approved',denied:false,selectedKey:context,contexts:[{key:context,kind:'trainee',athleteId:'athlete-one',teamId:'team-one'}]};
 render(<PlayerMissions athlete="athlete-one" user="u"/>);
 expect(screen.getByTestId('mission').textContent).toBe('team-one/athlete-one');
});
it.each([
 {state:'approved',denied:true,selectedKey:context,contexts:[]},
 {state:'suspended',denied:false,selectedKey:context,contexts:[]},
 {state:'approved',denied:false,selectedKey:'trainee:other',contexts:[{key:context,kind:'trainee',athleteId:'athlete-one',teamId:'team-one'}]},
 {state:'approved',denied:false,selectedKey:context,contexts:[{key:context,kind:'guardian',athleteId:'athlete-one',teamId:'team-one'}]},
 {state:'approved',denied:false,selectedKey:context,contexts:[{key:context,kind:'trainee',athleteId:'other',teamId:'team-one'}]},
])('does not substitute an unauthorized or mismatched context',data=>{
 fixture.query.data=data;
 render(<PlayerMissions athlete="athlete-one" user="u"/>);
 expect(screen.queryByTestId('mission')).toBeNull();
});

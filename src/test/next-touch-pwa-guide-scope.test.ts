import {describe,it,expect} from 'vitest';
import {canRegisterPwa,isStandalone} from '@/lib/next-touch/pwa-model';
import {guideScope,guideFor} from '@/lib/next-touch/guide-model';
import type {TodayResult,TodayContext} from '@/lib/next-touch/today-model';
const a:TodayContext={key:'staff:1',kind:'staff',teamId:'1',athleteId:null,label:'One',teamName:'One'};
const b:TodayContext={key:'guardian:2',kind:'guardian',teamId:'2',athleteId:'2',label:'Two',teamName:'Two'};
const data=(requested:string|null=null,selectedKey:string|null=a.key,denied=false):TodayResult=>({requested,selectedKey,state:'approved',owner:false,contexts:[a,b],denied,detail:null});
describe('guide context',()=>{
 it('opens only the explicitly confirmed role and child',()=>{const s=guideScope(true,data(b.key,b.key),b.key);expect(s.context).toEqual(b);expect(s.access.kinds).toEqual(['guardian']);expect(guideFor(s.access,'he').flatMap(x=>x.items).some(x=>x.id==='games')).toBe(false);});
 it('never selects another team when requested one is unavailable or stale',()=>{expect(guideScope(true,data(b.key,null,true),b.key)).toMatchObject({context:null,denied:true,access:{kinds:[]}});expect(guideScope(true,data(a.key,a.key),b.key)).toMatchObject({context:null,denied:true,access:{kinds:[]}});});
 it('all roles never silently picks one of several teams',()=>{expect(guideScope(true,data())).toMatchObject({context:null,denied:false,access:{kinds:['staff','guardian']}});});
 it('single context links directly and unknown access remains closed',()=>{expect(guideScope(true,{...data(),contexts:[a]}).context).toEqual(a);expect(guideScope(true,null,a.key).access.kinds).toEqual([]);expect(guideScope(false,data(),a.key).context).toBeNull();});
});
describe('PWA platform checks',()=>{
 it('registers only in secure top-level production with support',()=>{expect(canRegisterPwa(true,true,true,true)).toBe(true);for(let i=0;i<4;i++){const args:[boolean,boolean,boolean,boolean]=[true,true,true,true];args[i]=false;expect(canRegisterPwa(...args)).toBe(false);}});
 it('recognizes iOS home-screen as well as display-mode',()=>{expect(isStandalone(false,true)).toBe(true);expect(isStandalone(true,undefined)).toBe(true);expect(isStandalone(false,false)).toBe(false);});
});

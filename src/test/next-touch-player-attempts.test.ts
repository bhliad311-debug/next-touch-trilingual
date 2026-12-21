import { expect, it } from 'vitest';
import { addAttempt, attemptSchema, court, personalTotals, outcomes, skills, summarize, type Attempt } from '@/lib/next-touch/player-attempts';
const a: Attempt = { id:'1', teamId:'home', matchId:'m', setId:'first', athleteId:'7', side:0, area:4, result:'kill', skill:'attack' };
const sample = [a, {...a, id:'2'}, {...a,id:'3',area:2,result:'defended'}, {...a,id:'4',area:'unknown',result:'error'}] as const;
it('keeps kills, errors, continuations and efficiency distinct', () => {
  const s=summarize(sample,a);
  expect(s.primary).toEqual({result:'kill',value:2,percent:50});
  expect(s.breakdown.map(b=>b.percent)).toEqual([50,25,25]);
  expect(s.efficiency).toBe(25);
  expect(s.zones.map(z=>z.n)).toEqual([2,0,1,0,0,0,1]);
  expect(s.zones[0]?.primary.percent).toBe(100);
  expect(s.zones[2]?.primary.percent).toBe(0);
  expect(s.zones[1]?.primary.percent).toBeNull();
  expect(s.zones[6]?.efficiency).toBe(-100);
  expect(court).toEqual([4,3,2,5,6,1]);
});
it('separates teams, sets, matches and stable athlete IDs', () => {
  const log=[a,{...a,matchId:'other'},{...a,athleteId:'9'},{...a,side:1 as const},{...a,setId:'second'}];
  expect(summarize(log,a).n).toBe(1);
  expect(summarize(log,{...a,setId:undefined}).n).toBe(2);
  expect(summarize(log,{...a,setId:undefined,athleteId:undefined}).n).toBe(3);
});
it('replay does not multiply samples, empty is not zero', () => {
  const once=addAttempt([],a);
  expect(addAttempt(once,a)).toBe(once);
  expect(summarize([],a).primary.percent).toBeNull();
  expect(summarize([],a).efficiency).toBeNull();
});
it('rejects incompatible results and attack coordinates on serves', () => {
  for (const bad of [{area:0},{area:7},{result:'ace'},{area:'service'},{skill:'serve',result:'ace'},{side:2}])
    expect(attemptSchema.safeParse({...a,...bad}).success).toBe(false);
});
it.each(skills)('checks every valid %s outcome and its denominator',skill=>{
  const log=outcomes[skill].map((result,i)=>attemptSchema.parse({...a,id:String(i),skill,result,area:skill==='serve'?'service':1}));
  const stats=summarize(log,{...a,skill});
  expect(stats.n).toBe(outcomes[skill].length);
  expect(stats.breakdown.every(b=>b.value===1)).toBe(true);
  if(skill!=='attack') expect(stats.efficiency).toBeNull();
});

it('weights attempts across matches, even after changing sides',()=>{
  const more = {...a, matchId:'next', side:1 as const, id:'5'};
  const s = personalTotals([...sample, more, {...more,athleteId:'8'}, {...more,teamId:'other'}, {...more,matchId:'cancelled'}], 'home','7','attack',new Set(['m','next']));
  expect(s.games.map(g=>g.n)).toEqual([4,1]);
  expect(s.primary.percent).toBe(60);
  expect(s.efficiency).toBe(40);
  expect(s.zones[0]?.n).toBe(3);
  expect(s.zones[6]?.n).toBe(1);
});
it('counts aces once in serves in and separately as aces',()=>{
  const log = outcomes.serve.map((result,i)=>attemptSchema.parse({...a,id:String(i),area:'service',skill:'serve',result}));
  const s=personalTotals(log,'home','7','serve',new Set(['m']));
  expect(s.servesIn).toEqual({value:2,percent:67});
  expect(s.primary.percent).toBe(33);
});
it('does not invent a percentage or a match without recorded attempts',()=>{
  const s=personalTotals(sample,'home','7','receive',new Set(['m']));
  expect(s.games).toHaveLength(0);
  expect(s.primary.percent).toBeNull();
});

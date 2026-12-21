import { expect,it } from 'vitest';
import { exampleLog,exampleIds,exampleMeasurements,jumpReport,profileSeries } from '@/lib/next-touch/performance-profile';
import { attemptSchema } from '@/lib/next-touch/player-attempts';

it('aggregates attempts across games, keeping the order and gaps',()=>{
  const log=exampleLog();
  for(const row of log) expect(attemptSchema.safeParse(row).success).toBe(true);
  const report=profileSeries(log,'demo','demo-7','attack',['06','missing',...exampleIds]);
  expect(report.points.map(x=>x?.primary.percent)).toEqual([64,undefined,30,45,33,58,55]);
  expect(report.summary.primary).toMatchObject({value:34,percent:49});
  expect(report.summary.n).toBe(70);
  expect(report.summary.efficiency).toBe(31);
  expect(report.summary.zones.reduce((n,z)=>n+z.n,0)).toBe(70);
});
it('does not leak example data to another player, team or match',()=>{
  for(const [team,player,game] of [['x','demo-7','01'],['demo','x','01'],['demo','demo-7','x']] as const){
    expect(profileSeries(exampleLog(),team,player,'attack',[game]).points).toEqual([null]);
  }
});
it('calculates the approach jump and remaining touch goal separately',()=>{
  expect(jumpReport(exampleMeasurements,'demo-7',285)).toMatchObject({jump:54,best:276,gap:9});
  expect(jumpReport(exampleMeasurements,'demo-7',270).gap).toBe(0);
});
it('does not pair different dates, sessions, shoes, athletes or ambiguous measurements',()=>{
  const [reach,touch]=exampleMeasurements;
  if(!reach||!touch)throw Error();
  for(const rows of [[touch],[touch,reach,reach],[touch,{...reach,sessionId:'new'}],[touch,{...reach,observedOn:'2025-01-01'}],
    [touch,{...reach,shoes:'barefoot' as const}],[touch,{...reach,athleteId:'other'}]]){
    expect(jumpReport(rows,'demo-7',280)).toEqual({pairs:[],best:null,jump:null,gap:null});
  }
});

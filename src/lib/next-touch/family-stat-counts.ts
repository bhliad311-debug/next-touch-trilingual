import { z } from 'zod';
import { aggregate, attemptSchema, skills, type Skill } from './player-attempts';

// Reject unexpected fields rather than stripping personal data from an overbroad response.
const row = z.object({
  game:z.number().int().positive().max(100000), skill:z.enum(skills), result:z.string(),
  area:z.union([z.number(),z.string()]), attempts:z.number().int().positive().max(1000000),
}).strict().transform(({game,skill,result,area,attempts},ctx)=>{
  const checked=attemptSchema.safeParse({id:'_',matchId:'_',teamId:'_',setId:'_',athleteId:'_',side:0,skill,result,area});
  if(!checked.success){ctx.addIssue({code:'custom',message:'Invalid outcome'});return z.NEVER;}
  return {game,skill,result:checked.data.result,area:checked.data.area,attempts};
});
export function parseFamilyCounts(raw:unknown){
  const rows=z.array(row).max(100000).parse(raw);
  const keys=new Set<string>();
  for(const r of rows){
    const key=[r.game,r.skill,r.result,r.area].join(':');
    if(keys.has(key)) throw new Error('Duplicate bucket');
    keys.add(key);
  }
  const games=new Set(rows.map(r=>r.game));
  if(rows.some(r=>r.game>games.size))throw new Error('Incomplete match sequence');
  return rows;
}
export type FamilyCounts=ReturnType<typeof parseFamilyCounts>;
export function familySeries(rows: FamilyCounts,skill:Skill){
  const games=Array.from(new Set(rows.map(r=>r.game))).sort((a,b)=>a-b);
  if(games.some((x,i)=>x!==i+1))throw new Error('Incomplete match sequence');
  const selected=rows.filter(r=>r.skill===skill);
  const grouped=new Map<number,FamilyCounts>();
  for(const row of selected){
    const batch=grouped.get(row.game)??[];
    batch.push(row);
    grouped.set(row.game,batch);
  }
  const tally=(batch:FamilyCounts)=>aggregate(batch,skill,r=>r.attempts);
  return {summary:tally(selected),points:games.map(g=>grouped.has(g)?tally(grouped.get(g)!):null)};
}

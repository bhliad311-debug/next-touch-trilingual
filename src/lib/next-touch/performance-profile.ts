import { derivedJump, type Measurement } from './measure-model';
import { personalTotals, type Attempt, type Skill } from './player-attempts';

export function profileSeries(log: readonly Attempt[], team: string, athlete: string, skill: Skill, ordered: readonly string[]) {
  const ids = new Set(ordered);
  const summary = personalTotals(log, team, athlete, skill, ids);
  const index = new Map(summary.games.map(g=>[g.matchId,g]));
  return { summary, points: Array.from(ids, id=>index.get(id) ?? null) };
}
export function jumpReport(rows: Measurement[], athlete: string, goal: number) {
  const relevant = rows.filter(r=>r.athleteId===athlete && r.method==='wall' && r.shoes==='shoes');
  const pairs = relevant.filter(r=>r.protocolId==='approach_touch@1').flatMap(t=>{
    const candidates = relevant.filter(r=>r.protocolId==='standing_reach@1' && r.sessionId===t.sessionId && r.observedOn===t.observedOn);
    const j = derivedJump(t,candidates.length===1 ? candidates[0] : undefined);
    return j ? [j] : [];
  }).sort((a,b)=>a.observedOn.localeCompare(b.observedOn));
  const best = pairs.length ? Math.max(...pairs.map(p=>p.touch)) : null;
  return { pairs, best, jump: pairs.length ? Math.max(...pairs.map(p=>p.value)) : null,
    gap: best===null ? null : Math.max(0,goal-best) };
}

// Synthetic only. Never add these rows to the practice recorder or a real match.
export const exampleIds = ['01','02','03','04','05','06'];
export function exampleLog(): Attempt[] {
  const rows: Attempt[] = [];
  exampleIds.forEach((matchId,i)=>{
    const add = (skill: Skill, good: number, total: number, errors: number) => {
      for(let j=0;j<total;j++){
        const success=j<good;
        const error=j>=total-errors;
        const result = skill==='attack' ? success?'kill':error?'error':'defended'
          : skill==='receive' ? success?'positive':error?'error':'playable'
          : skill==='serve' ? success?'ace':error?'error':'inPlay'
          : skill==='block' ? success?'stuff':error?'missed':'touch' : success?'saved':'missed';
        const areas = [4,2,4,3,6,4,5,1,2,6,4,3] as const;
        rows.push({teamId:'demo',athleteId:'demo-7',matchId,setId:'first',id:String(rows.length),
          skill,side:i%2===0?0:1,area:skill==='serve'?'service':areas[(j+i)%areas.length]!,result});
      }
    };
    add('attack',[3,5,4,7,6,9][i]!,[10,11,12,12,11,14][i]!,2);
    add('receive',4+i,11,1);
    add('serve',1+i%3,10,i%2+1);
    add('dig',2+i,9,0);
    add('block',i%3,5,1);
  });
  return rows;
}
export const exampleMeasurements = [265,268,267,271,273,276].flatMap((touch,i)=>
  ['standing_reach@1','approach_touch@1'].map((protocolId,j): Measurement=>({
    athleteId:'demo-7',protocolId,sessionId:String(i),id:i+'-'+j,observedOn:'2026-11-'+String(i*4+1).padStart(2,'0'),
    attempts:[j?touch:222],method:'wall',shoes:'shoes',conditions:'demo',authorId:'synthetic',visibility:'private',revision:1,history:[]
  })));

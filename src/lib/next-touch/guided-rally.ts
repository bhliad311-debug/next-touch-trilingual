import type { MatchDetail,Participant } from './match-center-model';
import type { MatchSetState,Side } from './match-model';
import type { Attempt } from './player-attempts';
export type Touch = {id:string;revision:number;finish:string;receive?:{player:string;zone:number|null;result:'positive'|'playable'|'error'}};
export function six(state:MatchSetState,pool:Participant[],side:Side){
  return [4,3,2,5,6,1].map(zone=>{
    const id=state.court[side].find(x=>x.position===zone)?.participant_id;
    return {zone,player:pool.find(p=>p.id===id&&p.side===side)};
  });
}
// Rebuild from authoritative non-void rows. Do not guess unobserved contacts.
export function rallySamples(d:MatchDetail,extras:Record<string,Touch>):Attempt[]{
  const m=d.match, rows:Attempt[]=[];
  if(!m||m.status==='cancelled')return rows;
  for(const e of d.events){
    if(e.kind!=='rally'||e.voided_at)continue;
    const base={teamId:m.team_id,matchId:m.id,setId:e.set_id};
    const p=d.participants.find(x=>x.id===e.participant_id&&x.side===e.acting_side);
    const info=extras[e.id];
    const extra=info?.revision===e.revision?info:undefined;
    if(p){
      const identity={...base,id:'rally-'+e.id,side:p.side as Side,athleteId:p.athlete_id};
      const area=(e.contact_zone??'unknown') as Attempt['area'];
      if(e.action==='attack_kill'||e.action==='tip') rows.push({...identity,skill:'attack',result:'kill',area});
      if(e.action==='block')rows.push({...identity,skill:'block',result:'stuff',area});
      if(e.action==='ace'||e.action==='serve_error')rows.push({...identity,skill:'serve',result:e.action==='ace'?'ace':'error',area:'service'});
      if(e.action==='other_error'&&extra?.finish==='attackError')rows.push({...identity,skill:'attack',result:'error',area});
    }
    const r=extra?.receive,receiver=d.participants.find(x=>x.id===r?.player&&x.side!==e.serving_side);
    if(r&&receiver&&e.action!=='serve_error')rows.push({...base,id:'pass-'+e.id,side:receiver.side as Side,athleteId:receiver.athlete_id,
      skill:'receive',result:r.result,area:(r.zone??'unknown') as Attempt['area']});
  }
  return rows;
}

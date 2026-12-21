import type { MatchDetail,Participant } from './match-center-model';
import type { MatchSetState,Side } from './match-model';
import type { Attempt } from './player-attempts';
export type Touch = {id:string;revision:number;finish:string;target?:number|null|undefined;block?:{player:string;zone:number;result:'touch'|'missed'}|undefined;receive?:{player:string;zone:number|null;result:'positive'|'playable'|'error'}|undefined};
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
    const b=extra?.block, blocker=d.participants.find(x=>x.id===b?.player&&x.side!==e.acting_side);
    if(b&&blocker&&[2,3,4].includes(b.zone)&&['attack_kill','tip'].includes(e.action??''))rows.push({...base,id:'block-'+e.id,side:blocker.side as Side,athleteId:blocker.athlete_id,
      skill:'block',result:b.result,area:b.zone as Attempt['area']});
    const r=extra?.receive,receiver=d.participants.find(x=>x.id===r?.player&&x.side!==e.serving_side);
    if(r&&receiver&&e.action!=='serve_error'&&(e.action==='ace'?r.result==='error':r.result!=='error'))rows.push({...base,id:'pass-'+e.id,side:receiver.side as Side,athleteId:receiver.athlete_id,
      skill:'receive',result:r.result,area:(r.zone??'unknown') as Attempt['area']});
  }
  return rows;
}

// From the attacking baseline. Both halves share a single physical net.
export const farCourt=[1,6,5,2,3,4] as const;
export type System='classic'|'51';
export const baseRoles=['S','OH','MB','OPP','OH','MB'] as const;
export function roleAt(start:number,rotation:number,zone:number){
 return baseRoles[(zone-start+rotation-1+12)%6];
}
export function destinations(d:MatchDetail,extra:Record<string,Touch>,side:Side,player='',kind='',set=''){
 const zones=[0,0,0,0,0,0,0];
 if(!d.match||d.match.status==='cancelled')return zones;
 for(const e of d.events){
   const x=extra[e.id];
   if(e.voided_at||e.kind!=='rally'||e.acting_side!==side||!x||x.revision!==e.revision||!['attack_kill','tip'].includes(e.action??''))continue;
   if((player&&player!==e.participant_id)||(kind&&kind!==x.finish)||(set&&set!==e.set_id))continue;
   if(x.finish==='blockOut'||!x.target||!Number.isInteger(x.target)||x.target<1||x.target>6)continue;
   zones[x.target]=(zones[x.target]??0)+1;
 }
 return zones;
}

import { afterRally, replaced, slots, type Mode, type Rotation, type Player } from './tactics-model';

export type Member = {id:string; name:string};
export const roles = ['S','OH1','MB2','OPP','OH2','MB1','L'] as const;
export type Lineup = {
  numbers: Record<string,string>;
  assignment: Record<Player,string>;
  initial: Rotation;
  serveFirst: boolean;
};
export function initialLineup(members: Member[]): Lineup {
  return {
    numbers:Object.fromEntries(members.map((m,i)=>[m.id,String(i+1)])),
    assignment:Object.fromEntries(roles.map((role,i)=>[role,i===6?'':members[i]?.id??''])) as Record<Player,string>,
    initial:1, serveFirst:true
  };
}
export function validLineup(members:Member[], line:Lineup) {
  const ids=roles.map(r=>line.assignment[r]).filter(Boolean);
  const jerseys=members.map(m=>line.numbers[m.id]??'');
  return roles.slice(0,6).every(r=>line.assignment[r]) && ids.every(id=>members.some(m=>m.id===id))
    && new Set(ids).size===ids.length && new Set(jerseys).size===jerseys.length
    && jerseys.every(n=>/^[1-9][0-9]?$/.test(n));
}
export function courtState(line:Lineup, points:ReadonlyArray<{winner:number}>) {
  let rotation=line.initial;
  let mode:Mode=line.serveFirst?'serve':'receive';
  for(const point of points){
    const next=afterRally(rotation,mode,point.winner===0);
    rotation=next.rotation;mode=next.mode;
  }
  const order=slots(rotation);
  const off=line.assignment.L ? replaced(rotation,mode) : null;
  const positions=([4,3,2,5,6,1] as const).map(zone=>{
    const role:Player=order[zone]===off?'L':order[zone];
    return {zone,role,id:line.assignment[role]};
  });
  const serving=mode==='serve';
  const sequence=([1,2,3,4,5,6] as const).map(z=>line.assignment[order[z]]);
  if(!serving)sequence.push(sequence.shift()!);
  return {rotation,serving,positions,sequence,server:serving?line.assignment[order[1]]:null};
}

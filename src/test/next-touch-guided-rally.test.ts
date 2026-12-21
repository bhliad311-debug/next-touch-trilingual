import {expect,it} from 'vitest';
import {rallySamples,six} from '@/lib/next-touch/guided-rally';
import type {MatchDetail} from '@/lib/next-touch/match-center-model';
import type {MatchSetState} from '@/lib/next-touch/match-model';
const event={id:'r',kind:'rally',revision:2,participant_id:'a',acting_side:0,serving_side:1,action:'attack_kill',contact_zone:4};
function sample(change:object={}){
 const detail={match:{id:'m',team_id:'t'},events:[{...event,...change}],participants:[{id:'a',side:0,athlete_id:'7'}]} as unknown as MatchDetail;
 return rallySamples(detail,{r:{id:'r',revision:2,finish:'blockOut',receive:{player:'a',zone:5,result:'positive'}}});
}
it('keeps court orientation and the on-court participant',()=>{
 const state={court:{0:[{position:6,participant_id:'L'}]}} as unknown as MatchSetState;
 const slots=six(state,[{id:'L',side:0}] as unknown as MatchDetail['participants'],0);
 expect(slots.map(x=>x.zone)).toEqual([4,3,2,5,6,1]);
 expect(slots[4]?.player?.id).toBe('L');
});
it('keeps separate samples and removes both on undo',()=>{
 expect(sample().map(x=>[x.skill,x.area])).toEqual([['attack',4],['receive',5]]);
 expect(sample({voided_at:'now'})).toEqual([]);
});
it('drops obsolete secondary contacts and impossible receptions',()=>{
 expect(sample({revision:3,contact_zone:2}).map(x=>x.area)).toEqual([2]);
 expect(sample({action:'serve_error'}).map(x=>x.skill)).toEqual(['serve']);
 expect(sample({serving_side:0}).map(x=>x.skill)).toEqual(['attack']);
});

import {destinations,farCourt,roleAt} from '@/lib/next-touch/guided-rally';
it('shows the opponent facing the attacker independently of page direction',()=>{
 expect(farCourt).toEqual([1,6,5,2,3,4]);
});
it('keeps the opposite three slots from the setter through all six side-outs',()=>{
 for(let start=1;start<=6;start++)for(let rotation=1;rotation<=6;rotation++){
   const zone=(start-rotation+6)%6+1;
   expect(roleAt(start,rotation,zone)).toBe('S');
   expect(roleAt(start,rotation,(zone+2)%6+1)).toBe('OPP');
 }
});
it('separates contacts, landing and the other side’s block, without inventing a second point',()=>{
 const d={match:{id:'m',team_id:'t'},events:[{...event,set_id:'s'}],participants:[{id:'a',side:0,athlete_id:'7'},{id:'b',side:1,athlete_id:'8'}]} as unknown as MatchDetail;
 const x={r:{id:'r',revision:2,finish:'attack_kill',target:1,block:{player:'b',zone:2,result:'touch' as const}}};
 expect(rallySamples(d,x).map(a=>[a.skill,a.area,a.side])).toEqual([['attack',4,0],['block',2,1]]);
 expect(destinations(d,x,0,'a','attack_kill','s')[1]).toBe(1);
 for(const counts of [destinations(d,x,1),destinations(d,x,0,'b'),destinations(d,x,0,'','tip'),destinations(d,x,0,'','','other')])expect(counts.every(n=>!n)).toBe(true);
 expect(destinations(d,{r:{...x.r,finish:'blockOut'}},0)[1]).toBe(0);
 d.events[0]!.revision++;
 expect(destinations(d,x,0)[1]).toBe(0);
 expect(rallySamples(d,x)).toHaveLength(1);
 d.events[0]!.voided_at='now';
 expect(rallySamples(d,x)).toEqual([]);
});

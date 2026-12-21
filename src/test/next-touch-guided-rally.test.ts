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

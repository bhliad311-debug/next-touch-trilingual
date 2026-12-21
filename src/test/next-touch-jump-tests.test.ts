import {describe,it,expect} from 'vitest';
import {jumpHeight,jumpSeries,validJumpInput,jumpTestSchema,type JumpInput,type JumpTest} from '@/lib/next-touch/jump-tests';
const id='00000000-0000-4000-8000-000000000001';
const row:JumpTest={id,created_at:"2026-01-01T10:00:00Z",revision:1,observed_on:'2026-01-01',method:'wall',shoes:'shoes',reach:234,approach:[310,306],block:[300],published:true};
const {created_at:_,...editable}=row;
const input:JumpInput={...editable,athlete:id,operation:id,revision:0,reason:''};
describe('paired jump tests',()=>{
 it('derives height only from own pair',()=>{expect(jumpHeight(row,'approach')).toBe(76);expect(jumpHeight(row,'block')).toBe(66);expect(jumpHeight({...row,block:[]},'block')).toBeNull();});
 it('separates methods and footwear',()=>{expect(jumpSeries([row,{...row,shoes:'barefoot'},{...row,method:'tape'}],'approach').size).toBe(3);});
 it('rejects invalid or incomplete results',()=>{expect(jumpTestSchema.safeParse({...row,approach:[200]}).success).toBe(false);expect(validJumpInput({...input,approach:[],block:[]},'2026-01-02')).toBe(false);expect(validJumpInput({...input,observed_on:'2026-01-03'},'2026-01-02')).toBe(false);expect(validJumpInput({...input,revision:1},'2026-01-02')).toBe(false);expect(validJumpInput(input,'2026-01-02')).toBe(true);});
});

import {it,expect,vi} from 'vitest';
import {deliver,personalIssue} from '@/lib/next-touch/private-entry';
import {activationBlockers} from '@/lib/next-touch/legal-model';
const uid='11223344-1122-4234-8022-012345678900';
const issued={id:uid,code:'ABCD-2345-6789',ref:'AB',expires_at:'future'};
const req=personalIssue.parse({teamId:uid,athleteId:uid,role:'parent',hours:48,delivery:'new',confirmed:true,email:' Parent@example.invalid '});
const io=()=>({issue:vi.fn(async()=>issued),send:vi.fn(async()=>uid),bind:vi.fn(async()=>true),revoke:vi.fn(async()=>true)});
it('keeps provider and legal prerequisites independent',()=>{
 const ready={wordingApproved:true,receiptStorageProven:true,operatorDetailsSet:true,ownerVerified:true,signupEnforcedByProvider:true};
 for(const key of Object.keys(ready))expect(activationBlockers({...ready,[key]:false})).toHaveLength(1);
});
it('does no work when blocked',async()=>{
 const x=io();expect(await deliver(req,false,x)).toEqual({ok:false,reason:'notReady'});
 expect(x.issue).not.toHaveBeenCalled();expect(x.send).not.toHaveBeenCalled();
});
it('returns the code only after a binding to the provider ID',async()=>{
 const x=io();const result=await deliver(req,true,x);
 expect(result.ok).toBe(true);expect(x.bind).toHaveBeenCalledWith(uid,'parent@example.invalid',uid);
 expect(x.send).toHaveBeenCalledWith('parent@example.invalid');expect(JSON.stringify(result)).not.toContain('@');
});
it('never emails a pending account',async()=>{
 const x=io();await deliver({...req,delivery:'pending'},true,x);
 expect(x.send).not.toHaveBeenCalled();expect(x.bind).toHaveBeenCalledWith(uid,req.email,null);
});
it('revokes on uncertain mail and redacts transport data',async()=>{
 const x=io();x.send.mockRejectedValueOnce(new Error(issued.code));
 expect(await deliver(req,true,x)).toEqual({ok:false,reason:'checkDelivery'});
 expect(x.bind).not.toHaveBeenCalled();expect(x.revoke).toHaveBeenCalledWith(uid);
});
it('reports an ambiguous cancellation',async()=>{
 const x=io();x.bind.mockResolvedValueOnce(false);x.revoke.mockRejectedValueOnce(new Error());
 expect(await deliver(req,true,x)).toEqual({ok:false,reason:'checkRevoke'});
});
it('does not send after issue failure',async()=>{
 const x=io();x.issue.mockRejectedValueOnce(new Error());
 expect((await deliver(req,true,x)).ok).toBe(false);expect(x.send).not.toHaveBeenCalled();
});
it.each([{confirmed:false},{role:'coach'},{email:'no'},{hours:12},{delivery:'auto'},{userId:uid}])('rejects invalid issue input %o',change=>{
 expect(personalIssue.safeParse({...req,...change}).success).toBe(false);
});

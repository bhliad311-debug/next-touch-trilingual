import assert from 'node:assert/strict';
export async function verifyCourt({db,read,val,as,child,kid,parent,owner,newCoach,foreignCoach,adultAccount,adultAthlete}){
 await db.exec('reset role');
 await db.exec(read('docs/drafts/court-read-history.sql'));
 const load=(id=child)=>val('select public.nt_court_history($1) as v',[id]);
 await as(kid);
 const first=await load(),w=first.week;
 assert.deepEqual(first,{week:w,self:true,rows:[]});
 const save=(answers=[1,1,1],week=w,t='outside',id=child)=>val('select public.nt_court_save($1,$2,$3,$4::int[]) as v',[id,week,t,answers]);
 const share=(rev=1,on=true)=>val("select public.nt_court_share($1,$2,'outside',$3,$4) as v",[child,w,rev,on]);
 await assert.rejects(val('select count(*) as v from public.nt_court_weeks'),/permission denied/);
 for(const a of [[1,2],[1,2,3,4],[7,2,3],[null,1,2],null])await assert.rejects(save(a),/Invalid/);
 await assert.rejects(save(undefined,'2000-01-02'),/Week changed/);
 await assert.rejects(save(undefined,w,'bad'),/Invalid/);
 await assert.rejects(save(undefined,w,'outside',adultAthlete),/Forbidden/);
 const expected={outside:[4,1,5,3,6],opposite:[2,5,1,6,2],setter:[4,2,3,6,1],middle:[3,2,4,2,4],libero:[5,6,1,5,5],learning:[1,6,5,2,4]};
 const offset=Math.floor(Date.parse(w)/604800000)*2%5;
 for(const [t,answers] of Object.entries(expected)){
   const good=[0,1,2].map(i=>answers[(i+offset)%5]);
   const result=await save(good,w,t);
   assert.deepEqual(result.rows.find(r=>r.track===t).hits,[true,true,true]);
   assert.deepEqual(result,await save(good,w,t));
   await assert.rejects(save([good[0]%6+1,...good.slice(1)],w,t),/Already recorded/);
 }
 assert.equal((await load()).rows.length,6);
 for(const uid of [parent,foreignCoach,adultAccount]){
   await as(uid);await assert.rejects(load(),/Forbidden/);await assert.rejects(save(),/Forbidden/);await assert.rejects(share(),/Forbidden/);
 }
 for(const uid of [owner,newCoach]){
  await as(uid);assert.deepEqual((await load()).rows,[]);await assert.rejects(save(),/Forbidden/);await assert.rejects(share(),/Forbidden/);
 }
 await as(kid);await share();await assert.rejects(share(),/Conflict/);
 await as(newCoach);
 assert.deepEqual(await load(),{self:false,week:w,rows:[{week:w,shared:true,revision:2,track:'outside',hits:[true,true,true]}]});
 await as(foreignCoach);await assert.rejects(load(),/Forbidden/);
 await as(kid);await share(2,false);
 await as(newCoach);assert.deepEqual((await load()).rows,[]);
 await as(kid);await share(3);
 await db.exec('reset role');
 await db.query("update public.athletes set active=false where id=$1",[child]);
 await as(newCoach);await assert.rejects(load(),/Forbidden/);
 await as(kid);await assert.rejects(load(),/Forbidden/);
 await db.exec('reset role');
 await db.query("update public.athletes set active=true where id=$1",[child]);
 await db.exec('update public.nt_court_weeks set week_start=week_start-56');
 await as(kid);assert.deepEqual((await load()).rows,[]);await save();
 await db.exec('reset role');
 assert.equal(await val("select count(*)::int as v from public.nt_court_weeks"),1);
 await db.exec('set role anon');await assert.rejects(load(),/permission denied/);
 await db.exec('reset role');
 console.log('Court history: six tracks, score parity, privacy, replay, stale writes, sharing, revocation, deactivation and expiry passed');
}

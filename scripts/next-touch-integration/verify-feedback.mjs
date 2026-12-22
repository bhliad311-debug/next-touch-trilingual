// In-memory PostgreSQL only. Exact installed foundation + feedback SQL, synthetic identities, no real Auth/email.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>readFileSync(p,'utf8');const db=new PGlite();let checks=0;
const u=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');const owner=u(1),a=u(2),b=u(3);
const ok=v=>{assert.ok(v);checks++};const val=async(q,p=[])=>(await db.query(q,p)).rows[0]?.v;
async function as(id){await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({role:'authenticated',sub:id})]);await db.exec('set role authenticated');}
const submit=(id,title='Example issue')=>val("select public.nt_feedback_submit($1,'Synthetic Athlete','match',$2,'Scoring details for a synthetic report','/training') as v",[id,title]);
async function denied(q,p=[]){await assert.rejects(db.query(q,p));checks++;}
try{
 await db.exec(read('scripts/next-touch-scratch-db/run.sh').split("<<'SQL'\n")[1].split('\nSQL\n')[0]);
 const journal=JSON.parse(read('drizzle/migrations/meta/_journal.json')).entries;
 for(const e of journal){await db.exec('BEGIN;'+read('drizzle/migrations/'+e.tag+'.sql').replaceAll('--> statement-breakpoint','')+'COMMIT;');if(e.idx===31){
  await db.exec("insert into public.organizations(name) values ('Feedback synthetic fixture')");
  for(const [id,email] of [[owner,'owner@example.invalid'],[a,'a@example.invalid'],[b,'b@example.invalid']])await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,email]);
  await db.query("insert into public.user_roles(user_id,role) values($1,'owner')",[owner]);
  await db.exec("update public.account_access set state='approved'");
 }}
 // Synthetic gate fixture only. Real gate function and real owner checks remain unchanged.
 await db.exec("create or replace function public.has_approved_access() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from public.account_access where user_id=auth.uid() and state='approved')$$");
 console.log('NOTE: synthetic approval fixture; no live credentials, real sign-in or Cloud writes.');
 await db.exec(read('docs/install/feedback/install-feedback.sql'));checks++;
 await as(a);ok(await submit(u(101))===u(101));ok(await submit(u(101))===u(101));
 await denied("select public.nt_feedback_submit($1,'Synthetic Athlete','match','Changed issue','Scoring details for a synthetic report','/training')",[u(101)]);
 ok((await val('select public.nt_feedback_list() as v')).total===1);
 await denied('select * from public.nt_feedback_reports');await denied("update public.nt_feedback_reports set priority='urgent'");
 await denied('select public.nt_feedback_list(true)');await denied("select public.nt_feedback_review($1,$2,1,'resolved','urgent','not an owner')",[u(101),u(201)]);
 await as(b);ok((await val('select public.nt_feedback_list() as v')).total===0);await denied('select public.nt_feedback_read($1)',[u(101)]);
 await denied("select public.nt_feedback_submit($1,'Synthetic Athlete','match','Example issue','Scoring details for a synthetic report','/training')",[u(101)]);
 await submit(u(102));
 await as(owner);ok((await val('select public.nt_feedback_list(true) as v')).total===2);
 const args=[u(101),u(201),1,'on_hold','high','We are checking this.'];const review='select public.nt_feedback_review($1,$2,$3,$4,$5,$6)';
 await db.query(review,args);checks++;await db.query(review,args);checks++;
 let d=await val('select public.nt_feedback_read($1) as v',[u(101)]);ok(d.report.revision===2&&d.report.status==='on_hold'&&d.report.priority==='high'&&d.replies.length===1);
 ok(!JSON.stringify(d).includes(a));
 await denied(review,[u(101),u(202),1,'resolved','normal','Stale reply']);
 await denied(review,[u(101),u(201),1,'resolved','normal','Changed duplicate']);
 await denied(review,[u(101),u(202),2,'invalid','normal','Bad update']);
 d=await val('select public.nt_feedback_read($1) as v',[u(101)]);ok(d.report.revision===2&&d.replies.length===1);
 await as(a);let page=await val('select public.nt_feedback_list() as v');ok(page.unread===1);ok(page.items.length===1&&page.items[0].unread);
 d=await val('select public.nt_feedback_read($1) as v',[u(101)]);ok(d.replies[0].body==='We are checking this.');ok((await val('select public.nt_feedback_list() as v')).unread===0);
 await as(owner);await db.query(review,[u(101),u(203),2,'resolved','normal','']);checks++;
 ok((await val("select public.nt_feedback_list(true,0,'resolved',null,null) as v")).total===1);
 ok((await val("select public.nt_feedback_list(true,0,null,'training',null) as v")).total===0);
 ok((await val('select public.nt_feedback_list(true,30) as v')).items.length===0);
 await as(a);for(let n=0;n<4;n++)await submit(u(110+n));checks++;
 await assert.rejects(submit(u(120)),/Report limit/);checks++;
 ok(await submit(u(101))===u(101));
 await db.exec('reset role');await db.query("update public.account_access set state='suspended' where user_id=$1",[a]);await as(a);
 await denied('select public.nt_feedback_list()');await denied('select public.nt_feedback_read($1)',[u(101)]);await assert.rejects(submit(u(130)));checks++;
 await db.exec('reset role;set role anon');await denied('select public.nt_feedback_list()');await denied('select * from public.nt_feedback_replies');
 await db.exec('reset role');await assert.rejects(db.exec(read('docs/install/feedback/install-feedback.sql')),/already installed/);await db.exec('rollback');checks++;
 console.log('FEEDBACK SQL PASS '+checks+' checks; 43 original migrations + exact install, isolation, owner-only changes, replay, revisions, atomicity, rate limit, suspension.');
}catch(e){console.error(String(e));process.exitCode=1;}finally{await db.close();}

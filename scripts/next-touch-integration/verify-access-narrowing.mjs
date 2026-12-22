// Fresh in-memory SQL engine, synthetic identities only, no network. Replays the repository journal and proves the
// post-bundle security change: the state before it is shown to be open, the state after it closed.
//   bun scripts/next-touch-integration/verify-access-narrowing.mjs            # journal already records the change
//   NT_EXTRA=/path/change.sql bun scripts/next-touch-integration/verify-access-narrowing.mjs   # rehearse before it is recorded
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
const read=p=>readFileSync(p,'utf8');const db=new PGlite();let checks=0,step='bootstrap';
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const val=async q=>(await db.query(q)).rows[0]?.v;
const [owner,other,parent]=[1,2,3].map(n=>'00000000-0000-4000-8000-00000000000'+n);
const as=async id=>{await db.exec("reset role;set role authenticated;set request.jwt.claims='"+JSON.stringify({role:'authenticated',sub:id})+"'")};
const run=async body=>db.exec('BEGIN;\n'+body.replaceAll('--> statement-breakpoint','')+'\nCOMMIT;');
const own=async()=>[await val('select count(*)::int as v from public.learn_progress'),await val('select count(*)::int as v from public.learn_bookmarks'),await val('select count(*)::int as v from public.notifications')];
try{
 await db.exec(read('scripts/next-touch-scratch-db/run.sh').split("<<'SQL'\n")[1].split('\nSQL\n')[0]);await db.exec('alter table auth.users add column if not exists email_confirmed_at timestamptz');
 const journal=JSON.parse(read('drizzle/migrations/meta/_journal.json')).entries;
 const later=process.env.NT_EXTRA?[read(process.env.NT_EXTRA)]:journal.slice(43).map(e=>read('drizzle/migrations/'+e.tag+'.sql'));
 assert.ok(journal.length>=43&&later.length>=1,'the change is neither recorded nor supplied');
 for(const e of journal.slice(0,43)){step=e.tag;await run(read('drizzle/migrations/'+e.tag+'.sql'));}
 step='fixture';
 await db.query("insert into auth.users(id,email,email_confirmed_at) values ($1,'a@example.invalid',now()),($2,'b@example.invalid',now()),($3,'c@example.invalid',now())",[owner,other,parent]);
 await db.exec("set session_replication_role=replica");
 const org=(await db.query("insert into public.organizations(name) values ('Fixture') returning id")).rows[0].id;
 const team=(await db.query("insert into public.teams(organization_id,name) values ($1,'Fixture team') returning id",[org])).rows[0].id;
 await db.query("insert into public.user_roles(user_id,role) values ($1,'owner')",[owner]);
 await db.query("update public.account_access set state='approved' where user_id in ($1,$2)",[owner,parent]);
 const ath=(await db.query("insert into public.athletes(organization_id,team_id,name) values ($1,$2,'Synthetic athlete') returning id",[org,team])).rows[0].id;
 await db.query("insert into public.team_memberships(organization_id,team_id,user_id,role,assigned_by) values ($1,$2,$3,'parent',$4)",[org,team,parent,owner]);
 const link=(await db.query("insert into public.guardian_links(athlete_id,team_id,organization_id,guardian_id,verified_by,verification_note,invitation_id) values ($1,$2,$3,$4,$5,'synthetic',gen_random_uuid()) returning id",[ath,team,org,parent,owner])).rows[0].id;
 const text=(await db.query("insert into public.consent_texts(organization_id,purpose,locale,version,body,approved,created_by) values ($1,'internal_filming','en',900001,'Synthetic text',true,$2) returning id",[org,owner])).rows[0].id;
 await db.query("insert into public.consent_history(athlete_id,team_id,organization_id,guardian_link_id,text_id,purpose,version,text_snapshot,locale,granted,signer_id) values ($1,$2,$3,$4,$5,'internal_filming',900001,'Synthetic text','en',true,$6)",[ath,team,org,link,text,parent]);
 await db.query("insert into public.learn_progress(user_id,version_id,locale,quiz_correct,quiz_total) values ($1,gen_random_uuid(),'en',1,1)",[owner]);
 await db.query("insert into public.learn_bookmarks(user_id,item_id) values ($1,gen_random_uuid())",[owner]);
 await db.query("insert into public.notifications(user_id,kind,team_id) values ($1,'announcement',$2)",[owner,team]);
 const suspend=async s=>{await db.exec('reset role');await db.query('update public.account_access set state=$1 where user_id=$2',[s,owner]);};
 const perm="select public.athlete_has_permission('"+ath+"','internal_filming') as v";
 eq(await val("select public.athlete_permission_active('"+ath+"','internal_filming') as v"),true);
 step='before: open';
 await as(other);eq(await val(perm),true);
 await suspend('suspended');await as(owner);eq(await own(),[1,1,1]);await suspend('approved');
 step='apply';await db.exec('reset role');for(const body of later)await run(body);
 step='after: closed';
 await as(other);eq(await val(perm),false);eq(await own(),[0,0,0]);
 await assert.rejects(db.exec("select public.athlete_permission_active('"+ath+"','internal_filming')"),/permission denied/);checks++;
 await as(owner);eq(await val(perm),true);eq(await own(),[1,1,1]);
 for(const s of ['suspended','pending']){await suspend(s);await as(owner);eq(await own(),[0,0,0]);eq(await val(perm),false);}
 await suspend('approved');await as(owner);eq(await own(),[1,1,1]);
 await db.exec('reset role');
 const src=await val("select prosrc as v from pg_proc where proname='media_subjects_permitted'");eq(/athlete_permission_active/.test(src)&&!/athlete_has_permission/.test(src),true);
 eq(await val("select has_function_privilege('authenticated','public.athlete_permission_active(uuid,text)','execute') as v"),false);
 console.log('ACCESS NARROWING PASS checks='+checks+'; synthetic-only, in-memory; hosted not run');
}catch(e){console.error('ACCESS NARROWING FAIL step='+step+' '+String(e.message).slice(0,300));process.exitCode=1}
finally{await db.close()}

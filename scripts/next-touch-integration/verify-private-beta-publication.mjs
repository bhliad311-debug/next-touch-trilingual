// Fresh in-memory SQL engine, synthetic identity and no network or real sign-in.
// Exercises the exact release transaction, changing only its deployment owner selector for the fixture.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
const read=p=>readFileSync(p,'utf8');
const db=new PGlite();let checks=0,step='bootstrap';
const ok=c=>{assert.equal(Boolean(c),true);checks++};
const owner='00000000-0000-4000-8000-000000000001';
const other='00000000-0000-4000-8000-000000000002';
const val=async q=>(await db.query(q)).rows[0]?.v;
const production=read('docs/install/stage-17a/publish-private-beta.sql');
const fixture=production.replaceAll('4704e0fc-e6f7-424e-858a-9b34deacc107',owner).replace("lower(owner_mail) IS DISTINCT FROM 'b.h.liad311@gmail.com'","lower(owner_mail) IS DISTINCT FROM 'operator@example.invalid'");
async function refusal(body,pattern){
 await assert.rejects(db.exec(body),pattern);await db.exec('ROLLBACK');checks++;
}
try{
 const bootstrap=read('scripts/next-touch-scratch-db/run.sh').split("<<'SQL'\n")[1].split('\nSQL\n')[0];
 await db.exec(bootstrap);await db.exec('alter table auth.users add column if not exists email_confirmed_at timestamptz');
 // The release was published against exactly the 43 installed files; later reviewed follow-ups are verified by their own script.
 const recorded=JSON.parse(read('drizzle/migrations/meta/_journal.json')).entries;ok(recorded.length>=43);
 const journal=recorded.slice(0,43);ok(journal.length===43);
 await db.exec('create schema drizzle;create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint not null)');
 for(const entry of journal){
  step=entry.tag;const body=read('drizzle/migrations/'+entry.tag+'.sql');
  await db.exec('BEGIN;\n'+body.replaceAll('--> statement-breakpoint','')+'\nCOMMIT;');
  await db.query('insert into drizzle.__drizzle_migrations(hash,created_at) values ($1,$2)',[createHash('sha256').update(body).digest('hex'),entry.when]);
  if(entry.idx===31){
 await db.exec("insert into public.organizations(name) values ('Release fixture')");
 await db.query("insert into auth.users(id,email,email_confirmed_at) values ($1,'operator@example.invalid',now()),($2,'other@example.invalid',now())",[owner,other]);
 await db.query("insert into public.user_roles(user_id,role) values ($1,'owner')",[owner]);
 await db.query("update public.account_access set state='approved' where user_id=$1",[owner]);
  }
 }
 step='synthetic operator';

 await db.exec("set role authenticated;set request.jwt.claims='"+JSON.stringify({role:'authenticated',sub:owner})+"'");
 const team=await val("select public.owner_create_team('Release fixture team') as v");
 await db.exec('reset role');
 await db.query("insert into public.team_memberships(organization_id,team_id,user_id,role,assigned_by) select organization_id,id,$1,'coach',$1 from public.teams where id=$2",[owner,team]);
 const before=await val("select jsonb_agg(to_jsonb(a) order by a.user_id)::text as v from public.account_access a");
 ok(await val('select public.match_stat_enabled() as v')===false);
 step='wrong deployment owner';await refusal(production,/deployment owner mismatch/);
 ok(await val('select count(*)::int as v from public.legal_documents')===0);
 step='drift';const first=(await db.query('select hash from drizzle.__drizzle_migrations where id=1')).rows[0].hash;
 await db.exec("update drizzle.__drizzle_migrations set hash='changed' where id=1");
 await refusal(fixture,/fingerprint mismatch/);
 await db.query('update drizzle.__drizzle_migrations set hash=$1 where id=1',[first]);
 step='publish exact reviewed release';await db.exec(fixture);
 ok(await val('select public.nt_private_beta_ready() as v'));
 ok(await val('select public.match_stat_enabled() as v'));
 ok(await val("select public.access_invitation_prerequisites_met('"+owner+"','coach') as v"));
 ok(await val('select count(*)::int as v from public.legal_documents where approved')===6);
 ok(await val('select count(*)::int as v from public.child_explanations where approved')===3);
 ok(await val('select count(*)::int as v from public.consent_texts where approved')===9);
 ok(await val("select count(*)::int as v from public.consent_texts where purpose='publication' and approved")===0);
 ok(await val('select count(*)::int as v from public.legal_receipts')===2);
 ok(await val('select count(*)::int as v from public.consent_history')===0);
 ok(await val('select count(*)::int as v from public.match_stat_decisions')===0);
 ok(await val("select jsonb_agg(to_jsonb(a) order by a.user_id)::text as v from public.account_access a")===before);
 step='idempotent repeat';await db.exec(fixture);
 ok(await val('select count(*)::int as v from public.legal_receipts')===2);
 ok(await val('select count(*)::int as v from public.legal_documents')===6);
 step='mismatched already published body';await refusal(fixture.replace('These are the closed beta terms prepared for publication.','A changed unreviewed sentence.'),/differs from reviewed/);
 step='foreign account isolation';await db.exec("set role authenticated;set request.jwt.claims='"+JSON.stringify({role:'authenticated',sub:other})+"'");
 ok(await val('select count(*)::int as v from public.legal_receipts')===0);
 ok(await val('select public.has_approved_access() as v')===false);
 await db.exec('reset role;set role anon');
 await assert.rejects(db.exec('select public.nt_private_beta_ready()'),/permission denied/);checks++;
 ok(await val('select count(*)::int as v from public.legal_documents')===6);
 await db.exec('reset role');
 console.log('PRIVATE BETA PUBLICATION PASS checks='+checks+'; synthetic-only; owner selector, hashes, exact bodies, repeat, own receipts, foreign isolation; hosted not run');
}catch(e){console.error('PRIVATE BETA PUBLICATION FAIL step='+step+' '+String(e.message).slice(0,240));process.exitCode=1}
finally{await db.close()}

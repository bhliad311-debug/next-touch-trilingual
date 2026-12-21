// Offline, fresh in-memory PostgreSQL, synthetic auth only. Run from repository root.
// Requires @electric-sql/pglite@0.6.3 externally. No provider, Storage or PostgREST.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const db=new PGlite(),read=p=>readFileSync(p,'utf8');
const stages=JSON.parse(read('drizzle/migrations/meta/_journal.json')).entries;
const py=snippet=>execFileSync('python3',['-c','import sys;sys.path.insert(0,"scripts/next-touch-integration");import lib,content_fixture;'+snippet],{encoding:'utf8',maxBuffer:16*1024*1024});
let step='bootstrap';
try{
 const bootstrap=read('scripts/next-touch-scratch-db/run.sh').split("<<'SQL'\n")[1].split('\nSQL\n')[0];
 await db.exec(bootstrap);
 await db.exec('ALTER TABLE auth.users ADD COLUMN email_confirmed_at timestamptz');
 for(const {tag} of stages){
   step=tag; await db.exec('BEGIN;\n'+read('drizzle/migrations/'+tag+'.sql').replaceAll('--> statement-breakpoint','')+'\nCOMMIT;');
 }
 console.log(stages.length,'migrations');
 step='content';await db.exec("INSERT INTO public.organizations(name) VALUES ('scratch fixture')");await db.exec(py('print(content_fixture.render(lib.REPO))'));
 console.log('content OK');
 const val=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.v;
 const owner=await val("insert into auth.users(email,email_confirmed_at) values ('owner@example.invalid',now()) returning id as v");
 await db.query("insert into public.user_roles(user_id,role) values ($1,'owner')",[owner]);
 await db.query("update public.account_access set state='approved' where user_id=$1",[owner]);
 const drafts=JSON.parse(py('print(lib.json.dumps(lib.DRAFTS+["beta-08c-personal-entry.sql"]))'));
 for(const draft of drafts){
   step=draft; await db.exec(draft.startsWith('beta-08c')?read('docs/drafts/'+draft).split('-- Rollback only')[0]:py('print(lib.forward('+JSON.stringify(draft)+'))'));console.log(step,'OK');
 }
 step='personal family path';
 await db.exec(read('scripts/next-touch-integration/synthetic-prerequisites.sql'));
 const account=async name=>val("insert into auth.users(email,email_confirmed_at) values ($1,now()) returning id as v",[name+'@example.invalid']);
 const parent=await account('parent'),other=await account('different');
 const as=async uid=>db.exec(`reset role;set role authenticated;set request.jwt.claims='{"role":"authenticated","sub":"${uid}"}'`);
 await as(owner);
 const team=await val("select public.owner_create_team('Example') as v");
 await db.exec('reset role');
 const child=await val("insert into public.athletes(team_id,organization_id,name,age_group) select $1,id,'Example child','minor' from public.organizations where name='scratch fixture' returning id as v",[team]);
 await as(owner);
 await val("select public.owner_verify_eligibility($1,'minor_10_17') as v",[child]);
 const inv=await val("select public.owner_issue_family_invitation($1,'parent',$2,48) as v",[team,child]);
 assert.equal(await val("select public.owner_bind_recipient($1,'parent@example.invalid',$2) as v",[inv.id,parent]),true);
 const claim=()=>val('select public.claim_access_invitation($1) as v',[inv.code]);
 await as(other);await assert.rejects(claim(),/Invitation unavailable/);
 await as(parent);assert.equal((await claim()).ok,true);
 for(const k of ['terms','privacy'])await val("select public.record_legal_receipt(_operation_id=>gen_random_uuid(),_kind=>$1,_version=>'synthetic-1',_locale=>'he',_decision=>'accepted') as v",[k]);
 await as(owner);
 const decide=()=>val("select public.owner_decide_family_invitation($1,'approve',$2,$3,'parent','{}',$4,'Verified in person in synthetic test') as v",[inv.id,parent,team,child]);
 await assert.rejects(decide(),/Prerequisites not met/);
 await db.exec('reset role');await db.exec(read('scripts/next-touch-integration/synthetic-switch-override.sql'));
 await as(owner);await decide();
 await as(parent);assert.equal(await val("select public.has_approved_access() as v"),true);
 await as(other);assert.equal(await val("select public.has_approved_access() as v"),false);
 console.log('Verified synthetic parent, rejected other account, checked default lock then scratch-only positive path');
 step='child invitation and withdrawal';
 await db.exec('reset role');
 const kid=await account('kid');
 for(const purpose of ['participation','data','internal_filming','publication'])
   await db.query("insert into public.consent_texts(organization_id,purpose,locale,version,body,approved,created_by) select id,$1,'he',1,'Synthetic only',true,$2 from public.organizations where name='scratch fixture'",[purpose,owner]);
 await as(owner);
 const ki=await val("select public.owner_issue_family_invitation($1,'trainee',$2,48) as v",[team,child]);
 assert.equal(await val("select public.owner_bind_recipient($1,'kid@example.invalid',null) as v",[ki.id]),true);
 await as(kid);
 assert.equal((await val('select public.claim_access_invitation($1) as v',[ki.code])).ok,true);
 const allowed=()=>val('select public.has_approved_access() as v');
 assert.equal(await allowed(),false);
 await val("select public.acknowledge_child_explanation(_operation_id=>gen_random_uuid(),_version=>'synthetic-1',_locale=>'he') as v");
 await as(parent);
 for(const k of ['terms','privacy'])await val("select public.record_child_document(_operation_id=>gen_random_uuid(),_athlete_id=>$1,_kind=>$2,_version=>'synthetic-1',_locale=>'he',_decision=>'accepted') as v",[child,k]);
 const activate=()=>val("select public.owner_decide_family_invitation($1,'approve',$2,$3,'trainee','{}',$4,null) as v",[ki.id,kid,team,child]);
 await as(owner);await assert.rejects(activate(),/Prerequisites not met/);
 await as(parent);
 for(const purpose of ['participation','data'])await val("select public.sign_athlete_consent(_athlete_id=>$1,_text_id=>(select id from public.consent_texts where purpose=$2 limit 1),_granted=>true) as v",[child,purpose]);
 await as(owner);await activate();
 await as(kid);assert.equal(await allowed(),true);
 await as(other);assert.equal(await val('select count(*)::int as v from public.athletes where id=$1',[child]),0);
 await as(parent);await val("select public.withdraw_athlete_consent(_athlete_id=>$1,_purpose=>'data') as v",[child]);
 await as(kid);assert.equal(await allowed(),false);
 console.log('Child blocked until verified consent, activated, isolated and closed after withdrawal');
}catch(e){console.error(step,e.message,e.detail??'',e.position);process.exitCode=1}finally{await db.close()}

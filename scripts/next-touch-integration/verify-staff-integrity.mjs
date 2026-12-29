// Fresh in-memory SQL engine, synthetic identities only, no network. Replays the repository journal and proves the
// second post-bundle security change (0045): each gap is shown open before it and closed after it.
//   bun scripts/next-touch-integration/verify-staff-integrity.mjs            # journal already records the change
//   NT_EXTRA=/path/change.sql bun scripts/next-touch-integration/verify-staff-integrity.mjs   # rehearse before it is recorded
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
const BEFORE=45;
const read=p=>readFileSync(p,'utf8');const db=new PGlite();let checks=0,step='bootstrap';
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const val=async(q,p)=>(await db.query(q,p)).rows[0]?.v;
const [owner,coach,player]=[1,2,3].map(n=>'00000000-0000-4000-8000-00000000000'+n);
const claims=id=>"set request.jwt.claims='"+JSON.stringify({role:'authenticated',sub:id})+"'";
const as=async id=>{await db.exec('reset role;set role authenticated;'+claims(id))};
// Table owner with a signed-in identity: exercises the row guards where the calling function needs a larger fixture.
const direct=async id=>{await db.exec('reset role;'+claims(id))};
const root=async()=>{await db.exec("reset role;set request.jwt.claims=''")};
const run=async body=>db.exec('BEGIN;\n'+body.replaceAll('--> statement-breakpoint','')+'\nCOMMIT;');
const ok=async(q,p)=>{try{await db.query(q,p)}catch(e){throw new Error(q.slice(0,60)+' :: '+e.message)}checks++};
const no=async(q,p,why=/Forbidden|requires/)=>{await assert.rejects(db.query(q,p),why);checks++};
try{
 await db.exec(read('scripts/next-touch-scratch-db/run.sh').split("<<'SQL'\n")[1].split('\nSQL\n')[0]);await db.exec('alter table auth.users add column if not exists email_confirmed_at timestamptz');
 const journal=JSON.parse(read('drizzle/migrations/meta/_journal.json')).entries;
 const later=process.env.NT_EXTRA?[read(process.env.NT_EXTRA)]:journal.slice(BEFORE,BEFORE+1).map(e=>read('drizzle/migrations/'+e.tag+'.sql'));
 assert.ok(journal.length>=BEFORE&&later.length===1,'the change is neither recorded nor supplied');
 for(const e of journal.slice(0,BEFORE)){step=e.tag;await run(read('drizzle/migrations/'+e.tag+'.sql'));}
 step='fixture';
 await db.query("insert into auth.users(id,email,email_confirmed_at) values ($1,'a@example.invalid',now()),($2,'b@example.invalid',now()),($3,'c@example.invalid',now())",[owner,coach,player]);
 await db.exec('set session_replication_role=replica');
 const one=async(q,p)=>(await db.query(q+' returning id',p)).rows[0].id;
 const org=await one("insert into public.organizations(name) values ('Fixture')");
 const team=await one("insert into public.teams(organization_id,name) values ($1,'Fixture team')",[org]);
 await db.query("insert into public.user_roles(user_id,role) values ($1,'owner')",[owner]);
 await db.query("update public.account_access set state='approved' where user_id in ($1,$2,$3)",[owner,coach,player]);
 for(const [u,r] of [[coach,'coach'],[coach,'trainee'],[player,'trainee']])await db.query('insert into public.team_memberships(organization_id,team_id,user_id,role,assigned_by) values ($1,$2,$3,$4,$5)',[org,team,u,r,owner]);
 const athlete=(name,u)=>one("insert into public.athletes(organization_id,team_id,name,age_group,user_id) values ($1,$2,$3,'adult',$4)",[org,team,name,u]);
 const mine=await athlete('Synthetic coach-player',coach),theirs=await athlete('Synthetic player',player);
 const session=(title,extra='')=>one("insert into public.team_sessions(organization_id,team_id,title,starts_at,minutes,created_by"+(extra?',cancelled_at,cancelled_by,cancel_reason':'')+") values ($1,$2,$3,now()+interval '1 day',60,$4"+extra+')',[org,team,title,owner]);
 const s1=await session('Open'),s2=await session('Forge target'),s3=await session('Cancelled',",now(),'"+owner+"','Synthetic reason'");
 const proto=await one("insert into public.assessment_protocols(organization_id,skill,difficulty,version,texts,created_by) values ($1,'serve','basic',1,'{}',$2)",[org,owner]);
 const seen=await one("insert into public.assessments(athlete_id,team_id,protocol_id,source,successes,attempts,observed_on,recorder_id) values ($1,$2,$3,'measured',1,2,current_date,$4)",[theirs,team,proto,owner]);
 const evidence=()=>one("insert into public.dev_evidence(athlete_id,team_id,kind,statement,assessment_id,confidence,observed_on,created_by) values ($1,$2,'measured','Synthetic',$3,'low',current_date,$4)",[theirs,team,seen,owner]);
 const e1=await evidence(),e2=await evidence();
 await db.query("insert into public.announcements(team_id,organization_id,title,body,locale,author_id,archived_at,archived_by) values ($1,$2,'Live','Synthetic','en',$3,null,null),($1,$2,'Withdrawn','Synthetic','en',$3,now(),$3)",[team,org,owner]);
 const part=async a=>one("insert into public.match_participants(match_id,team_id,organization_id,athlete_id,side,name,added_by) values (gen_random_uuid(),$1,$2,$3,0,'Synthetic',$4)",[team,org,a,owner]);
 const pMine=await part(mine),pTheirs=await part(theirs);
 // Synthetic prerequisites the access rules ask of a player account: verified adult band and current receipts.
 for(const a of [mine,theirs])await db.query("insert into public.athlete_eligibility(athlete_id,team_id,organization_id,band,verified_by) values ($1,$2,$3,'adult',$4)",[a,team,org,owner]);
 for(const kind of ['terms','privacy']){const doc=await one("insert into public.legal_documents(kind,version,locale,body,approved) values ($1,'synthetic-1','en','Synthetic text',true)",[kind]);
  for(const u of [coach,player])await db.query("insert into public.legal_receipts(operation_id,actor_id,subject_id,kind,document_id,version,locale,decision) values (gen_random_uuid(),$1,$1,$2,$3,'synthetic-1','en','accepted')",[u,kind,doc]);}
 await db.exec('set session_replication_role=origin');
 const attend="select public.mark_attendance($1,$2,$3,$4)";
 const assess="select public.record_assessment($1,$2,$3,3,5,'',current_date,$4) as v";
 const jump="insert into public.jump_tests(id,athlete_id,observed_on,shoes,method,reach,approach,block,published,revision) values (gen_random_uuid(),$1,current_date,'shoes','wall',200,'{250}','{240}',true,1)";
 const sample="insert into public.match_skill_samples(id,match_id,set_id,participant_id,skill,result,area,actor_id) values (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),$1,'serve','good','1',$2)";
 const ownGuard=async p=>{try{await db.query(sample,[p,coach]);return false}catch(e){return /own record/.test(String(e.message))}};
 const archived="select count(*)::int as v from public.announcements where archived_at is not null";
 const announce="insert into public.announcements(team_id,organization_id,title,body,locale,author_id,created_at) values ($1,$2,$3,'Synthetic','en',$4,'2001-01-01') returning (created_at>now()-interval '1 hour') as v";
 const handoff="insert into public.staff_handoffs(session_id,team_id,organization_id,body,locale,author_id,created_at) values ($1,$2,$3,'Synthetic','en',$4,'2001-01-01') returning (created_at>now()-interval '1 hour') as v";
 const forge="update public.team_sessions set cancelled_at='2001-01-01',cancelled_by=$2,cancel_reason='' where id=$1";
 const adult="insert into public.athletes(organization_id,team_id,name,age_group) values ($1,$2,$3,$4)";
 const unlink="update public.athletes set user_id=null where id=$1";
 const replies="select count(*)::int as v from public.dev_evidence_responses where evidence_id=$1";

 if(process.env.NT_DEBUG)console.log(await val('select public.family_access_blockers($1)::text as v',[coach]),await val('select public.family_access_blockers($1)::text as v',[player]));
 step='before: open';
 await as(coach);
 await ok(attend,[s1,mine,'attended','']);
 const own=await val(assess,[mine,proto,'measured',true]);checks++;
 await ok("select public.withdraw_dev_evidence($1,'Synthetic reason')",[e1]);await ok("select public.withdraw_dev_evidence($1,'Synthetic reason')",[e1]);
 eq(await val(announce,[team,org,'Backdated',coach]),false);eq(await val(handoff,[s1,team,org,coach]),false);
 await ok(forge,[s2,owner]);eq(await val('select cancelled_by::text as v from public.team_sessions where id=$1',[s2]),owner);
 await ok(adult,[org,team,'Synthetic adult by coach','adult']);
 await as(player);eq(await val(archived),1);
 await as(coach);await ok(unlink,[theirs]);
 // Unlinking alone locks the player out of the team.
 await as(player);eq(await val('select count(*)::int as v from public.announcements'),0);
 await direct(coach);await ok(jump,[mine]);eq(await ownGuard(pMine),false);
 await root();eq(await val(replies,[e1]),2);
 await db.exec('set session_replication_role=replica');
 await db.query("update public.team_sessions set cancelled_at=null,cancelled_by=null,cancel_reason='' where id=$1",[s2]);
 await db.query('update public.athletes set user_id=$2 where id=$1',[theirs,player]);
 await db.exec('set session_replication_role=origin');

 step='apply';for(const body of later)await run(body);

 step='after: closed';
 await as(coach);
 await no(attend,[s1,mine,'absent','Synthetic correction'],/own record/);await ok(attend,[s1,theirs,'attended','']);
 await no(assess,[mine,proto,'measured',true],/own record/);await ok(assess,[theirs,proto,'measured',true]);await ok(assess,[mine,proto,'self_report',false]);
 await no("select public.correct_assessment($1,1,5,5,'',true,'Synthetic correction')",[own],/own record/);
 await ok("select public.correct_assessment($1,1,2,2,'',true,'Synthetic correction')",[seen]);
 await ok("select public.withdraw_dev_evidence($1,'Synthetic reason')",[e1]);await ok("select public.withdraw_dev_evidence($1,'Synthetic reason')",[e2]);
 eq(await val(announce,[team,org,'Pinned',coach]),true);eq(await val(handoff,[s1,team,org,coach]),true);
 await no(forge,[s2,owner],/cancellation/);await no(forge,[s2,coach],/cancellation/);
 await no("update public.team_sessions set cancelled_at=null,cancelled_by=null,cancel_reason='' where id=$1",[s3],/cancellation/);
 await no('update public.team_sessions set cancelled_by=$2 where id=$1',[s3,coach],/cancellation/);
 await no('update public.team_sessions set created_by=$2 where id=$1',[s1,coach],/origin/);
 await no("insert into public.team_sessions(organization_id,team_id,title,starts_at,minutes,created_by,cancelled_at) values ($1,$2,'Born cancelled',now(),60,$3,now())",[org,team,coach],/cancellation/);
 await ok("select public.update_team_record('session',$1,'{\"title\":\"Renamed\"}','')",[s1]);
 await ok("select public.update_team_record('session',$1,'{\"cancel\":true}','Synthetic reason')",[s2]);
 await no(adult,[org,team,'Synthetic adult by coach 2','adult'],/classification/);await ok(adult,[org,team,'Synthetic minor by coach','minor']);
 await no(unlink,[theirs],/owner/);
 eq(await val(archived),1);
 await as(player);eq(await val(archived),0);eq(await val('select count(*)::int as v from public.announcements')>=1,true);
 await as(owner);await ok(adult,[org,team,'Synthetic adult by owner','adult']);await ok(unlink,[theirs]);
 await direct(coach);await no(jump,[mine],/own record/);await ok(jump,[theirs]);eq(await ownGuard(pMine),true);eq(await ownGuard(pTheirs),false);
 await root();
 eq(await val(replies,[e1]),2);eq(await val(replies,[e2]),1);
 eq(await val("select (cancelled_by::text=$2 and cancel_reason='Synthetic reason') as v from public.team_sessions where id=$1",[s2,coach]),true);
 // The assignment function needs reviewed content to reach this point; its guard is checked in the installed source.
 const src=await val("select prosrc as v from pg_proc where proname='assign_workout'");
 eq(/active AND user_id IS DISTINCT FROM auth\.uid\(\)/.test(src)&&/id=ANY\(ids\) AND user_id=auth\.uid\(\)\) THEN RAISE EXCEPTION 'Forbidden'/.test(src),true);
 console.log('STAFF INTEGRITY PASS checks='+checks+'; synthetic-only, in-memory; hosted not run');
}catch(e){console.error('STAFF INTEGRITY FAIL step='+step+' '+String(e.message).slice(0,400));process.exitCode=1}
finally{await db.close()}

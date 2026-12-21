// Isolated Supabase integration. Started only by the manifest/container-verified stack runner.
// Real local GoTrue passwords and tokens, REST, Storage; synthetic accounts/notices/reviewer only.
// No app endpoint, token fabrication, environment fallback, or hosted write is supported.
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import postgres from 'postgres';
import {resolveDbTarget,DB_TEST_MARKER_FILE} from '../../src/test/support/db-target.ts';
let step='target',checks=0,sql;
const ok=(condition)=>{assert.equal(Boolean(condition),true);checks++};
try {
 const input=JSON.parse(readFileSync(0,'utf8'));
 const gate=await resolveDbTarget({env:input.env,readMarker:()=>readFileSync(DB_TEST_MARKER_FILE,'utf8'),fetch});
 if(!gate.ok) throw Error('target refused');
 const {base,key,admin,runMarker}=gate.target;
 const address=new URL(input.db);
 if(!['postgres:','postgresql:'].includes(address.protocol)||address.hostname!=='127.0.0.1'||address.pathname!=='/postgres'||!address.port||address.search||address.hash)throw Error('SQL target refused');
 sql=postgres(input.db,{max:2,onnotice:()=>{},connect_timeout:10});
 ok((await sql`select run_marker from public.next_touch_test_sentinel`)[0]?.run_marker===runMarker);
 const request=async(path,token,method='GET',body)=>{
   const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:`Bearer ${token||key}`,'Content-Type':'application/json'},redirect:'error',...(body===undefined?{}:{body:JSON.stringify(body)})});
   const text=await r.text();let data=null;try{data=text?JSON.parse(text):null}catch{throw Error('invalid response')}
   return {ok:r.ok,status:r.status,data};
 };
 const rpc=async(actor,name,args={})=>request('/rest/v1/rpc/'+name,actor.token,'POST',args);
 const call=async(actor,name,args={})=>{const r=await rpc(actor,name,args);if(!r.ok)throw Object.assign(Error('RPC refused'),{operation:name,code:/^[A-Z0-9]+$/.test(r.data?.code||'')?r.data.code:'HTTP'+r.status});checks++;return r.data};
 const denied=async(actor,name,args={})=>ok(!(await rpc(actor,name,args)).ok);
 const login=async actor=>{
   const r=await request('/auth/v1/token?grant_type=password',null,'POST',{email:actor.email,password:actor.password});
   ok(r.ok&&typeof r.data?.access_token==='string');return {...actor,token:r.data.access_token};
 };
 const account=async label=>{
   const a={email:`nt16-${label}-${randomUUID()}@example.com`,password:randomUUID()+'aA1!'};
   const r=await request('/auth/v1/admin/users',admin,'POST',{...a,email_confirm:true});ok(r.ok&&r.data?.id);return login({...a,id:r.data.id});
 };
 const receipts=async a=>{for(const kind of ['terms','privacy'])await call(a,'record_legal_receipt',{_operation_id:randomUUID(),_kind:kind,_version:'synthetic-1',_locale:'he',_decision:'accepted'})};
 step='preinstall-owner';
 const owner=await account('owner');
 await sql`insert into public.user_roles(user_id,role) values (${owner.id},'owner')`;
 await sql`update public.account_access set state='approved' where user_id=${owner.id}`;
 const team=await call(owner,'owner_create_team',{_name:'Synthetic installed journey'});
 const foreignTeam=await call(owner,'owner_create_team',{_name:'Synthetic unrelated team'});
 const org=(await sql`select organization_id from public.teams where id=${team}`)[0].organization_id;
 step='bundle';
 const manifest=JSON.parse(readFileSync('docs/install/stage-16b/MANIFEST.json','utf8'));
 ok(manifest.install.length===11);
 ok((await sql`select to_regclass('public.access_invitations') is null as empty`)[0].empty);
 for(const entry of manifest.install){
   const body=readFileSync('docs/install/stage-16b/'+entry.file,'utf8');
   ok(createHash('sha256').update(body).digest('hex')===entry.file_sha256);
   await sql.begin(async tx=>tx.unsafe(body));
 }
 await sql.unsafe("NOTIFY pgrst, 'reload schema'");
 // Wait only for the specific newly-created RPC to enter PostgREST's schema cache.
 for(let i=0;i<20;i++){
   const r=await rpc(owner,'owner_personal_entry_ready');
   if(r.ok&&r.data===true)break;
   if(i===19)throw Error('schema reload timeout');
   await new Promise(r=>setTimeout(r,250));
 }
 ok((await call(owner,'my_access_status')).open===true);
 const coach=await account('coach'),parent=await account('parent'),kid=await account('kid'),stranger=await account('stranger');
 const issued=async(actor,role,athlete=null,t=team)=>call(actor,'owner_issue_family_invitation',{_team_id:t,_role:role,_athlete_id:athlete,_hours:48});
 const bind=async(inv,actor)=>ok(await call(owner,'owner_bind_recipient',{_invite:inv.id,_email:actor.email,_expected:actor.id}));
 const decide=(inv,actor,role,athlete=null,note=null)=>({_id:inv.id,_decision:'approve',_expected_user:actor.id,_expected_team:team,_expected_role:role,_expected_scopes:[],_expected_athlete:athlete,_verification_note:note});
 const claim=async(inv,actor)=>ok((await call(actor,'claim_access_invitation',{_code:inv.code})).ok);
 step='coach-default-lock';
 const ci=await issued(owner,'coach');await bind(ci,coach);
 await denied(stranger,'claim_access_invitation',{_code:ci.code});await claim(ci,coach);
 await sql.unsafe(readFileSync('scripts/next-touch-integration/synthetic-prerequisites.sql','utf8'));
 await receipts(coach);
 const ca=decide(ci,coach,'coach',null,'Synthetic owner verified adult staff identity');
 await denied(owner,'owner_decide_family_invitation',ca);
 await sql.unsafe(readFileSync('scripts/next-touch-integration/synthetic-switch-override.sql','utf8'));
 step='coach-personal-approval';
 await denied(owner,'owner_decide_family_invitation',{...ca,_verification_note:''});
 await denied(owner,'owner_decide_family_invitation',{...ca,_expected_team:foreignTeam});
 await call(owner,'owner_decide_family_invitation',ca);
 await denied(owner,'owner_decide_family_invitation',ca);
 ok(await call(await login(coach),'is_team_staff',{_team_id:team}));
 ok(await call(coach,'is_team_staff',{_team_id:foreignTeam})===false);
 await denied(coach,'owner_issue_family_invitation',{_team_id:team,_role:'coach',_athlete_id:null,_hours:48});
 ok((await sql`select count(*)::int as n from public.user_roles where user_id=${coach.id}`)[0].n===0);
 step='family';
 const child=(await sql`insert into public.athletes(team_id,organization_id,name,age_group) values (${team},${org},'Synthetic child','minor') returning id`)[0].id;
 await call(owner,'owner_verify_eligibility',{_athlete_id:child,_band:'minor_10_17'});
 for(const purpose of ['participation','data','internal_filming','publication'])await sql`insert into public.consent_texts(organization_id,purpose,locale,version,body,approved,created_by) values (${org},${purpose},'he',1,'Synthetic only',true,${owner.id})`;
 const pi=await issued(owner,'parent',child);await bind(pi,parent);await claim(pi,parent);await receipts(parent);
 await call(owner,'owner_decide_family_invitation',decide(pi,parent,'parent',child,'Synthetic in-person relationship check'));
 const ki=await issued(owner,'trainee',child);await bind(ki,kid);await claim(ki,kid);
 ok(await call(kid,'has_approved_access')===false);
 await call(kid,'acknowledge_child_explanation',{_operation_id:randomUUID(),_version:'synthetic-1',_locale:'he'});
 for(const kind of ['terms','privacy'])await call(parent,'record_child_document',{_operation_id:randomUUID(),_athlete_id:child,_kind:kind,_version:'synthetic-1',_locale:'he',_decision:'accepted'});
 await denied(owner,'owner_decide_family_invitation',decide(ki,kid,'trainee',child));
 for(const purpose of ['participation','data']){
   const text=(await sql`select id from public.consent_texts where organization_id=${org} and purpose=${purpose} and locale='he'`)[0].id;
   await call(parent,'sign_athlete_consent',{_athlete_id:child,_text_id:text,_granted:true});
 }
 await call(owner,'owner_decide_family_invitation',decide(ki,kid,'trainee',child));
 ok((await call(await login(kid),'my_access_status')).open===true);
 await denied(stranger,'read_athlete_card',{_athlete:child});
 ok((await call(parent,'read_athlete_card',{_athlete:child}))!==null);
 step='reviewed-assignment';
 const plan=randomUUID();
 await sql`insert into public.court_plans(id,team_id,organization_id,title,starts_at,minutes,participants,blocks,created_by) values (${plan},${team},${org},'Synthetic plan',now()+interval '2 days',20,8,'[]',${owner.id})`;
 const reviewer=await account('reviewer');
 const ex=(await sql`insert into public.exercises(organization_id,domain,created_by) values (${org},'court',${owner.id}) returning id`)[0].id;
 const version=(await sql`insert into public.exercise_versions(exercise_id,version,attributes,texts,created_by) values (${ex},1,'{}','{}',${owner.id}) returning id`)[0].id;
 const scope=(await sql`insert into public.content_reviewer_scopes(user_id,domain,locale,basis,granted_by) values (${reviewer.id},'court','he','Synthetic only',${owner.id}) returning id`)[0].id;
 await sql`insert into public.exercise_reviews(version_id,locale,reviewer_id,scope_id,decision) values (${version},'he',${reviewer.id},${scope},'approved')`;
 const dates=(await sql`select (now() at time zone 'Asia/Jerusalem')::date::text as today, ((now() at time zone 'Asia/Jerusalem')::date+1)::text as tomorrow, ((now() at time zone 'Asia/Jerusalem')::date+7)::text as last`)[0];
 const assignment={_operation_id:randomUUID(),_team_id:team,_kind:'volleyball',_source_kind:'court_plan',_source_id:plan,_title:'Synthetic workout',_minutes:20,_snapshot:{items:[{name:'Synthetic exercise',exerciseVersionId:version,sets:1,reps:10,seconds:null,restSec:60,instructions:'Synthetic instructions'}]},_athlete_ids:[child],_whole_team:false,_mode:'personal',_session_id:null,_window_from:dates.today,_window_to:dates.last,_staff_note:'Synthetic confidential staff note'};
 const saved=await call(coach,'assign_workout',assignment);ok(saved.recipients===1);
 ok((await call(coach,'assign_workout',assignment)).replayed===true);
 await denied(parent,'assign_workout',{...assignment,_operation_id:randomUUID()});
 const workouts=await call(await login(kid),'my_workouts');const recipient=workouts.workouts[0].recipientId;
 ok(!JSON.stringify(workouts).includes('confidential'));
 const schedule={_operation_id:randomUUID(),_recipient_id:recipient,_date:dates.tomorrow,_time:'17:30',_revision:1};
 ok(await call(kid,'schedule_my_workout',schedule)===2);ok(await call(kid,'schedule_my_workout',schedule)===2);
 await denied(parent,'schedule_my_workout',{...schedule,_operation_id:randomUUID(),_revision:2});
 ok(await call(kid,'progress_my_workout',{_operation_id:randomUUID(),_recipient_id:recipient,_action:'start',_done:null,_revision:2})===3);
 ok(await call(kid,'progress_my_workout',{_operation_id:randomUUID(),_recipient_id:recipient,_action:'complete',_done:[0],_revision:3})===4);
 const childWork=await call(await login(parent),'child_workouts',{_athlete_id:child});
 ok(childWork[0].state==='completed'&&!JSON.stringify(childWork).includes('confidential'));
 step='youth-match-default-lock';
 await sql`insert into public.match_stat_notices(organization_id,version,he,en,ru) values (${org},1,'Synthetic HE','Synthetic EN','Synthetic RU')`;
 ok((await call(parent,'my_match_stat_notice',{_athlete:child,_locale:'he'})).accepting===false);
 const permission={_athlete:child,_op:randomUUID(),_expected:0,_version:1,_locale:'he',_grant:true};
 await denied(parent,'decide_match_stats',permission);
 await sql.unsafe("CREATE OR REPLACE FUNCTION public.match_stat_enabled() RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT true $$");
 ok(await call(parent,'decide_match_stats',permission)===1);
 await denied(kid,'decide_match_stats',{...permission,_op:randomUUID(),_expected:1});
 await denied(stranger,'my_match_stat_counts',{_athlete:child});
 step='youth-match-scoring';
 const ids=[child];
 for(let i=0;i<5;i++){
   const id=(await sql`insert into public.athletes(team_id,organization_id,name,age_group) values (${team},${org},${'Synthetic adult '+i},'adult') returning id`)[0].id;
   await call(owner,'owner_verify_eligibility',{_athlete_id:id,_band:'adult'});ids.push(id);
 }
 const match=randomUUID();
 const matchArgs={_id:match,_team_id:team,_operation_id:randomUUID(),_revision:0,_match:{kind:'external',away_label:'Synthetic rival',participants:ids.map(athlete_id=>({athlete_id,side:0}))}};
 const savedMatch=await call(coach,'save_match',matchArgs);ok((await call(coach,'save_match',matchArgs)).id===match);
 const cmd=(action,revision,payload={})=>call(coach,'command_match',{_match_id:match,_operation_id:randomUUID(),_revision:revision,_action:action,_payload:payload});
 const started=await cmd('start',savedMatch.revision);
 const parts=await request('/rest/v1/match_participants?match_id=eq.'+match+'&select=id,athlete_id',coach.token);
 ok(parts.ok&&parts.data.length===6);const slots=ids.map(id=>parts.data.find(p=>p.athlete_id===id).id);
 const opened=await cmd('open_set',started.revision,{first_serving_side:1,lineups:{0:{slots}}});
 const set=opened.set_id;
 const revision=(await sql`select revision from public.match_sets where id=${set}`)[0].revision;
 const point={_set_id:set,_operation_id:randomUUID(),_revision:revision,_event:{kind:'rally',winner_side:0,action:'attack_kill',participant_id:slots[0],contact_area:'zone',contact_zone:4}};
 const rally=await call(coach,'record_match_event',point);ok((await call(coach,'record_match_event',point)).event_id===rally.event_id);
 await call(coach,'correct_match_with_observation',{_event_id:rally.event_id,_operation_id:randomUUID(),_revision:1,_patch:{action:'attack_kill',participant_id:slots[0],contact_area:'zone',contact_zone:4},_reason:'Synthetic destination',_detail:{finish:'attack_kill',target:1}});
 await call(coach,'record_other_match_sample',{_id:randomUUID(),_set_id:set,_player:slots[0],_skill:'attack',_result:'defended',_area:'4'});
 ok((await call(kid,'my_match_stat_counts',{_athlete:child})).length===0);
 const finished=await cmd('finish_set',opened.revision,{set_id:set});await cmd('complete',finished.revision);
 const buckets=await call(await login(kid),'my_match_stat_counts',{_athlete:child});
 const total=buckets.reduce((n,b)=>n+b.attempts,0),kills=buckets.filter(b=>b.result==='kill').reduce((n,b)=>n+b.attempts,0);
 ok(total===2&&kills===1&&kills/total===0.5);
 assert.deepEqual(await call(await login(parent),'my_match_stat_counts',{_athlete:child}),buckets);checks++;
 assert.deepEqual(await call(parent,'my_match_stat_landings',{_athlete:child}),[{area:1,attempts:1}]);checks++;
 ok((await request('/rest/v1/match_participants?match_id=eq.'+match+'&select=id',parent.token)).data.length===0);
 step='match-permission-withdrawal';
 ok(await call(parent,'decide_match_stats',{...permission,_op:randomUUID(),_expected:1,_grant:false})===2);
 await denied(kid,'my_match_stat_counts',{_athlete:child});
 ok((await request('/rest/v1/matches?id=eq.'+match+'&select=id',coach.token)).data.length===0);
 ok(await call(parent,'decide_match_stats',{...permission,_op:randomUUID(),_expected:2,_grant:true})===3);
 assert.deepEqual(await call(parent,'my_match_stat_counts',{_athlete:child}),[]);checks++;
 step='storage';
 // Exercise the real local Storage service without media, child data, or permissive bucket policies.
 const bucket='nt16-'+randomUUID();
 ok((await request('/storage/v1/bucket',admin,'POST',{id:bucket,name:bucket,public:false})).ok);
 const path=base+'/storage/v1/object/'+bucket+'/synthetic.txt';
 const upload=await fetch(path,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${admin}`,'Content-Type':'text/plain'},body:'Synthetic disposable storage probe',redirect:'error'});ok(upload.ok);
 const hidden=await fetch(path,{headers:{apikey:key,Authorization:`Bearer ${stranger.token}`},redirect:'error'});ok(!hidden.ok);
 const bytes=await fetch(path,{headers:{apikey:key,Authorization:`Bearer ${admin}`},redirect:'error'});ok(bytes.ok&&(await bytes.text())==='Synthetic disposable storage probe');
 step='same-session-revocation';
 await call(parent,'withdraw_athlete_consent',{_athlete_id:child,_purpose:'data'});
 await denied(kid,'my_workouts');await denied(parent,'child_workouts',{_athlete_id:child});await denied(coach,'read_athlete_card',{_athlete:child});
 ok(await call(kid,'has_approved_access')===false);
 ok((await call(owner,'my_access_status')).open===true);
 step='complete';
 console.log(`FULL STACK: PASS checks=${checks}; original-baseline-separate; real-local-auth-rest-storage; synthetic-notices-reviewer-switches; hosted-and-device-unverified`);
} catch (e) {
 const operation=/^[a-z_]+$/.test(e.operation||'')?e.operation:'none';
 const code=/^[A-Z0-9]+$/.test(e.code||'')?e.code:'ASSERT';
 console.log(`FULL STACK: FAIL step=${step}; checks=${checks}; operation=${operation}; code=${code}; no-hosted-target`);process.exitCode=1;
} finally {if(sql)await sql.end({timeout:5})}

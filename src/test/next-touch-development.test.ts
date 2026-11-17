import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
const base=process.env['SUPABASE_URL'];const admin=process.env['SUPABASE_SERVICE_ROLE_KEY'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
describe.skipIf(!base||!admin||!key)('Personal development loop',{timeout:30000},()=>{
 type Actor={id:string;headers:Record<string,string>};const actors:Actor[]=[];const teams:string[]=[];
 let owner:Actor,coachA:Actor,coachB:Actor,reviewer:Actor,parentA:Actor,learner:Actor,learnerB:Actor,parentB:Actor;let org='',minor='',other='',protocol='',assessment='',report='',evidence='',plan='',v1='',v2='';
 const priv={apikey:admin??'',Authorization:`Bearer ${admin??''}`,'Content-Type':'application/json',Prefer:'return=representation'};
 const request=(p:string,h:Record<string,string>,method='GET',body?:object)=>fetch(base+p,{method,headers:{...h,Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});
 const rpc=(n:string,a:Actor,b:object)=>request('/rest/v1/rpc/'+n,a.headers,'POST',b);
 const get=async(p:string,a:Actor)=>(await request('/rest/v1/'+p,a.headers)).json();
 async function fixture(){const email=`next-touch-dev-${randomUUID()}@example.com`;const password=randomUUID();const u=await(await request('/auth/v1/admin/users',priv,'POST',{email,password,email_confirm:true})).json();const s=await(await request('/auth/v1/token?grant_type=password',{apikey:key??'','Content-Type':'application/json'},'POST',{email,password})).json();const a={id:u.id,headers:{apikey:key??'',Authorization:`Bearer ${s.access_token}`,'Content-Type':'application/json'}};actors.push(a);return a;}
 const report0={_id:null,_revision:0,_kind:'initial',_plan_version_id:null,_difficulty:'receive_panic',_difficulty_text:'I panic when receiving',_enjoyed:'serving',_enjoyed_text:'',_question:'How do I stay calm?',_goal:'calm_reception',_attempted:null,_experience:null};
 const planArgs=(p:string|null,ev:number)=>({_plan_id:p,_athlete_id:minor,_expected_version:ev,_focus:'Calm platform on easy serves',_lessons:[],_exercises:[],_sessions:2,_minutes:15,_equipment:'1 ball, wall',_criterion:'6/10 to target in the same protocol',_review_on:'2026-12-01',_evidence:[evidence]});
 beforeAll(async()=>{owner=await fixture();coachA=await fixture();coachB=await fixture();reviewer=await fixture();parentA=await fixture();learner=await fixture();learnerB=await fixture();parentB=await fixture();
  await request('/rest/v1/user_roles',priv,'POST',{user_id:owner.id,role:'owner'});await request('/rest/v1/account_access?user_id=eq.'+owner.id,priv,'PATCH',{state:'approved'});
  for(const n of ['A','B'])teams.push(await(await rpc('owner_create_team',owner,{_name:'isolated-dev-'+n+'-'+randomUUID()})).json());org=(await(await request('/rest/v1/teams?id=eq.'+teams[0],priv)).json())[0].organization_id;
  for(const [a,role,t] of [[coachA,'coach',0],[coachB,'coach',1],[reviewer,'coach',0],[parentA,'parent',0],[learner,'trainee',0],[learnerB,'trainee',0],[parentB,'parent',0]] as const)expect((await rpc('owner_review_account',owner,{_user_id:a.id,_state:'approved',_role:role,_team_id:teams[t]})).ok).toBe(true);
  expect((await rpc('grant_reviewer_scope',owner,{_user_id:reviewer.id,_domain:'court',_locale:'he',_basis:'Synthetic reviewer'})).ok).toBe(true);
  minor=(await(await request('/rest/v1/athletes',priv,'POST',{team_id:teams[0],organization_id:org,name:'Fictional learner',grade:7,user_id:learner.id})).json())[0].id;
  other=(await(await request('/rest/v1/athletes',priv,'POST',{team_id:teams[0],organization_id:org,name:'Fictional learner B',grade:7,user_id:learnerB.id})).json())[0].id;
  const inv=await(await rpc('issue_guardian_invitation',coachA,{_athlete_id:minor,_guardian_id:parentA.id,_verification_note:'Fictional'})).json();expect((await rpc('accept_guardian_invitation',parentA,{_token:inv.token})).ok).toBe(true);
  const invB=await(await rpc('issue_guardian_invitation',coachA,{_athlete_id:other,_guardian_id:parentB.id,_verification_note:'Fictional'})).json();expect((await rpc('accept_guardian_invitation',parentB,{_token:invB.token})).ok).toBe(true);
  protocol=await(await rpc('create_assessment_protocol',coachA,{_skill:'serve_receive',_difficulty:'basic',_texts:{he:{title:'synthetic'}}})).json();
  assessment=await(await rpc('record_assessment',coachA,{_athlete_id:minor,_protocol_id:protocol,_source:'measured',_successes:4,_attempts:10,_conditions:'easy serve',_observed_on:'2026-11-15',_published:false})).json();},90000);
 afterAll(async()=>{for(const t of teams){for(const tb of ['dev_events','dev_plan_responses','dev_evidence_responses'])await request('/rest/v1/'+tb+'?team_id=eq.'+t,priv,'DELETE');await request('/rest/v1/dev_plans?team_id=eq.'+t,priv,'PATCH',{active_version_id:null});for(const tb of ['dev_plan_versions','dev_plans','dev_evidence','dev_reports','assessments','consent_history','guardian_links','guardian_invitations','athletes','team_memberships'])await request('/rest/v1/'+tb+'?team_id=eq.'+t,priv,'DELETE');await request('/rest/v1/teams?id=eq.'+t,priv,'DELETE');}
  await request('/rest/v1/assessment_protocols?id=eq.'+protocol,priv,'DELETE');for(const a of actors){await request('/rest/v1/content_reviewer_scopes?user_id=eq.'+a.id,priv,'DELETE');await request('/rest/v1/account_review_events?actor_id=eq.'+a.id,priv,'DELETE');await request('/auth/v1/admin/users/'+a.id,priv,'DELETE');}},90000);

 it('learner drafts privately, edits with revision check, then deliberately submits; submitted is frozen',async()=>{
  const r=await(await rpc('save_dev_report',learner,{...report0,_athlete_id:minor,_submit:false})).json();report=r.id;expect(r.state).toBe('draft');
  expect(await get('dev_reports?id=eq.'+report,coachA)).toEqual([]);
  expect((await rpc('save_dev_report',learner,{...report0,_id:report,_athlete_id:minor,_revision:9,_submit:false})).ok).toBe(false);
  const e=await(await rpc('save_dev_report',learner,{...report0,_id:report,_athlete_id:minor,_revision:1,_difficulty_text:'I cannot time my jump',_submit:true})).json();expect(e).toMatchObject({state:'submitted',revision:2});
  expect((await rpc('save_dev_report',learner,{...report0,_id:report,_athlete_id:minor,_revision:2,_submit:false})).ok).toBe(false);
  expect((await get('dev_reports?id=eq.'+report,coachA))[0].difficulty_text).toBe('I cannot time my jump');});
 it('others cannot write or read the report: other learner, parent, cross-team coach',async()=>{
  expect((await rpc('save_dev_report',learnerB,{...report0,_athlete_id:minor,_submit:true})).ok).toBe(false);
  expect((await rpc('save_dev_report',parentA,{...report0,_athlete_id:minor,_submit:true})).ok).toBe(false);
  for(const a of [learnerB,parentA,parentB,coachB])expect(await get('dev_reports?athlete_id=eq.'+minor,a)).toEqual([]);
  expect((await rpc('review_dev_report',coachB,{_id:report,_note:'x'})).ok).toBe(false);});
 it('coach reviews once and builds evidence from matching sources only',async()=>{
  expect((await rpc('review_dev_report',coachA,{_id:report,_note:'Thanks'})).ok).toBe(true);expect((await rpc('review_dev_report',coachA,{_id:report,_note:'again'})).ok).toBe(false);
  expect((await rpc('add_dev_evidence',coachA,{_athlete_id:minor,_kind:'observation',_statement:'x',_report_id:null,_assessment_id:assessment,_confidence:'low',_limitations:'',_observed_on:'2026-11-15',_shared:true})).ok).toBe(false);
  expect((await rpc('add_dev_evidence',coachB,{_athlete_id:minor,_kind:'measured',_statement:'x',_report_id:null,_assessment_id:assessment,_confidence:'low',_limitations:'',_observed_on:'2026-11-15',_shared:true})).ok).toBe(false);
  const s=await rpc('add_dev_evidence',coachA,{_athlete_id:minor,_kind:'self_report',_statement:'Reports panic on reception',_report_id:report,_assessment_id:null,_confidence:'medium',_limitations:'Self-report, one entry',_observed_on:'2026-11-16',_shared:true});expect(s.ok).toBe(true);
  evidence=await(await rpc('add_dev_evidence',coachA,{_athlete_id:minor,_kind:'measured',_statement:'4/10 to target, easy serve',_report_id:null,_assessment_id:assessment,_confidence:'low',_limitations:'Single session, n=10',_observed_on:'2026-11-15',_shared:false})).json();
  expect((await get('dev_evidence?athlete_id=eq.'+minor,learner)).length).toBe(1);for(const a of [learnerB,parentA,coachB])expect(await get('dev_evidence?athlete_id=eq.'+minor,a)).toEqual([]);});
 it('learner can disagree with shared evidence; cannot respond to unshared; coach can withdraw with reason',async()=>{
  const shared=(await get('dev_evidence?athlete_id=eq.'+minor,learner))[0].id;
  expect((await rpc('respond_dev_evidence',learner,{_id:shared,_stance:'disagree',_body:''})).ok).toBe(false);
  expect((await rpc('respond_dev_evidence',learner,{_id:shared,_stance:'disagree',_body:'Only on hard serves'})).ok).toBe(true);
  expect((await rpc('respond_dev_evidence',learner,{_id:evidence,_stance:'agree',_body:''})).ok).toBe(false);
  expect((await get('dev_evidence_responses?evidence_id=eq.'+shared,coachA))[0]).toMatchObject({author_role:'athlete',stance:'disagree'});
  expect((await rpc('withdraw_dev_evidence',coachA,{_id:shared,_reason:''})).ok).toBe(false);});
 it('plan versions are immutable and conflict-checked; minor plan needs a separate scoped reviewer',async()=>{
  const p=await(await rpc('save_dev_plan_version',coachA,planArgs(null,0))).json();plan=p.plan_id;v1=p.version_id;
  expect((await rpc('save_dev_plan_version',coachA,{...planArgs(plan,0)})).ok).toBe(false);
  expect((await rpc('save_dev_plan_version',coachA,{...planArgs(null,0),_exercises:[randomUUID()]})).ok).toBe(false);
  expect((await rpc('save_dev_plan_version',coachB,planArgs(null,0))).ok).toBe(false);
  expect((await get('dev_plan_versions?id=eq.'+v1,learner))).toEqual([]);
  expect((await request('/rest/v1/dev_plan_versions?id=eq.'+v1,coachA.headers,'PATCH',{focus:'x'})).ok).toBe(true);expect((await get('dev_plan_versions?id=eq.'+v1,coachA))[0].focus).toBe('Calm platform on easy serves');
  expect(await(await rpc('transition_dev_plan',coachA,{_version_id:v1,_action:'submit',_note:''})).json()).toBe('pending_review');
  expect((await get('dev_plan_versions?id=eq.'+v1,learner))).toEqual([]);
  expect((await rpc('transition_dev_plan',coachA,{_version_id:v1,_action:'approve',_note:''})).ok).toBe(false);
  expect((await rpc('transition_dev_plan',owner,{_version_id:v1,_action:'approve',_note:''})).ok).toBe(false);
  expect((await rpc('transition_dev_plan',reviewer,{_version_id:v1,_action:'request_changes',_note:''})).ok).toBe(false);
  expect(await(await rpc('transition_dev_plan',reviewer,{_version_id:v1,_action:'request_changes',_note:'Lower the minutes'})).json()).toBe('changes_requested');
  expect(await(await rpc('transition_dev_plan',coachA,{_version_id:v1,_action:'submit',_note:''})).json()).toBe('pending_review');
  expect(await(await rpc('transition_dev_plan',reviewer,{_version_id:v1,_action:'approve',_note:'ok'})).json()).toBe('active');
  expect((await rpc('transition_dev_plan',reviewer,{_version_id:v1,_action:'approve',_note:'ok'})).ok).toBe(false);});
 it('learner and linked parent see the active plan; parent B and coach B do not; learner responds',async()=>{
  expect((await get('dev_plan_versions?id=eq.'+v1,learner)).length).toBe(1);expect((await get('dev_plan_versions?id=eq.'+v1,parentA)).length).toBe(1);
  for(const a of [parentB,coachB,learnerB])expect(await get('dev_plan_versions?id=eq.'+v1,a)).toEqual([]);
  expect((await rpc('respond_dev_plan',parentA,{_version_id:v1,_stance:'accept',_body:''})).ok).toBe(false);
  expect((await rpc('respond_dev_plan',learner,{_version_id:v1,_stance:'question',_body:'Can I use a wall?'})).ok).toBe(true);
  expect(await get('dev_plan_responses?version_id=eq.'+v1,parentA)).toEqual([]);});
 it('follow-up loop: learner reports experience, coach adjusts with a new version, old stays attributable; reject path',async()=>{
  const f=await(await rpc('save_dev_report',learner,{...report0,_athlete_id:minor,_kind:'follow_up',_plan_version_id:v1,_difficulty:null,_difficulty_text:'',_attempted:true,_experience:'easier',_submit:true})).json();expect(f.state).toBe('submitted');
  const p=await(await rpc('save_dev_plan_version',coachA,{...planArgs(plan,1),_focus:'Move feet before contact'})).json();v2=p.version_id;expect(p.version).toBe(2);
  expect((await rpc('transition_dev_plan',coachA,{_version_id:v1,_action:'submit',_note:''})).ok).toBe(false);
  await rpc('transition_dev_plan',coachA,{_version_id:v2,_action:'submit',_note:''});
  expect(await(await rpc('transition_dev_plan',reviewer,{_version_id:v2,_action:'reject',_note:'Not suitable yet'})).json()).toBe('rejected');
  expect((await get('dev_plan_versions?id=eq.'+v1,coachA))[0].status).toBe('active');
  const ev=await get('dev_events?athlete_id=eq.'+minor+'&order=created_at',coachA);expect(ev.map((e:{action:string})=>e.action)).toEqual(expect.arrayContaining(['report_submitted','report_reviewed','evidence_added','evidence_response','plan_version_saved','plan_submit','plan_request_changes','plan_approve','plan_response','plan_reject']));
  expect(ev.every((e:{actor_id:string})=>!!e.actor_id)).toBe(true);for(const a of [learner,parentA])expect(await get('dev_events?athlete_id=eq.'+minor,a)).toEqual([]);});
});

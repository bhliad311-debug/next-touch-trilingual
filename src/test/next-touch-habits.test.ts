import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
const base=process.env['SUPABASE_URL'];const admin=process.env['SUPABASE_SERVICE_ROLE_KEY'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
describe.skipIf(!base||!admin||!key)('Habits, wellness education, adult plans and talk requests',{timeout:60000},()=>{
 type Actor={id:string;headers:Record<string,string>};const actors:Actor[]=[];const teams:string[]=[];
 let owner:Actor,coachA:Actor,coachB:Actor,trainee:Actor,adult:Actor,parent:Actor,reviewer:Actor,pending:Actor;let org='',athlete='';const scopes:string[]=[];const versions:string[]=[];
 const priv={apikey:admin??'',Authorization:`Bearer ${admin??''}`,'Content-Type':'application/json'};
 const request=(p:string,h:Record<string,string>,method='GET',body?:object)=>fetch(base+p,{method,headers:{...h,Prefer:'return=representation,resolution=merge-duplicates'},...(body?{body:JSON.stringify(body)}:{})});
 const rpc=(n:string,a:Actor,b:object)=>request('/rest/v1/rpc/'+n,a.headers,'POST',b);const get=async(p:string,a:Actor)=>(await request('/rest/v1/'+p,a.headers)).json();
 async function fixture(){const email=`next-touch-habits-${randomUUID()}@example.com`;const password=randomUUID();const u=await(await request('/auth/v1/admin/users',priv,'POST',{email,password,email_confirm:true})).json();const s=await(await request('/auth/v1/token?grant_type=password',{apikey:key??'','Content-Type':'application/json'},'POST',{email,password})).json();const a={id:u.id,headers:{apikey:key??'',Authorization:`Bearer ${s.access_token}`,'Content-Type':'application/json'}};actors.push(a);return a;}
 const today=new Date().toISOString().slice(0,10);
 beforeAll(async()=>{owner=await fixture();coachA=await fixture();coachB=await fixture();trainee=await fixture();adult=await fixture();parent=await fixture();reviewer=await fixture();pending=await fixture();
  await request('/rest/v1/user_roles',priv,'POST',{user_id:owner.id,role:'owner'});await request('/rest/v1/account_access?user_id=eq.'+owner.id,priv,'PATCH',{state:'approved'});
  for(const n of ['A','B'])teams.push(await(await rpc('owner_create_team',owner,{_name:'isolated-habits-'+n+'-'+randomUUID()})).json());org=(await(await request('/rest/v1/teams?id=eq.'+teams[0],priv)).json())[0].organization_id;
  for(const [a,role,t] of [[coachA,'coach',teams[0]],[coachB,'coach',teams[1]],[trainee,'trainee',teams[0]],[parent,'parent',teams[1]],[adult,'adult_player',null],[reviewer,'adult_player',null]] as const)expect((await rpc('owner_review_account',owner,{_user_id:a.id,_state:'approved',_role:role,_team_id:t})).ok).toBe(true);
  athlete=(await(await request('/rest/v1/athletes',priv,'POST',{team_id:teams[0],organization_id:org,name:'Fictional trainee',grade:7,user_id:trainee.id})).json())[0].id;
  for(const [u,l] of [[reviewer,'he'],[coachA,'he']] as const)scopes.push(await(await rpc('grant_reviewer_scope',owner,{_user_id:u.id,_domain:'wellness',_locale:l,_basis:'Synthetic test scope, not a real qualification'})).json());},120000);
 afterAll(async()=>{if(versions.length){await request('/rest/v1/wellness_reviews?version_id=in.('+versions.join(',')+')',priv,'DELETE');}
  await request('/rest/v1/wellness_reviews?scope_id=in.('+scopes.join(',')+')',priv,'DELETE');
  for(const v of versions){const row=(await(await request('/rest/v1/wellness_versions?id=eq.'+v,priv)).json())[0];if(row&&row.version>1){await request('/rest/v1/wellness_versions?id=eq.'+v,priv,'DELETE');await request('/rest/v1/wellness_cards?id=eq.'+row.card_id,priv,'PATCH',{current_version:row.version-1});}}
  await request('/rest/v1/content_reviewer_scopes?id=in.('+scopes.join(',')+')',priv,'DELETE');
  for(const t of teams){for(const tb of ['notifications','concern_requests','record_history','athletes','team_memberships'])await request('/rest/v1/'+tb+'?team_id=eq.'+t,priv,'DELETE');await request('/rest/v1/teams?id=eq.'+t,priv,'DELETE');}
  for(const a of actors){for(const tb of ['habit_logs','habit_goals','adult_wellness_items','notifications'])await request('/rest/v1/'+tb+'?user_id=eq.'+a.id,priv,'DELETE');await request('/rest/v1/account_review_events?actor_id=eq.'+a.id,priv,'DELETE');await request('/rest/v1/user_roles?user_id=eq.'+a.id,priv,'DELETE');await request('/auth/v1/admin/users/'+a.id,priv,'DELETE');}},120000);

 it('habits persist privately; unrecorded is absence; opt-out keeps history; pending denied',async()=>{
  expect((await request('/rest/v1/habit_goals',trainee.headers,'POST',{user_id:trainee.id,habit:'hydration',target:'Bottle in bag',reminders:true,reminder_time:'17:00'})).ok).toBe(true);
  expect((await request('/rest/v1/habit_logs',trainee.headers,'POST',{user_id:trainee.id,habit:'hydration',day:today,state:'done'})).ok).toBe(true);
  expect((await request('/rest/v1/habit_logs',trainee.headers,'POST',{user_id:trainee.id,habit:'hydration',day:'2020-01-01',state:'done'})).ok).toBe(false);
  expect((await request('/rest/v1/habit_logs',trainee.headers,'POST',{user_id:coachA.id,habit:'hydration',day:today,state:'done'})).ok).toBe(false);
  expect((await request('/rest/v1/habit_logs',pending.headers,'POST',{user_id:pending.id,habit:'hydration',day:today,state:'done'})).ok).toBe(false);
  for(const a of [coachA,parent,owner])expect(await get('habit_logs?user_id=eq.'+trainee.id,a)).toEqual([]);
  expect((await get('habit_logs?select=state',trainee)).map((x:{state:string})=>x.state)).toEqual(['done']);
  await request('/rest/v1/habit_logs?habit=eq.hydration&day=eq.'+today,trainee.headers,'DELETE');expect(await get('habit_logs?select=state',trainee)).toEqual([]);
  await request('/rest/v1/habit_logs',trainee.headers,'POST',{user_id:trainee.id,habit:'hydration',day:today,state:'skipped'});
  await request('/rest/v1/habit_goals?habit=eq.hydration',trainee.headers,'PATCH',{active:false});
  expect((await get('habit_goals?select=active',trainee))[0].active).toBe(false);expect((await get('habit_logs?select=state',trainee))[0].state).toBe('skipped');});
 it('draft education is hidden from learners until a separate scoped reviewer approves per language',async()=>{
  expect(await get('wellness_versions?select=id',trainee)).toEqual([]);expect(await get('wellness_versions?select=id',adult)).toEqual([]);
  const all=await get('wellness_versions?select=id,card_id,texts&version=eq.1',coachA);expect(all.length).toBeGreaterThanOrEqual(8);
  const cards=await get('wellness_cards?select=id,slug,audience,current_version',trainee);const hydr=cards.find((c:{slug:string})=>c.slug==='hydration_during_practice');const adultCard=cards.find((c:{audience:string})=>c.audience==='adult');
  for(const v of all)expect(Object.keys(v.texts).sort()).toEqual(['en','he','ru']);
  const vid=all.find((v:{card_id:string})=>v.card_id===hydr.id).id;const aid=all.find((v:{card_id:string})=>v.card_id===adultCard.id).id;versions.push(vid,aid);
  expect((await rpc('review_wellness_version',trainee,{_version_id:vid,_locale:'he',_decision:'approved',_note:''})).ok).toBe(false);
  expect((await rpc('review_wellness_version',owner,{_version_id:vid,_locale:'he',_decision:'approved',_note:''})).ok).toBe(false);
  expect((await rpc('review_wellness_version',reviewer,{_version_id:vid,_locale:'ru',_decision:'approved',_note:''})).ok).toBe(false);
  expect((await rpc('review_wellness_version',reviewer,{_version_id:vid,_locale:'he',_decision:'approved',_note:''})).ok).toBe(true);
  expect((await rpc('review_wellness_version',reviewer,{_version_id:aid,_locale:'he',_decision:'approved',_note:''})).ok).toBe(true);
  expect((await get('wellness_versions?select=id',trainee)).map((x:{id:string})=>x.id)).toEqual([vid]);
  expect((await get('wellness_versions?select=id',adult)).map((x:{id:string})=>x.id).sort()).toEqual([vid,aid].sort());
  const nv=await(await rpc('create_wellness_version',coachA,{_card_id:hydr.id,_expected_version:hydr.current_version,_texts:{he:{title:'טיוטה',summary:'s',points:['p'],caution:''}},_sources:'Synthetic test'})).json();versions.push(nv);
  expect((await rpc('create_wellness_version',coachA,{_card_id:hydr.id,_expected_version:hydr.current_version,_texts:{he:{title:'x',summary:'s',points:['p'],caution:''}},_sources:'stale'})).ok).toBe(false);
  expect((await rpc('create_wellness_version',trainee,{_card_id:hydr.id,_expected_version:hydr.current_version+1,_texts:{he:{}},_sources:'x'})).ok).toBe(false);
  expect((await rpc('review_wellness_version',coachA,{_version_id:nv,_locale:'he',_decision:'approved',_note:''})).ok).toBe(false);
  expect((await get('wellness_versions?select=id&id=eq.'+nv,trainee))).toEqual([]);
  expect((await request('/rest/v1/wellness_versions?id=eq.'+vid,priv,'PATCH',{sources:'tamper'})).ok).toBe(false);});
 it('adult private goals and plans: adults only, owner-only visibility, source labelled',async()=>{
  expect((await rpc('save_adult_wellness_item',trainee,{_id:null,_kind:'personal_goal',_title:'x',_body:'',_source:'self',_label:'',_archive:false})).ok).toBe(false);
  const g=await(await rpc('save_adult_wellness_item',adult,{_id:null,_kind:'professional_plan',_title:'Plan from dietitian',_body:'Entered manually',_source:'entered_from_professional',_label:'Fictional dietitian',_archive:false})).json();
  expect((await rpc('save_adult_wellness_item',adult,{_id:null,_kind:'professional_plan',_title:'bad',_body:'',_source:'self',_label:'',_archive:false})).ok).toBe(false);
  expect((await get('adult_wellness_items?select=id,source',adult))[0]).toEqual({id:g,source:'entered_from_professional'});
  for(const a of [owner,coachA,parent,trainee,reviewer])expect(await get('adult_wellness_items?id=eq.'+g,a)).toEqual([]);
  expect((await rpc('save_adult_wellness_item',reviewer,{_id:g,_kind:'professional_plan',_title:'hijack',_body:'',_source:'entered_from_professional',_label:'',_archive:false})).ok).toBe(false);});
 it('talk request requires explicit sharing, reaches only own team staff with a generic notice',async()=>{
  expect((await rpc('raise_concern',trainee,{_team_id:teams[0],_category:'uncomfortable',_body:'x',_share:false})).ok).toBe(false);
  expect((await rpc('raise_concern',trainee,{_team_id:teams[1],_category:'uncomfortable',_body:'x',_share:true})).ok).toBe(false);
  const id=await(await rpc('raise_concern',trainee,{_team_id:teams[0],_category:'talk_to_coach',_body:'Fictional: want to talk after practice',_share:true})).json();
  expect((await get('concern_requests?select=id&id=eq.'+id,coachA)).length).toBe(1);for(const a of [coachB,parent,adult])expect(await get('concern_requests?id=eq.'+id,a)).toEqual([]);
  const n=await get('notifications?select=kind,target_id&kind=eq.concern_raised',coachA);expect(n).toEqual([{kind:'concern_raised',target_id:id}]);expect(JSON.stringify(n)).not.toContain('Fictional');
  expect(await get('notifications?kind=eq.concern_raised',coachB)).toEqual([]);
  expect((await rpc('acknowledge_concern',coachB,{_id:id})).ok).toBe(false);expect((await rpc('acknowledge_concern',trainee,{_id:id})).ok).toBe(false);
  expect((await rpc('acknowledge_concern',coachA,{_id:id})).ok).toBe(true);expect((await get('concern_requests?select=acknowledged_at&id=eq.'+id,trainee))[0].acknowledged_at).not.toBeNull();});
});

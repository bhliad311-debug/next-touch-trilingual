import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
const base=process.env['SUPABASE_URL'];const admin=process.env['SUPABASE_SERVICE_ROLE_KEY'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
describe.skipIf(!base||!admin||!key)('Team and family workflows',{timeout:30000},()=>{
 type Actor={id:string;headers:Record<string,string>};const actors:Actor[]=[];const teams:string[]=[];const texts:string[]=[];
 let owner:Actor,coachA:Actor,coachB:Actor,parentA:Actor,parentA2:Actor,parentB:Actor,pending:Actor,suspended:Actor;let org='',childA='',childA2='',childB='',session='',ann='';
 const priv={apikey:admin??'',Authorization:`Bearer ${admin??''}`,'Content-Type':'application/json',Prefer:'return=representation'};
 const request=(p:string,h:Record<string,string>,method='GET',body?:object)=>fetch(base+p,{method,headers:{...h,Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});
 const rpc=async(n:string,a:Actor,b:object)=>{const r=await request('/rest/v1/rpc/'+n,a.headers,'POST',b);if(!r.ok&&process.env['DBG'])console.log('DBG',n,await r.clone().text());return r;};
 const get=async(p:string,a:Actor)=>(await request('/rest/v1/'+p,a.headers)).json();
 async function fixture(){const email=`next-touch-family-${randomUUID()}@example.com`;const password=randomUUID();const u=await(await request('/auth/v1/admin/users',priv,'POST',{email,password,email_confirm:true})).json();const s=await(await request('/auth/v1/token?grant_type=password',{apikey:key??'','Content-Type':'application/json'},'POST',{email,password})).json();const a={id:u.id,headers:{apikey:key??'',Authorization:`Bearer ${s.access_token}`,'Content-Type':'application/json'}};actors.push(a);return a;}
 const link=async(coach:Actor,child:string,parent:Actor)=>{const inv=await(await rpc('issue_guardian_invitation',coach,{_athlete_id:child,_guardian_id:parent.id,_verification_note:'Fictional verification'})).json();return inv as {token:string;id:string};};
 const mark=(a:Actor,child:string,state:string,reason='')=>rpc('mark_attendance',a,{_session_id:session,_athlete_id:child,_state:state,_reason:reason});
 beforeAll(async()=>{owner=await fixture();coachA=await fixture();coachB=await fixture();parentA=await fixture();parentA2=await fixture();parentB=await fixture();pending=await fixture();suspended=await fixture();
  await request('/rest/v1/user_roles',priv,'POST',{user_id:owner.id,role:'owner'});await request('/rest/v1/account_access?user_id=eq.'+owner.id,priv,'PATCH',{state:'approved'});
  for(const n of ['A','B'])teams.push(await(await rpc('owner_create_team',owner,{_name:'isolated-family-'+n+'-'+randomUUID()})).json());org=(await(await request('/rest/v1/teams?id=eq.'+teams[0],priv)).json())[0].organization_id;
  for(const [a,role,t] of [[coachA,'coach',0],[coachB,'coach',1],[parentA,'parent',0],[parentA2,'parent',0],[parentB,'parent',0],[suspended,'coach',0]] as const)expect((await rpc('owner_review_account',owner,{_user_id:a.id,_state:'approved',_role:role,_team_id:teams[t]})).ok).toBe(true);
  expect((await rpc('owner_review_account',owner,{_user_id:suspended.id,_state:'suspended',_role:null,_team_id:null})).ok).toBe(true);
  for(const [n,v] of [['A','childA'],['A2','childA2'],['B','childB']] as const){const id=(await(await request('/rest/v1/athletes',priv,'POST',{team_id:teams[0],organization_id:org,name:'Fictional child '+n,grade:5})).json())[0].id;if(v==='childA')childA=id;else if(v==='childA2')childA2=id;else childB=id;}
  session=(await(await request('/rest/v1/team_sessions',priv,'POST',{team_id:teams[0],organization_id:org,title:'Sunday synthetic',starts_at:'2026-11-22T16:00:00Z',minutes:60,location:'Hall',created_by:coachA.id})).json())[0].id;
  for(const [c,p] of [[childA,parentA],[childA2,parentA],[childA,parentA2],[childB,parentB]] as const){const i=await link(coachA,c,p);expect((await rpc('accept_guardian_invitation',p,{_token:i.token})).ok).toBe(true);}
  for(const purpose of ['participation','data'])texts.push((await(await request('/rest/v1/consent_texts',priv,'POST',{organization_id:org,purpose,locale:'ru',version:900000+texts.length,body:'Fictional synthetic text, not legal wording',approved:true,created_by:owner.id})).json())[0].id);},120000);
 afterAll(async()=>{for(const t of teams){for(const tb of ['notifications','record_history','attendance_history','attendance','consent_history','guardian_links','guardian_invitations','announcements','session_staff','team_sessions','athletes','team_memberships'])await request('/rest/v1/'+tb+'?team_id=eq.'+t,priv,'DELETE');await request('/rest/v1/teams?id=eq.'+t,priv,'DELETE');}
  await request('/rest/v1/consent_texts?id=in.('+texts.join(',')+')',priv,'DELETE');for(const a of actors){await request('/rest/v1/notifications?user_id=eq.'+a.id,priv,'DELETE');await request('/rest/v1/account_review_events?actor_id=eq.'+a.id,priv,'DELETE');await request('/auth/v1/admin/users/'+a.id,priv,'DELETE');}await request('/rest/v1/organization_settings_history?actor_id=eq.'+owner.id,priv,'DELETE');},120000);

 it('several guardians/children without cross-family disclosure; no internal verification fields',async()=>{
  const mine=(a:Actor)=>get('athletes?select=id&order=name',a).then((r:{id:string}[])=>r.map(x=>x.id).sort());
  expect(await mine(parentA)).toEqual([childA,childA2].sort());expect(await mine(parentA2)).toEqual([childA]);expect(await mine(parentB)).toEqual([childB]);
  for(const p of [parentA,parentB])expect(await get('guardian_links?select=*',p)).toEqual([]);
  expect(await get('guardian_invitations?select=*',parentA)).toEqual([]);
  const rel=await(await rpc('get_guardian_relationships',parentA,{_team_id:teams[0]})).json();expect(JSON.stringify(rel)).not.toContain('verification');expect(rel.every((r:{guardian_id:string})=>r.guardian_id===parentA.id)).toBe(true);});
 it('cannot link by guessing athlete IDs; invitations expire and are single-use',async()=>{
  expect((await rpc('issue_guardian_invitation',parentA,{_athlete_id:childB,_guardian_id:parentA.id,_verification_note:'guess attempt'})).ok).toBe(false);
  expect((await rpc('issue_guardian_invitation',coachB,{_athlete_id:childB,_guardian_id:parentA.id,_verification_note:'cross team'})).ok).toBe(false);
  const i=await link(coachA,childB,parentA);expect((await rpc('accept_guardian_invitation',parentB,{_token:i.token})).ok).toBe(false);
  await request('/rest/v1/guardian_invitations?team_id=eq.'+teams[0]+'&guardian_id=eq.'+parentA.id+'&athlete_id=eq.'+childB,priv,'PATCH',{expires_at:'2026-01-01T00:00:00Z'});
  expect((await rpc('accept_guardian_invitation',parentA,{_token:i.token})).ok).toBe(false);expect(await get('athletes?id=eq.'+childB,parentA)).toEqual([]);
  const j=await link(coachA,childA2,parentA2);expect((await rpc('accept_guardian_invitation',parentA2,{_token:j.token})).ok).toBe(true);expect((await rpc('accept_guardian_invitation',parentA2,{_token:j.token})).ok).toBe(false);});
 it('attendance: missing is not absent; corrections need a reason and stay in history; others cannot mark',async()=>{
  expect((await mark(coachA,childA,'absent')).ok).toBe(true);expect((await mark(coachA,childA,'not_marked')).ok).toBe(false);expect((await mark(coachA,childA,'not_marked','Marked wrong child')).ok).toBe(true);
  for(const a of [coachB,parentA,suspended,pending])expect((await mark(a,childA,'absent')).ok).toBe(false);
  expect((await request('/rest/v1/attendance',coachA.headers,'POST',{session_id:session,athlete_id:childB,team_id:teams[0],organization_id:org,state:'absent',marked_by:coachA.id})).ok).toBe(false);
  const h=await get('attendance_history?athlete_id=eq.'+childA+'&order=recorded_at',coachA);expect(h.map((x:{state:string})=>x.state)).toEqual(['absent','not_marked']);expect(h[1].reason).toBe('Marked wrong child');
  for(const a of [parentA,coachB])expect(await get('attendance_history?athlete_id=eq.'+childA,a)).toEqual([]);});
 it('consent: participation gates attended; withdrawal blocks subsequent marks and keeps history',async()=>{
  expect((await mark(coachA,childA,'attended')).ok).toBe(false);
  expect((await rpc('sign_athlete_consent',parentA,{_athlete_id:childA,_text_id:texts[0],_granted:true})).ok).toBe(true);
  expect((await rpc('sign_athlete_consent',parentB,{_athlete_id:childA,_text_id:texts[0],_granted:true})).ok).toBe(false);
  expect((await rpc('withdraw_athlete_consent',parentB,{_athlete_id:childA,_purpose:'participation'})).ok).toBe(false);
  expect((await mark(coachA,childA,'attended')).ok).toBe(true);
  expect((await rpc('withdraw_athlete_consent',parentA,{_athlete_id:childA,_purpose:'participation'})).ok).toBe(true);
  expect((await mark(coachA,childA2,'attended')).ok).toBe(false);
  const c=await get('consent_history?athlete_id=eq.'+childA+'&purpose=eq.participation&order=signed_at',coachA);expect(c.map((x:{granted:boolean})=>x.granted)).toEqual([true,false]);expect(c[1].signer_id).toBe(parentA.id);
  expect((await mark(coachA,childA,'absent','Withdrawal applied')).ok).toBe(true);expect((await mark(coachA,childA,'attended','retry')).ok).toBe(false);
  expect((await rpc('create_consent_text',owner,{_purpose:'publication',_locale:'he',_version:1,_body:'Draft only text for test',_approved:true})).ok).toBe(false);});
 it('revoked link removes subsequent access and actions but keeps staff audit',async()=>{
  const rel=await(await rpc('get_guardian_relationships',coachA,{_team_id:teams[0]})).json();const l=rel.find((r:{guardian_id:string;athlete_id:string})=>r.guardian_id===parentA2.id&&r.athlete_id===childA);
  expect((await rpc('revoke_guardian_access',coachA,{_id:l.id,_invitation:false})).ok).toBe(true);
  expect(await get('athletes?id=eq.'+childA,parentA2)).toEqual([]);expect((await rpc('sign_athlete_consent',parentA2,{_athlete_id:childA,_text_id:texts[1],_granted:true})).ok).toBe(false);
  expect((await get('athletes?id=eq.'+childA2,parentA2)).length).toBe(1);
  const after=await(await rpc('get_guardian_relationships',coachA,{_team_id:teams[0]})).json();expect(after.find((r:{id:string})=>r.id===l.id).revoked_at).not.toBeNull();});
 it('sessions: edit/cancel keep history, cancelled blocks marks and notifies generically; announcements archive',async()=>{
  expect((await rpc('update_team_record',coachB,{_entity:'session',_id:session,_patch:{title:'x'},_reason:''})).ok).toBe(false);
  expect((await rpc('update_team_record',coachA,{_entity:'session',_id:session,_patch:{title:'Sunday synthetic (hall 2)'},_reason:'Hall change'})).ok).toBe(true);
  expect((await rpc('update_team_record',coachA,{_entity:'session',_id:session,_patch:{cancel:true},_reason:''})).ok).toBe(false);
  expect((await rpc('update_team_record',coachA,{_entity:'session',_id:session,_patch:{cancel:true},_reason:'Hall closed'})).ok).toBe(true);
  expect((await mark(coachA,childB,'absent')).ok).toBe(false);expect((await rpc('update_team_record',coachA,{_entity:'session',_id:session,_patch:{title:'after'},_reason:''})).ok).toBe(false);
  const h=await get('record_history?entity_id=eq.'+session+'&order=created_at',coachA);expect(h.map((x:{reason:string})=>x.reason)).toEqual(['Hall change','Hall closed']);expect(await get('record_history?entity_id=eq.'+session,parentA)).toEqual([]);
  ann=(await(await request('/rest/v1/announcements',coachA.headers,'POST',{team_id:teams[0],organization_id:org,title:'Synthetic',body:'Secret body text',locale:'en',author_id:coachA.id})).json())[0].id;
  expect((await rpc('update_team_record',parentA,{_entity:'announcement',_id:ann,_patch:{},_reason:''})).ok).toBe(false);expect((await rpc('update_team_record',coachA,{_entity:'announcement',_id:ann,_patch:{},_reason:''})).ok).toBe(true);
  expect((await get('announcements?id=eq.'+ann,coachA))[0].archived_at).not.toBeNull();});
 it('notifications: own rows only, generic content, read state; parent B gets nothing about other families',async()=>{
  const n=await get('notifications?select=*&order=created_at',parentA);const kinds=n.map((x:{kind:string})=>x.kind);expect(kinds).toEqual(expect.arrayContaining(['guardian_invitation','session_cancelled','announcement']));
  expect(JSON.stringify(n)).not.toContain('Secret body');expect(JSON.stringify(n)).not.toContain('Fictional child');
  expect(await get('notifications?user_id=eq.'+parentA.id,parentB)).toEqual([]);
  expect(await(await rpc('mark_notifications_read',parentB,{_ids:n.map((x:{id:string})=>x.id)})).json()).toBe(0);
  expect(await(await rpc('mark_notifications_read',parentA,{_ids:[n[0].id]})).json()).toBe(1);expect((await get('notifications?id=eq.'+n[0].id,parentA))[0].read_at).not.toBeNull();
  expect((await get('notifications?select=kind',coachA)).map((x:{kind:string})=>x.kind)).toContain('consent_recorded');});
 it('pending/suspended accounts see nothing; operator settings are owner-only and empty until set',async()=>{
  for(const a of [pending,suspended]){expect(await get('athletes?select=id',a)).toEqual([]);expect(await get('announcements?select=id',a)).toEqual([]);expect(await get('team_sessions?select=id',a)).toEqual([]);}
  expect((await rpc('set_organization_settings',coachA,{_contact:'x@example.com',_retention:'none'})).ok).toBe(false);
  const before=await get('organization_settings?select=*',owner);
  expect((await rpc('set_organization_settings',owner,{_contact:before[0]?.operator_contact??'',_retention:before[0]?.retention_policy??''})).ok).toBe(true);
  expect(await get('organization_settings?select=*',pending)).toEqual([]);expect(await get('organization_settings_history?select=*',coachA)).toEqual([]);});
});

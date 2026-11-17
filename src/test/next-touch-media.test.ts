import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { judgeClip } from '@/lib/next-touch/media-model';
const base=process.env['SUPABASE_URL'];const admin=process.env['SUPABASE_SERVICE_ROLE_KEY'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
const CLIP=readFileSync('src/test/fixtures/synthetic-test-pattern-3s.mp4');
describe.skipIf(!base||!admin||!key)('Private clips: storage, permissions and feedback',{timeout:60000},()=>{
 type Actor={id:string;headers:Record<string,string>};const actors:Actor[]=[];const teams:string[]=[];const texts:string[]=[];const keys:string[]=[];
 let owner:Actor,coachA:Actor,coachB:Actor,parentA:Actor,parentB:Actor;let org='',childA='',childB='';
 const priv={apikey:admin??'',Authorization:`Bearer ${admin??''}`,'Content-Type':'application/json'};
 const request=(p:string,h:Record<string,string>,method='GET',body?:object)=>fetch(base+p,{method,headers:{...h,Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});
 const rpc=(n:string,a:Actor|typeof priv,b:object)=>request('/rest/v1/rpc/'+n,'headers' in a?a.headers:a,'POST',b);
 const val=async(n:string,a:Actor,b:object)=>(await rpc(n,a,b)).json();
 async function fixture(){const email=`next-touch-media-${randomUUID()}@example.com`;const password=randomUUID();const u=await(await request('/auth/v1/admin/users',priv,'POST',{email,password,email_confirm:true})).json();const s=await(await request('/auth/v1/token?grant_type=password',{apikey:key??'','Content-Type':'application/json'},'POST',{email,password})).json();const a={id:u.id,headers:{apikey:key??'',Authorization:`Bearer ${s.access_token}`,'Content-Type':'application/json'}};actors.push(a);return a;}
 const create=(a:Actor,b:Partial<{context:string;team:string|null;subjects:string[];unknown:boolean;req:string}>)=>rpc('create_media_clip',a,{_request_id:b.req??randomUUID(),_context:b.context??'team',_team_id:b.team===undefined?teams[0]:b.team,_subjects:b.subjects??[childA],_unknown_subjects:b.unknown??false,_title:'Synthetic test pattern'});
 /** Same steps as the server functions: signed upload URL, raw PUT, trusted validation. */
 async function upload(id:string,objectKey:string,bytes:Uint8Array<ArrayBuffer>){keys.push(objectKey);const s=await(await fetch(`${base}/storage/v1/object/upload/sign/private-clips/${objectKey}`,{method:'POST',headers:{apikey:admin??'',Authorization:`Bearer ${admin??''}`,'x-upsert':'true'}})).json();const put=await fetch(`${base}/storage/v1${s.url}`,{method:'PUT',headers:{'content-type':'video/mp4','x-upsert':'true'},body:bytes});expect(put.ok).toBe(true);
  const dl=await fetch(`${base}/storage/v1/object/private-clips/${objectKey}`,{headers:priv});const got=new Uint8Array(await dl.arrayBuffer());const v=judgeClip(got);const h=Buffer.from(await crypto.subtle.digest('SHA-256',got)).toString('hex');
  return (await rpc('finish_media_validation',priv,{_clip:id,_ok:v.ok,_mime:v.ok?v.info.mime:'',_size:got.length,_duration_ms:v.ok?v.info.durationMs:0,_sha256:h,_reason:v.ok?'':v.reason})).json();}
 const canPlay=(a:Actor,id:string)=>val('can_play_media_clip',a,{_clip:id});
 let teamClip='',teamKey='';
 beforeAll(async()=>{owner=await fixture();coachA=await fixture();coachB=await fixture();parentA=await fixture();parentB=await fixture();
  await request('/rest/v1/user_roles',priv,'POST',{user_id:owner.id,role:'owner'});await request('/rest/v1/account_access?user_id=eq.'+owner.id,priv,'PATCH',{state:'approved'});
  for(const n of ['A','B'])teams.push(await(await rpc('owner_create_team',owner,{_name:'isolated-media-'+n+'-'+randomUUID()})).json());org=(await(await request('/rest/v1/teams?id=eq.'+teams[0],priv)).json())[0].organization_id;
  for(const [a,role,t] of [[coachA,'coach',0],[coachB,'coach',1],[parentA,'parent',0],[parentB,'parent',0]] as const)expect((await rpc('owner_review_account',owner,{_user_id:a.id,_state:'approved',_role:role,_team_id:teams[t]})).ok).toBe(true);
  for(const n of ['A','B']){const id=(await(await request('/rest/v1/athletes',priv,'POST',{team_id:teams[0],organization_id:org,name:'Fictional child '+n,grade:5})).json())[0].id;if(n==='A')childA=id;else childB=id;}
  for(const [c,p] of [[childA,parentA],[childB,parentB]] as const){const i=await val('issue_guardian_invitation',coachA,{_athlete_id:c,_guardian_id:p.id,_verification_note:'Fictional verification'});expect((await rpc('accept_guardian_invitation',p,{_token:i.token})).ok).toBe(true);}
  texts.push((await(await request('/rest/v1/consent_texts',priv,'POST',{organization_id:org,purpose:'internal_filming',locale:'ru',version:910000,body:'Fictional synthetic text, not legal wording',approved:true,created_by:owner.id})).json())[0].id);
  expect((await rpc('sign_athlete_consent',parentA,{_athlete_id:childA,_text_id:texts[0],_granted:true})).ok).toBe(true);},120000);
 afterAll(async()=>{const ids=(await(await request('/rest/v1/media_clips?select=id&owner_id=in.('+actors.map(a=>a.id).join(',')+')',priv)).json()).map((x:{id:string})=>x.id);
  if(ids.length){const l='in.('+ids.join(',')+')';for(const tb of ['media_annotation_history','media_annotations','media_viewers','media_clip_subjects'])await request('/rest/v1/'+tb+'?clip_id='+l,priv,'DELETE');await request('/rest/v1/media_clips?duplicate_of=not.is.null&id='+l,priv,'DELETE');await request('/rest/v1/media_clips?id='+l,priv,'DELETE');}
  if(keys.length)await fetch(`${base}/storage/v1/object/private-clips`,{method:'DELETE',headers:priv,body:JSON.stringify({prefixes:keys})});
  for(const t of teams){for(const tb of ['notifications','record_history','consent_history','guardian_links','guardian_invitations','athletes','team_memberships'])await request('/rest/v1/'+tb+'?team_id=eq.'+t,priv,'DELETE');await request('/rest/v1/teams?id=eq.'+t,priv,'DELETE');}
  await request('/rest/v1/consent_texts?id=in.('+texts.join(',')+')',priv,'DELETE');for(const a of actors){await request('/rest/v1/notifications?user_id=eq.'+a.id,priv,'DELETE');await request('/rest/v1/account_review_events?actor_id=eq.'+a.id,priv,'DELETE');await request('/auth/v1/admin/users/'+a.id,priv,'DELETE');}},120000);

 it('creation requires identified subjects with filming permission and team scope; retry reuses the same clip',async()=>{
  expect((await create(coachA,{subjects:[childB]})).ok).toBe(false);
  expect((await create(coachA,{unknown:true})).ok).toBe(false);
  expect((await create(coachA,{subjects:[]})).ok).toBe(false);
  expect((await create(coachB,{})).ok).toBe(false);
  expect((await create(parentA,{})).ok).toBe(false);
  const req=randomUUID();const a=await(await create(coachA,{req})).json();const b=await(await create(coachA,{req})).json();
  expect(b.id).toBe(a.id);expect(b.reused).toBe(true);expect(a.object_key).not.toContain(childA);teamClip=a.id;teamKey=a.object_key;
  expect(await canPlay(coachA,teamClip)).toBe(false);// quarantined until validated
  expect((await rpc('finish_media_validation',coachA,{_clip:teamClip,_ok:true,_mime:'video/mp4',_size:1,_duration_ms:1000,_sha256:'x',_reason:''})).ok).toBe(false);});
 it('real storage upload, validation and no direct object access for users',async()=>{
  expect((await upload(teamClip,teamKey,new Uint8Array(CLIP))).status).toBe('available');
  for(const a of [coachA,coachB,parentA]){const r=await fetch(`${base}/storage/v1/object/private-clips/${teamKey}`,{headers:a.headers});expect(r.ok).toBe(false);const l=await fetch(`${base}/storage/v1/object/list/private-clips`,{method:'POST',headers:a.headers,body:JSON.stringify({prefix:'team'})});expect(JSON.stringify(await l.json().catch(()=>[]))).not.toContain(teamClip);}
  const s=await(await fetch(`${base}/storage/v1/object/sign/private-clips/${teamKey}`,{method:'POST',headers:priv,body:JSON.stringify({expiresIn:2})})).json();
  const ok=await fetch(`${base}/storage/v1${s.signedURL}`);expect(ok.status).toBe(200);expect((await ok.arrayBuffer()).byteLength).toBe(CLIP.length);
  await new Promise(r=>setTimeout(r,3500));expect((await fetch(`${base}/storage/v1${s.signedURL}`)).ok).toBe(false);});
 it('cross-team and wrong-family access denied; learner sees only shared learner notes',async()=>{
  expect(await canPlay(coachA,teamClip)).toBe(true);for(const a of [coachB,parentA,parentB])expect(await canPlay(a,teamClip)).toBe(false);
  expect(await(await request('/rest/v1/media_clips?id=eq.'+teamClip,coachB.headers)).json()).toEqual([]);
  expect((await rpc('add_media_annotation',coachA,{_clip:teamClip,_at_ms:1500,_body:'Staff-only: elbow drop',_visibility:'staff',_link_kind:null,_link_id:null})).ok).toBe(true);
  expect((await rpc('add_media_annotation',coachA,{_clip:teamClip,_at_ms:2000,_body:'Nice platform',_visibility:'learner',_link_kind:null,_link_id:null})).ok).toBe(true);
  expect((await rpc('add_media_annotation',coachA,{_clip:teamClip,_at_ms:9000,_body:'beyond end',_visibility:'staff',_link_kind:null,_link_id:null})).ok).toBe(false);
  expect((await rpc('add_media_annotation',coachA,{_clip:teamClip,_at_ms:100,_body:'invented link',_visibility:'staff',_link_kind:'exercise_version',_link_id:randomUUID()})).ok).toBe(false);
  expect((await rpc('add_media_annotation',coachB,{_clip:teamClip,_at_ms:100,_body:'x',_visibility:'staff',_link_kind:null,_link_id:null})).ok).toBe(false);
  expect((await rpc('set_media_sharing',parentA,{_clip:teamClip,_shared:true})).ok).toBe(false);
  expect((await rpc('set_media_sharing',coachA,{_clip:teamClip,_shared:true})).ok).toBe(true);
  expect(await canPlay(parentA,teamClip)).toBe(true);expect(await canPlay(parentB,teamClip)).toBe(false);
  const seen=await(await request('/rest/v1/media_annotations?clip_id=eq.'+teamClip,parentA.headers)).json();expect(seen.map((n:{body:string})=>n.body)).toEqual(['Nice platform']);
  expect(await(await request('/rest/v1/media_annotations?clip_id=eq.'+teamClip,parentB.headers)).json()).toEqual([]);
  const n=(await(await request('/rest/v1/media_annotations?visibility=eq.learner&clip_id=eq.'+teamClip,coachA.headers)).json())[0];
  expect((await rpc('correct_media_annotation',coachA,{_id:n.id,_revision:1,_body:'Nice platform angle',_visibility:'learner',_reason:''})).ok).toBe(false);
  expect((await rpc('correct_media_annotation',coachA,{_id:n.id,_revision:1,_body:'Nice platform angle',_visibility:'learner',_reason:'Clarify wording'})).ok).toBe(true);
  expect((await rpc('correct_media_annotation',coachA,{_id:n.id,_revision:1,_body:'stale',_visibility:'learner',_reason:'stale edit'})).ok).toBe(false);
  const h=await(await request('/rest/v1/media_annotation_history?annotation_id=eq.'+n.id,coachA.headers)).json();expect(h[0].before.body).toBe('Nice platform');
  expect(await(await request('/rest/v1/media_annotation_history?clip_id=eq.'+teamClip,parentA.headers)).json()).toEqual([]);});
 it('duplicate bytes are deduplicated; invalid bytes are rejected',async()=>{
  const d=await(await create(coachA,{})).json();expect((await upload(d.id,d.object_key,new Uint8Array(CLIP))).status).toBe('duplicate');
  const f=await(await create(coachA,{})).json();const r=await upload(f.id,f.object_key,new Uint8Array(4000).fill(7) as Uint8Array<ArrayBuffer>);expect(r.status).toBe('rejected');expect(await canPlay(coachA,f.id)).toBe(false);});
 it('withdrawing filming permission blocks new playback and new notes',async()=>{
  expect((await rpc('withdraw_athlete_consent',parentA,{_athlete_id:childA,_purpose:'internal_filming'})).ok).toBe(true);
  for(const a of [coachA,parentA])expect(await canPlay(a,teamClip)).toBe(false);
  expect((await rpc('add_media_annotation',coachA,{_clip:teamClip,_at_ms:100,_body:'after withdrawal',_visibility:'staff',_link_kind:null,_link_id:null})).ok).toBe(false);
  expect((await create(coachA,{})).ok).toBe(false);});
 it('adult private clips stay separate; viewer grants are revocable; deletion blocks playback',async()=>{
  expect((await create(parentA,{context:'adult_private',team:null,subjects:[]})).ok).toBe(false);
  expect((await create(coachA,{context:'adult_private',team:null,subjects:[childA]})).ok).toBe(false);
  const p=await(await create(coachA,{context:'adult_private',team:null,subjects:[]})).json();expect(p.object_key.startsWith('adult/')).toBe(true);
  expect((await upload(p.id,p.object_key,new Uint8Array(CLIP))).status).toBe('available');// different context, not a duplicate of team media
  expect(await canPlay(coachB,p.id)).toBe(false);expect(await(await request('/rest/v1/media_clips?id=eq.'+p.id,owner.headers)).json()).toEqual([]);
  expect((await rpc('grant_media_viewer',coachB,{_clip:p.id,_grantee:coachB.id})).ok).toBe(false);
  expect((await rpc('grant_media_viewer',coachA,{_clip:p.id,_grantee:coachB.id})).ok).toBe(true);expect(await canPlay(coachB,p.id)).toBe(true);
  const v=(await(await request('/rest/v1/media_viewers?clip_id=eq.'+p.id,coachA.headers)).json())[0];
  expect((await rpc('revoke_media_viewer',coachB,{_id:v.id})).ok).toBe(false);expect((await rpc('revoke_media_viewer',coachA,{_id:v.id})).ok).toBe(true);expect(await canPlay(coachB,p.id)).toBe(false);
  expect((await rpc('remove_media_clip',coachB,{_clip:p.id})).ok).toBe(false);
  expect(await val('remove_media_clip',coachA,{_clip:p.id})).toBe(p.object_key);expect(await canPlay(coachA,p.id)).toBe(false);});
 it('interrupted uploads stay quarantined; stale cleanup touches only abandoned pending rows of that owner',async()=>{
  const x=await(await create(coachA,{context:'adult_private',team:null,subjects:[]})).json();
  expect((await rpc('media_clip_pending_key',coachB,{_clip:x.id})).ok&&await val('media_clip_pending_key',coachB,{_clip:x.id})).toBeFalsy();
  await request('/rest/v1/media_clips?id=eq.'+x.id,priv,'PATCH',{created_at:'2026-01-01T00:00:00Z'});
  expect((await rpc('claim_stale_media_uploads',coachA,{_owner:coachA.id})).ok).toBe(false);
  const claimed=await(await rpc('claim_stale_media_uploads',priv,{_owner:coachA.id})).json();expect(claimed.map((c:{id:string})=>c.id)).toEqual([x.id]);
  const st=await(await request('/rest/v1/media_clips?select=status&id=eq.'+teamClip,priv)).json();expect(st[0].status).toBe('available');
  const cand=await(await rpc('media_retention_candidates',priv,{})).json();expect(cand.some((c:{id:string})=>c.id===x.id)).toBe(true);expect(cand.some((c:{id:string})=>c.id===teamClip)).toBe(false);});
});

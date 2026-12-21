// Synthetic in-memory PostgreSQL only. Provision PGlite 0.6.3 externally, run from repo root.
// Minimal tables, simulated identity and document helpers. This cannot activate the application.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { randomUUID as uuid } from 'node:crypto'
import assert from 'node:assert/strict'
const db = new PGlite()
const [team,org,ath,child,parent,other,second,link,link2,game,peer,owner] = Array.from({length:12},()=>uuid())
const file = name=>readFileSync('docs/drafts/'+name+'.sql','utf8')
const draft=file('beta-08a-match-privacy')
const family=file('beta-02b-family-eligibility')
const helpers=['athlete_band_ok','athlete_permission_state','access_prerequisite_blockers','family_access_blockers','has_approved_access'].map(name=>{
  const re=new RegExp('CREATE (?:OR REPLACE )?FUNCTION public[.]'+name+'[(][^]*?[$][$];')
  return family.match(re)[0]
}).join('\n')
const admin=async sql=>db.exec('reset role;'+sql+';set role authenticated')
const login=who=>admin(`set app.actor='${who}'`)
const one=async(sql,params)=>(await db.query(sql,params)).rows[0].v
const read=(id=ath)=>one('select my_match_stat_counts($1) v',[id])
const notice=(lang='he')=>one('select my_match_stat_notice($1,$2) v',[ath,lang])
const decide=(rev,yes,op=uuid(),v=1)=>one('select decide_match_stats($1,$2,$3,$4,$5,$6) v',[ath,op,rev,v,'he',yes])
const deny=fn=>assert.rejects(fn,/unavailable|permission denied/)
const gate=enabled=>admin(`create or replace function match_stat_enabled() returns boolean language sql stable set search_path='' as $$select ${enabled}$$`)
const guardian=(who,id)=>`insert into guardian_links values ('${id}','${org}','${team}','${ath}','${who}',now(),'${owner}',null)`
try {
  await db.exec(`create role authenticated; create role anon;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$select current_setting('app.actor')::uuid$$;
    create type app_role as enum('parent','trainee','owner','coach','adult_player');
    create table athletes(id uuid,team_id uuid,organization_id uuid,user_id uuid,age_group text,active boolean);
    create table athlete_eligibility(athlete_id uuid,band text,verified_at timestamptz,id uuid);
    create table team_memberships(team_id uuid,organization_id uuid,user_id uuid,role app_role);
    create table account_access(user_id uuid,state text);
    create table user_roles(user_id uuid,role app_role);
    create table guardian_links(id uuid,organization_id uuid,team_id uuid,athlete_id uuid,guardian_id uuid,verified_at timestamptz,verified_by uuid,revoked_at timestamptz);
    create table consent_history(id uuid default gen_random_uuid(),guardian_link_id uuid,signer_id uuid,athlete_id uuid,purpose text,granted boolean,signed_at timestamptz default clock_timestamp(),text_id uuid);
    create table consent_texts(id uuid default gen_random_uuid(),organization_id uuid,purpose text,locale text,approved boolean,version int);
    create table matches(id uuid primary key,team_id uuid,organization_id uuid,status text,started_at timestamptz,revision integer);
    create table match_participants(id uuid,match_id uuid,team_id uuid,organization_id uuid,athlete_id uuid,side int);
    create table match_sets(id uuid,match_id uuid,team_id uuid,status text);
    create function can_manage_matches(uuid) returns boolean language sql as $$select auth.uid()='${owner}'::uuid$$;
    create function legal_receipts_current(uuid) returns boolean language sql as $$select true$$;
    create function child_documents_state(uuid) returns text language sql as $$select 'current'::text$$;
    create function child_ack_current(uuid,uuid) returns boolean language sql as $$select true$$;
    create function athlete_guardian_active(uuid) returns boolean language sql as $$select true$$;
    ${helpers}
    insert into athletes values ('${ath}','${team}','${org}','${child}','minor',true);
    insert into athlete_eligibility values ('${ath}','minor_10_17',now(),gen_random_uuid());
    insert into user_roles values ('${owner}','owner');
    insert into account_access values ${[owner,parent,child,second,other].map(u=>"('"+u+"','approved')").join(',')};
    insert into team_memberships values ('${team}','${org}','${child}','trainee'),
      ${[parent,second,other].map(u=>"( '"+team+"','"+org+"','"+u+"','parent')").join(',')};
    ${guardian(parent,link)};
    insert into consent_texts(organization_id,purpose,locale,approved,version) values
      ('${org}','participation','he',true,1),('${org}','data','he',true,1);
    insert into consent_history(guardian_link_id,signer_id,athlete_id,purpose,granted,text_id)
      select '${link}','${parent}','${ath}',purpose,true,id from consent_texts;
    ${file('beta-07b-player-attempts')}
    ${draft}`)
  const rollback=draft.split('-- ROLLBACK')[1].split('\n').slice(1).map(s=>s.replace(/^-- /,'')).join('\n')
  await db.exec(rollback)
  await db.exec(draft)
  await login(parent)
  await deny(()=>notice())
  await admin(`insert into match_stat_notices values ('${org}',1,'demo-he','demo-en','demo-ru')`)
  for(const lang of ['he','ru','en'])assert.equal((await notice(lang)).text,'demo-'+lang)
  assert.equal((await notice()).decision,null)
  await deny(()=>decide(0,true))
  await deny(()=>read())
  await deny(()=>db.query('select * from match_stat_decisions'))
  await deny(()=>db.query('select match_stat_window($1)',[ath]))
  await gate(true)
  await deny(()=>read())
  const op=uuid()
  const v1=await decide(0,true,op)
  assert.equal(await decide(0,true,op),v1)
  await assert.rejects(()=>decide(0,false,op),/conflict/)
  await assert.rejects(()=>decide(0,false),/refresh required/)
  assert.deepEqual(await read(),[])
  await admin(`insert into matches values ('${game}','${team}','${org}','completed',clock_timestamp(),1)`)
  // Trusted fixtures only. Never authorize production youth writes.
  async function fixture(seq,observation,athlete,area=4){
    await db.exec('reset role')
    const item=athlete?{athleteId:athlete,matchId:game,teamId:team,skill:'attack',result:'kill',area}:null
    await db.query("insert into match_observations(match_id,seq,op,observation,actor,request,sample) values ($1,$2,$3,$4,$5,'{}',$6)",[game,seq,uuid(),observation,owner,item])
    await db.exec('set role authenticated')
  }
  const reassigned=uuid(),undone=uuid()
  await fixture(1,uuid(),ath)
  await fixture(2,uuid(),peer,3)
  await fixture(3,reassigned,ath)
  await fixture(4,reassigned,peer)
  await fixture(5,undone,ath)
  await fixture(6,undone,null)
  const expected=[{game:1,skill:'attack',result:'kill',area:4,attempts:1}]
  const {build}=await import('esbuild')
  const built=await build({entryPoints:['src/lib/next-touch/family-stat-counts.ts'],write:false,bundle:true,platform:'node',format:'esm'})
  const {parseFamilyCounts,familySeries}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))
  for(const actor of [parent,child]){
    await login(actor)
    assert.deepEqual(await read(),expected)
    const {summary}=familySeries(parseFamilyCounts(await read()),'attack')
    assert.equal(summary.zones[0].n,1)
    assert.equal(summary.primary.percent,100)
    await deny(()=>read(peer))
    await deny(()=>db.query('select * from match_observations'))
  }
  await deny(()=>decide(0,true))
  for(const actor of [owner,other]){
    await login(actor)
    await deny(()=>read())
    await deny(()=>notice())
    await deny(()=>decide(0,true))
  }
  await login(child)
  await admin("update matches set status='cancelled'")
  assert.deepEqual(await read(),[])
  await admin("update matches set status='completed';update consent_texts set approved=false where purpose='data'")
  await deny(()=>read())
  await admin("update consent_texts set approved=true")
  assert.deepEqual(await read(),expected)
  await admin(`update account_access set state='suspended' where user_id='${parent}'`)
  await deny(()=>read())
  await admin(`update account_access set state='approved';${guardian(second,link2)}`)
  await deny(()=>read())
  await login(second)
  const no=await decide(0,false)
  await login(parent)
  await deny(()=>read())
  await login(second)
  await decide(no,true)
  assert.deepEqual(await read(),[]) // no retroactive disclosure
  await admin(`update guardian_links set revoked_at=now() where id='${link2}'`)
  await deny(()=>read())
  await login(parent)
  await deny(()=>read()) // remaining signer predates a refusal, require fresh decision
  const renewed=await decide(v1,true)
  assert.deepEqual(await read(),[])
  await gate(false)
  const withdrawn=await decide(renewed,false)
  await gate(true)
  await deny(()=>read())
  await decide(withdrawn,true)
  assert.deepEqual(await read(),[])
  await admin(`insert into match_stat_notices values ('${org}',2,'new-he','new-en','new-ru')`)
  await deny(()=>read())
  assert.equal((await notice()).decision,null)
  await assert.rejects(()=>admin('delete from match_stat_decisions'),/append only/)
  await db.exec('reset role')
  await assert.rejects(()=>db.exec(rollback),/preserve history/)
  await db.exec('rollback')
  console.log('PASS isolated 08A: locked default, signed scope, corrections, family isolation, conflicts, withdrawal, supersession, rollback')
} finally { await db.close() }

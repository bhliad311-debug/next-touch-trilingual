// Standalone synthetic PGlite 0.6.3 rehearsal. No network, service credentials or app DB target.
// Run with a locally provisioned @electric-sql/pglite from repo root. No app dependency required.
import { build } from 'esbuild'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const tmp = mkdtempSync(join(tmpdir(), 'nt-07b-'))
const [coach, other, team, org, match, set, player, athlete, child, minor, wrong, invalid] = Array.from({length:12},()=>randomUUID())
const draft = readFileSync('docs/drafts/beta-07b-player-attempts.sql','utf8')
const eligibility = readFileSync('docs/drafts/beta-02b-family-eligibility.sql','utf8')
  .match(/CREATE FUNCTION public\.athlete_band_ok\([^]*?\$\$;/)[0]
const dbPath = join(tmp, 'pg')
let db = new PGlite(dbPath)
const as = async who => db.exec(`reset role;set app.actor='${who}';set role authenticated;`)
const snapshot = async () => (await db.query('select read_match_observations($1) as data',[match])).rows[0].data
const write = async (args) => (await db.query('select write_match_observation($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as data',args)).rows[0].data
const make = (rev=0, target=null, outcome='kill') => [match,randomUUID(),rev,3,target,set,player,'attack',outcome,'4']
try {
  await db.exec(`
    create role authenticated; create role anon; create schema auth;
    create function auth.uid() returns uuid language sql as $$select current_setting('app.actor')::uuid$$;
    create table staff(id uuid,team uuid);
    insert into staff values('${coach}','${team}');
    create function can_manage_matches(t uuid) returns boolean language sql as
      $$select exists(select from public.staff where id=auth.uid() and team=t)$$;
    create table matches(id uuid primary key,team_id uuid,organization_id uuid,status text,revision int);
    create table match_sets(id uuid primary key,match_id uuid,team_id uuid,status text);
    create table athletes(id uuid primary key,team_id uuid,organization_id uuid,age_group text,active boolean);
    create table athlete_eligibility(athlete_id uuid, band text, verified_at timestamptz default now(),id uuid default gen_random_uuid());
    create table match_participants(id uuid,match_id uuid,team_id uuid,organization_id uuid,athlete_id uuid,side int);
    insert into matches values('${match}','${team}','${org}','live',3);
    insert into match_sets values('${set}','${match}','${team}','live');
    insert into athletes values('${athlete}','${team}','${org}','adult',true),('${minor}','${team}','${org}','minor',true);
    insert into athlete_eligibility(athlete_id,band) values ('${minor}','minor_10_17');
    insert into match_participants values ('${player}','${match}','${team}','${org}','${athlete}',1),
      ('${child}','${match}','${team}','${org}','${minor}',0),('${wrong}','${match}','${invalid}','${org}','${athlete}',0);
    ${eligibility}
  `)
  await db.exec(draft)
  const rollback = draft.split('-- ROLLBACK')[1].split('\n').slice(1).map(s=>s.replace(/^-- /,'')).join('\n')
  await db.exec(rollback)
  await db.exec(draft)
  await db.exec('set role anon')
  await assert.rejects(snapshot,/permission denied/)
  await as(other)
  await assert.rejects(snapshot,/unavailable/)
  await assert.rejects(()=>write(make()),/unavailable/)
  await as(coach)
  await assert.rejects(()=>db.query('select * from match_observations'),/permission denied/)
  await assert.rejects(()=>db.query('delete from match_observations'),/permission denied/)
  await assert.rejects(()=>write(make()),/unavailable/)
  await db.exec(`reset role; insert into athlete_eligibility(athlete_id,band) values ('${athlete}','adult');set role authenticated`)
  for (const [index,value,msg] of [[6,child,/unavailable/],[6,wrong,/unavailable/],[5,invalid,/bad set/],
      [8,'ace',/bad observation/],[9,'7',/bad observation/],[9,null,/bad observation/],[3,2,/refresh required/]]) {
    const q=make();q[index]=value;await assert.rejects(()=>write(q),msg)
  }
  const first=make()
  const saved=await write(first)
  assert.deepEqual(saved,{id:first[1],revision:1})
  await db.close()
  db = new PGlite(dbPath)
  await as(coach)
  assert.deepEqual(await write(first),saved)
  assert.deepEqual(await snapshot(),{revision:1,matchRevision:3,samples:[{
    id:first[1],teamId:team,matchId:match,setId:set,athleteId:athlete,side:1,area:4,skill:'attack',result:'kill'
  }]})
  await assert.rejects(()=>write([...first.slice(0,9),'3']),/operation conflict/)
  await assert.rejects(()=>write(make()),/refresh required/)
  await write(make(1,first[1],'defended'))
  const revised=await snapshot()
  assert.equal(revised.samples.length,1)
  assert.equal(revised.samples[0].result,'defended')
  const undo=[match,randomUUID(),2,3,first[1],null,null,null,null,null]
  await write(undo)
  await write(undo)
  assert.deepEqual(await snapshot(),{revision:3,matchRevision:3,samples:[]})
  await assert.rejects(()=>write(make(3,first[1])),/missing attempt/)
  await write(make(3))
  // Compile the real TypeScript session here; only the transport and auth are simulated.
  const built = await build({entryPoints:['src/lib/next-touch/attempt-session.ts'],write:false,platform:'node',format:'esm',bundle:true})
  const {observationSession} = await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))
  let drop = true
  const session = observationSession(team,match,{
    read: snapshot,
    write: async r=>{
      const result = await write([r._match,r._op,r._expected,r._match_revision,r._target,r._set,r._participant,r._skill,r._result,r._area])
      if(drop){drop=false;throw Error('lost response')}
      return result
    }
  })
  await session.refresh()
  const sample = {participantId:player,setId:set,skill:'attack',area:4,result:'error'}
  await assert.rejects(()=>session.submit({sample}),/lost response/)
  const reload = await session.retry()
  assert.equal(reload.samples.length,2)
  const result = session.totals(athlete,'attack')
  assert.equal(result.primary.percent,50)
  assert.equal(result.efficiency,0)
  assert.equal(result.zones[0].n,2)
  const target = reload.samples[1].id
  await session.submit({target,sample:{...sample,area:2,result:'defended'}})
  assert.equal(session.totals(athlete,'attack').efficiency,50)
  await session.submit({target,sample:null})
  assert.equal(session.totals(athlete,'attack').n,1)
  session.close()
  await db.exec(`reset role; update athletes set active=false; set role authenticated`)
  assert.equal((await snapshot()).samples.length,0)
  await db.exec(`reset role; update athletes set active=true; update matches set status='completed';set role authenticated`)
  await assert.rejects(()=>write(make(7)),/bad set/)
  await db.exec(`reset role; delete from staff;set role authenticated`)
  await assert.rejects(snapshot,/unavailable/)
  await assert.rejects(()=>write(first),/unavailable/)
  await db.exec('reset role')
  await assert.rejects(()=>db.exec(rollback),/history present/)
  await db.exec('rollback')
  assert.equal((await db.query('select count(*)::int n from match_observations')).rows[0].n,7)
  console.log('PASS synthetic 07B disk reopen, access checks, retries, stale writer, correction, undo and rollback')
} finally {
  await db.close()
  rmSync(tmp,{recursive:true,force:true})
}

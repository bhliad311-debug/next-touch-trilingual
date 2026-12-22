// PostgreSQL 17.12 stopped-cluster backup/restore, synthetic data only. No Docker or client tools needed.
// Physical backups here are LOCAL rehearsal artifacts, not Lovable's backup or export format.
import {readFileSync,mkdtempSync,mkdirSync,cpSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import postgres from 'postgres';
import {drizzle} from 'drizzle-orm/postgres-js';
import {migrate} from 'drizzle-orm/postgres-js/migrator';
const pg=process.argv[2];
if(!pg||!path.isAbsolute(pg)||process.getuid?.()===0)throw Error('Absolute local PostgreSQL bin directory and non-root user required');
const root=mkdtempSync(path.join(tmpdir(),'nt16-native-'));const data=path.join(root,'data');
const read=p=>readFileSync(p,'utf8');const identifier=s=>'"'+s.replaceAll('"','""')+'"';let live=false,sql,step='version',checks=0;
const run=(name,args)=>{
 const r=spawnSync(path.join(pg,name),args,{encoding:'utf8',env:{PATH:'/usr/bin:/bin',LANG:'C'},maxBuffer:8*1024*1024});
 if(r.status!==0)throw Error('local native command failed');return r.stdout;
};
const ok=c=>{assert.equal(Boolean(c),true);checks++};
const start=()=>{run('pg_ctl',['-D',data,'-l',path.join(root,'log'),'-o','-c listen_addresses=127.0.0.1 -c unix_socket_directories= -p 55436','-w','start']);live=true;sql=postgres({host:'127.0.0.1',port:55436,username:'postgres',database:'postgres',max:1,onnotice:()=>{}})};
const stop=async()=>{if(sql){await sql.end({timeout:2});sql=null}if(live){run('pg_ctl',['-D',data,'-m','fast','-w','stop']);live=false}};
const snapshot=async()=>{
 const tableNames=await sql`select n.nspname as schema,c.relname as name from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and n.nspname in ('public','auth','drizzle','nt_recipients') order by 1,2`;
 const rows=[];for(const t of tableNames){const x=await sql.unsafe(`select count(*)::int as n,coalesce(md5(string_agg(md5(x::text),'' order by md5(x::text))),'-') as digest from ${identifier(t.schema)}.${identifier(t.name)} x`);rows.push([t.schema,t.name,x[0].n,x[0].digest])}
 const catalog=(await sql.unsafe(`select 'function' k,p.oid::regprocedure::text id,md5(p.prosrc||p.prosecdef::text||coalesce(p.proacl::text,'')) digest from pg_proc p where p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)
 union all select 'policy',tablename||'.'||policyname,md5(cmd||roles::text||coalesce(qual,'')||coalesce(with_check,'')) from pg_policies where schemaname='public'
 union all select 'constraint',conrelid::regclass::text||'.'||conname,md5(pg_get_constraintdef(oid)) from pg_constraint where connamespace='public'::regnamespace
 union all select 'table',c.oid::regclass::text,md5(c.relrowsecurity::text||coalesce(c.relacl::text,'')) from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='r'
 union all select 'trigger',tgrelid::regclass::text||'.'||tgname,md5(pg_get_triggerdef(oid)) from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace) order by 1,2`));
 return JSON.stringify({rows,catalog});
};
const access=async id=>{await sql.unsafe(`set role authenticated;set request.jwt.claims='{"role":"authenticated","sub":"${id}"}'`);try{return (await sql`select public.has_approved_access() as v`)[0].v}finally{await sql.unsafe('reset role')}};
try {
 ok(run('postgres',['--version']).trim()==='postgres (PostgreSQL) 17.12');
 run('initdb',['-D',data,'-U','postgres','-A','trust','--no-locale','-E','UTF8']);start();
 step='originals';
 const bootstrap=read('scripts/next-touch-scratch-db/run.sh').split("<<'SQL'\n")[1].split('\nSQL\n')[0];await sql.unsafe(bootstrap);
 await sql.unsafe('alter table auth.users add column if not exists email_confirmed_at timestamptz');
 const originals=path.join(root,'originals');mkdirSync(path.join(originals,'meta'),{recursive:true});
 const sourceJournal=JSON.parse(read('drizzle/migrations/meta/_journal.json'));
 const originalEntries=sourceJournal.entries.slice(0,32);
 assert.equal(originalEntries.length,32);
 assert.deepEqual(originalEntries.map(e=>e.idx),Array.from({length:32},(_,i)=>i));
 for(const e of originalEntries)writeFileSync(path.join(originals,e.tag+'.sql'),read('drizzle/migrations/'+e.tag+'.sql'));
 writeFileSync(path.join(originals,'meta/_journal.json'),JSON.stringify({...sourceJournal,entries:originalEntries}));
 await migrate(drizzle(sql),{migrationsFolder:originals});
 ok((await sql`select count(*)::int as n from drizzle.__drizzle_migrations`)[0].n===32);
 const owner=(await sql`insert into auth.users(email,email_confirmed_at) values ('native-owner@example.invalid',now()) returning id`)[0].id;
 await sql`insert into public.user_roles(user_id,role) values (${owner},'owner')`;await sql`update public.account_access set state='approved' where user_id=${owner}`;
 const legacy=[];for(let i=0;i<4;i++){const a=(await sql`insert into auth.users(email,email_confirmed_at) values (${'legacy'+i+'@example.invalid'},now()) returning id`)[0].id;await sql`update public.account_access set state='approved' where user_id=${a}`;legacy.push(a);ok(await access(a))}
 const before=await snapshot();await stop();cpSync(data,path.join(root,'before'),{recursive:true});start();
 step='bundle';
 const folder=path.join(root,'migrations');mkdirSync(path.join(folder,'meta'),{recursive:true});
 const journal=JSON.parse(read('drizzle/migrations/meta/_journal.json'));const entries=originalEntries.slice();
 for(const entry of JSON.parse(read('docs/install/stage-16b/MANIFEST.json')).install){
   const body=read('docs/install/stage-16b/'+entry.file);ok(createHash('sha256').update(body).digest('hex')===entry.file_sha256);
   const tag=entry.file.slice(0,-4);writeFileSync(path.join(folder,entry.file),body);
   entries.push({idx:entries.length,version:'7',when:entries.at(-1).when+1,tag,breakpoints:true});
 }
 // Migrator needs originals in its history for correct timestamp progression.
 for(const e of originalEntries)writeFileSync(path.join(folder,e.tag+'.sql'),read('drizzle/migrations/'+e.tag+'.sql'));
 writeFileSync(path.join(folder,'meta/_journal.json'),JSON.stringify({...journal,entries}));
 await migrate(drizzle(sql),{migrationsFolder:folder});
 ok((await sql`select count(*)::int as n from drizzle.__drizzle_migrations`)[0].n===43);
 ok(await access(owner));for(const a of legacy)ok(await access(a)===false);
 ok((await sql`select public.access_invitation_prerequisites_met(null,'coach') as v`)[0].v===false);
 ok((await sql`select public.match_stat_enabled() as v`)[0].v===false);
 await sql.unsafe('reset request.jwt.claims');
 const after=await snapshot();await stop();cpSync(data,path.join(root,'after'),{recursive:true});start();
 step='postinstall-restore';
 await sql`insert into auth.users(email) values ('change-after-backup@example.invalid')`;
 await stop();rmSync(data,{recursive:true});cpSync(path.join(root,'after'),data,{recursive:true});start();
 ok(await snapshot()===after);ok(await access(owner));for(const a of legacy)ok(await access(a)===false);
 step='preinstall-restore';
 await stop();rmSync(data,{recursive:true});cpSync(path.join(root,'before'),data,{recursive:true});start();
 ok(await snapshot()===before);ok((await sql`select to_regclass('public.access_invitations') is null as v`)[0].v);ok(await access(owner));for(const a of legacy)ok(await access(a));
 console.log(`NATIVE RESTORE: PASS checks=${checks}; PostgreSQL-17.12; stopped-cluster-copy; all-row-digests-and-catalogs; pre-and-post-bundle; hosted-restore-unverified`);
} catch(e) {console.log(`NATIVE RESTORE: FAIL step=${step}; checks=${checks}`);process.exitCode=1}
finally{try{await stop();rmSync(root,{recursive:true,force:true})}catch{console.log('NATIVE RESTORE: cleanup-unconfirmed');process.exitCode=1}}

// Run in a scratch copy with @electric-sql/pglite@0.6.3 installed. No external DB connection.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';
const db = new PGlite();
const run = sql => db.exec(sql);
const query = async (sql,args=[]) => (await db.query(sql,args)).rows;
let tests=0;
function eq(x,y){assert.deepEqual(x,y);tests++}
async function deny(fn,pattern){await assert.rejects(fn,pattern);tests++}
const sign = id => run("reset role; set request.user_id='"+id+"'; set role authenticated;");
const record = async (op=uuid(), decision='accepted',version='1',locale='he',kind='terms') =>
 (await query('select public.record_legal_receipt($1,$2,$3,$4,$5) as id',[op,kind,version,locale,decision]))[0].id;
const state = () => query('select * from public.current_legal_state() order by kind');
try {
 await run(`create role anon; create role authenticated; create schema auth;
 grant usage on schema auth to authenticated;
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.user_id', true),'')::uuid $$;`);
 await run(readFileSync(new URL('../docs/drafts/sprint-17-legal-receipts.sql',import.meta.url),'utf8'));
 const a=uuid(),b=uuid(), op=uuid(), alias=uuid();
 await run(`insert into legal_documents(kind,version,locale,body,approved) values
 ('terms','1','he','test',true),('terms','2','he','unapproved',false),
 ('privacy','1','he','test',true),('terms','1','ru','test',true),('terms','1','en','test',true)`);
 await deny(()=>run("insert into legal_documents(kind,version,locale,body,approved) values ('terms','x','en','[[unfinished]]',true)"),/check constraint/);
 await run('set role anon');
 eq((await query('select * from legal_documents')).length,4);
 await deny(()=>record(),/permission denied/);
 await sign(a);
 await deny(()=>record(uuid(),'withdrawn'),/nothing_to_withdraw/);
 await deny(()=>record(uuid(),'accepted','2'),/unavailable_version/);
 await deny(()=>record(uuid(),'accepted','1','fr'),/unavailable_version/);
 const first=await record(op);
 eq(await record(op),first);
 eq(await record(alias),first);
 await deny(()=>record(alias,'declined'),/conflict/);
 eq((await query('select * from legal_receipts')).length,1);
 await deny(()=>run('delete from legal_receipts'),/permission denied/);
 await deny(()=>run("update legal_receipts set decision='declined'"),/permission denied/);
 await deny(()=>run('insert into legal_receipts default values'),/permission denied/);
 await deny(()=>run('select * from legal_operations'),/permission denied/);
 await sign(b);
 eq(await state(),[]);
 eq(await query('select * from legal_receipts'),[]);
 await deny(()=>record(op),/conflict/);
 await record(uuid(),'accepted','1','ru');
 eq((await state())[0].locale,'ru');
 await sign(a);
 await record(uuid(),'declined','1','he','privacy');
 eq((await state()).map(x=>x.decision),['declined','accepted']);
 await run('reset role');
 await deny(()=>run('delete from legal_receipts'),/append_only/);
 await deny(()=>run("update legal_documents set body='overwritten' where approved"),/append_only/);
 await run("insert into legal_documents(kind,version,locale,body,approved) values ('terms','3','he','new text',true)");
 await sign(a);
 eq((await state())[1].is_current,false);
 await deny(()=>record(),/unavailable_version/);
 await deny(()=>record(uuid(),'withdrawn','1','en'),/nothing_to_withdraw/);
 await record(uuid(),'withdrawn');
 eq(await record(alias),first);
 eq((await state())[1].decision,'withdrawn');
 await record(uuid(),'accepted','3');
 eq((await state())[1].is_current,true);
 eq((await query('select * from legal_receipts')).length,4);
 console.log(tests,'checks passed in isolated PostgreSQL (PGlite), synthetic auth only');
} finally {await db.close()}

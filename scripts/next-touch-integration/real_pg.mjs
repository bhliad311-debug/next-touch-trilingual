// Stage 16B: real PostgreSQL bridge for the rehearsal. Loopback throwaway targets only; refuses anything else.
// `connect(url)` gives chain.mjs the two calls it uses (exec, query) on ONE connection, so SET ROLE persists as it
// does in the in-memory engine. Parameters are sent as untyped literals over the simple protocol.
// `bun real_pg.mjs migrate <url> <folder>` applies a migrations folder with Drizzle's own migrator and ledger.
import postgres from 'postgres';
const local=url=>{const u=new URL(url);if(u.hostname!=='127.0.0.1')throw new Error('rehearsal bridge is loopback only');return url};
const q=s=>"'"+String(s).replaceAll("'","''")+"'";
const item=x=>x===null||x===undefined?'NULL':'"'+String(x).replaceAll('\\','\\\\').replaceAll('"','\\"')+'"';
const lit=v=>v===null||v===undefined?'NULL':Array.isArray(v)?q('{'+v.map(item).join(',')+'}'):typeof v==='object'?q(JSON.stringify(v)):q(v);
export async function connect(url){
 // 64-bit integers: a number when safe, as the in-memory engine returns them, so the unchanged assertions compare like with like.
 const int8=x=>{const b=BigInt(x);return b>BigInt(Number.MAX_SAFE_INTEGER)||b<BigInt(Number.MIN_SAFE_INTEGER)?b:Number(b)};
 const sql=postgres(local(url),{max:1,onnotice:()=>{},idle_timeout:0,types:{int8:{to:20,from:[20],serialize:String,parse:int8}}});
 return {
  exec:async text=>{await sql.unsafe(text)},
  query:async(text,params=[])=>({rows:[...await sql.unsafe(params.length?text.replace(/\$(\d+)/g,(_,n)=>lit(params[n-1])):text)]}),
  close:()=>sql.end({timeout:2}),
 };
}
if(process.argv[2]==='migrate'){
 const {drizzle}=await import('drizzle-orm/postgres-js');const {migrate}=await import('drizzle-orm/postgres-js/migrator');
 const sql=postgres(local(process.argv[3]),{max:1,onnotice:()=>{}});
 try{await migrate(drizzle(sql),{migrationsFolder:process.argv[4]});console.log('migrator OK')}
 catch(e){console.error('migrator FAILED:',e.cause?.message??e.message);process.exitCode=1}
 finally{await sql.end({timeout:2})}
}

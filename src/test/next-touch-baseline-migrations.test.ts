import {expect,it} from 'vitest';
import {baselineJournal,FOLLOW_UPS} from './support/baseline-migrations';
const entries=Array.from({length:43},(_,idx)=>({idx,tag:'migration_'+idx}));
function fixture(){
 const files:Record<string,string>={};
 const install=entries.slice(32).map(e=>({file:e.tag+'.sql'}));
 files['docs/install/stage-16b/MANIFEST.json']=JSON.stringify({install});
 for(const e of entries.slice(32)){
  files['drizzle/migrations/'+e.tag+'.sql']='reviewed '+e.idx;
  files['docs/install/stage-16b/'+e.tag+'.sql']='reviewed '+e.idx;
 }
 return files;
}
it('keeps the original prefix without modifying the installed journal',()=>{
 const files=fixture(),journal={entries};
 expect(baselineJournal(journal,p=>files[p]??null).entries).toEqual(entries.slice(0,32));
 expect(journal.entries).toHaveLength(43);
});
it('refuses a changed appended migration, a different order or an unexpected chain',()=>{
 const files=fixture();
 files['drizzle/migrations/migration_32.sql']='changed';
 expect(()=>baselineJournal({entries},p=>files[p]??null)).toThrow('differs');
 expect(()=>baselineJournal({entries:entries.slice(0,42)},p=>files[p]??null)).toThrow('Unexpected');
 const ok=fixture();ok['docs/install/stage-16b/MANIFEST.json']=JSON.stringify({install:entries.slice(32).reverse().map(e=>({file:e.tag+'.sql'}))});
 expect(()=>baselineJournal({entries},p=>ok[p]??null)).toThrow('order');
});
it('preserves the pre-install journal for baseline execution',()=>{
 const journal={entries:entries.slice(0,32)};
 expect(baselineJournal(journal,()=>{throw Error('unexpected read')})).toBe(journal);
});
it('accepts only the listed follow-up after the bundle, and only when its file exists',()=>{
 const files=fixture(),next={idx:43,tag:FOLLOW_UPS[0]!};
 files['drizzle/migrations/'+next.tag+'.sql']='follow-up';
 expect(baselineJournal({entries:[...entries,next]},p=>files[p]??null).entries).toEqual(entries.slice(0,32));
 expect(()=>baselineJournal({entries:[...entries,{idx:43,tag:'0043_something_else'}]},p=>files[p]??null)).toThrow('follow-up');
 delete files['drizzle/migrations/'+next.tag+'.sql'];
 expect(()=>baselineJournal({entries:[...entries,next]},p=>files[p]??null)).toThrow('follow-up');
 expect(()=>baselineJournal({entries:[...entries,next,{idx:44,tag:'0044_extra'}]},p=>files[p]??null)).toThrow('Unexpected');
});

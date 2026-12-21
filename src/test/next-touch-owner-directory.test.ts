import {expect,it} from 'vitest';
import {coachMail,displayName,fullName} from '@/lib/next-touch/owner-directory';
import {filterAccounts,type Admin} from '@/lib/next-touch/owner-model';
const person={id:'1',name:'מיה לוי',user_id:'account',team_id:'team',active:true};
it('requires both name fields and allows compound names across languages',()=>{
 expect(fullName(' מיה  ','לוי כהן')).toBe('מיה לוי כהן');
 expect(fullName('Анна','Иванова')).toBe('Анна Иванова');
 expect(fullName('Jean-Luc',"O’Neill")).toBe('Jean-Luc O’Neill');
 expect(fullName('מיה','')).toBeNull();
 expect(fullName('abcdef07','1234')).toBeNull();
});
it('never matches a person on a guessed or ambiguous identity',()=>{
 expect(displayName([person],'account')).toBe(person.name);
 expect(displayName([person],'other')).toBeNull();
 expect(displayName([{...person,active:false}],'account')).toBeNull();
 expect(displayName([person,{...person,name:'Other Name'}],'account')).toBeNull();
});
it('filters the account directory by linked surname',()=>{
 const admin:Admin={accounts:[{user_id:'account',state:'approved',created_at:'now'}],teams:[],memberships:[],roles:[],events:[],roster:[person]};
 expect(filterAccounts(admin,{query:'לוי',state:''})).toHaveLength(1);
});
it.each(['he','ru','en'] as const)('builds a mail draft only in %s',locale=>{
 const url=new URL(coachMail(locale));expect(url.protocol).toBe('mailto:');expect(url.searchParams.get('body')).toContain('—');
});

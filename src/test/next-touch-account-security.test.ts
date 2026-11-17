import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';

// Integration test uses isolated temporary auth fixtures only. Never log credentials or tokens.
const base = process.env['SUPABASE_URL'];
const admin = process.env['SUPABASE_SERVICE_ROLE_KEY'];
const publishable = process.env['SUPABASE_PUBLISHABLE_KEY'];
describe.skipIf(!base || !admin || !publishable)('Cloud account access rules', () => {
 it('keeps new users pending, denies self-promotion and isolates preferences', async () => {
  if (!base || !admin || !publishable) return;
  const ids: string[] = [];
  const adminHeaders = { apikey: admin, Authorization: `Bearer ${admin}`, 'Content-Type': 'application/json' };
  async function request(path: string, headers: Record<string,string>, method = 'GET', body?: object) {
   return fetch(`${base}${path}`, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  }
  try {
   const password = randomUUID();
   const email = `next-touch-check-${randomUUID()}@example.com`;
   const created = await request('/auth/v1/admin/users',adminHeaders,'POST',{email,password,email_confirm:true,user_metadata:{locale:'ru',role:'owner',is_admin:true}});
   expect(created.ok).toBe(true);
   const a = await created.json(); ids.push(a.id);
   const second = await request('/auth/v1/admin/users',adminHeaders,'POST',{email:`next-touch-check-${randomUUID()}@example.com`,password,email_confirm:true});
   expect(second.ok).toBe(true); const b = await second.json(); ids.push(b.id);
   const login=await request('/auth/v1/token?grant_type=password',{apikey:publishable,'Content-Type':'application/json'},'POST',{email,password});
   expect(login.ok).toBe(true); const session = await login.json();
   const userHeaders={apikey:publishable,Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'};
   const state = async () => (await request('/rest/v1/account_access?select=state',userHeaders)).json();
   expect(await state()).toEqual([{state:'pending'}]);
   expect(await (await request('/rest/v1/user_roles?select=role',userHeaders)).json()).toEqual([]);
   await request(`/rest/v1/account_access?user_id=eq.${a.id}`,userHeaders,'PATCH',{state:'approved'});
   expect(await state()).toEqual([{state:'pending'}]);
   const promote=await request('/rest/v1/user_roles',userHeaders,'POST',{user_id:a.id,role:'owner'});
   expect(promote.ok).toBe(false);
   expect(await (await request(`/rest/v1/profiles?id=eq.${b.id}&select=id`,userHeaders)).json()).toEqual([]);
   await request(`/rest/v1/profiles?id=eq.${b.id}`,userHeaders,'PATCH',{locale:'en'});
   expect(await (await request(`/rest/v1/profiles?id=eq.${b.id}&select=locale`,adminHeaders)).json()).toEqual([{locale:'he'}]);
   await request(`/rest/v1/profiles?id=eq.${a.id}`,userHeaders,'PATCH',{locale:'en'});
   expect(await (await request('/rest/v1/profiles?select=locale',userHeaders)).json()).toEqual([{locale:'en'}]);
   const gate=async () => (await request('/rest/v1/rpc/has_approved_access',userHeaders,'POST',{})).json();
   expect(await gate()).toBe(false);
   for (const status of ['approved','suspended','rejected'] as const) {
    const result=await request(`/rest/v1/account_access?user_id=eq.${a.id}`,adminHeaders,'PATCH',{state:status}); expect(result.ok).toBe(true);
    expect(await gate()).toBe(status==='approved');
   }
  } finally {
   for(const id of ids) { const result=await request(`/auth/v1/admin/users/${id}`,adminHeaders,'DELETE'); expect(result.ok).toBe(true); }
  }
 }, 30000);
});
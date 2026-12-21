// Scratch check only: a loopback stand-in for the gateway of a local database (PostgREST behind /rest/v1 and a minimal
// account API). It is not the disposable stack, proves nothing about the hosted backend and is never imported by the app.
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
const dir = process.env['NT_SCRATCH'] ?? '/tmp/ntpg';
const secret = readFileSync(`${dir}/secret`, 'utf8'); const psql = readFileSync(`${dir}/psql.cmd`, 'utf8').trim().split(' ');
const b64 = (v: string | Buffer) => Buffer.from(v).toString('base64url');
const sign = (claims: object) => { const body = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 7200, ...claims })); return body + '.' + b64(createHmac('sha256', secret).update(body).digest()); };
const service = sign({ role: 'service_role' });
const sql = (text: string, vars: Record<string, string>) => { const r = Bun.spawnSync([...psql, '-At', ...Object.entries(vars).flatMap(([k, v]) => ['-v', `${k}=${v}`]), '-f', '-'], { stdin: Buffer.from(text) }); if (r.exitCode !== 0) throw new Error(r.stderr.toString()); return r.stdout.toString().trim(); };
await Bun.write(`${dir}/keys.json`, JSON.stringify({ base: 'http://127.0.0.1:55441', key: sign({ role: 'anon' }), admin: service, runMarker: 'scratch' }));
Bun.serve({ hostname: '127.0.0.1', port: 55441, async fetch(req) {
  const url = new URL(req.url); const admin = req.headers.get('authorization') === `Bearer ${service}`;
  try {
    if (url.pathname.startsWith('/rest/v1/')) { const h = new Headers(req.headers); h.delete('host'); h.delete('apikey'); const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer(); const r = await fetch('http://127.0.0.1:55440/' + url.pathname.slice(9) + url.search, { method: req.method, headers: h, ...(body ? { body } : {}) }); return new Response(await r.arrayBuffer(), { status: r.status, headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' } }); }
    if (url.pathname === '/auth/v1/admin/users' && req.method === 'POST' && admin) { const b = await req.json() as { email: string; password: string; email_confirm?: boolean }; const id = randomUUID(); sql("INSERT INTO auth.users(id,email,password,email_confirmed_at) VALUES(:'id',:'email',:'password',CASE WHEN :'confirmed'='true' THEN now() END);", { id, email: b.email, password: b.password, confirmed: String(b.email_confirm === true) }); return Response.json({ id, email: b.email }); }
    if (url.pathname.startsWith('/auth/v1/admin/users/') && req.method === 'DELETE' && admin) { sql("DELETE FROM auth.users WHERE id=:'id';", { id: url.pathname.split('/').pop() ?? '' }); return Response.json({}); }
    if (url.pathname === '/auth/v1/token' && req.method === 'POST') { const b = await req.json() as { email: string; password: string }; const id = sql("SELECT id FROM auth.users WHERE email=:'email' AND password=:'password';", { email: b.email, password: b.password }); if (!id) return Response.json({ error: 'invalid' }, { status: 400 }); return Response.json({ access_token: sign({ sub: id, role: 'authenticated', aud: 'authenticated' }) }); }
  } catch (e) { return Response.json({ error: String(e).slice(0, 300) }, { status: 500 }); }
  return Response.json({ error: 'not found' }, { status: 404 });
} });

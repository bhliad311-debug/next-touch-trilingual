// POST-DRAFT INTEGRATION FIXTURE (synthetic, scratch target only). Not a canonical fixture and never part of `test:db`.
// The pinned suites create accounts and approve them without app-terms receipts, which the five-draft policy refuses.
// This setup file adds the one prerequisite an account can supply for itself: right after a suite creates a synthetic
// account, that account signs in through the stand-in gateway and accepts the synthetic approved terms and privacy
// notices as itself, through the normal function. No assertion, suite, baseline number or database rule is changed.
// It supplies nothing a guardian, the owner or a reviewer must supply, so those refusals stay visible.
//
// Second, opt-in part (NT_POST_DRAFT_FAMILY=1, used only together with synthetic-switch-override.sql): the suites open
// a parent or trainee scope through owner_review_account, which the policy refuses by design. So that the rest of each
// suite (coach, roster, calendar, attendance, media, match) can still be exercised under the policy, the fixture walks
// that account through the policy's own path first, with synthetic stand-ins: a labelled synthetic roster athlete in
// that team, the owner's eligibility decision, a family invitation, the account's own claim and the owner's decision.
// The suite's original call is then sent unchanged and its own assertion judges the answer.
const real = globalThis.fetch;
const VERSION = 'synthetic-1';
const tokens = new Map<string, string>(); const done = new Set<string>();
const FAMILY = process.env['NT_POST_DRAFT_FAMILY'] === '1';
const keys = async () => JSON.parse(await (await import('node:fs/promises')).readFile('/tmp/ntpg/keys.json', 'utf8')) as { key: string; admin: string };
async function familyPath(base: string, ownerAuth: string, body: { _user_id: string; _role: string; _team_id: string }) {
  const id = `${body._user_id}/${body._role}/${body._team_id}`; const target = tokens.get(body._user_id); if (done.has(id) || !target) return; done.add(id);
  const k = await keys(); const trusted = { apikey: k.admin, Authorization: `Bearer ${k.admin}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  const as = (auth: string) => ({ apikey: k.key, Authorization: auth, 'Content-Type': 'application/json' });
  const call = async (auth: string, name: string, args: object) => { const r = await real(`${base}/rest/v1/rpc/${name}`, { method: 'POST', headers: as(auth), body: JSON.stringify(args) }); return r.ok ? r.json().catch(() => null) : null; };
  const team = (await (await real(`${base}/rest/v1/teams?id=eq.${body._team_id}&select=organization_id`, { headers: trusted })).json()) as { organization_id: string }[];
  if (!team[0]) return; const minor = body._role === 'parent';
  const made = (await (await real(`${base}/rest/v1/athletes`, { method: 'POST', headers: trusted, body: JSON.stringify({ team_id: body._team_id, organization_id: team[0].organization_id, name: 'Synthetic post-draft fixture athlete', age_group: minor ? 'minor' : 'adult' }) })).json()) as { id: string }[];
  const athlete = made[0]?.id; if (!athlete) return;
  await call(ownerAuth, 'owner_verify_eligibility', { _athlete_id: athlete, _band: minor ? 'minor_10_17' : 'adult' });
  const inv = (await call(ownerAuth, 'owner_issue_family_invitation', { _team_id: body._team_id, _role: body._role, _athlete_id: athlete, _hours: 24 })) as { id: string; code: string } | null; if (!inv) return;
  await call(`Bearer ${target}`, 'claim_access_invitation', { _code: inv.code });
  await call(ownerAuth, 'owner_decide_family_invitation', { _id: inv.id, _decision: 'approve', _expected_user: body._user_id, _expected_team: body._team_id, _expected_role: body._role, _expected_scopes: [], _expected_athlete: athlete, _verification_note: 'Synthetic post-draft fixture verification' });
}
globalThis.fetch = async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
  const url = String(input);
  if (FAMILY && init?.method === 'POST' && url.endsWith('/rest/v1/rpc/owner_review_account') && /^http:\/\/127\.0\.0\.1:\d+\//.test(url)) {
    const b = JSON.parse(String(init.body)) as { _user_id?: string; _state?: string; _role?: string | null; _team_id?: string | null }; const auth = new Headers(init.headers).get('authorization');
    if (b._state === 'approved' && (b._role === 'parent' || b._role === 'trainee') && b._team_id && b._user_id && auth) await familyPath(new URL(url).origin, auth, { _user_id: b._user_id, _role: b._role, _team_id: b._team_id });
  }
  const res = await real(input, init);
  if (!res.ok || init?.method !== 'POST' || !url.endsWith('/auth/v1/admin/users') || !/^http:\/\/127\.0\.0\.1:\d+\//.test(url)) return res;
  const { email, password } = JSON.parse(String(init.body)) as { email: string; password: string }; const base = new URL(url).origin;
  const key = (await keys()).key;
  const login = await real(`${base}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const token = ((await login.json()) as { access_token?: string }).access_token; if (!token) throw new Error('post-draft fixture: stand-in sign-in failed');
  tokens.set(((await res.clone().json()) as { id: string }).id, token);
  for (const kind of ['terms', 'privacy']) {
    const r = await real(`${base}/rest/v1/rpc/record_legal_receipt`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ _operation_id: crypto.randomUUID(), _kind: kind, _version: VERSION, _locale: 'he', _decision: 'accepted' }) });
    if (!r.ok) throw new Error(`post-draft fixture: receipt refused (${kind})`);
  }
  return res;
};

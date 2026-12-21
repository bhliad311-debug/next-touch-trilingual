"""Database cases for docs/drafts/beta-02a-family-access.sql on a throwaway PostgreSQL cluster under a temporary folder.
Unix socket only (no TCP listener), no app credentials, no container, no outbound request. Sign-in is a stand-in:
auth.uid() reads a session setting. Order: every repository migration, the sprint-17 and beta-01 drafts, this draft,
the cases, then the rollback. Every identity and row is synthetic.
Usage: python3 scripts/verify-family-access-draft.py --pg-bin /path/to/postgresql/bin
"""
import argparse, json, os, pwd, shutil, subprocess, tempfile, threading, time, uuid
from pathlib import Path

parser = argparse.ArgumentParser(); parser.add_argument('--pg-bin', required=True); args = parser.parse_args()
bin_dir = Path(args.pg_bin).resolve(strict=True); repo = Path(__file__).resolve().parent.parent
root = Path(tempfile.mkdtemp(prefix='nt-family-')); env = {'PATH': '/usr/bin:/bin', 'HOME': str(root), 'LANG': 'C'}; prefix = []
if os.geteuid() == 0:
    actor = pwd.getpwnam('nobody'); os.chown(root, actor.pw_uid, actor.pw_gid); prefix = ['runuser', '-u', 'nobody', '--']
def run(name, *argv, text=None, check=True):
    return subprocess.run(prefix + [str(bin_dir / name), *map(str, argv)], input=text, env=env, text=True, capture_output=True, check=check)
passed = []
def ok(name, condition, detail=''):
    if not condition: raise AssertionError(f'FAIL: {name} {detail}')
    passed.append(name); print('PASS:', name)

BOOT = """CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.uid', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
"""
started = False
try:
    run('initdb', '-D', root / 'data', '-A', 'trust', '--no-locale')
    run('pg_ctl', '-D', root / 'data', '-l', root / 'server.log', '-o', f'-h "" -k {root} -p 55437', '-w', 'start'); started = True
    user = 'nobody' if prefix else pwd.getpwuid(os.geteuid()).pw_name
    pg = ['-h', root, '-p', '55437', '-U', user, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-q']
    def admin(sql, check=True): return run('psql', *pg, text=sql, check=check)
    def one(sql): return admin(sql).stdout.strip()
    def as_user(uid, sql, role='authenticated'):
        head = f"SET request.uid='{uid}'; " if uid else ''
        r = run('psql', *pg, text=f"{head}SET ROLE {role};\n{sql}", check=False); return r.returncode == 0, r.stdout.strip(), r.stderr.strip()
    def value(uid, sql):
        good, out, err = as_user(uid, sql)
        if not good: raise AssertionError(f'unexpected failure: {err[:400]}')
        return out
    def refused(uid, sql, role='authenticated'): return not as_user(uid, sql, role)[0]
    admin(BOOT)
    migrations = sorted((repo / 'drizzle/migrations').glob('*.sql'))
    for m in migrations: admin('BEGIN;\n' + m.read_text().replace('--> statement-breakpoint', '') + '\nCOMMIT;')
    for name in ('sprint-17-legal-receipts.sql', 'beta-01-invitations.sql'): admin((repo / 'docs/drafts' / name).read_text())
    COUNT = "SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace; SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal; SELECT count(*) FROM pg_indexes WHERE schemaname='public'; SELECT count(*) FROM information_schema.columns WHERE table_schema='public';"
    before = admin(COUNT).stdout.split(); gate_before = one("SELECT md5(prosrc) FROM pg_proc WHERE proname='has_approved_access';")
    draft = (repo / 'docs/drafts/beta-02a-family-access.sql').read_text(); admin(draft)
    ok(f'draft applies on top of all {len(migrations)} repository migrations and the two earlier drafts', True)

    U = lambda: str(uuid.uuid4())
    names = ['owner', 'coach', 'parent_a', 'kid_a', 'parent_b', 'kid_b', 'adult', 'late', 'legacy_kid', 'legacy_parent', 'legacy_adult', 'racer']
    ids = {n: U() for n in names}; owner, coach, parent_a, kid_a, parent_b, kid_b, adult, late, legacy_kid, legacy_parent, legacy_adult, racer = (ids[n] for n in names)
    admin(''.join(f"INSERT INTO auth.users(id) VALUES ('{u}');" for u in ids.values()))
    admin(f"INSERT INTO public.organizations(name) VALUES ('synthetic'); INSERT INTO public.user_roles(user_id, role) VALUES ('{owner}','owner'); UPDATE public.account_access SET state='approved' WHERE user_id='{owner}';")
    org = one('SELECT id FROM public.organizations;')
    team_a = value(owner, "SELECT public.owner_create_team('Synthetic A');"); team_b = value(owner, "SELECT public.owner_create_team('Synthetic B');")
    def athlete(name, team, age='minor'): return one(f"INSERT INTO public.athletes(team_id, organization_id, name, age_group) VALUES ('{team}','{org}','{name}','{age}') RETURNING id;")
    child_a, child_b, grown, elsewhere = athlete('Synthetic child A', team_a), athlete('Synthetic child B', team_a), athlete('Synthetic adult', team_a, 'adult'), athlete('Synthetic other team', team_b)
    # Trusted-only fixtures: approved notices and approved consent wording. The app can create neither.
    admin(''.join(f"INSERT INTO public.legal_documents(kind, version, locale, body, approved) VALUES ('{k}','1','{l}','synthetic wording',true);" for k in ('terms', 'privacy') for l in ('he', 'ru', 'en')))
    texts = {p: one(f"INSERT INTO public.consent_texts(organization_id, purpose, locale, version, body, approved, created_by) VALUES ('{org}','{p}','he',1,'synthetic consent wording',true,'{owner}') RETURNING id;") for p in ('participation', 'data', 'internal_filming', 'publication')}
    def accept(u, version='1', locale='he'):
        for kind in ('terms', 'privacy'): value(u, f"SELECT public.record_legal_receipt('{U()}','{kind}','{version}','{locale}','accepted');")
    issue = lambda team, role, who, hours=48: as_user(owner, f"SELECT public.owner_issue_family_invitation('{team}','{role}','{who}',{hours});")
    def new(role, who, team=None):
        good, out, err = issue(team or team_a, role, who); assert good, err; return json.loads(out)
    claim = lambda who, inv: json.loads(value(who, f"SELECT public.claim_access_invitation('{inv['code']}');"))
    def decide(inv, decision, target, role, who, team=None, scopes="'{}'", note='NULL', actor=None):
        note_sql = 'NULL' if note == 'NULL' else "'" + note + "'"
        return as_user(actor or owner, f"SELECT public.owner_decide_family_invitation('{inv['id']}','{decision}','{target}','{team or team_a}','{role}',{scopes},'{who}',{note_sql});")
    state = lambda u: one(f"SELECT state FROM public.account_access WHERE user_id='{u}';")
    members = lambda u: admin(f"SELECT role||':'||team_id FROM public.team_memberships WHERE user_id='{u}' ORDER BY 1;").stdout.split()
    links = lambda u: one(f"SELECT count(*) FROM public.guardian_links WHERE guardian_id='{u}' AND revoked_at IS NULL;")
    gate = lambda u: value(u, 'SELECT public.has_approved_access();')
    sees = lambda u: (value(u, 'SELECT count(*) FROM public.teams;'), value(u, 'SELECT count(*) FROM public.athletes;'), value(u, 'SELECT count(*) FROM public.team_sessions;'))
    request = lambda u: json.loads(value(u, 'SELECT public.my_access_request();'))
    sign = lambda who, child, purpose, granted: as_user(who, f"SELECT public.sign_athlete_consent('{child}','{texts[purpose]}',{str(granted).lower()});")
    NOTE = 'Synthetic: met in person with the child'
    session = one(f"INSERT INTO public.team_sessions(organization_id, team_id, title, starts_at, minutes, created_by) VALUES ('{org}','{team_a}','Synthetic practice', now()+interval '1 day', 60, '{owner}') RETURNING id;")

    # --- issuing: the invitation names a real roster athlete of the same team ---
    ok('a family invitation needs an active athlete of that team; a parent code only for a minor; other callers are refused',
       not issue(team_a, 'parent', elsewhere)[0] and not issue(team_a, 'parent', grown)[0] and not issue(team_a, 'trainee', U())[0] and refused(coach, f"SELECT public.owner_issue_family_invitation('{team_a}','parent','{child_a}',48);") and refused(kid_a, f"SELECT public.owner_issue_family_invitation('{team_a}','trainee','{child_a}',48);"))
    ok('the build-01 calls without an athlete are closed to the app', refused(owner, f"SELECT public.owner_issue_access_invitation('{team_a}','parent',48);") and refused(owner, f"SELECT public.owner_decide_access_invitation('{U()}','approve','{U()}','{team_a}','parent','{{}}');"))

    # --- a redeemed code is not access ---
    p_inv = new('parent', child_a); claim(parent_a, p_inv)
    ok('a redeemed code gives nothing: the account stays pending, reads no team, child or session, and is told to act itself first', state(parent_a) == 'pending' and members(parent_a) == [] and links(parent_a) == '0' and sees(parent_a) == ('0', '0', '0') and gate(parent_a) == 'f'
       and value(parent_a, 'SELECT count(*) FROM public.consent_texts;') == '0' and request(parent_a) == {'status': 'waiting', 'role': 'parent', 'next': 'you'})
    no_terms = decide(p_inv, 'approve', parent_a, 'parent', child_a, note=NOTE)
    ok('approval without the account\'s own current receipts is refused by name and writes nothing', not no_terms[0] and 'Prerequisites not met' in no_terms[2] and 'terms' in no_terms[2] and state(parent_a) == 'pending' and members(parent_a) == [])
    accept(parent_a)
    ok('after accepting, the waiting parent is told the owner acts next; the owner sees no blocker for that request', request(parent_a)['next'] == 'owner' and value(owner, f"SELECT blockers::text FROM public.owner_access_request_blockers() WHERE invitation_id='{p_inv['id']}';") == '{}' and value(parent_a, 'SELECT count(*) FROM public.owner_access_request_blockers();') == '0')
    locked = decide(p_inv, 'approve', parent_a, 'parent', child_a, note=NOTE)
    ok('with every prerequisite met, approval is still locked by the separate trusted switch', not locked[0] and 'Prerequisites not met' in locked[2] and state(parent_a) == 'pending' and links(parent_a) == '0')
    admin("CREATE OR REPLACE FUNCTION public.access_invitation_prerequisites_met(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT true $$;")
    print('NOTE: test-only override of the trusted switch from here on, to exercise the decision itself')

    # --- parent decision ---
    wrong = [decide(p_inv, 'approve', parent_a, 'parent', child_b, note=NOTE), decide(p_inv, 'approve', parent_a, 'parent', child_a, team=team_b, note=NOTE), decide(p_inv, 'approve', parent_a, 'trainee', child_a, note=NOTE), decide(p_inv, 'approve', kid_a, 'parent', child_a, note=NOTE),
             decide(p_inv, 'approve', parent_a, 'parent', child_a, scopes=f"ARRAY['coach:{team_a}']", note=NOTE), decide(p_inv, 'approve', parent_a, 'parent', child_a), decide(p_inv, 'approve', parent_a, 'parent', child_a, note='ok'), decide(p_inv, 'approve', parent_a, 'parent', child_a, note=NOTE, actor=coach)]
    ok('a decision naming another child, team, role, account or access set, without verification evidence, or by a non-owner writes nothing', all(not w[0] for w in wrong) and state(parent_a) == 'pending' and members(parent_a) == [] and links(parent_a) == '0')
    good = decide(p_inv, 'approve', parent_a, 'parent', child_a, note=NOTE)
    ok('approving a parent records the owner\'s verification and links exactly that child, in one transaction', good[0] and state(parent_a) == 'approved' and members(parent_a) == [f'parent:{team_a}'] and one(f"SELECT athlete_id||'|'||verified_by FROM public.guardian_links WHERE guardian_id='{parent_a}';") == f'{child_a}|{owner}')
    ok('the linked parent reads only their own child, not the roster', value(parent_a, 'SELECT string_agg(id::text, \',\') FROM public.athletes;') == child_a and value(parent_a, f"SELECT public.can_read_athlete('{child_b}');") == 'f')
    replay = [decide(p_inv, 'approve', parent_a, 'parent', child_a, note=NOTE), decide(p_inv, 'decline', parent_a, 'parent', child_a)]
    ok('replaying the same decision is refused and adds nothing', all(not r[0] and 'Conflict' in r[2] for r in replay) and links(parent_a) == '1' and len(members(parent_a)) == 1)

    # --- child before consent ---
    k_inv = new('trainee', child_a); claim(kid_a, k_inv); accept(kid_a)
    early = decide(k_inv, 'approve', kid_a, 'trainee', child_a)
    ok('a minor cannot be activated before the guardian decided: refused by name, nothing written, the child is told a guardian acts next', not early[0] and 'permission_participation' in early[2] and 'permission_data' in early[2] and state(kid_a) == 'pending' and members(kid_a) == []
       and one(f"SELECT user_id IS NULL FROM public.athletes WHERE id='{child_a}';") == 't' and request(kid_a) == {'status': 'waiting', 'role': 'trainee', 'next': 'guardian'} and sees(kid_a) == ('0', '0', '0'))
    ok('the guardian decides each purpose separately; refusing an optional purpose is recorded and blocks nothing', sign(parent_a, child_a, 'participation', True)[0] and sign(parent_a, child_a, 'data', True)[0] and sign(parent_a, child_a, 'internal_filming', False)[0]
       and one(f"SELECT public.athlete_permission_active('{child_a}','internal_filming')::text||public.athlete_permission_active('{child_a}','publication')::text;") == 'falsefalse' and request(kid_a)['next'] == 'owner')
    ok('a receipt holds the actor, the child, the purpose, the language, the wording version and a server time', one(f"SELECT count(*) FROM public.consent_history WHERE signer_id='{parent_a}' AND athlete_id='{child_a}' AND locale='he' AND version=1 AND signed_at<=now() AND text_snapshot<>'';") == '3')
    activated = decide(k_inv, 'approve', kid_a, 'trainee', child_a)
    ok('with the guardian linked and both required permissions granted, the child is activated and bound to their roster row', activated[0] and state(kid_a) == 'approved' and members(kid_a) == [f'trainee:{team_a}'] and one(f"SELECT user_id FROM public.athletes WHERE id='{child_a}';") == kid_a and gate(kid_a) == 't'
       and value(kid_a, 'SELECT string_agg(id::text, \',\') FROM public.athletes;') == child_a and sees(kid_a)[0] == '1')

    # --- what a parent may and may not do ---
    edits = [f"UPDATE public.athletes SET name='x' WHERE id='{child_a}' RETURNING id;", f"SELECT public.update_team_record('athlete','{child_a}','{{\"name\":\"x\"}}','synthetic');", f"SELECT public.mark_attendance('{session}','{child_a}','attended','synthetic');",
             f"INSERT INTO public.attendance(session_id, athlete_id, team_id, organization_id, state) VALUES ('{session}','{child_a}','{team_a}','{org}','attended');", f"UPDATE public.team_sessions SET title='x' WHERE id='{session}' RETURNING id;", f"SELECT public.revoke_guardian_access((SELECT id FROM public.guardian_links LIMIT 1));"]
    ok('a parent edits nothing: roster, attendance, sessions and links stay as they were, and staff notes are not readable', all(as_user(parent_a, e)[1] == '' for e in edits) and one(f"SELECT name FROM public.athletes WHERE id='{child_a}';") == 'Synthetic child A' and one('SELECT count(*) FROM public.attendance;') == '0'
       and value(parent_a, 'SELECT count(*) FROM public.staff_handoffs;') == '0' and value(parent_a, 'SELECT count(*) FROM public.guardian_links;') == '0' and value(parent_a, 'SELECT count(*) FROM public.team_memberships WHERE user_id<>auth.uid();') == '0')
    ok('neither a parent nor a child can grant themselves a role, a membership, a link, a consent row or an approval', all(refused(u, s) for u in (parent_a, kid_a, late) for s in (f"INSERT INTO public.user_roles(user_id, role) VALUES (auth.uid(),'adult_player');", f"INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES ('{org}','{team_a}',auth.uid(),'coach',auth.uid());",
       "UPDATE public.account_access SET state='approved';", f"INSERT INTO public.guardian_links(athlete_id, team_id, organization_id, guardian_id, verified_by, verification_note, invitation_id) VALUES ('{child_b}','{team_a}','{org}',auth.uid(),auth.uid(),'x',gen_random_uuid());",
       "SELECT public.family_access_blockers(auth.uid());", "SELECT public.legal_receipts_current(auth.uid());"))
       and all(as_user(u, f"UPDATE public.athletes SET age_group='adult' WHERE id='{child_a}' RETURNING id;")[1] == '' for u in (parent_a, kid_a, late)) and one(f"SELECT age_group FROM public.athletes WHERE id='{child_a}';") == 'minor')

    # --- two unrelated families ---
    pb = new('parent', child_b); claim(parent_b, pb); accept(parent_b); decide(pb, 'approve', parent_b, 'parent', child_b, note=NOTE)
    kb = new('trainee', child_b); claim(kid_b, kb); accept(kid_b)
    cross = decide(kb, 'approve', kid_b, 'trainee', child_b)
    ok('one family\'s consent never counts for another child, and neither parent can read or sign for the other child', not cross[0] and 'permission_participation' in cross[2] and state(kid_b) == 'pending' and not sign(parent_a, child_b, 'participation', True)[0] and not sign(parent_b, child_a, 'data', False)[0]
       and value(parent_b, 'SELECT string_agg(id::text, \',\') FROM public.athletes;') == child_b and value(parent_a, f"SELECT count(*) FROM public.consent_history WHERE athlete_id='{child_b}';") == '0' and value(parent_b, f"SELECT count(*) FROM public.consent_history WHERE athlete_id='{child_a}';") == '0')
    wrong_child = decide(kb, 'approve', kid_b, 'trainee', child_a)
    ok('a code issued for one child cannot be approved for another', not wrong_child[0] and 'Conflict' in wrong_child[2] and one(f"SELECT user_id FROM public.athletes WHERE id='{child_a}';") == kid_a)

    # --- withdrawal and revocation cut access on the next request, with the same sign-in ---
    ok('withdrawing a required permission closes the child\'s account on the next request; history is kept', as_user(parent_a, f"SELECT public.withdraw_athlete_consent('{child_a}','participation');")[0] and gate(kid_a) == 'f' and sees(kid_a) == ('0', '0', '0') and state(kid_a) == 'approved'
       and one(f"SELECT string_agg(granted::text, ',' ORDER BY signed_at) FROM public.consent_history WHERE athlete_id='{child_a}' AND purpose='participation';") == 'true,false')
    ok('granting again reopens it; the earlier rows are still there', sign(parent_a, child_a, 'participation', True)[0] and gate(kid_a) == 't' and one(f"SELECT count(*) FROM public.consent_history WHERE athlete_id='{child_a}' AND purpose='participation';") == '3')
    link_a = one(f"SELECT id FROM public.guardian_links WHERE guardian_id='{parent_a}';")
    ok('revoking the guardian link cuts the parent\'s view of the child and the child\'s account at once', as_user(owner, f"SELECT public.revoke_guardian_access('{link_a}');")[0] and value(parent_a, 'SELECT count(*) FROM public.athletes;') == '0' and value(parent_a, 'SELECT count(*) FROM public.team_sessions;') == '0'
       and not sign(parent_a, child_a, 'data', False)[0] and gate(kid_a) == 'f' and sees(kid_a) == ('0', '0', '0'))

    # --- the old approval path and trusted direct writes meet the same rule ---
    legacy = lambda u, st, role=None, team=None: as_user(owner, f"SELECT public.owner_review_account('{u}','{st}',{'NULL' if not role else chr(39) + role + chr(39)},{'NULL' if not team else chr(39) + team + chr(39)});")
    accept(legacy_kid); accept(legacy_parent)
    old = [legacy(legacy_kid, 'approved', 'trainee', team_a), legacy(legacy_parent, 'approved', 'parent', team_a), legacy(late, 'approved', 'coach', team_a), legacy(late, 'approved', 'adult_player')]
    ok('the old owner approval cannot open a trainee or parent scope, nor approve anyone without current receipts; nothing is written', all(not o[0] and 'Prerequisites not met' in o[2] for o in old) and all(state(u) == 'pending' and members(u) == [] for u in (legacy_kid, legacy_parent, late))
       and one(f"SELECT count(*) FROM public.user_roles WHERE user_id='{late}';") == '0')
    ok('suspending through the old path still works, and reactivating a child whose guardian link is revoked is refused', legacy(kid_a, 'suspended')[0] and state(kid_a) == 'suspended' and not legacy(kid_a, 'approved')[0] and state(kid_a) == 'suspended')
    accept(coach); accept(legacy_adult)
    ok('legitimate adult access through the old path is not broken: a coach and an adult player with receipts are approved', legacy(coach, 'approved', 'coach', team_a)[0] and legacy(legacy_adult, 'approved', 'adult_player')[0] and gate(coach) == 't' and gate(legacy_adult) == 't' and value(coach, f"SELECT public.is_team_staff('{team_a}');") == 't')
    trusted = [f"BEGIN; INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES ('{org}','{team_a}','{legacy_kid}','trainee','{owner}'); UPDATE public.account_access SET state='approved' WHERE user_id='{legacy_kid}'; COMMIT;",
               f"INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES ('{org}','{team_a}','{legacy_adult}','parent','{owner}');", f"INSERT INTO public.user_roles(user_id, role) VALUES ('{kid_a}','adult_player'); UPDATE public.account_access SET state='approved' WHERE user_id='{kid_a}';"]
    ok('a direct trusted write that would leave an approved account without its prerequisites is rolled back at commit', all(admin(t, check=False).returncode != 0 for t in trusted) and state(legacy_kid) == 'pending' and members(legacy_adult) == [] and state(kid_a) == 'suspended')
    admin(f"INSERT INTO public.user_roles(user_id, role) VALUES ('{kid_b}','adult_player');")
    minor_adult = decide(kb, 'approve', kid_b, 'trainee', child_b, scopes="ARRAY['adult_player:']")
    ok('an account that holds the adult-player role cannot be activated as a minor, and a bound minor cannot be given that role', not minor_adult[0] and 'minor_adult_role' in minor_adult[2] and admin(f"UPDATE public.account_access SET state='approved' WHERE user_id='{kid_a}'; INSERT INTO public.user_roles(user_id, role) VALUES ('{kid_a}','adult_player');", check=False).returncode != 0)
    admin(f"DELETE FROM public.user_roles WHERE user_id='{kid_b}';")

    # --- adult trainee, stale decision, stale terms ---
    a_inv = new('trainee', grown); claim(adult, a_inv); accept(adult)
    admin(f"UPDATE public.account_access SET state='suspended' WHERE user_id='{adult}';")
    ok('a suspension made while the owner was reviewing wins over a stale approval', not decide(a_inv, 'approve', adult, 'trainee', grown)[0] and state(adult) == 'suspended' and members(adult) == [])
    admin(f"UPDATE public.account_access SET state='pending' WHERE user_id='{adult}';"); a_inv = new('trainee', grown); claim(adult, a_inv)
    admin("INSERT INTO public.legal_documents(kind, version, locale, body, approved) VALUES ('terms','2','he','synthetic wording, second version',true);")
    stale = decide(a_inv, 'approve', adult, 'trainee', grown)
    ok('a receipt for an older version of the terms no longer counts: the decision is refused until the new version is accepted', not stale[0] and 'terms' in stale[2] and state(adult) == 'pending' and request(adult)['next'] == 'you')
    value(adult, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');")
    ok('an adult roster player is activated without any guardian step, and only on their own team', decide(a_inv, 'approve', adult, 'trainee', grown)[0] and state(adult) == 'approved' and gate(adult) == 't' and members(adult) == [f'trainee:{team_a}'] and value(adult, f"SELECT public.can_access_team('{team_b}');") == 'f')

    # --- two decisions at once ---
    for u in (kid_b,): value(u, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');")
    value(parent_b, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');")
    sign(parent_b, child_b, 'participation', True); sign(parent_b, child_b, 'data', True); results = {}
    def racing(name, hold):
        call = f"SELECT public.owner_decide_family_invitation('{kb['id']}','approve','{kid_b}','{team_a}','trainee','{{}}','{child_b}',NULL);"
        results[name] = as_user(owner, f"BEGIN; {call} SELECT pg_sleep({hold}); COMMIT;")[0]
    threads = [threading.Thread(target=racing, args=('a', 1.0)), threading.Thread(target=racing, args=('b', 0.0))]
    threads[0].start(); time.sleep(0.3); threads[1].start(); [t.join() for t in threads]
    ok('two simultaneous approvals of one request: exactly one is applied', sorted(results.values()) == [False, True] and state(kid_b) == 'approved' and members(kid_b) == [f'trainee:{team_a}'] and one(f"SELECT count(*) FROM public.account_review_events WHERE user_id='{kid_b}' AND action='review_account';") == '1')
    ok('the owner account is untouched throughout', state(owner) == 'approved' and value(owner, 'SELECT public.is_approved_owner();') == 't' and gate(owner) == 't')

    # --- rollback ---
    rollback = '\n'.join(l[3:] for l in draft[draft.index('-- ROLLBACK'):].splitlines()[2:] if l.startswith('-- '))
    admin(rollback); after = admin(COUNT).stdout.split()
    ok('the rollback removes every object of the draft, restores the account gate and keeps accounts, links and consent history', after == before and one("SELECT md5(prosrc) FROM pg_proc WHERE proname='has_approved_access';") == gate_before and state(kid_b) == 'approved' and links(parent_b) == '1'
       and one(f"SELECT count(*) FROM public.consent_history WHERE athlete_id='{child_a}';") == '5' and value(owner, 'SELECT public.is_approved_owner();') == 't')
    print(f'{len(passed)} database cases passed on a throwaway local PostgreSQL (stand-in sign-in, synthetic rows only)')
finally:
    if started and run('pg_ctl', '-D', root / 'data', '-m', 'immediate', '-w', 'stop', check=False).returncode != 0: raise RuntimeError('Local PostgreSQL stop failed; files retained')
    shutil.rmtree(root); print('Throwaway PostgreSQL stopped and removed')

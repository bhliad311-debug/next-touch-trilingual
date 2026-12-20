"""Database cases for docs/drafts/beta-02b-family-eligibility.sql and beta-03-workout-assignments.sql on a throwaway
PostgreSQL cluster under a temporary folder. Unix socket only (no TCP listener), no app credentials, no container, no
outbound request. Sign-in is a stand-in: auth.uid() reads a session setting. Order: every repository migration, the
sprint-17, beta-01 and beta-02a drafts, then 02B, then 03, the cases, then both rollbacks. Every identity and row is
synthetic. Simulations are printed as NOTE lines. scripts/verify-family-access-draft.py still covers 02A on its own.
Usage: python3 scripts/verify-beta-02b-03-drafts.py --pg-bin /path/to/postgresql/bin
"""
import argparse, json, os, pwd, shutil, subprocess, tempfile, threading, time, uuid
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

parser = argparse.ArgumentParser(); parser.add_argument('--pg-bin', required=True); args = parser.parse_args()
bin_dir = Path(args.pg_bin).resolve(strict=True); repo = Path(__file__).resolve().parent.parent
root = Path(tempfile.mkdtemp(prefix='nt-beta-')); env = {'PATH': '/usr/bin:/bin', 'HOME': str(root), 'LANG': 'C'}; prefix = []
if os.geteuid() == 0:
    actor = pwd.getpwnam('nobody'); os.chown(root, actor.pw_uid, actor.pw_gid); prefix = ['runuser', '-u', 'nobody', '--']
def run(name, *argv, text=None, check=True):
    return subprocess.run(prefix + [str(bin_dir / name), *map(str, argv)], input=text, env=env, text=True, capture_output=True, check=check)
passed = {'02B': [], '03': []}; stage = '02B'
def ok(name, condition, detail=''):
    if not condition: raise AssertionError(f'FAIL: {name} {detail}')
    passed[stage].append(name); print(f'PASS [{stage}]:', name)
BOOT = """CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.uid', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
"""
started = False
try:
    run('initdb', '-D', root / 'data', '-A', 'trust', '--no-locale')
    run('pg_ctl', '-D', root / 'data', '-l', root / 'server.log', '-o', f'-h "" -k {root} -p 55436', '-w', 'start'); started = True
    user = 'nobody' if prefix else pwd.getpwuid(os.geteuid()).pw_name
    pg = ['-h', root, '-p', '55436', '-U', user, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-q']
    def admin(sql, check=True):
        r = run('psql', *pg, text=sql, check=False)
        if check and r.returncode != 0: raise AssertionError(f'admin SQL failed: {r.stderr[:700]}')
        return r
    def one(sql): return admin(sql).stdout.strip()
    def as_user(uid, sql, role='authenticated'):
        head = f"SET request.uid='{uid}'; " if uid else ''
        r = run('psql', *pg, text=f"{head}SET ROLE {role};\n{sql}", check=False); return r.returncode == 0, r.stdout.strip(), r.stderr.strip()
    def value(uid, sql):
        good, out, err = as_user(uid, sql)
        if not good: raise AssertionError(f'unexpected failure: {err[:500]}\n{sql[:300]}')
        return out
    def refused(uid, sql, why=''):
        good, _, err = as_user(uid, sql); return not good and why in err
    admin(BOOT)
    migrations = sorted((repo / 'drizzle/migrations').glob('*.sql'))
    for m in migrations: admin('BEGIN;\n' + m.read_text().replace('--> statement-breakpoint', '') + '\nCOMMIT;')
    for name in ('sprint-17-legal-receipts.sql', 'beta-01-invitations.sql', 'beta-02a-family-access.sql'): admin((repo / 'docs/drafts' / name).read_text())
    COUNT = "SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace; SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal; SELECT count(*) FROM pg_indexes WHERE schemaname='public'; SELECT count(*) FROM information_schema.columns WHERE table_schema='public'; SELECT count(*) FROM pg_policies WHERE schemaname='public';"
    SOURCES = "SELECT md5(string_agg(proname || prosrc, '|' ORDER BY proname)) FROM pg_proc WHERE proname IN ('has_approved_access','access_prerequisite_blockers','family_access_blockers','my_access_request','athlete_permission_active','athlete_has_permission');"
    before_b = admin(COUNT).stdout.split(); sources_b = one(SOURCES)
    draft_b = (repo / 'docs/drafts/beta-02b-family-eligibility.sql').read_text(); admin(draft_b)
    before_c = admin(COUNT).stdout.split()
    draft_c = (repo / 'docs/drafts/beta-03-workout-assignments.sql').read_text(); admin(draft_c)
    ok(f'both drafts apply in order on top of all {len(migrations)} repository migrations and the three earlier drafts', True)

    U = lambda: str(uuid.uuid4())
    names = ['owner', 'coach', 'parent_a1', 'parent_a2', 'kid_a', 'parent_b', 'kid_b', 'adult', 'legacy', 'stranger', 'reviewer']
    ids = {n: U() for n in names}; owner, coach, parent_a1, parent_a2, kid_a, parent_b, kid_b, adult, legacy, stranger, reviewer = (ids[n] for n in names)
    admin(''.join(f"INSERT INTO auth.users(id) VALUES ('{u}');" for u in ids.values()))
    admin(f"INSERT INTO public.organizations(name) VALUES ('synthetic'); INSERT INTO public.user_roles(user_id, role) VALUES ('{owner}','owner'); UPDATE public.account_access SET state='approved' WHERE user_id='{owner}';")
    org = one('SELECT id FROM public.organizations;')
    team_a = value(owner, "SELECT public.owner_create_team('Synthetic A');"); team_b = value(owner, "SELECT public.owner_create_team('Synthetic B');")
    def athlete(name, team, age='minor'): return one(f"INSERT INTO public.athletes(team_id, organization_id, name, age_group) VALUES ('{team}','{org}','{name}','{age}') RETURNING id;")
    child_a, child_b, grown, unknown, elsewhere = athlete('Synthetic child A', team_a), athlete('Synthetic child B', team_a), athlete('Synthetic adult', team_a, 'adult'), athlete('Synthetic unverified', team_a, 'adult'), athlete('Synthetic other team', team_b)
    # Trusted-only fixtures: approved notices, the child explanation and approved consent wording. The app can create none of them.
    admin(''.join(f"INSERT INTO public.legal_documents(kind, version, locale, body, approved) VALUES ('{k}','1','he','synthetic wording',true);" for k in ('terms', 'privacy')))
    admin("INSERT INTO public.child_explanations(version, locale, body, approved) VALUES ('1','he','synthetic explanation',true);")
    texts = {p: one(f"INSERT INTO public.consent_texts(organization_id, purpose, locale, version, body, approved, created_by) VALUES ('{org}','{p}','he',1,'synthetic consent wording',true,'{owner}') RETURNING id;") for p in ('participation', 'data', 'internal_filming', 'publication')}
    def accept(u, version='1', kinds=('terms', 'privacy')):
        for kind in kinds: value(u, f"SELECT public.record_legal_receipt('{U()}','{kind}','{version}','he','accepted');")
    def new(role, who, team=None): return json.loads(value(owner, f"SELECT public.owner_issue_family_invitation('{team or team_a}','{role}','{who}',48);"))
    claim = lambda who, inv: json.loads(value(who, f"SELECT public.claim_access_invitation('{inv['code']}');"))
    NOTE = 'Synthetic: met in person with the child'
    def decide(inv, target, role, who, note=None, scopes="'{}'"):
        return as_user(owner, f"SELECT public.owner_decide_family_invitation('{inv['id']}','approve','{target}','{team_a}','{role}',{scopes},'{who}',{'NULL' if note is None else chr(39) + note + chr(39)});")
    band = lambda who, b, actor=None: as_user(actor or owner, f"SELECT public.owner_verify_eligibility('{who}','{b}');")
    state = lambda u: one(f"SELECT state FROM public.account_access WHERE user_id='{u}';")
    gate = lambda u: value(u, 'SELECT public.has_approved_access();')
    status = lambda u: json.loads(value(u, 'SELECT public.my_access_status();'))
    request = lambda u: json.loads(value(u, 'SELECT public.my_access_request();'))
    sees = lambda u: (value(u, 'SELECT count(*) FROM public.teams;'), value(u, 'SELECT count(*) FROM public.athletes;'), value(u, 'SELECT count(*) FROM public.team_sessions;'))
    sign = lambda who, child, purpose, granted: as_user(who, f"SELECT public.sign_athlete_consent('{child}','{texts[purpose]}',{str(granted).lower()});")
    child_doc = lambda who, child, kind, decision='accepted', version='1', op=None: as_user(who, f"SELECT public.record_child_document('{op or U()}','{child}','{kind}','{version}','he','{decision}');")
    ack = lambda who, version='1': as_user(who, f"SELECT public.acknowledge_child_explanation('{U()}','{version}','he');")
    why = lambda inv: value(owner, f"SELECT array_to_string(blockers, ',') FROM public.owner_access_request_blockers() WHERE invitation_id='{inv['id']}';").split(',')
    link_of = lambda parent, child: one(f"SELECT id FROM public.guardian_links WHERE guardian_id='{parent}' AND athlete_id='{child}' AND revoked_at IS NULL;")
    admin(f"INSERT INTO public.progress_staff_notes(athlete_id, team_id, body, author_id) VALUES ('{child_a}','{team_a}','synthetic confidential note','{owner}');")

    # ================= 02B =================
    ok('the sole-owner check reports exactly one approved owner, to the owner only, without naming anyone', json.loads(value(owner, 'SELECT public.owner_invariant();')) == {'approved_owners': 1, 'sole': True} and value(coach, 'SELECT public.owner_invariant();') == '')
    # --- eligibility is the owner's, never a declaration or a coach's roster entry ---
    p1 = new('parent', child_a); claim(parent_a1, p1); accept(parent_a1)
    ok('a waiting parent whose child has no verified eligibility band is blocked by name', why(p1) == ['eligibility'] and request(parent_a1)['next'] == 'owner')
    ok('only the owner records a band; a band that disagrees with the roster, or "not eligible", still blocks', refused(coach, f"SELECT public.owner_verify_eligibility('{child_a}','minor_10_17');", 'Forbidden') and refused(parent_a1, f"SELECT public.owner_verify_eligibility('{child_a}','minor_10_17');", 'Forbidden')
       and band(child_a, 'adult')[0] and why(p1) == ['eligibility'] and band(child_a, 'not_eligible')[0] and why(p1) == ['eligibility'] and not band(child_a, 'over_9')[0] and band(child_a, 'minor_10_17')[0] and why(p1) == [''])
    locked = decide(p1, parent_a1, 'parent', child_a, NOTE)
    ok('installed default: with every prerequisite met, approval through an invitation is still locked by the trusted switch', not locked[0] and 'Prerequisites not met' in locked[2] and state(parent_a1) == 'pending')
    admin("CREATE OR REPLACE FUNCTION public.access_invitation_prerequisites_met(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT true $$;")
    print('NOTE: simulation — test-only override of the trusted invitation switch from here on; approved wording, the child explanation and reviewer approvals above and below are synthetic trusted fixtures')
    ok('the owner verifies the relationship out of band and links exactly that child', decide(p1, parent_a1, 'parent', child_a, NOTE)[0] and state(parent_a1) == 'approved' and gate(parent_a1) == 't' and link_of(parent_a1, child_a) != '')
    ok('a linked parent reads their own child only: no roster, no other child, no staff note, no other member', value(parent_a1, "SELECT string_agg(id::text, ',') FROM public.athletes;") == child_a and value(parent_a1, 'SELECT count(*) FROM public.progress_staff_notes;') == '0'
       and value(parent_a1, 'SELECT count(*) FROM public.staff_handoffs;') == '0' and value(parent_a1, 'SELECT count(*) FROM public.team_memberships WHERE user_id<>auth.uid();') == '0' and value(parent_a1, f"SELECT public.can_read_athlete('{child_b}');") == 'f')

    # --- guardian before child, without a circle; the child never accepts adult terms ---
    k1 = new('trainee', child_a); claim(kid_a, k1)
    ok('a child holding a code gets nothing and is asked only for their own acknowledgement; no name or child is returned', state(kid_a) == 'pending' and sees(kid_a) == ('0', '0', '0') and request(kid_a) == {'status': 'waiting', 'role': 'trainee', 'next': 'you', 'step': 'acknowledge'}
       and status(kid_a) == {'open': False, 'state': 'pending'} and why(k1) == ['child_acknowledgement', 'guardian_documents', 'permission_data', 'permission_participation'])
    ok('the child acknowledges the short explanation separately; that alone opens nothing', ack(kid_a)[0] and request(kid_a)['next'] == 'guardian' and not decide(k1, kid_a, 'trainee', child_a)[0] and state(kid_a) == 'pending' and refused(stranger, f"SELECT public.acknowledge_child_explanation('{U()}','1','he');", 'Forbidden'))
    op = U(); first = child_doc(parent_a1, child_a, 'terms', op=op)
    ok('the guardian accepts each child document for the named child; a retry returns the same receipt and a changed retry is refused', first[0] and child_doc(parent_a1, child_a, 'terms', op=op)[1] == first[1] and not child_doc(parent_a1, child_a, 'privacy', op=op)[0]
       and one(f"SELECT count(*) FROM public.child_document_receipts WHERE athlete_id='{child_a}';") == '1' and why(k1) == ['guardian_documents', 'permission_data', 'permission_participation'] and child_doc(parent_a1, child_a, 'privacy')[0])
    ok('a receipt is bound to signer, link, child, team, document, version, language and server time', one(f"SELECT count(*) FROM public.child_document_receipts r JOIN public.legal_documents d ON d.id=r.document_id AND d.kind=r.kind AND d.version=r.version AND d.locale=r.locale WHERE r.signer_id='{parent_a1}' AND r.guardian_link_id='{link_of(parent_a1, child_a)}' AND r.athlete_id='{child_a}' AND r.team_id='{team_a}' AND r.recorded_at<=clock_timestamp();") == '2')
    ok('nobody signs for a child they are not linked to, and an old or unknown version is refused', not child_doc(parent_a1, child_b, 'terms')[0] and not child_doc(stranger, child_a, 'terms')[0] and not child_doc(kid_a, child_a, 'terms')[0] and not child_doc(parent_a1, child_a, 'terms', version='0')[0])
    ok('required permissions are separate decisions; refusing an optional purpose blocks nothing', sign(parent_a1, child_a, 'participation', True)[0] and why(k1) == ['permission_data'] and sign(parent_a1, child_a, 'data', True)[0] and sign(parent_a1, child_a, 'internal_filming', False)[0] and why(k1) == [''] and request(kid_a)['next'] == 'owner')
    ok('the child is activated and bound without any adult-terms receipt of their own', decide(k1, kid_a, 'trainee', child_a)[0] and state(kid_a) == 'approved' and gate(kid_a) == 't' and one(f"SELECT count(*) FROM public.legal_receipts WHERE subject_id='{kid_a}';") == '0'
       and value(kid_a, "SELECT string_agg(id::text, ',') FROM public.athletes;") == child_a and status(kid_a) == {'open': True, 'state': 'approved'})

    # --- a second, unrelated family ---
    band(child_b, 'minor_10_17'); pb = new('parent', child_b); claim(parent_b, pb); accept(parent_b); decide(pb, parent_b, 'parent', child_b, NOTE)
    kb = new('trainee', child_b); claim(kid_b, kb); ack(kid_b)
    ok('one family never completes another: family A\'s receipts and permissions do not count for child B, and neither parent can act for the other child', why(kb) == ['guardian_documents', 'permission_data', 'permission_participation'] and not sign(parent_a1, child_b, 'participation', True)[0] and not child_doc(parent_b, child_a, 'privacy')[0]
       and value(parent_b, "SELECT string_agg(id::text, ',') FROM public.athletes;") == child_b and value(parent_b, f"SELECT count(*) FROM public.consent_history WHERE athlete_id='{child_a}';") == '0')
    for kind in ('terms', 'privacy'): child_doc(parent_b, child_b, kind)
    sign(parent_b, child_b, 'participation', True); sign(parent_b, child_b, 'data', True)
    ok('family B completes its own flow', decide(kb, kid_b, 'trainee', child_b)[0] and gate(kid_b) == 't')

    # --- two guardians of one child ---
    p2 = new('parent', child_a); claim(parent_a2, p2); accept(parent_a2)
    ok('a second verified guardian is linked to the same child; nothing changes for the child until they decide', decide(p2, parent_a2, 'parent', child_a, NOTE)[0] and gate(kid_a) == 't' and one(f"SELECT count(*) FROM public.guardian_links WHERE athlete_id='{child_a}' AND revoked_at IS NULL;") == '2')
    ok('conflicting decisions of two active guardians block the child pending review, on the same sign-in', sign(parent_a2, child_a, 'participation', False)[0] and one(f"SELECT public.athlete_permission_state('{child_a}','participation');") == 'conflict' and gate(kid_a) == 'f' and sees(kid_a) == ('0', '0', '0')
       and status(kid_a) == {'open': False, 'state': 'approved', 'next': 'owner', 'reason': 'review'} and gate(parent_a1) == 't' and value(owner, f"SELECT array_to_string(blockers, ',') FROM public.owner_access_remediation() WHERE user_id='{kid_a}';") == 'guardian_conflict')
    ok('the conflict ends only by a fresh decision of an active guardian', sign(parent_a2, child_a, 'participation', True)[0] and gate(kid_a) == 't')
    sign(parent_a2, child_a, 'data', False); link2 = link_of(parent_a2, child_a)
    ok('revoking the refusing guardian does not silently revive the other guardian\'s older grant', as_user(owner, f"SELECT public.revoke_guardian_access('{link2}');")[0] and one(f"SELECT public.athlete_permission_state('{child_a}','data');") == 'none' and gate(kid_a) == 'f' and status(kid_a)['next'] == 'guardian')
    ok('a revoked link contributes nothing and can do nothing: no signing, no child view, and that parent\'s own access closes with a reason', not sign(parent_a2, child_a, 'data', True)[0] and not child_doc(parent_a2, child_a, 'terms')[0] and gate(parent_a2) == 'f' and sees(parent_a2) == ('0', '0', '0')
       and status(parent_a2) == {'open': False, 'state': 'approved', 'next': 'owner', 'reason': 'review'} and gate(kid_a) == 'f')
    ok('only fresh grants by the remaining active guardian reopen the child, for every purpose the removed guardian had refused at some point', sign(parent_a1, child_a, 'data', True)[0] and gate(kid_a) == 'f' and sign(parent_a1, child_a, 'participation', True)[0] and gate(kid_a) == 't')

    # --- suspension, withdrawal, new versions: all on the same sign-in ---
    review = lambda u, st, role=None, team=None: as_user(owner, f"SELECT public.owner_review_account('{u}','{st}',{'NULL' if not role else chr(39) + role + chr(39)},{'NULL' if not team else chr(39) + team + chr(39)});")
    ok('suspending the only guardian closes the child at once; reactivating restores it', review(parent_a1, 'suspended')[0] and gate(kid_a) == 'f' and status(kid_a)['next'] == 'owner' and review(parent_a1, 'approved')[0] and gate(kid_a) == 't')
    ok('withdrawing a child document or a required permission closes the child; accepting again reopens; history is kept', child_doc(parent_a1, child_a, 'privacy', 'withdrawn')[0] and gate(kid_a) == 'f' and child_doc(parent_a1, child_a, 'privacy')[0] and gate(kid_a) == 't'
       and as_user(parent_a1, f"SELECT public.withdraw_athlete_consent('{child_a}','participation');")[0] and gate(kid_a) == 'f' and status(kid_a) == {'open': False, 'state': 'approved', 'next': 'guardian', 'reason': 'guardian'} and sign(parent_a1, child_a, 'participation', True)[0] and gate(kid_a) == 't'
       and one(f"SELECT count(*) FROM public.child_document_receipts WHERE athlete_id='{child_a}' AND kind='privacy';") == '3')
    ok('reactivating a suspended child while a required permission is withdrawn is refused by the old approval path too', review(kid_a, 'suspended')[0] and as_user(parent_a1, f"SELECT public.withdraw_athlete_consent('{child_a}','data');")[0] and not review(kid_a, 'approved')[0] and state(kid_a) == 'suspended'
       and sign(parent_a1, child_a, 'data', True)[0] and review(kid_a, 'approved')[0] and gate(kid_a) == 't')
    admin("INSERT INTO public.legal_documents(kind, version, locale, body, approved) VALUES ('terms','2','he','synthetic wording, second version',true);")
    ok('a new document version closes already-approved accounts until it is accepted: the parent first, then the child documents', gate(parent_a1) == 'f' and status(parent_a1) == {'open': False, 'state': 'approved', 'next': 'you', 'reason': 'terms'} and gate(kid_a) == 'f' and status(kid_a)['next'] == 'guardian'
       and as_user(parent_a1, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');")[0] and gate(parent_a1) == 't' and gate(kid_a) == 'f' and child_doc(parent_a1, child_a, 'terms', version='2')[0] and gate(kid_a) == 't')
    admin("INSERT INTO public.child_explanations(version, locale, body, approved) VALUES ('2','he','synthetic explanation, second version',true);")
    ok('a new explanation asks the child again, and only the child can answer', gate(kid_a) == 'f' and status(kid_a) == {'open': False, 'state': 'approved', 'next': 'you', 'reason': 'acknowledge'} and not ack(parent_a1, '2')[0] and ack(kid_a, '2')[0] and gate(kid_a) == 't')
    for u in (parent_b,): value(u, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');")
    child_doc(parent_b, child_b, 'terms', version='2'); ack(kid_b, '2')

    # --- concurrent decisions ---
    results = {}; same = U()
    def racing(name, hold): results[name] = as_user(parent_a1, f"BEGIN; SELECT public.record_child_document('{same}','{child_a}','privacy','1','he','accepted'); SELECT pg_sleep({hold}); COMMIT;")
    threads = [threading.Thread(target=racing, args=('a', 1.0)), threading.Thread(target=racing, args=('b', 0.0))]; threads[0].start(); time.sleep(0.3); threads[1].start(); [t.join() for t in threads]
    ok('two simultaneous submissions of one acceptance leave exactly one receipt', results['a'][0] and results['b'][0] and results['a'][1].split()[0] == results['b'][1].split()[0] and one(f"SELECT count(*) FROM public.child_document_receipts WHERE operation_id='{same}';") == '1')

    # --- accounts approved before installation, legacy approval, direct grants, adults ---
    admin(f"SET session_replication_role=replica; INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES ('{org}','{team_a}','{legacy}','coach','{owner}'); UPDATE public.account_access SET state='approved' WHERE user_id='{legacy}';")
    print('NOTE: simulation — the "approved before installation" coach is written with triggers bypassed, as an old row would be')
    session = one(f"INSERT INTO public.team_sessions(organization_id, team_id, title, starts_at, minutes, created_by) VALUES ('{org}','{team_a}','Synthetic practice', date_trunc('day', now())+interval '2 days 15 hours', 60, '{owner}') RETURNING id;")
    counts = one('SELECT (SELECT count(*) FROM public.account_access)||\'/\'||(SELECT count(*) FROM public.team_memberships);')
    ok('an account approved before installation is held to the rule on reads and writes, is told why, and appears in the read-only inventory', gate(legacy) == 'f' and sees(legacy) == ('0', '0', '0') and value(legacy, f"SELECT public.is_team_staff('{team_a}');") == 'f'
       and not as_user(legacy, f"INSERT INTO public.team_sessions(organization_id, team_id, title, starts_at, minutes) VALUES ('{org}','{team_a}','x', now(), 60);")[0] and as_user(legacy, f"UPDATE public.team_sessions SET title='x' WHERE id='{session}' RETURNING id;")[1] == ''
       and status(legacy) == {'open': False, 'state': 'approved', 'next': 'you', 'reason': 'terms'} and value(owner, f"SELECT array_to_string(blockers, ',') FROM public.owner_access_remediation() WHERE user_id='{legacy}';") == 'terms'
       and value(coach, 'SELECT count(*) FROM public.owner_access_remediation();') == '0' and counts == one('SELECT (SELECT count(*) FROM public.account_access)||\'/\'||(SELECT count(*) FROM public.team_memberships);'))
    accept(legacy, kinds=('privacy',)); value(legacy, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');")
    ok('after that account accepts the current notices itself, it works again with no owner action', gate(legacy) == 't' and value(legacy, f"SELECT public.is_team_staff('{team_a}');") == 't')
    value(coach, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');"); accept(coach, kinds=('privacy',))
    old = [review(stranger, 'approved', 'trainee', team_a), review(stranger, 'approved', 'parent', team_a), review(stranger, 'approved', 'coach', team_a), review(kid_a, 'approved', 'adult_player')]
    ok('the old approval path cannot open a trainee or parent scope, approve without receipts, or give a bound minor the adult role', all(not o[0] for o in old) and state(stranger) == 'pending' and one(f"SELECT count(*) FROM public.user_roles WHERE user_id='{kid_a}';") == '0')
    ok('a coach with current receipts is still approved through the old path: named team only', review(coach, 'approved', 'coach', team_a)[0] and gate(coach) == 't' and value(coach, f"SELECT public.is_team_staff('{team_a}')::text||public.is_team_staff('{team_b}')::text;") == 'truefalse')
    trusted = [f"INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES ('{org}','{team_a}','{coach}','parent','{owner}');", f"INSERT INTO public.user_roles(user_id, role) VALUES ('{kid_a}','adult_player');",
               f"BEGIN; INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES ('{org}','{team_a}','{stranger}','trainee','{owner}'); UPDATE public.account_access SET state='approved' WHERE user_id='{stranger}'; COMMIT;"]
    ok('a direct trusted grant that would leave an approved account outside the rule is rolled back at commit', all(admin(t, check=False).returncode != 0 for t in trusted) and state(stranger) == 'pending')
    a_inv = new('trainee', unknown); claim(adult, a_inv); accept(adult, kinds=('privacy',)); value(adult, f"SELECT public.record_legal_receipt('{U()}','terms','2','he','accepted');")
    ok('an athlete a coach entered as adult cannot be activated until the owner verifies the band', why(a_inv) == ['eligibility'] and not decide(a_inv, adult, 'trainee', unknown)[0] and state(adult) == 'pending')
    as_user(owner, f"SELECT public.owner_revoke_access_invitation('{a_inv['id']}');"); band(grown, 'adult'); a_inv = new('trainee', grown); claim(adult, a_inv)
    ok('an owner-verified adult is activated with their own receipts and no guardian step', decide(a_inv, adult, 'trainee', grown)[0] and gate(adult) == 't' and one(f"SELECT user_id FROM public.athletes WHERE id='{grown}';") == adult)
    writes = [f"INSERT INTO public.athlete_eligibility(athlete_id, team_id, organization_id, band, verified_by) VALUES ('{child_b}','{team_a}','{org}','adult',auth.uid());", "UPDATE public.athlete_eligibility SET band='adult';", "DELETE FROM public.child_document_receipts;",
              f"INSERT INTO public.child_acknowledgements(operation_id, user_id, athlete_id, team_id, organization_id, explanation_id, version, locale) SELECT gen_random_uuid(), auth.uid(), '{child_b}','{team_a}','{org}', id, '2','he' FROM public.child_explanations LIMIT 1;",
              "INSERT INTO public.child_explanations(version, locale, body, approved) VALUES ('9','he','x',true);", "UPDATE public.account_access SET state='approved';", "UPDATE public.guardian_links SET revoked_at=NULL;", "SELECT public.family_access_blockers(auth.uid());", "SELECT public.athlete_permission_state(gen_random_uuid(),'data');"]
    ok('no app account can write eligibility, receipts, acknowledgements, links or approvals directly, change an age group or a binding, or call the internal rule', all(refused(u, s) for u in (parent_a1, kid_a, coach, stranger) for s in writes)
       and all(as_user(u, f"UPDATE public.athletes SET age_group='adult' WHERE id='{child_a}' RETURNING id;")[1] == '' and as_user(u, f"UPDATE public.athletes SET user_id=auth.uid() WHERE id='{child_b}' RETURNING id;")[1] == '' for u in (parent_a1, kid_a, stranger))
       and not as_user(coach, f"UPDATE public.athletes SET age_group='adult' WHERE id='{child_a}' RETURNING id;")[0] and one(f"SELECT age_group||'/'||user_id FROM public.athletes WHERE id='{child_a}';") == f'minor/{kid_a}'
       and admin("UPDATE public.child_document_receipts SET decision='accepted';", check=False).returncode != 0)
    ok('the owner is never locked out, whatever documents are published', gate(owner) == 't' and value(owner, 'SELECT public.is_approved_owner();') == 't' and status(owner) == {'open': True, 'state': 'approved'} and one(f"SELECT count(*) FROM public.legal_receipts WHERE subject_id='{owner}';") == '0')

    # ================= 03 =================
    stage = '03'
    today = date.fromisoformat(one("SELECT (now() AT TIME ZONE 'Asia/Jerusalem')::date;")); D = lambda n: (today + timedelta(days=n)).isoformat()
    # Synthetic reviewed and unreviewed catalog versions, a court plan and a team strength version. Trusted fixtures only.
    ex = lambda dom: one(f"INSERT INTO public.exercises(organization_id, domain, created_by) VALUES ('{org}','{dom}','{owner}') RETURNING id;")
    ver = lambda e: one(f"INSERT INTO public.exercise_versions(exercise_id, version, attributes, texts, created_by) VALUES ('{e}',1,'{{}}','{{}}','{owner}') RETURNING id;")
    v_ok, v_no = ver(ex('strength')), ver(ex('strength'))
    scope = one(f"INSERT INTO public.content_reviewer_scopes(user_id, domain, locale, basis, granted_by) VALUES ('{reviewer}','strength','he','synthetic reviewer','{owner}') RETURNING id;")
    admin(f"INSERT INTO public.exercise_reviews(version_id, locale, reviewer_id, scope_id, decision) VALUES ('{v_ok}','he','{reviewer}','{scope}','approved');")
    print('NOTE: simulation — the reviewed exercise version, its reviewer scope and the approved strength review are synthetic trusted rows; no real reviewer exists')
    plan = U(); admin(f"INSERT INTO public.court_plans(id, team_id, organization_id, title, starts_at, minutes, participants, blocks, created_by) VALUES ('{plan}','{team_a}','{org}','Synthetic plan', now()+interval '3 days', 20, 8, '[]', '{owner}');")
    plan_b = U(); admin(f"INSERT INTO public.court_plans(id, team_id, organization_id, title, starts_at, minutes, participants, blocks, created_by) VALUES ('{plan_b}','{team_b}','{org}','Synthetic plan B', now()+interval '3 days', 20, 8, '[]', '{owner}');")
    prog = U(); admin(f"INSERT INTO public.strength_programs(id, context, team_id, organization_id, current_version, created_by) VALUES ('{prog}','team','{team_a}','{org}',1,'{coach}');")
    sv = one(f"INSERT INTO public.strength_program_versions(program_id, version, title, sessions, created_by) VALUES ('{prog}',1,'Synthetic strength','[]','{coach}') RETURNING id;")
    item = lambda v, name='Synthetic exercise': {'name': name, 'exerciseVersionId': v, 'sets': 3, 'reps': 10, 'seconds': None, 'restSec': 60, 'instructions': 'Synthetic player instruction'}
    snap = lambda *items: json.dumps({'items': list(items)}).replace("'", "''")
    def assign(actor, op, team=None, source=None, source_kind='court_plan', snapshot=None, ids=None, whole=False, mode='personal', sess=None, frm=None, to=None, note='Synthetic confidential staff note', minutes=20, kind='volleyball'):
        arr = 'NULL' if ids is None else "ARRAY[" + ','.join(f"'{i}'" for i in ids) + "]::uuid[]"; q = lambda v: 'NULL' if v is None else f"'{v}'"
        return as_user(actor, f"SELECT public.assign_workout('{op}','{team or team_a}','{kind}','{source_kind}','{source or plan}','Synthetic 20-minute workout',{minutes},'{snapshot or snap(item(v_ok), item(v_ok, 'Second'))}',{arr},{str(whole).lower()},'{mode}',{q(sess)},{q(frm if mode == 'personal' and frm is None and to is None and sess is None and False else frm)},{q(to)},{q(note)});")
    mine = lambda u: json.loads(value(u, 'SELECT public.my_workouts();'))
    sched = lambda u, rid, d, t, rev, op=None: as_user(u, f"SELECT public.schedule_my_workout('{op or U()}','{rid}','{d}','{t}',{rev});")
    prog_ = lambda u, rid, action, rev, done='NULL', op=None: as_user(u, f"SELECT public.progress_my_workout('{op or U()}','{rid}','{action}',{done if done == 'NULL' else chr(39) + done + chr(39)},{rev});")
    sessions_sig = lambda: one("SELECT md5(string_agg(id::text || starts_at::text || minutes::text || title, '|' ORDER BY id)) FROM public.team_sessions;")
    sig0 = sessions_sig()

    op1 = U(); first = assign(coach, op1, ids=[child_a], frm=D(0), to=D(7))
    ok('a coach assigns a 20-minute personal workout to one roster athlete; a retry returns the same assignment and a changed retry is refused', first[0] and json.loads(first[1])['recipients'] == 1 and json.loads(assign(coach, op1, ids=[child_a], frm=D(0), to=D(7))[1]) == {**json.loads(first[1]), 'replayed': True}
       and not assign(coach, op1, ids=[child_a], frm=D(0), to=D(8))[0] and one('SELECT count(*)||\'/\'||(SELECT count(*) FROM public.workout_assignment_recipients) FROM public.workout_assignments;') == '1/1')
    ok('the assignment stores explicit references to its source plan and revision, never a time match', one(f"SELECT source_kind||'/'||source_id||'/'||source_revision FROM public.workout_assignments WHERE operation_id='{op1}';") == f'court_plan/{plan}/1')
    w = mine(kid_a)['workouts']; rid = w[0]['recipientId']
    ok('the athlete sees exactly that workout with its exercises and no staff note', len(w) == 1 and w[0]['state'] == 'assigned' and w[0]['minutes'] == 20 and len(w[0]['items']) == 2 and 'confidential' not in json.dumps(mine(kid_a)) and mine(kid_a)['selfBuild'] is False)
    s1 = sched(kid_a, rid, D(1), '17:30', 1); iso = lambda d, t: datetime.fromisoformat(f'{d}T{t}').replace(tzinfo=ZoneInfo('Asia/Jerusalem')).astimezone(ZoneInfo('UTC')).strftime('%Y-%m-%d %H:%M')
    at = lambda: one(f"SELECT to_char(scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') FROM public.workout_assignment_recipients WHERE id='{rid}';")
    ok('the athlete picks 17:30 venue time inside the window; the stored instant is the Asia/Jerusalem one', s1[0] and s1[1] == '2' and at() == iso(D(1), '17:30') and mine(kid_a)['workouts'][0]['state'] == 'scheduled')
    op2 = U(); s2 = sched(kid_a, rid, D(1), '18:00', 2, op2)
    ok('changing to 18:00 moves the same record; a repeated tap changes nothing and a stale screen is refused', s2[0] and s2[1] == '3' and at() == iso(D(1), '18:00') and sched(kid_a, rid, D(1), '18:00', 2, op2)[1] == '3' and refused(kid_a, f"SELECT public.schedule_my_workout('{U()}','{rid}','{D(1)}','19:00',2);", 'Conflict') and at() == iso(D(1), '18:00')
       and one('SELECT count(*) FROM public.workout_assignment_recipients;') == '1')
    ok('clear refusals: outside the coach\'s window, in the past, and on top of a team practice', refused(kid_a, f"SELECT public.schedule_my_workout('{U()}','{rid}','{D(9)}','18:00',3);", 'Outside window') and refused(kid_a, f"SELECT public.schedule_my_workout('{U()}','{rid}','{D(0)}','00:00',3);", 'Time passed')
       and refused(kid_a, f"SELECT public.schedule_my_workout('{U()}','{rid}','{D(2)}','17:10',3);", 'Overlaps practice') and at() == iso(D(1), '18:00'))
    # Daylight saving: the next spring-forward night at the venue. 02:30 does not exist; noon is one hour closer to UTC than in winter.
    tz = ZoneInfo('Asia/Jerusalem'); gap = next(d for d in (today + timedelta(days=i) for i in range(1, 400)) if datetime(d.year, d.month, d.day, 12, tzinfo=tz).utcoffset() != datetime(d.year, d.month, d.day, 0, tzinfo=tz).utcoffset() and datetime(d.year, d.month, d.day, 12, tzinfo=tz).utcoffset() == timedelta(hours=3))
    g_assign = one(f"INSERT INTO public.workout_assignments(operation_id, payload_hash, organization_id, team_id, kind, source_kind, source_id, source_revision, title, minutes, snapshot, mode, window_from, window_to, created_by) VALUES (gen_random_uuid(),'x','{org}','{team_a}','volleyball','court_plan','{plan}',1,'Synthetic DST',20,'{snap(item(v_ok))}','personal','{gap - timedelta(days=1)}','{gap + timedelta(days=1)}','{coach}') RETURNING id;")
    g_rid = one(f"INSERT INTO public.workout_assignment_recipients(assignment_id, athlete_id, team_id, organization_id) VALUES ('{g_assign}','{child_a}','{team_a}','{org}') RETURNING id;")
    ok(f'daylight saving ({gap}): a skipped wall-clock time is refused and a real one is stored with the summer offset', refused(kid_a, f"SELECT public.schedule_my_workout('{U()}','{g_rid}','{gap}','02:30',1);", 'Invalid schedule') and sched(kid_a, g_rid, gap, '12:00', 1)[0]
       and one(f"SELECT to_char(scheduled_at AT TIME ZONE 'UTC', 'HH24:MI') FROM public.workout_assignment_recipients WHERE id='{g_rid}';") == '09:00')
    op3 = U(); started_ = prog_(kid_a, rid, 'start', 3); done_ = prog_(kid_a, rid, 'complete', 4, '[0,1]', op3)
    ok('start then complete are each recorded once; a double tap returns the same result and a second completion is refused', started_[1] == '4' and done_[1] == '5' and prog_(kid_a, rid, 'complete', 4, '[0,1]', op3)[1] == '5' and refused(kid_a, f"SELECT public.progress_my_workout('{U()}','{rid}','complete','[0]',5);", 'Conflict')
       and refused(kid_a, f"SELECT public.progress_my_workout('{U()}','{g_rid}','complete','[0]',2);", 'Conflict') and not prog_(kid_a, g_rid, 'start', 2, op=op3)[0])
    again = [x for x in mine(kid_a)['workouts'] if x['recipientId'] == rid][0]; team = json.loads(value(coach, f"SELECT public.team_workouts('{team_a}');")); child = json.loads(value(parent_a1, f"SELECT public.child_workouts('{child_a}');"))
    ok('read again: the same completed record for the athlete, the coach (with the note) and the linked parent (without it)', again['state'] == 'completed' and again['done'] == [0, 1] and again['completedAt'] and [r['state'] for a in team if a['title'].startswith('Synthetic 20') for r in a['recipients']] == ['completed']
       and 'confidential' in json.dumps(team) and [c['state'] for c in child if c['recipientId'] == rid] == ['completed'] and 'confidential' not in json.dumps(child) and 'note' not in json.dumps(child))
    ok('the other family sees nothing: not the workout, not through their own child, not through the function', mine(kid_b)['workouts'] == [] and json.loads(value(parent_b, f"SELECT public.child_workouts('{child_b}');")) == [] and refused(parent_b, f"SELECT public.child_workouts('{child_a}');", 'Forbidden') and refused(kid_b, f"SELECT public.progress_my_workout('{U()}','{g_rid}','start',NULL,2);", 'Forbidden'))
    ok('a parent or another athlete edits nothing; the tables are closed to every app account', refused(parent_a1, f"SELECT public.schedule_my_workout('{U()}','{g_rid}','{gap}','13:00',2);", 'Forbidden') and refused(parent_a1, f"SELECT public.progress_my_workout('{U()}','{g_rid}','start',NULL,2);", 'Forbidden') and not assign(parent_a1, U(), ids=[child_a], frm=D(0), to=D(7))[0]
       and not assign(kid_a, U(), ids=[child_a], frm=D(0), to=D(7))[0] and refused(parent_a1, f"SELECT public.team_workouts('{team_a}');", 'Forbidden') and all(refused(u, f'SELECT count(*) FROM public.{t};', 'permission denied') for u in (parent_a1, kid_a, coach) for t in ('workout_assignments', 'workout_assignment_recipients', 'workout_assignment_notes', 'athlete_self_build')))
    ok('picking and changing a personal time never touched a team session', sessions_sig() == sig0)

    roster = int(one(f"SELECT count(*) FROM public.athletes WHERE team_id='{team_a}' AND active;")); t1 = assign(coach, U(), whole=True, mode='session', sess=session)
    k_fixed = [x for x in mine(kid_a)['workouts'] if x['mode'] == 'session'][0]
    ok('a team assignment reaches every active roster athlete of that team and is tied to one session by id; the athlete cannot move it', t1[0] and json.loads(t1[1])['recipients'] == roster and k_fixed['session']['id'] == session and refused(kid_a, f"SELECT public.schedule_my_workout('{U()}','{k_fixed['recipientId']}','{D(1)}','10:00',1);", 'Fixed session time') and sessions_sig() == sig0
       and len(mine(kid_b)['workouts']) == 1 and len(mine(adult)['workouts']) == 1)
    admin(f"UPDATE public.team_sessions SET cancelled_at=now(), cancel_reason='synthetic' WHERE id='{session}';")
    ok('when that session is cancelled the workout shows it and cannot be started', [x for x in mine(kid_a)['workouts'] if x['mode'] == 'session'][0]['session']['cancelled'] is True and refused(kid_a, f"SELECT public.progress_my_workout('{U()}','{k_fixed['recipientId']}','start',NULL,1);", 'Session cancelled') and not assign(coach, U(), whole=True, mode='session', sess=session)[0])
    ok('wrong team is refused: another team, an athlete of another team, a plan of another team, an invalid window', refused(coach, f"SELECT public.team_workouts('{team_b}');", 'Forbidden') and not assign(coach, U(), team=team_b, source=plan_b, ids=[elsewhere], frm=D(0), to=D(7))[0] and not assign(coach, U(), ids=[child_a, elsewhere], frm=D(0), to=D(7))[0]
       and not assign(coach, U(), source=plan_b, ids=[child_a], frm=D(0), to=D(7))[0] and not assign(coach, U(), ids=[child_a], frm=D(0), to=D(90))[0] and not assign(coach, U(), ids=[child_a], frm=D(-9), to=D(-2))[0] and not assign(coach, U(), ids=[], frm=D(0), to=D(7))[0])
    y = [assign(coach, U(), ids=[child_a], frm=D(0), to=D(7), snapshot=snap(item(v_no))), assign(coach, U(), ids=[child_a, grown], frm=D(0), to=D(7), snapshot=snap(item(None))), assign(coach, U(), whole=True, frm=D(0), to=D(7), snapshot=snap(item(v_ok), item(v_no)))]
    ok('youth never receives unreviewed content: an unreviewed or uncatalogued exercise is refused for any group that includes a minor', all(not r[0] and 'Unreviewed content' in r[2] for r in y) and assign(coach, U(), ids=[grown], frm=D(0), to=D(7), snapshot=snap(item(None)))[0])
    s_un = assign(coach, U(), source=sv, source_kind='strength_version', kind='fitness', ids=[grown], frm=D(0), to=D(7))
    admin(f"INSERT INTO public.strength_assignments(program_id, version_id, team_id, status, reason, requested_by, reviewer_id, scope_id, reviewed_at) VALUES ('{prog}','{sv}','{team_a}','approved','synthetic','{coach}','{reviewer}','{scope}',now());")
    ok('a team strength template is assignable only after its existing strength review is approved; that review row is not an athlete assignment', not s_un[0] and 'Unreviewed content' in s_un[2] and assign(coach, U(), source=sv, source_kind='strength_version', kind='fitness', ids=[grown], frm=D(0), to=D(7))[0]
       and one('SELECT count(*) FROM public.strength_assignments;') == '1')
    admin(f"UPDATE public.court_plans SET title='Edited later', blocks='[]', revision=revision+1 WHERE id='{plan}';")
    ok('editing the template later leaves the assigned version as it was, and an assignment row cannot be rewritten even by a trusted write', [x for x in mine(kid_a)['workouts'] if x['recipientId'] == rid][0]['title'] == 'Synthetic 20-minute workout' and one(f"SELECT source_revision FROM public.workout_assignments WHERE operation_id='{op1}';") == '1'
       and admin(f"UPDATE public.workout_assignments SET snapshot='{snap(item(v_no))}' WHERE operation_id='{op1}';", check=False).returncode != 0)
    admin(f"INSERT INTO public.user_roles(user_id, role) VALUES ('{adult}','adult_player'); INSERT INTO public.strength_workouts(id, user_id, title, state, sets) VALUES (gen_random_uuid(), '{adult}', 'Synthetic private adult workout', 'completed', '[]');")
    ok('a private adult workout stays private: not visible to the coach, the owner or a parent, and not part of any assignment view', value(adult, 'SELECT count(*) FROM public.strength_workouts;') == '1' and all(value(u, 'SELECT count(*) FROM public.strength_workouts;') == '0' for u in (coach, owner, parent_a1))
       and 'private adult' not in value(coach, f"SELECT public.team_workouts('{team_a}');") and 'private adult' not in json.dumps(mine(adult)))
    build = lambda u, s, op=None: as_user(u, f"SELECT public.self_build_workout('{op or U()}','Synthetic own draft',15,'{s}','{D(0)}','{D(7)}');"); grant = lambda who, on, actor=None: as_user(actor or owner, f"SELECT public.owner_set_self_build('{who}',{str(on).lower()});")
    ok('self-building is off by default and only the owner can switch it on, per athlete, for a bound athlete with a verified band', not build(kid_a, snap(item(v_ok)))[0] and not build(adult, snap(item(v_ok)))[0] and not grant(grown, True, coach)[0] and not grant(grown, True, adult)[0] and not grant(unknown, True)[0] and grant(grown, True)[0] and mine(adult)['selfBuild'] is True and mine(kid_a)['selfBuild'] is False)
    ok('a granted athlete builds a personal draft from reviewed content only, for themselves only; the coach\'s plans and other athletes are out of reach', build(adult, snap(item(v_ok)))[0] and not build(adult, snap(item(v_no)))[0] and not build(adult, snap(item(None)))[0] and [x['self'] for x in mine(adult)['workouts']].count(True) == 1
       and not assign(adult, U(), ids=[child_a], frm=D(0), to=D(7))[0] and 'Synthetic own draft' not in value(coach, f"SELECT public.team_workouts('{team_a}');") and one("SELECT count(*) FROM public.workout_assignment_recipients r JOIN public.workout_assignments a ON a.id=r.assignment_id WHERE a.source_kind='self';") == '1')
    ok('revoking the grant is felt at the next write', grant(grown, False)[0] and not build(adult, snap(item(v_ok)))[0] and mine(adult)['selfBuild'] is False)
    ok('rescinded access stops the same sign-in: the athlete\'s next read and write are refused while the coach still sees the record', as_user(parent_a1, f"SELECT public.withdraw_athlete_consent('{child_a}','participation');")[0] and refused(kid_a, 'SELECT public.my_workouts();', 'Forbidden') and refused(kid_a, f"SELECT public.schedule_my_workout('{U()}','{g_rid}','{gap}','13:00',2);", 'Forbidden')
       and 'completed' in value(coach, f"SELECT public.team_workouts('{team_a}');") and sign(parent_a1, child_a, 'participation', True)[0] and len(mine(kid_a)['workouts']) >= 2)

    # --- rollbacks, newest first ---
    def rollback(text): return '\n'.join(l[3:] for l in text[text.index('-- ROLLBACK'):].splitlines()[2:] if l.startswith('-- '))
    admin(rollback(draft_c)); stage = '03'
    ok('the 03 rollback removes every object of that draft and leaves team sessions, plans and private workouts as they were', admin(COUNT).stdout.split() == before_c and sessions_sig() != '' and one('SELECT count(*) FROM public.strength_workouts;') == '1' and gate(kid_a) == 't')
    admin(rollback(draft_b)); stage = '02B'
    ok('the 02B rollback restores the 02A rule exactly and keeps accounts, links and consent history', admin(COUNT).stdout.split() == before_b and one(SOURCES) == sources_b and state(kid_a) == 'approved' and one(f"SELECT count(*) FROM public.guardian_links WHERE athlete_id='{child_a}';") == '2' and value(owner, 'SELECT public.is_approved_owner();') == 't')
    print(f"{len(passed['02B'])} database cases passed for 02B and {len(passed['03'])} for 03 on a throwaway local PostgreSQL (stand-in sign-in, synthetic rows only)")
finally:
    if started and run('pg_ctl', '-D', root / 'data', '-m', 'immediate', '-w', 'stop', check=False).returncode != 0: raise RuntimeError('Local PostgreSQL stop failed; files retained')
    shutil.rmtree(root); print('Throwaway PostgreSQL stopped and removed')

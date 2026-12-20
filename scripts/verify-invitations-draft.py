"""Database cases for docs/drafts/beta-01-invitations.sql on a throwaway PostgreSQL cluster under a temporary folder.
Unix socket only (no TCP listener), no app credentials, no container, no outbound request. Sign-in is a stand-in:
auth.uid() reads a session setting. Every repository migration is applied first, then the draft, then its rollback.
Usage: python3 scripts/verify-invitations-draft.py --pg-bin /path/to/postgresql/bin
"""
import argparse, json, os, pwd, re, shutil, subprocess, tempfile, threading, uuid
from pathlib import Path

parser = argparse.ArgumentParser(); parser.add_argument('--pg-bin', required=True); args = parser.parse_args()
bin_dir = Path(args.pg_bin).resolve(strict=True); repo = Path(__file__).resolve().parent.parent
root = Path(tempfile.mkdtemp(prefix='nt-invitations-')); env = {'PATH': '/usr/bin:/bin', 'HOME': str(root), 'LANG': 'C'}; prefix = []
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
    run('pg_ctl', '-D', root / 'data', '-l', root / 'server.log', '-o', f'-h "" -k {root} -p 55438', '-w', 'start'); started = True
    user = 'nobody' if prefix else pwd.getpwuid(os.geteuid()).pw_name
    pg = ['-h', root, '-p', '55438', '-U', user, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-q']
    def admin(sql, check=True): return run('psql', *pg, text=sql, check=check)
    def as_user(uid, sql, role='authenticated'):
        head = f"SET request.uid='{uid}'; " if uid else ''
        r = run('psql', *pg, text=f"{head}SET ROLE {role};\n{sql}", check=False); return r.returncode == 0, r.stdout.strip(), r.stderr.strip()
    def value(uid, sql):
        good, out, err = as_user(uid, sql)
        if not good: raise AssertionError(f'unexpected failure: {err[:300]}')
        return out
    def refused(uid, sql, role='authenticated'): return not as_user(uid, sql, role)[0]
    admin(BOOT)
    migrations = sorted((repo / 'drizzle/migrations').glob('*.sql'))
    for m in migrations: admin('BEGIN;\n' + m.read_text().replace('--> statement-breakpoint', '') + '\nCOMMIT;')
    before = admin("SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace; SELECT count(*) FROM pg_tables WHERE schemaname='public';").stdout.split()
    draft = (repo / 'docs/drafts/beta-01-invitations.sql').read_text()
    admin(draft)
    ok(f'draft applies on top of all {len(migrations)} repository migrations', True)

    U = lambda: str(uuid.uuid4())
    owner, coach, kid, kid2, parent, susp, rej, appr, other = (U() for _ in range(9))
    admin(''.join(f"INSERT INTO auth.users(id) VALUES ('{u}');" for u in (owner, coach, kid, kid2, parent, susp, rej, appr, other)))
    admin(f"INSERT INTO public.organizations(name) VALUES ('synthetic'); INSERT INTO public.user_roles(user_id, role) VALUES ('{owner}','owner'); UPDATE public.account_access SET state='approved' WHERE user_id='{owner}';")
    team_a = value(owner, "SELECT public.owner_create_team('Synthetic A');"); team_b = value(owner, "SELECT public.owner_create_team('Synthetic B');")
    for u, st, role in ((coach, 'approved', 'coach'), (appr, 'approved', 'trainee')): value(owner, f"SELECT public.owner_review_account('{u}','{st}','{role}','{team_a}');")
    admin(f"UPDATE public.account_access SET state='suspended' WHERE user_id='{susp}'; UPDATE public.account_access SET state='rejected' WHERE user_id='{rej}';")
    issue = lambda who, team=None, role='trainee', hours=48: as_user(who, f"SELECT public.owner_issue_access_invitation('{team or team_a}','{role}',{hours});")
    def new(role='trainee', team=None):
        good, out, err = issue(owner, team, role); assert good, err; return json.loads(out)
    claim = lambda who, code: json.loads(value(who, f"SELECT public.claim_access_invitation('{code.replace(chr(39), chr(39) * 2)}');"))
    decide = lambda who, inv, decision, target, team=None, role='trainee', scopes="'{}'": as_user(who, f"SELECT public.owner_decide_access_invitation('{inv}','{decision}','{target}','{team or team_a}','{role}',{scopes});")
    state = lambda u: admin(f"SELECT state FROM public.account_access WHERE user_id='{u}';").stdout.strip()
    members = lambda u: admin(f"SELECT role||':'||team_id FROM public.team_memberships WHERE user_id='{u}' ORDER BY 1;").stdout.split()
    row = lambda inv: admin(f"SELECT coalesce(claimed_by::text,'-')||'|'||coalesce(resolution,'-')||'|'||(revoked_at IS NOT NULL) FROM public.access_invitations WHERE id='{inv}';").stdout.strip()

    # --- management is owner-only, by direct call ---
    ok('only an approved owner issues: coach, pending, suspended, rejected and signed-out callers are refused', all(not issue(u)[0] for u in (coach, kid, susp, rej, appr)) and refused(None, f"SELECT public.owner_issue_access_invitation('{team_a}','trainee',48);", 'anon'))
    ok('only trainee or parent can be invited, for an existing team, with a listed expiry', all(not issue(owner, role=r)[0] for r in ('owner', 'coach', 'adult_player')) and not issue(owner, hours=1)[0] and not issue(owner, hours=10000)[0] and not issue(owner, team=U())[0])
    first = new(); code = first['code']
    ok('the code is shown once, in the expected shape, and expires in 48 hours', re.fullmatch(r'[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){2}', code) is not None and re.fullmatch(r'[A-HJKMNP-Z2-9]{6}', first['ref']) is not None and first['ref'] not in code.replace('-', '')
       and admin(f"SELECT round(extract(epoch FROM expires_at-created_at)/3600) FROM public.access_invitations WHERE id='{first['id']}';").stdout.strip() == '48')
    dump = admin("SELECT row_to_json(i)::text FROM public.access_invitations i; SELECT details::text FROM public.account_review_events;").stdout
    ok('the plaintext code is stored nowhere: not in the invitation row and not in the audit trail', code not in dump and code.replace('-', '') not in dump)
    listing = "SELECT count(*) FROM (SELECT id, team_id, role, ref, expires_at, created_at, revoked_at, claimed_by, claimed_at, resolved_at, resolution FROM public.access_invitations) x;"
    ok('the owner lists invitations without the stored hash; nobody else sees a row', value(owner, listing) == '1' and refused(owner, 'SELECT token_hash FROM public.access_invitations;') and refused(owner, 'SELECT * FROM public.access_invitations;')
       and all(value(u, listing) == '0' for u in (coach, kid, appr, susp)) and refused(None, listing, 'anon'))
    ok('no direct write and no access to the attempt log or internal helpers', all(refused(u, s) for u in (owner, kid) for s in ("INSERT INTO public.access_invitations(team_id) VALUES (gen_random_uuid());", "UPDATE public.access_invitations SET claimed_by=NULL;", "DELETE FROM public.access_invitations;", "SELECT * FROM public.access_invitation_attempts;", "SELECT public.access_invitation_hash('x');", "SELECT public.access_invitation_prerequisites_met(gen_random_uuid(),'trainee');")))
    ok('only an approved owner revokes or decides', all(refused(u, f"SELECT public.owner_revoke_access_invitation('{first['id']}');") for u in (coach, kid, susp)) and all(not decide(u, first['id'], 'decline', kid)[0] for u in (coach, kid, susp)))

    # --- claiming ---
    ok('a signed-out caller cannot submit a code', refused(None, f"SELECT public.claim_access_invitation('{code}');", 'anon') and row(first['id']).startswith('-'))
    ok('suspended, rejected and already approved accounts cannot submit a code', all(claim(u, code) == {'ok': False, 'reason': 'unavailable'} for u in (susp, rej, appr, coach, owner)) and row(first['id']).startswith('-'))
    spaced = code.replace('-', ' ').lower()
    ok('a pending account submits a valid code (case, spaces and dashes ignored) and stays pending with no access', claim(kid, spaced) == {'ok': True, 'status': 'received'} and state(kid) == 'pending' and members(kid) == [] and row(first['id']).startswith(kid) and json.loads(value(kid, 'SELECT public.my_access_invitation();')) == {'status': 'waiting'})
    ok('the same account sending the same code again is answered the same and uses no attempt', claim(kid, code) == {'ok': True, 'status': 'received'} and admin(f"SELECT count(*) FROM public.access_invitation_attempts WHERE user_id='{kid}';").stdout.strip() == '0')
    ok('a used code, a wrong code and a malformed code get the same generic answer', claim(kid2, code) == claim(kid2, 'ABCD-EFGH-JKMN') == claim(kid2, "x'; --") == {'ok': False, 'reason': 'invalid'} and row(first['id']).startswith(kid))
    ok('pending is not access: the requester still reads no team, roster or invitation', value(kid, 'SELECT count(*) FROM public.teams;') == '0' and value(kid, 'SELECT count(*) FROM public.team_memberships;') == '0' and value(kid, listing) == '0')
    second = new()
    ok('one account holds one waiting request: a second code is refused while the first waits', claim(kid, second['code']) == {'ok': False, 'reason': 'invalid'})
    expired = new(); admin(f"UPDATE public.access_invitations SET expires_at=now()-interval '1 minute' WHERE id='{expired['id']}';"); gone = new(); value(owner, f"SELECT public.owner_revoke_access_invitation('{gone['id']}');")
    ok('expired and revoked codes get the same generic answer as a wrong one', claim(kid2, expired['code']) == claim(kid2, gone['code']) == {'ok': False, 'reason': 'invalid'})
    ok('after five failed tries the account is held back, even with a valid code', claim(kid2, second['code']) == {'ok': False, 'reason': 'too_many'} and row(second['id']).startswith('-'))
    admin(f"DELETE FROM public.access_invitation_attempts WHERE user_id='{kid2}';")

    # --- concurrency: two accounts race for one code; one account double-taps ---
    race = new(); results = {}
    def racer(name, who, hold):
        sql = f"BEGIN; SELECT public.claim_access_invitation('{race['code']}'); SELECT pg_sleep({hold}); COMMIT;"
        results[name] = json.loads(as_user(who, sql)[1].splitlines()[0])
    threads = [threading.Thread(target=racer, args=('a', kid2, 1.0)), threading.Thread(target=racer, args=('b', other, 0.0))]
    threads[0].start(); import time; time.sleep(0.3); threads[1].start(); [t.join() for t in threads]
    ok('two accounts racing for one code: exactly one request is recorded', sorted(r['ok'] for r in results.values()) == [False, True] and row(race['id']).startswith(kid2))
    value(owner, f"SELECT public.owner_revoke_access_invitation('{race['id']}');"); tap = new(); results = {}
    def tapper(name, hold):
        results[name] = json.loads(as_user(other, f"BEGIN; SELECT public.claim_access_invitation('{tap['code']}'); SELECT pg_sleep({hold}); COMMIT;")[1].splitlines()[0])
    threads = [threading.Thread(target=tapper, args=('a', 0.8)), threading.Thread(target=tapper, args=('b', 0.0))]
    threads[0].start(); time.sleep(0.3); threads[1].start(); [t.join() for t in threads]
    ok('a double tap by one account records one request and both taps are answered the same', all(r == {'ok': True, 'status': 'received'} for r in results.values()) and admin(f"SELECT count(*) FROM public.account_review_events WHERE action='claim_access_invitation' AND user_id='{other}';").stdout.strip() == '1')

    # --- revocation and decisions ---
    ok('revoking invalidates a waiting request, is repeatable, and frees the account for a new code', as_user(owner, f"SELECT public.owner_revoke_access_invitation('{race['id']}');")[0] and json.loads(value(kid2, 'SELECT public.my_access_invitation();')) == {'status': 'none'} and not decide(owner, race['id'], 'approve', kid2)[0] and claim(kid2, second['code'])['ok'])
    locked = decide(owner, first['id'], 'approve', kid)
    ok('approval through an invitation is locked while prerequisites are not enforceable, and writes nothing', not locked[0] and 'Prerequisites not met' in locked[2] and state(kid) == 'pending' and members(kid) == [] and row(first['id']) == f'{kid}|-|false')
    admin("CREATE OR REPLACE FUNCTION public.access_invitation_prerequisites_met(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT true $$;")
    print('NOTE: test-only override of the prerequisite lock from here on, to exercise the approval transaction itself')
    wrong = [decide(owner, first['id'], 'approve', kid, team=team_b), decide(owner, first['id'], 'approve', kid, role='parent'), decide(owner, first['id'], 'approve', kid2), decide(owner, first['id'], 'approve', kid, scopes=f"ARRAY['coach:{team_a}']"), decide(owner, U(), 'approve', kid), decide(owner, first['id'], 'grant', kid), decide(owner, second['id'], 'approve', kid)]
    ok('a decision naming another team, role, account, access set or invitation is refused and writes nothing', all(not w[0] for w in wrong) and state(kid) == 'pending' and members(kid) == [])
    admin(f"UPDATE public.account_access SET state='suspended' WHERE user_id='{kid2}';")
    ok('a suspension made while the owner was reviewing wins: the stale approval is refused and the account stays suspended', not decide(owner, second['id'], 'approve', kid2)[0] and state(kid2) == 'suspended' and members(kid2) == [])
    admin(f"UPDATE public.access_invitations SET expires_at=now()-interval '1 second' WHERE id='{tap['id']}';")
    ok('expiry is checked again at approval', not decide(owner, tap['id'], 'approve', other)[0] and state(other) == 'pending')
    good = decide(owner, first['id'], 'approve', kid)
    ok('approval grants exactly the invited role on the invited team, once, with an audit row that carries no code', good[0] and state(kid) == 'approved' and members(kid) == [f'trainee:{team_a}'] and row(first['id']) == f'{kid}|approved|false'
       and admin(f"SELECT count(*) FROM public.account_review_events WHERE user_id='{kid}' AND action='review_account' AND details->>'ref'='{first['ref']}' AND details::text NOT LIKE '%{code}%';").stdout.strip() == '1')
    ok('a duplicate approval, a decline after approval and a revoke after approval are all refused', not decide(owner, first['id'], 'approve', kid)[0] and not decide(owner, first['id'], 'decline', kid)[0] and not as_user(owner, f"SELECT public.owner_revoke_access_invitation('{first['id']}');")[0] and members(kid) == [f'trainee:{team_a}'])
    fresh = new(); ok('an expired earlier request no longer blocks the account from a new code', claim(other, fresh['code'])['ok'] and row(tap['id']) == f'{other}|superseded|false')
    ok('declining closes the request and leaves the account pending with no access; a new code may follow', decide(owner, fresh['id'], 'decline', other)[0] and state(other) == 'pending' and members(other) == [] and row(fresh['id']) == f'{other}|declined|false')

    # --- parent: membership only, never a family link ---
    pinv = new('parent'); claim(parent, pinv['code']); child = admin(f"INSERT INTO public.athletes(team_id, organization_id, name) SELECT id, organization_id, 'Synthetic child' FROM public.teams WHERE id='{team_a}' RETURNING id;").stdout.strip()
    ok('an approved parent invitation creates no family link and reads no child data', decide(owner, pinv['id'], 'approve', parent, role='parent')[0] and members(parent) == [f'parent:{team_a}'] and admin(f"SELECT count(*) FROM public.guardian_links WHERE guardian_id='{parent}';").stdout.strip() == '0'
       and value(parent, 'SELECT count(*) FROM public.athletes;') == '0' and value(parent, f"SELECT public.can_read_athlete('{child}');") == 'f')

    # --- the legacy owner path ---
    legacy = new(); late = U(); admin(f"INSERT INTO auth.users(id) VALUES ('{late}');"); claim(late, legacy['code'])
    value(owner, f"SELECT public.owner_review_account('{late}','approved','trainee','{team_b}');")
    ok('the existing owner review still works and closes the waiting request, so it cannot be approved again', state(late) == 'approved' and row(legacy['id']) == f'{late}|superseded|false' and not decide(owner, legacy['id'], 'approve', late)[0] and members(late) == [f'trainee:{team_b}'])
    ok('the owner and earlier approved accounts are untouched', state(owner) == 'approved' and value(owner, 'SELECT public.is_approved_owner();') == 't' and state(coach) == 'approved' and members(coach) == [f'coach:{team_a}'] and members(appr) == [f'trainee:{team_a}'])

    # --- rollback ---
    rollback = '\n'.join(l[3:] for l in draft[draft.index('-- ROLLBACK'):].splitlines()[1:] if l.startswith('-- '))
    admin(rollback); after = admin("SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace; SELECT count(*) FROM pg_tables WHERE schemaname='public';").stdout.split()
    ok('the rollback removes every object of the draft and nothing else', after == before and state(kid) == 'approved' and value(owner, 'SELECT public.is_approved_owner();') == 't')
    print(f'{len(passed)} database cases passed on a throwaway local PostgreSQL (stand-in sign-in, synthetic rows only)')
finally:
    if started and run('pg_ctl', '-D', root / 'data', '-m', 'immediate', '-w', 'stop', check=False).returncode != 0: raise RuntimeError('Local PostgreSQL stop failed; files retained')
    shutil.rmtree(root); print('Throwaway PostgreSQL stopped and removed')

"""Stage 16B: installation rehearsal on a throwaway REAL PostgreSQL (target: 17.12, the hosted version), loopback only.
Synthetic accounts only; no app credential, no hosted service. This is database evidence. It is NOT the disposable full
stack: there is no real sign-in service, no file storage and no API layer here, and the caller identity is a session
setting. The 87 + 10 canonical cases are not run by this script.

Phases: 32 original changes through Drizzle's own migrator (so the record of applied changes is the real one) ->
synthetic population shaped like the Stage 16A aggregate counts -> preflight -> backup A -> the 11 bundle files one at a
time through the same migrator, preflight after each -> owner access and the four-account transition -> onboarding ->
backup B -> restore A and B into new databases and compare catalog, rows and behaviour -> out-of-order refusal.
Usage: python3 -B scripts/next-touch-integration/install_rehearsal.py --pg-bin <dir with postgres 17.12>"""
import argparse, hashlib, json, os, pwd, re, shutil, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, os.path.dirname(__file__)); import lib, bundle
p = argparse.ArgumentParser(); p.add_argument('--pg-bin', required=True); p.add_argument('--port', type=int, default=55438); a = p.parse_args()
PG = Path(a.pg_bin); ROOT = Path(tempfile.mkdtemp(prefix='nt16b-')); PORT = a.port; c = lib.Cases(); HERE = Path(__file__).resolve().parent
PREFIX = []
if os.geteuid() == 0:
    u = pwd.getpwnam('nobody'); os.chown(ROOT, u.pw_uid, u.pw_gid); PREFIX = ['runuser', '-u', 'nobody', '--']
ENV = {'PATH': '/usr/bin:/bin', 'LANG': 'C', 'PGSSLMODE': 'disable'}
def run(name, *args, **kw): return subprocess.run(PREFIX + [str(PG / name), *map(str, args)], env=ENV, text=True, capture_output=True, **kw)
def psql(text, db='postgres', check=True, single=False):
    r = run('psql', '-h', '127.0.0.1', '-p', PORT, '-U', 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-q', *(['-1'] if single else []), input=text)
    if check and r.returncode: raise AssertionError('SQL failed: ' + r.stderr[:900])
    return r.stdout.strip() if check else r
URL = lambda db='postgres': f'postgres://postgres@127.0.0.1:{PORT}/{db}?sslmode=disable'
def caller(uid, expr, db='postgres', check=True):
    claims = json.dumps({'role': 'authenticated', 'sub': uid})
    r = psql(f"SET request.jwt.claims='{claims}'; SET ROLE authenticated; SELECT {expr};", db, check=False)
    if check and r.returncode: raise AssertionError(f'caller refused: {r.stderr[:400]}')
    return r.stdout.strip() if check else r
def refused(uid, expr, why=''): r = caller(uid, expr, check=False); return r.returncode != 0 and why in r.stderr
def snapshot(db='postgres'):
    """Catalog signatures of public, every non-system schema name, and a row count + content digest per table."""
    inv = psql(lib.INVENTORY, db).splitlines()
    inv += psql("SELECT 'schema|'||nspname FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname<>'information_schema' ORDER BY 1;", db).splitlines()
    tables = psql("SELECT n.nspname||'.'||c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname IN ('public','auth','drizzle','nt_recipients') ORDER BY 1;", db).split()
    rows = {t: psql(f"SELECT count(*)||'/'||coalesce(md5(string_agg(md5(x::text), '' ORDER BY md5(x::text))),'-') FROM {t} x;", db) for t in tables}
    return inv, rows
def preflight(db='postgres'):
    out = psql((lib.REPO / 'docs/install/stage-16b/preflight-readonly.sql').read_text(), db)
    return dict(l.split('|', 2)[1:] for l in out.splitlines() if l.count('|') >= 2), [l for l in out.splitlines() if l.startswith('verdict|STOP')]
def migrate(folder, db='postgres'):
    return subprocess.run(['bun', str(HERE / 'real_pg.mjs'), 'migrate', URL(db), str(folder)], cwd=lib.REPO, text=True, capture_output=True, env={**os.environ, 'NODE_ENV': 'test'})
ok = c.ok
try:
    v = run('postgres', '--version').stdout.strip(); ok('server binary is PostgreSQL 17.12 (hosted version)', v.endswith(' 17.12'), v)
    run('initdb', '-D', ROOT / 'data', '-U', 'postgres', '-A', 'trust', '--no-locale', '-E', 'UTF8', check=True)
    run('pg_ctl', '-D', ROOT / 'data', '-l', ROOT / 'log', '-o', f'-c listen_addresses=127.0.0.1 -p {PORT} -k {ROOT}', '-w', 'start', check=True)
    psql((lib.REPO / 'scripts/next-touch-scratch-db/run.sh').read_text().split("<<'SQL'\n")[1].split('\nSQL\n')[0] + '\nALTER TABLE auth.users ADD COLUMN IF NOT EXISTS email_confirmed_at timestamptz;')
    psql("CREATE SCHEMA storage; CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid());")
    c.note('stand-in auth schema (users table, uid from a session setting) and an empty stand-in storage.objects table: not the real services')
    # ---- 32 originals through the real migrator and its own record
    folder = ROOT / 'migrations'; shutil.copytree(lib.REPO / 'drizzle/migrations', folder); os.system(f'chmod -R a+rX {ROOT}/migrations')
    journal_path = folder / 'meta/_journal.json'
    journal = json.loads(journal_path.read_text())
    original_entries = journal['entries'][:32]
    if len(original_entries) != 32 or [e['idx'] for e in original_entries] != list(range(32)):
        raise RuntimeError('Original migration prefix is incomplete or out of order')
    journal_path.write_text(json.dumps({**journal, 'entries': original_entries}))
    r = migrate(folder); ok('32 original changes apply through the migrator on an empty database', r.returncode == 0 and psql('SELECT count(*) FROM drizzle.__drizzle_migrations;') == '32', (r.stdout + r.stderr)[-300:])
    psql("INSERT INTO public.organizations(name) VALUES ('synthetic rehearsal organization');")
    # ---- synthetic population shaped like the 16A aggregates (24 accounts; 1 owner; 4 approved non-owners; 18 pending; 1 suspended; 7 teams)
    def account(label): return psql(f"INSERT INTO auth.users(email,email_confirmed_at) VALUES ('{label}@synthetic.invalid',now()) RETURNING id;")
    owner = account('owner'); psql(f"INSERT INTO public.user_roles(user_id,role) VALUES ('{owner}','owner'); UPDATE public.account_access SET state='approved' WHERE user_id='{owner}';")
    c.note('trusted synthetic owner provisioning (owner setup is trusted-only by design); every other state below is set through the existing owner functions')
    teams = [caller(owner, f"public.owner_create_team('Synthetic team {i}')") for i in range(1, 8)]
    caller(owner, f"public.owner_assign_self_coach('{teams[0]}')")
    coach_a, coach_b, parent, noscope, suspended = (account(x) for x in ('coach-a', 'coach-b', 'parent', 'noscope', 'suspended'))
    pending = [account(f'pending-{i}') for i in range(18)]
    review = lambda uid, state, role='NULL', team='NULL': caller(owner, f"public.owner_review_account('{uid}','{state}',{role},{team})")
    review(coach_a, 'approved', "'coach'", f"'{teams[1]}'"); review(coach_b, 'approved', "'coach'", f"'{teams[2]}'"); review(parent, 'approved', "'parent'", f"'{teams[3]}'")
    review(noscope, 'approved', "'adult_player'"); psql(f"DELETE FROM public.user_roles WHERE user_id='{noscope}';"); review(suspended, 'suspended')
    c.note('trusted synthetic step: the owner function refuses approval without a scope, so the no-scope approved account is approved with a role whose row is then removed, to reproduce the aggregate found in 16A')
    four = {'coach A': coach_a, 'coach B': coach_b, 'parent scope': parent, 'no scope': noscope}
    access = lambda uid, db='postgres': caller(uid, 'public.has_approved_access()', db)
    staff = lambda uid, team, db='postgres': caller(uid, f"public.is_team_staff('{team}')", db)
    sees = lambda uid: caller(uid, '(SELECT count(*) FROM public.teams)')
    pre, stops = preflight()
    ok('preflight on the 32 originals: no STOP, all 32 recorded with repository content, bundle absent', not stops and pre['original changes recorded with repository content (of 32)'] == '32' and pre['bundle files present (of 11)'] == '0' and pre['decision'].startswith('NOT INSTALLED'), str(stops))
    shape = {'accounts: total': '24', 'accounts: approved, non-owner': '4', 'accounts: pending': '18', 'accounts: suspended': '1', 'approved owners': '1', 'approved owners with a confirmed e-mail': '1',
             'restricted from 0035 until own onboarding: approved coaches': '2', 'restricted from 0035 until own onboarding: approved guardians (parent scope)': '1',
             'restricted from 0035 until own onboarding: approved accounts with no scope at all': '1', 'needs more than own receipts: approved parent scope with no unrevoked link to an active minor of that team': '1'}
    ok('synthetic population reproduces the Stage 16A aggregate counts exactly', all(pre.get(k) == x for k, x in shape.items()), str({k: pre.get(k) for k in shape if pre.get(k) != shape[k]}))
    ok('before installation: owner and all four approved non-owners have access; both coaches are staff of their team and read it',
       access(owner) == 't' and all(access(x) == 't' for x in four.values()) and staff(coach_a, teams[1]) == 't' and staff(coach_b, teams[2]) == 't' and sees(coach_a) == '1' and sees(owner) == '7')
    # ---- backup A
    snap_pre = snapshot(); r = run('pg_dump', '-h', '127.0.0.1', '-p', PORT, '-U', 'postgres', '-Fc', '-f', ROOT / 'A.dump', 'postgres')
    ok('backup A (before installation) is taken', r.returncode == 0 and (ROOT / 'A.dump').stat().st_size > 10000, r.stderr[:200])
    keep = ['public.account_access', 'public.user_roles', 'public.team_memberships', 'public.account_review_events', 'public.teams', 'auth.users']
    # ---- the 11 bundle files, one at a time, through the migrator
    ok('committed bundle equals the draft install sections; no superseded proposal is in it', all((bundle.OUT / n).read_text() == t for n, t in bundle.build().items()) and not {m[2] for m in bundle.ORDER} & set(bundle.EXCLUDED))
    journal = json.loads((folder / 'meta/_journal.json').read_text()); when = max(e['when'] for e in journal['entries']); steps = []
    for i, (num, name, draft, req) in enumerate(bundle.ORDER, 1):
        tag = f'{num:04d}_{name}'; shutil.copy(bundle.OUT / (tag + '.sql'), folder / (tag + '.sql')); os.chmod(folder / (tag + '.sql'), 0o644)
        journal['entries'].append({'idx': num, 'version': '7', 'when': when + i * 60000, 'tag': tag, 'breakpoints': True}); (folder / 'meta/_journal.json').write_text(json.dumps(journal))
        r = migrate(folder); post, stops = preflight()
        good = r.returncode == 0 and not stops and post['bundle files present (of 11)'] == str(i) and post['changes recorded in total'] == str(32 + i) and (post['decision'].startswith('PARTIAL') if i < 11 else post['decision'].startswith('INSTALLED 11'))
        steps.append(good); print(('  applied ' if good else '  FAILED ') + tag + ' | ' + post.get('decision', '?') + ('' if good else ' | ' + (r.stdout + r.stderr)[-300:] + str(stops)), flush=True)
        if not good: break
    ok('all 11 bundle files apply in order through the migrator; after each, the preflight sees an unbroken prefix and a matching record', len(steps) == 11 and all(steps))
    snap_now = snapshot()
    ok('installation changes no pre-existing row in any table (every original table: same count and content digest)', all(snap_now[1].get(t) == d for t, d in snap_pre[1].items() if t != 'drizzle.__drizzle_migrations'), str([t for t, d in snap_pre[1].items() if snap_now[1].get(t) != d]))
    ok('the four accounts keep their approved state, role records and team scopes exactly', all(snap_now[1][t] == snap_pre[1][t] for t in keep) and psql(f"SELECT count(*) FROM public.account_access WHERE state='approved' AND user_id IN ({','.join(repr(x) for x in four.values())});") == '4')
    ok('transition: all four approved non-owners are restricted at once; coaches are no longer staff and read no team', all(access(x) == 'f' for x in four.values()) and staff(coach_a, teams[1]) == 'f' and staff(coach_b, teams[2]) == 'f' and sees(coach_a) == '0' and sees(coach_b) == '0')
    ok('owner stays operational: access, owner check, all 7 teams readable, staff of the team the owner coaches, sole-owner invariant', access(owner) == 't' and caller(owner, 'public.is_approved_owner()') == 't' and sees(owner) == '7' and staff(owner, teams[0]) == 't' and json.loads(caller(owner, 'public.owner_invariant()')) == {'approved_owners': 1, 'sole': True})
    ok('owner reads the remediation list (4 accounts); a restricted account reads none; nobody is exempted', caller(owner, '(SELECT count(*) FROM public.owner_access_remediation())') == '4' and caller(coach_a, '(SELECT count(*) FROM public.owner_access_remediation())') == '0')
    post, stops = preflight()
    ok('preflight after installation: no STOP, 11 of 11, four accounts restricted, both release gates read false, no notice published', not stops and post['approved non-owner accounts the rule restricts now'] == '4' and post['gate: invitation approval switch (must read false until a separate reviewed change)'] == 'false' and post['gate: youth match switch (must read false until staging and approved notices)'] == 'false' and post['approved notices published (kind x language rows)'] == '0' and post['youth match notices published'] == '0' and post['self-build grants (default none)'] == '0', str(stops))
    out = psql((lib.REPO / 'docs/install/stage-16b/preflight-readonly.sql').read_text())
    ok('preflight output carries no account id or e-mail', not re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-|@', out))
    ok('pending and suspended accounts are unchanged and still closed', all(access(x) == 'f' for x in pending + [suspended]))
    ok('with no notice published, a restricted account cannot onboard itself (receipt refused); it stays restricted, not exempted', refused(coach_a, "public.record_legal_receipt(_operation_id=>gen_random_uuid(),_kind=>'terms',_version=>'synthetic-1',_locale=>'he',_decision=>'accepted')") and access(coach_a) == 'f')
    trusted = psql(f"UPDATE public.account_access SET state='approved' WHERE user_id='{pending[0]}';", check=False)
    ok('after installation a pending account cannot be approved by the owner function or even by a trusted direct edit without a personal invitation; all 18 stay pending', refused(owner, f"public.owner_review_account('{pending[0]}','approved','coach','{teams[4]}')") and trusted.returncode != 0 and 'Personal invitation required' in trusted.stderr and psql("SELECT count(*) FROM public.account_access WHERE state='pending';") == '18')
    c.note('once 0037 is installed, family and explicit team-coach invitations remain default-locked; ownership stays trusted-only and ordinary direct approvals are refused')
    # ---- onboarding (simulation: placeholder approved notices exist only on this throwaway database)
    psql((HERE / 'synthetic-prerequisites.sql').read_text()); c.note('SIMULATION: placeholder approved notices loaded on the throwaway database only, to show how a restricted account returns')
    receipts = lambda uid: [caller(uid, f"public.record_legal_receipt(_operation_id=>gen_random_uuid(),_kind=>'{k}',_version=>'synthetic-1',_locale=>'he',_decision=>'accepted')") for k in ('terms', 'privacy')]
    receipts(coach_a)
    ok('onboarding: coach A accepts the notices as itself and is staff of its own team again, with no owner edit; coach B, who has not, stays restricted', access(coach_a) == 't' and staff(coach_a, teams[1]) == 't' and staff(coach_a, teams[2]) == 'f' and sees(coach_a) == '1' and access(coach_b) == 'f')
    receipts(parent); receipts(noscope)
    ok('onboarding: the parent-scope account stays restricted after its own receipts (no verified child link exists)', access(parent) == 'f')
    print('  observed: no-scope approved account after its own receipts has access =', access(noscope), flush=True)
    ok('state, role and team-scope rows are still untouched after onboarding', all(snapshot()[1][t] == snap_pre[1][t] for t in keep))
    ok('owner can still suspend and re-approve an account after the transition', review(coach_a, 'suspended') is not None and access(coach_a) == 'f' and review(coach_a, 'approved') is not None and staff(coach_a, teams[1]) == 't')
    ok('owner can still create a team after the transition', len(caller(owner, "public.owner_create_team('Synthetic team after install')")) == 36 and sees(owner) == '8')
    # ---- backup B, then restore both into new databases
    snap_post = snapshot(); r = run('pg_dump', '-h', '127.0.0.1', '-p', PORT, '-U', 'postgres', '-Fc', '-f', ROOT / 'B.dump', 'postgres'); ok('backup B (after installation and onboarding) is taken', r.returncode == 0, r.stderr[:200])
    def restore(name, dump):
        run('createdb', '-h', '127.0.0.1', '-p', PORT, '-U', 'postgres', name, check=True)
        return run('pg_restore', '-h', '127.0.0.1', '-p', PORT, '-U', 'postgres', '-d', name, '--exit-on-error', '-1', dump)
    def same(x, y): return x[0] == y[0] and x[1] == y[1]
    r = restore('restore_a', ROOT / 'A.dump'); sa = snapshot('restore_a'); pa, stops_a = preflight('restore_a')
    ok('restore of backup A succeeds and reproduces the pre-installation database exactly (catalog signatures, every row digest, record of 32 changes)', r.returncode == 0 and same(sa, snap_pre), r.stderr[:300] + f' catalog diff {len(set(sa[0]) ^ set(snap_pre[0]))}')
    ok('after restoring backup A the old rule is back: bundle absent, no STOP, all four accounts have access again, owner operational', not stops_a and pa['bundle files present (of 11)'] == '0' and all(access(x, 'restore_a') == 't' for x in list(four.values()) + [owner]))
    r = restore('restore_b', ROOT / 'B.dump'); sb = snapshot('restore_b'); pb, stops_b = preflight('restore_b')
    diff = sorted(set(sb[0]) ^ set(snap_post[0])); only_brackets = all(d.startswith('con|jump_tests.jump_tests_check|') for d in diff)
    for line in diff: print('   catalog difference:', ('restored ' if line in sb[0] else 'original ') + line[:200])
    if diff and only_brackets: c.note('known and harmless: PostgreSQL prints the jump-test range rule with fewer redundant brackets after a dump and restore (same rule, stable from the second generation); every other signature is identical')
    ok('restore of backup B succeeds; every row digest and the record of 43 changes are identical, and the catalog is identical apart from the printed brackets of one rule', r.returncode == 0 and sb[1] == snap_post[1] and only_brackets, r.stderr[:300] + f' catalog diff {len(diff)}')
    ok('the restored installed database enforces the same rule: 11 of 11, no STOP, owner and onboarded coach in, coach B and parent out', not stops_b and pb['bundle files present (of 11)'] == '11' and access(owner, 'restore_b') == 't' and staff(coach_a, teams[1], 'restore_b') == 't' and access(coach_b, 'restore_b') == 'f' and access(parent, 'restore_b') == 'f')
    jt = lambda touch: psql(f"WITH ins AS (INSERT INTO public.athletes(team_id,organization_id,name,age_group) SELECT id,organization_id,'Synthetic restore check','adult' FROM public.teams LIMIT 1 RETURNING id) INSERT INTO public.jump_tests(id,athlete_id,observed_on,shoes,method,reach,approach,block,published,revision) SELECT gen_random_uuid(),id,current_date,'shoes','wall',234,ARRAY[{touch}],ARRAY[]::int[],false,1 FROM ins;", 'restore_b', check=False)
    ok('in the restored database that rule still accepts a touch above reach and refuses one below it', jt(306).returncode == 0 and 'jump_tests_check' in jt(220).stderr)
    # ---- order and partial-failure safety, on a copy of backup A
    restore('order', ROOT / 'A.dump'); r = psql((bundle.OUT / '0035_beta_family_eligibility.sql').read_text(), 'order', check=False, single=True)
    ok('a file applied without its prerequisites fails as a whole and leaves the database exactly as it was', r.returncode != 0 and same(snapshot('order'), snap_pre))
    psql((bundle.OUT / '0032_beta_legal_receipts.sql').read_text(), 'order', single=True)
    psql((lib.REPO / 'docs/drafts/beta-07b-player-attempts.sql').read_text(), 'order'); po, stops_o = preflight('order')
    ok('preflight STOPs when a superseded proposal (07B) is present and when files exist that the record of changes does not list', any('superseded proposal present: beta-07b' in s for s in stops_o) and any('applied outside the bundle' in s for s in stops_o) and po['decision'] == 'STOP', str(stops_o))
    print(f'INSTALL REHEARSAL: {len(c.passed)} passed, {len(c.failed)} failed, 0 skipped')
finally:
    run('pg_ctl', '-D', ROOT / 'data', '-m', 'immediate', '-w', 'stop'); shutil.rmtree(ROOT, ignore_errors=True); print('throwaway database stopped and removed')
sys.exit(1 if c.failed else 0)

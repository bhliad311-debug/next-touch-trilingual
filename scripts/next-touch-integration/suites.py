"""06A step 1: the pinned 13 suites (87 database cases) plus the 10 match cases, unchanged, on the scratch target.
  chain  — every tracked migration, nothing else.
  drafts — a fresh copy of the same chain plus the five draft install sections (never their rollback text), run twice:
           with the suites' own fixtures, then with the post-draft receipt fixture, then (fresh target) with the
           post-draft family-path fixture and the scratch-only switch override.
A scratch run is NOT the canonical disposable-stack baseline. Usage:
  python3 scripts/next-touch-integration/suites.py --pg-bin <dir> --postgrest <binary> [--only chain|drafts]"""
import argparse, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__)); import lib
p = argparse.ArgumentParser(); p.add_argument('--pg-bin', required=True); p.add_argument('--postgrest', required=True); p.add_argument('--only', choices=['chain','drafts']); p.add_argument('--out', default='/tmp/nt06a'); p.add_argument('--seed-content', action='store_true', help='Load repository draft cards on fresh scratch targets only'); p.add_argument('--bundle', action='store_true', help='Stage 16B: install the 11 reviewed bundle files instead of the five 06A draft sections'); a = p.parse_args()
import tempfile
os.makedirs(a.out, exist_ok=True)
a.out = tempfile.mkdtemp(prefix="run-", dir=os.path.abspath(a.out))
print("Fresh reports:", a.out)
here = os.path.dirname(os.path.abspath(__file__))
FILES = ','.join(re.findall(r'src/test/next-touch-[a-z-]+\.test\.ts', (lib.REPO / 'vitest.integration.config.ts').read_text()))
def install():
    if not a.bundle: return lib.install_drafts()
    import bundle
    for _, _, draft, _ in bundle.ORDER:
        name = next(m['file'] for m in json.loads((bundle.OUT / 'MANIFEST.json').read_text())['install'] if m['draft'] == draft)
        lib.sql('BEGIN;\n' + (bundle.OUT / name).read_text() + 'COMMIT;')
    lib.reload_api(); print('[bundle] 11 reviewed bundle files installed in order', flush=True)
def fresh():
    n = lib.start(a.pg_bin, a.postgrest)
    if a.seed_content:
        from content_fixture import render
        lib.sql(render(lib.REPO))
        print('[scratch only] repository draft cards loaded without approvals', flush=True)
    return n

def vitest(tag, target=True, setup=None, family=False):
    cfg = f"{a.out}/{tag}.config.ts"; extra = f", setupFiles: ['{setup}']" if setup else ''; gs = "globalSetup: ['/tmp/ntpg/setup.ts']," if target else ''
    open(cfg, 'w').write(f"export default {{ root: '{lib.REPO}', test: {{ environment: 'node', globals: true, {gs} include: '{FILES}'.split(','), fileParallelism: false, retry: 0{extra} }}, resolve: {{ alias: {{ '@': '{lib.REPO}/src' }} }} }};")
    r = subprocess.run(['bunx', 'vitest', 'run', '--config', cfg, '--reporter=json', f'--outputFile={a.out}/{tag}.json'], cwd=lib.REPO, capture_output=True, text=True, env={**lib.CLEAN_ENV, **({'NT_POST_DRAFT_FAMILY': '1'} if family else {})})
    return r.returncode
health = []
def judge(tag, off_exit, db_exit):
    r = subprocess.run(['bun', f'{here}/judge.ts', f'{a.out}/classify.json', f'{a.out}/{tag}.json', str(off_exit), str(db_exit)], cwd=lib.REPO, capture_output=True, text=True); j = json.loads(r.stdout)
    t = j['totals']; print(f"[{tag}] evaluator ok={j['ok']} exit={db_exit} | pinned 87: passed {t['passed']} failed {t['failed']} skipped {t['skipped']} missing {t['missing']} | additions: " + ', '.join(f"{s['suite']} {s['passed']}/{s['expected']}" for s in j['suites'] if 'match' in s['suite']), flush=True)
    for s in j['suites']:
        if s['failed'] or s['skipped'] or s['missing']: print(f"    {s['suite']}: passed {s['passed']}/{s['expected']}, failed {s['failed']}, skipped {s['skipped']}, not collected {s['missing']}")
    health.append(j['ok']); return j
def passed_titles(tag):
    j = json.load(open(f'{a.out}/{tag}.json')); return {f"{r['name'].split('/')[-1]} :: {x['fullName']}" for r in j['testResults'] for x in r['assertionResults'] if x['status'] == 'passed'}
def failed_titles(tag):
    j = json.load(open(f'{a.out}/{tag}.json')); return {f"{r['name'].split('/')[-1]} :: {x['fullName']}" for r in j['testResults'] for x in r['assertionResults'] if x['status'] == 'failed'}
try:
    off = vitest('classify', target=False); print(f'[classify] same files without a target, exit={off}', flush=True)
    if a.only != 'drafts':
        n = fresh(); print(f'[chain] fresh scratch target, {n} tracked migrations, no draft', flush=True); judge('chain', off, vitest('chain'))
    if a.only != 'chain':
        n = fresh(); install(); print(f'[drafts] fresh scratch target, {n} tracked migrations + ' + ('11 bundle files' if a.bundle else f'{len(lib.DRAFTS)} draft install sections') + ' in order', flush=True)
        assert lib.sql("SELECT public.access_invitation_prerequisites_met(gen_random_uuid(),'trainee');") == 'f'; print('[drafts] invitation approval switch is locked by default (returns false)')
        judge('drafts-own-fixtures', off, vitest('drafts-own-fixtures'))
        lib.sql(open(f'{here}/synthetic-prerequisites.sql').read()); print('NOTE: synthetic trusted fixture loaded (placeholder approved notices); post-draft fixture adds each synthetic account\'s own receipts')
        judge('drafts-post-fixtures', off, vitest('drafts-post-fixtures', setup=f'{here}/post-draft-receipts.setup.ts'))
        n = fresh(); install(); lib.sql(open(f'{here}/synthetic-prerequisites.sql').read()); lib.sql(open(f'{here}/synthetic-switch-override.sql').read()); lib.reload_api()
        print('NOTE: simulation — fresh target again; synthetic notices plus the scratch-only override of the invitation switch; parent/trainee approvals in the suites are first walked through the policy\'s own invitation path with synthetic stand-ins')
        judge('drafts-family-fixtures', off, vitest('drafts-family-fixtures', setup=f'{here}/post-draft-receipts.setup.ts', family=True))
        if os.path.exists(f'{a.out}/chain.json'):
            base_pass = passed_titles('chain'); base_fail = failed_titles('chain')
            for tag in ('drafts-own-fixtures', 'drafts-post-fixtures', 'drafts-family-fixtures'):
                now_pass = passed_titles(tag); now_fail = failed_titles(tag)
                print(f'[{tag}] of {len(base_pass)} cases passing on the chain alone: still passing {len(base_pass & now_pass)}, failing {len(base_pass & now_fail)}, not run (suite setup refused) {len(base_pass - now_pass - now_fail)}; of {len(base_fail)} failing on the chain alone: still failing {len(base_fail & now_fail)}, not run {len(base_fail - now_fail - now_pass)}, passing {len(base_fail & now_pass)}')
                json.dump(sorted(base_pass & now_fail), open(f'{a.out}/{tag}.new-failures.json', 'w'), indent=1)
finally:
    lib.stop(a.pg_bin); print('scratch target stopped and removed')

# Finishing orchestration is not passing the baseline: any unhealthy environment exits nonzero.
sys.exit(0 if health and all(health) else 1)

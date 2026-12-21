"""Stage 16B: runs the existing integrated checks (chain.mjs, unchanged assertions) on a throwaway REAL PostgreSQL with
the reviewed bundle files instead of the draft sections. Loopback only, synthetic identities, stand-in auth schema.
Database evidence only: no sign-in service, storage or API layer. Usage:
  python3 -B scripts/next-touch-integration/chain_on_pg.py --pg-bin <dir> [--drafts]   # --drafts: draft sections, not the bundle"""
import argparse, os, pwd, shutil, subprocess, sys, tempfile
from pathlib import Path
p = argparse.ArgumentParser(); p.add_argument('--pg-bin', required=True); p.add_argument('--port', type=int, default=55437); p.add_argument('--drafts', action='store_true'); a = p.parse_args()
REPO = Path(__file__).resolve().parent.parent.parent; PG = Path(a.pg_bin); ROOT = Path(tempfile.mkdtemp(prefix='nt16b-chain-')); PREFIX = []
if os.geteuid() == 0:
    u = pwd.getpwnam('nobody'); os.chown(ROOT, u.pw_uid, u.pw_gid); PREFIX = ['runuser', '-u', 'nobody', '--']
run = lambda name, *args: subprocess.run(PREFIX + [str(PG / name), *map(str, args)], env={'PATH': '/usr/bin:/bin', 'LANG': 'C'}, text=True, capture_output=True, check=True)
code = 1
try:
    print(run('postgres', '--version').stdout.strip(), '| bundle files' if not a.drafts else '| draft sections', flush=True)
    run('initdb', '-D', ROOT / 'data', '-U', 'postgres', '-A', 'trust', '--no-locale', '-E', 'UTF8')
    run('pg_ctl', '-D', ROOT / 'data', '-l', ROOT / 'log', '-o', f'-c listen_addresses=127.0.0.1 -p {a.port} -k {ROOT}', '-w', 'start')
    env = {**os.environ, 'NT_PG_URL': f'postgres://postgres@127.0.0.1:{a.port}/postgres?sslmode=disable'}
    if not a.drafts: env['NT_BUNDLE'] = '1'
    code = subprocess.run(['node', 'scripts/next-touch-integration/chain.mjs'], cwd=REPO, env=env).returncode
    print('CHAIN ON REAL POSTGRESQL:', 'PASS' if code == 0 else 'FAIL', flush=True)
finally:
    subprocess.run(PREFIX + [str(PG / 'pg_ctl'), '-D', str(ROOT / 'data'), '-m', 'immediate', '-w', 'stop'], capture_output=True); shutil.rmtree(ROOT, ignore_errors=True); print('throwaway database stopped and removed')
sys.exit(code)

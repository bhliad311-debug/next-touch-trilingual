"""Focused SQL regression on a disposable Unix-socket-only PostgreSQL cluster.
No app credentials, container stack, live data or outbound HTTP are used.
Usage: python3 scripts/next-touch-security-regression.py --pg-bin /path/to/postgresql/bin
"""
import argparse
import os
from pathlib import Path
import pwd
import shutil
import subprocess
import tempfile

parser = argparse.ArgumentParser()
parser.add_argument('--pg-bin', required=True)
args = parser.parse_args()
bin_dir = Path(args.pg_bin).resolve(strict=True)
repo = Path(__file__).resolve().parent.parent
root = Path(tempfile.mkdtemp(prefix='nt-selected-security-'))
env = {'PATH': '/usr/bin:/bin', 'HOME': str(root), 'LANG': 'C'}
prefix = []
if os.geteuid() == 0:
    actor = pwd.getpwnam('nobody')
    os.chown(root, actor.pw_uid, actor.pw_gid)
    prefix = ['runuser', '-u', 'nobody', '--']

def run(name, *argv, text=None, check=True):
    return subprocess.run(prefix + [str(bin_dir / name), *map(str, argv)], input=text,
                          env=env, text=True, capture_output=True, check=check)

started = False
try:
    run('initdb', '-D', root / 'data', '-A', 'trust', '--no-locale')
    run('pg_ctl', '-D', root / 'data', '-l', root / 'server.log', '-o',
        f'-h "" -k {root} -p 55439', '-w', 'start')
    started = True
    user = 'nobody' if prefix else pwd.getpwuid(os.geteuid()).pw_name
    pg = ['-h', root, '-p', '55439', '-U', user, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1']
    ai = (repo / 'drizzle/migrations/0026_coach_ai_requests_quotas.sql').read_text()
    setup = (repo / 'src/test/fixtures/selected-security-setup.sql').read_text()
    setup += '\nCREATE FUNCTION public.is_approved_owner() RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;\n'
    setup += ai[:ai.index('create or replace function public.ai_reserve')]
    run('psql', *pg, text=setup)
    media = (repo / 'drizzle/migrations/0023_private_media_clips.sql').read_text()
    athlete = (repo / 'drizzle/migrations/0003_tighten_team_consent_and_record_boundaries.sql').read_text()
    old = media[media.index('CREATE FUNCTION public.add_media_annotation'):media.index('REVOKE EXECUTE')]
    old += athlete[athlete.index('CREATE FUNCTION public.validate_athlete_account'):athlete.index('CREATE TRIGGER athlete_account_scope')]
    old += ai[ai.index('create or replace function public.ai_reserve'):]
    run('psql', *pg, text=old)
    test = (repo / 'src/test/fixtures/selected-security-regression.sql').read_text()
    red = run('psql', *pg, text=test, check=False)
    if red.returncode == 0 or 'FAIL: viewer created annotation' not in red.stderr:
        raise RuntimeError('Original annotation vulnerability was not reproduced')
    print('REPRODUCED: original playback-only viewer could create notes')
    run('psql', *pg, text=(repo / 'docs/drafts/selected-security-fixes.sql').read_text())
    run('psql', *pg, text='TRUNCATE media_clips,athletes,media_annotations,media_annotation_history,ai_requests,teams;')
    green = run('psql', *pg, text=test)
    passes = [line for line in green.stdout.splitlines() if line.startswith('PASS:')]
    if len(passes) != 7:
        raise RuntimeError('Expected all seven focused SQL checks')
    print('\n'.join(passes))
finally:
    if started:
        stopped = run('pg_ctl', '-D', root / 'data', '-m', 'immediate', '-w', 'stop', check=False)
        if stopped.returncode != 0:
            raise RuntimeError('Local PostgreSQL stop failed; recovery files retained')
    shutil.rmtree(root)
    print('Disposable local PostgreSQL stopped and removed')
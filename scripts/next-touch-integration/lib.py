"""Shared helpers of the 06A integration rehearsal. Everything here targets the throwaway scratch database that
scripts/next-touch-scratch-db/run.sh creates under /tmp/ntpg on loopback (PostgreSQL 55439, PostgREST 55440, stand-in
gateway 55441). No app credential is read, nothing outside 127.0.0.1 is contacted, and sign-in is a stand-in: the gateway
signs a local token for a synthetic account. Not the disposable stack and not baseline evidence."""
import json, os, subprocess, time, urllib.request, urllib.error, uuid
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent.parent
SCRATCH = Path('/tmp/ntpg')
DRAFTS = ['sprint-17-legal-receipts.sql', 'beta-01-invitations.sql', 'beta-02a-family-access.sql', 'beta-02b-family-eligibility.sql', 'beta-03-workout-assignments.sql']
CLEAN_ENV = {'PATH': os.environ.get('PATH', '/usr/bin:/bin'), 'HOME': os.environ.get('HOME', '/root'), 'PGSSLMODE': 'disable'}
U = lambda: str(uuid.uuid4())

_owner = None

def start(pg_bin, postgrest):
    """Fresh scratch target with every tracked migration, unmodified. Returns the number of migrations applied."""
    if not Path(postgrest).is_file() or not os.access(postgrest, os.X_OK): raise SystemExit('PostgREST unavailable: use impact.py --sql-only; HTTP integration cases NOT RUN')
    global _owner
    if _owner is not None: stop(pg_bin)
    if os.path.lexists(SCRATCH): raise SystemExit('scratch directory already exists; refusing takeover')
    _owner = U()
    r = subprocess.run(['bash', str(REPO / 'scripts/next-touch-scratch-db/run.sh'), pg_bin, postgrest], env={**CLEAN_ENV, "NT_REHEARSAL_ID": _owner}, capture_output=True, text=True)
    if r.returncode != 0 or 'scratch database ready' not in r.stdout: raise SystemExit('scratch target failed: ' + (r.stdout + r.stderr)[-600:])
    return int(r.stdout.split('ready: ')[1].split()[0])

def _stop_service(name, argument):
    import signal, select
    marker = SCRATCH / (name + '.pid')
    if not marker.is_file(): raise RuntimeError('missing service receipt; retained scratch')
    pid = int(marker.read_text())
    if pid <= 1: raise RuntimeError('invalid service receipt')
    try:
        fd = os.pidfd_open(pid)
    except ProcessLookupError:
        return
    try:
        poller = select.poll()
        poller.register(fd, select.POLLIN)
        if poller.poll(0): return
        args = Path(f'/proc/{pid}/cmdline').read_bytes().split(b'\0')
        if os.fsencode(argument) not in args: raise RuntimeError('service identity mismatch; retained scratch')
        signal.pidfd_send_signal(fd, signal.SIGTERM)
        if not poller.poll(5000): raise RuntimeError('stop not confirmed; retained scratch')
    except (ProcessLookupError, FileNotFoundError):
        if not poller.poll(1000): raise
    finally:
        os.close(fd)

def stop(pg_bin):
    import shutil
    global _owner
    if _owner is None: return
    if not os.path.lexists(SCRATCH):
        _owner = None
        return
    marker = SCRATCH / 'run-id'
    if SCRATCH.is_symlink() or not marker.is_file() or marker.read_text() != _owner:
        raise RuntimeError('not this run; retained scratch')
    _stop_service('gateway', REPO / 'scripts/next-touch-scratch-db/gateway.ts')
    _stop_service('postgrest', SCRATCH / 'postgrest.conf')
    subprocess.run(['runuser', '-u', 'nobody', '--', f'{pg_bin}/pg_ctl', '-D', str(SCRATCH / 'data'), '-m', 'immediate', '-w', 'stop'], capture_output=True, check=True)
    if marker.read_text() != _owner: raise RuntimeError('receipt changed; retained scratch')
    shutil.rmtree(SCRATCH)
    _owner = None

def sql(text, check=True, single=False):
    """Trusted SQL on the throwaway target only (the command line comes from run.sh: loopback, port 55439)."""
    cmd = (SCRATCH / 'psql.cmd').read_text().split() + ['-At'] + (['-1'] if single else [])
    r = subprocess.run(cmd, input=text, capture_output=True, text=True)
    if check and r.returncode != 0: raise AssertionError('trusted SQL failed: ' + r.stderr[:900])
    return r.stdout.strip() if check else r

def forward(name):
    """The install section of a draft: everything before its rollback comment. Rollback text is never part of it."""
    text = (REPO / 'docs/drafts' / name).read_text(); cut = min(i for i in (text.find('-- ROLLBACK'), text.find('-- Rollback for'), len(text)) if i >= 0)
    body = text[:cut]; assert 'DROP TABLE' not in body and 'COMMIT;' in body, name
    return body

def rollback(name):
    """The rollback section of a draft, uncommented. Used only by the rollback phase, on the throwaway target."""
    text = (REPO / 'docs/drafts' / name).read_text()
    if name.startswith('sprint-17'): return 'BEGIN;\n' + '\n'.join(l[3:] for l in text[text.index('-- Rollback for'):].splitlines()[1:] if l.startswith('-- DROP')) + '\nCOMMIT;'
    lines = text[text.index('-- ROLLBACK'):].splitlines(); first = lines.index('-- BEGIN;')
    return '\n'.join(l[3:] for l in lines[first:] if l.startswith('-- '))

def reload_api():
    sql("NOTIFY pgrst, 'reload schema';"); time.sleep(1.5)

def install_drafts(names=DRAFTS):
    for n in names: sql(forward(n))
    reload_api()

KEYS = lambda: json.loads((SCRATCH / 'keys.json').read_text())
def http(method, path, token=None, body=None, prefer=None):
    k = KEYS(); h = {'apikey': k['key'], 'Authorization': f"Bearer {token or k['key']}", 'Content-Type': 'application/json'}
    if prefer: h['Prefer'] = prefer
    req = urllib.request.Request(k['base'] + path, method=method, headers=h, data=None if body is None else json.dumps(body).encode())
    try:
        with urllib.request.urlopen(req, timeout=30) as r: raw = r.read().decode(); return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: return e.code, json.loads(raw)
        except ValueError: return e.code, raw

class Actor:
    """A synthetic account on the scratch target. Sign-in is the stand-in gateway, not real authentication."""
    def __init__(self, label):
        self.label = label; self.email = f'{label}-{uuid.uuid4().hex[:8]}@synthetic.invalid'; self.password = uuid.uuid4().hex
        s, b = http('POST', '/auth/v1/admin/users', KEYS()['admin'], {'email': self.email, 'password': self.password}); assert s == 200, b
        self.id = b['id']; self.token = self.sign_in()
    def sign_in(self):
        s, b = http('POST', '/auth/v1/token?grant_type=password', None, {'email': self.email, 'password': self.password}); assert s == 200, b
        return b['access_token']
    def second_session(self):
        """A separate stand-in sign-in: a new token, used for read-backs so nothing comes from the first caller's memory."""
        twin = object.__new__(Actor); twin.__dict__.update(self.__dict__); twin.token = self.sign_in(); return twin
    def rpc(self, name, **args): return http('POST', f'/rest/v1/rpc/{name}', self.token, args)
    def call(self, name, **args):
        s, b = self.rpc(name, **args)
        if s >= 300: raise AssertionError(f'{self.label}.{name} refused: {s} {str(b)[:300]}')
        return b
    def refused(self, name, why='', **args):
        s, b = self.rpc(name, **args); return s >= 400 and why in json.dumps(b)
    def get(self, path): return http('GET', '/rest/v1/' + path, self.token)
    def rows(self, path):
        s, b = self.get(path); return b if s == 200 and isinstance(b, list) else None

INVENTORY = """
SELECT 'fn|'||p.oid::regprocedure||'|'||md5(p.prosrc)||'|'||p.prosecdef||'|'||coalesce(array_to_string(p.proacl,','),'') FROM pg_proc p WHERE p.pronamespace='public'::regnamespace ORDER BY 1;
SELECT 'tbl|'||c.relname||'|'||c.relrowsecurity||'|'||coalesce(array_to_string(c.relacl,','),'') FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','v') ORDER BY 1;
SELECT 'col|'||table_name||'.'||column_name||'|'||data_type||'|'||is_nullable||'|'||coalesce(column_default,'') FROM information_schema.columns WHERE table_schema='public' ORDER BY 1;
SELECT 'colacl|'||c.relname||'.'||a.attname||'|'||array_to_string(a.attacl,',') FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid WHERE c.relnamespace='public'::regnamespace AND a.attacl IS NOT NULL ORDER BY 1;
SELECT 'pol|'||tablename||'.'||policyname||'|'||cmd||'|'||array_to_string(roles,',')||'|'||md5(coalesce(qual,'')||'/'||coalesce(with_check,'')) FROM pg_policies WHERE schemaname='public' ORDER BY 1;
SELECT 'trg|'||c.relname||'.'||t.tgname||'|'||t.tgenabled::text||'|'||t.tgtype||'|'||t.tgfoid::regproc FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE NOT t.tgisinternal AND c.relnamespace='public'::regnamespace ORDER BY 1;
SELECT 'idx|'||indexname||'|'||md5(indexdef) FROM pg_indexes WHERE schemaname='public' ORDER BY 1;
SELECT 'con|'||conrelid::regclass||'.'||conname||'|'||md5(pg_get_constraintdef(oid)) FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1;
SELECT 'typ|'||t.typname||'|'||coalesce((SELECT string_agg(enumlabel, ',' ORDER BY enumsortorder) FROM pg_enum WHERE enumtypid=t.oid),'') FROM pg_type t WHERE t.typnamespace='public'::regnamespace AND t.typtype='e' ORDER BY 1;
"""
def inventory(): return sql(INVENTORY).splitlines()
def row_digests(tables=None):
    """Row count and an order-independent content digest per table; no row content leaves the database."""
    names = tables or sql("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY 1;").split()
    out = {}
    for t in names:
        if sql(f"SELECT to_regclass('public.{t}') IS NOT NULL;") != 't': out[t] = None; continue
        out[t] = sql(f"SELECT count(*)||'/'||coalesce(md5(string_agg(md5(x::text), '' ORDER BY md5(x::text))),'-') FROM public.{t} x;")
    return out

class Cases:
    def __init__(self): self.passed = []; self.failed = []; self.notes = []
    def ok(self, name, condition, detail=''):
        (self.passed if condition else self.failed).append(name); print(('PASS: ' if condition else 'FAIL: ') + name + (f'  [{detail}]' if detail and not condition else ''), flush=True)
    def note(self, text): self.notes.append(text); print('NOTE: ' + text, flush=True)

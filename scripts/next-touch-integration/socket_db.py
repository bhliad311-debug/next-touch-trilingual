"""SQL-only fallback when PostgREST is unavailable: throwaway UNIX-socket PostgreSQL, mocked caller identity.
No TCP, external service, application configuration or credential. Calls are the same DB functions, not HTTP/server-fn evidence."""
import json, os, pwd, shutil, subprocess, tempfile
from pathlib import Path
import lib
class Database:
    def __init__(self, pg_bin):
        self.pg=Path(pg_bin); self.root=Path(tempfile.mkdtemp(prefix='nt06a-socket-')); self.prefix=[]
        if os.geteuid()==0:
            u=pwd.getpwnam('nobody'); os.chown(self.root,u.pw_uid,u.pw_gid); self.prefix=['runuser','-u','nobody','--']
        self.env={'PATH':'/usr/bin:/bin','LANG':'C'}; self.started=False
    def run(self,name,*args,**kwargs): return subprocess.run(self.prefix+[str(self.pg/name),*map(str,args)],env=self.env,text=True,capture_output=True,**kwargs)
    def start(self):
        self.run('initdb','-D',self.root/'data','-A','trust','--no-locale',check=True)
        self.run('pg_ctl','-D',self.root/'data','-l',self.root/'log','-o',f'-h "" -k {self.root} -p 55435','-w','start',check=True); self.started=True
        self.sql('''CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.uid',true),'')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;''')
        for m in sorted((lib.REPO/'drizzle/migrations').glob('*.sql')): self.sql('BEGIN;'+m.read_text().replace('--> statement-breakpoint','')+'COMMIT;')
        self.sql("INSERT INTO public.organizations(name) VALUES ('synthetic socket fixture');")
    def sql(self,text,check=True,single=False):
        user='nobody' if self.prefix else pwd.getpwuid(os.geteuid()).pw_name
        r=self.run('psql','-h',self.root,'-p','55435','-U',user,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-q',input=text)
        if check and r.returncode: raise AssertionError('SQL failed: '+r.stderr[:800])
        return r.stdout.strip() if check else r
    def stop(self):
        if self.started: self.run('pg_ctl','-D',self.root/'data','-m','immediate','-w','stop',check=True)
        shutil.rmtree(self.root)
def literal(v):
    if v is None:return 'NULL'
    if isinstance(v,bool):return str(v).lower()
    if isinstance(v,(int,float)):return str(v)
    if isinstance(v,list):return "ARRAY["+','.join(literal(x) for x in v)+"]" if v else "'{}'"
    if isinstance(v,dict):v=json.dumps(v)
    return "'"+str(v).replace("'","''")+"'"
DB=None
class Actor:
    def __init__(self,label):
        self.label=label; self.id=lib.U(); self.email='synthetic.invalid'
        DB.sql(f"INSERT INTO auth.users(id) VALUES ('{self.id}');")
    def rpc(self,name,**args):
        text=f"SET request.uid='{self.id}'; SET ROLE authenticated; SELECT public.{name}("+','.join(k+'=>'+literal(v) for k,v in args.items())+');'
        r=DB.sql(text,check=False)
        if r.returncode:return 400,r.stderr
        out=r.stdout.strip()
        if out in ('t','f'):return 200,out=='t'
        if out.startswith(('{','[')):
            try:return 200,json.loads(out)
            except ValueError:pass
        # TABLE-returning functions needed in impact are counted separately there.
        return 200,out if out else None
    def call(self,name,**args):
        s,b=self.rpc(name,**args)
        if s>=300:raise AssertionError(f'{self.label}.{name}: {str(b)[:450]}')
        return b

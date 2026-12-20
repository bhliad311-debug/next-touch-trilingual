"""Build 04: deny-only youth proposal, socket-only throwaway PostgreSQL. All people, notices, links and consent are
trusted synthetic fixtures, not actual operator choices or approvals. Never connects to the app, changes 0028–0030,
or enables a release switch. Apply 31 migrations + four prerequisite drafts, exercise denial/revocation, exact rollback.
Usage: python3 scripts/verify-beta-04-youth-draft.py --pg-bin /path/to/postgres/bin
"""
import argparse, json, os, pwd, subprocess, tempfile, uuid
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--pg-bin',required=True);args=p.parse_args();PG=Path(args.pg_bin).resolve(strict=True);REPO=Path(__file__).resolve().parent.parent
ROOT=Path(tempfile.mkdtemp(prefix='nt-youth-match-'));prefix=[]
if os.geteuid()==0:
 u=pwd.getpwnam('nobody');os.chown(ROOT,u.pw_uid,u.pw_gid);prefix=['runuser','-u','nobody','--']
def run(name,*argv,text=None):return subprocess.run(prefix+[str(PG/name),*map(str,argv)],input=text,text=True,capture_output=True,env={'PATH':'/usr/bin:/bin','LANG':'C'},check=False)
started=False;count=0
try:
 r=run('initdb','-D',ROOT/'data','-A','trust','--no-locale');assert r.returncode==0,r.stderr
 r=run('pg_ctl','-D',ROOT/'data','-l',ROOT/'log','-o',f'-h "" -k {ROOT} -p 55435','-w','start');assert r.returncode==0,r.stderr;started=True
 argv=['-h',ROOT,'-p','55435','-U','nobody' if prefix else pwd.getpwuid(os.geteuid()).pw_name,'-d','postgres','-v','ON_ERROR_STOP=1','-At','-q']
 def sql(s):
  r=run('psql',*argv,text=s);assert r.returncode==0,r.stderr[:700];return r.stdout.strip()
 def who(u,s):return sql(f"SET request.uid='{u}'; SET ROLE authenticated; {s}")
 def ok(name,cond):
  global count
  assert cond,name;count+=1;print('PASS:',name)
 U=lambda:str(uuid.uuid4())
 sql("""CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
 CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth,public TO anon,authenticated,service_role;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb DEFAULT '{}');
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.uid',true),'')::uuid $$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;""")
 migrations=sorted((REPO/'drizzle/migrations').glob('*.sql'))
 for f in migrations:sql('BEGIN;'+f.read_text().replace('--> statement-breakpoint','')+'COMMIT;')
 for name in ['sprint-17-legal-receipts.sql','beta-01-invitations.sql','beta-02a-family-access.sql','beta-02b-family-eligibility.sql']:sql((REPO/'docs/drafts'/name).read_text())
 snapshot="SELECT md5(string_agg(proname||prosrc,'|' ORDER BY proname)) FROM pg_proc WHERE pronamespace='public'::regnamespace; SELECT count(*) FROM pg_policies WHERE schemaname='public'; SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal;"
 before=sql(snapshot);draft=(REPO/'docs/drafts/beta-04-youth-match-denial.sql').read_text();sql(draft)
 ok('draft self-rolls back without changing any function, policy or trigger',sql(snapshot)==before)
 sql(draft.replace('\nROLLBACK;','\nCOMMIT;'))
 print('NOTE: all users, approved wording, receipts, bands and verified guardian link below are TRUSTED SYNTHETIC FIXTURES; replication override is used for fixture setup only. No live record or legal gate changes.')
 owner,coach,parent,kid,stranger=[U() for _ in range(5)]
 sql(''.join(f"INSERT INTO auth.users(id) VALUES ('{x}');" for x in [owner,coach,parent,kid,stranger]))
 org=sql("INSERT INTO public.organizations(name) VALUES ('Synthetic Match Org') RETURNING id;")
 team=sql(f"INSERT INTO public.teams(organization_id,name) VALUES ('{org}','Synthetic Match A') RETURNING id;")
 team_b=sql(f"INSERT INTO public.teams(organization_id,name) VALUES ('{org}','Synthetic Match B') RETURNING id;")
 child=sql(f"INSERT INTO public.athletes(team_id,organization_id,name,age_group) VALUES ('{team}','{org}','Synthetic child','minor') RETURNING id;")
 docs={kind:sql(f"INSERT INTO public.legal_documents(kind,version,locale,body,approved) VALUES ('{kind}','1','he','Synthetic test text',true) RETURNING id;") for kind in ['terms','privacy']}
 def receipt(u,kind):sql(f"INSERT INTO public.legal_receipts(operation_id,actor_id,subject_id,kind,document_id,version,locale,decision) VALUES ('{U()}','{u}','{u}','{kind}','{docs[kind]}','1','he','accepted');")
 for u in [coach,parent]:
  for kind in docs:receipt(u,kind)
 sql(f"SET session_replication_role=replica; UPDATE public.account_access SET state='approved' WHERE user_id IN ('{owner}','{coach}','{parent}'); INSERT INTO public.user_roles(user_id,role) VALUES ('{owner}','owner'); INSERT INTO public.team_memberships(team_id,organization_id,user_id,role,assigned_by) VALUES ('{team}','{org}','{coach}','coach','{owner}'),('{team}','{org}','{parent}','parent','{owner}'); SET session_replication_role=origin;")
 blocker=lambda u,t=team,a=child:who(u,f"SELECT public.youth_match_blocker('{t}','{a}');")
 ok('approved assigned coach is checked and an unverified child stays denied',who(coach,f"SELECT public.can_manage_matches('{team}');")=='t' and blocker(coach)=='eligibility')
 ok('an unauthorized caller receives only denied',blocker(stranger)=='denied')
 ok('wrong team never falls back or returns child information',blocker(coach,team_b)=='denied')
 sql(f"INSERT INTO public.athlete_eligibility(athlete_id,team_id,organization_id,band,verified_by) VALUES ('{child}','{team}','{org}','minor_10_17','{owner}');")
 ok('verified age band alone cannot permit match data',blocker(coach)=='guardian_documents')
 invitation=sql(f"INSERT INTO public.guardian_invitations(athlete_id,team_id,organization_id,guardian_id,token_hash,expires_at,created_by,verification_note) VALUES ('{child}','{team}','{org}','{parent}','{'a'*64}',now()+interval '1 day','{owner}','Synthetic verification only') RETURNING id;")
 link=sql(f"INSERT INTO public.guardian_links(athlete_id,team_id,organization_id,guardian_id,verified_by,verification_note,invitation_id) VALUES ('{child}','{team}','{org}','{parent}','{owner}','Synthetic verification only','{invitation}') RETURNING id;")
 for kind in docs:sql(f"INSERT INTO public.child_document_receipts(operation_id,signer_id,guardian_link_id,athlete_id,team_id,organization_id,kind,document_id,version,locale,decision) VALUES ('{U()}','{parent}','{link}','{child}','{team}','{org}','{kind}','{docs[kind]}','1','he','accepted');")
 ok('guardian child documents without permission still deny',blocker(coach)=='guardian_permissions')
 for purpose in ['participation','data']:
  text=sql(f"INSERT INTO public.consent_texts(organization_id,purpose,locale,version,body,approved,created_by) VALUES ('{org}','{purpose}','he',1,'Synthetic test text',true,'{owner}') RETURNING id;")
  sql(f"INSERT INTO public.consent_history(athlete_id,team_id,organization_id,guardian_link_id,text_id,purpose,version,text_snapshot,locale,granted,signer_id) VALUES ('{child}','{team}','{org}','{link}','{text}','{purpose}',1,'Synthetic','he',true,'{parent}');")
 ok('current general permissions without child acknowledgement still deny',blocker(coach)=='child_acknowledgement')
 explanation=sql("INSERT INTO public.child_explanations(version,locale,body,approved) VALUES ('1','he','Synthetic test explanation',true) RETURNING id;")
 sql(f"SET session_replication_role=replica; UPDATE public.athletes SET user_id='{kid}' WHERE id='{child}'; SET session_replication_role=origin; INSERT INTO public.child_acknowledgements(operation_id,user_id,athlete_id,team_id,organization_id,explanation_id,version,locale) VALUES ('{U()}','{kid}','{child}','{team}','{org}','{explanation}','1','he');")
 ok('even with every 02B prerequisite current, match-specific authorization is undefined and denied',blocker(coach)=='match_authorization_undefined')
 sql(f"UPDATE public.guardian_links SET revoked_at=now() WHERE id='{link}';")
 ok('same-session guardian revocation is read now, not from a cached grant',blocker(coach)=='guardian_documents')
 sql(f"UPDATE public.account_access SET state='suspended' WHERE user_id='{coach}';")
 ok('same-session coach suspension denies',blocker(coach)=='denied')
 sql(f"SET session_replication_role=replica; UPDATE public.account_access SET state='approved' WHERE user_id='{coach}'; DELETE FROM public.team_memberships WHERE user_id='{coach}' AND team_id='{team}'; SET session_replication_role=origin;")
 ok('removing assigned team access denies in the same session',blocker(coach)=='denied')
 sql('DROP FUNCTION public.youth_match_blocker(uuid,uuid);')
 ok('exact additive rollback restores every function/policy/trigger',sql(snapshot)==before)
 print(f'{count} isolated youth proposal checks passed. No production installation; adult-only constraints unchanged.')
finally:
 if started:run('pg_ctl','-D',ROOT/'data','-m','immediate','-w','stop')

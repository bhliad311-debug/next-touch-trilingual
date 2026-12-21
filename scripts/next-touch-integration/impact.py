"""06A: replay pre-existing approved accounts, measure transition, then reverse ALL five drafts.
No real account, no real sign-in, no network outside loopback. Catalog comparison covers definitions, execute/table/
column grants, policies, triggers, indexes, constraints and enum labels, not just object counts. Row digests stay in SQL.
Usage: python3 scripts/next-touch-integration/impact.py --pg-bin <dir> --postgrest <binary>"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(__file__)); import lib
from lib import Actor, U, sql
p=argparse.ArgumentParser(); p.add_argument('--pg-bin',required=True); p.add_argument('--postgrest'); p.add_argument('--sql-only',action='store_true'); a=p.parse_args(); c=lib.Cases()
here=os.path.dirname(os.path.abspath(__file__)); preflight=lib.REPO/'docs/drafts/beta-06a-preflight-readonly.sql'
try:
    if a.sql_only:
        import importlib.util
        spec=importlib.util.spec_from_file_location('nt_socket',here+'/socket_db.py'); socket_module=importlib.util.module_from_spec(spec); spec.loader.exec_module(socket_module)
        db=socket_module.Database(a.pg_bin); db.start(); socket_module.DB=db
        lib.sql=db.sql; sql=db.sql; Actor=socket_module.Actor; lib.reload_api=lambda:None
        c.note('SQL-only fallback: PostgREST unavailable in this resumed environment; auth.uid is a session setting, no HTTP or real sign-in')
    else: lib.start(a.pg_bin,a.postgrest)
    owner,coach,parent,learner,adult=(Actor(x) for x in ('legacyowner','legacycoach','legacyparent','legacylearner','legacyadult'))
    sql(f"INSERT INTO public.user_roles(user_id,role) VALUES ('{owner.id}','owner'); UPDATE public.account_access SET state='approved' WHERE user_id='{owner.id}';")
    team=owner.call('owner_create_team',_name='Synthetic pre-existing team'); org=sql('SELECT id FROM public.organizations LIMIT 1;')
    for who,role in ((coach,'coach'),(parent,'parent'),(learner,'trainee')): owner.call('owner_review_account',_user_id=who.id,_state='approved',_role=role,_team_id=team)
    owner.call('owner_review_account',_user_id=adult.id,_state='approved',_role='adult_player')
    child=sql(f"INSERT INTO public.athletes(team_id,organization_id,name,age_group,user_id) VALUES ('{team}','{org}','Synthetic pre-existing child','minor','{learner.id}') RETURNING id;")
    inv=owner.call('issue_guardian_invitation',_athlete_id=child,_guardian_id=parent.id,_verification_note='Synthetic pre-existing relationship'); parent.call('accept_guardian_invitation',_token=inv['token'])
    sql(f"INSERT INTO public.strength_workouts(id,user_id,title,state,sets) VALUES (gen_random_uuid(),'{adult.id}','Synthetic pre-existing private workout','completed','[]');")
    c.note('five accounts genuinely seeded and approved BEFORE installing any draft, through the old caller contracts; one pre-existing guardian link and private adult workout')
    before=lib.inventory(); rows=lib.row_digests(); c.ok('before installation all four approved non-owners have access, coach has named-team access',all(x.call('has_approved_access') is True for x in (coach,parent,learner,adult)) and coach.call('is_team_staff',_team_id=team) is True)
    pre=sql(preflight.read_text()); c.ok('read-only preflight executes on the original chain and names missing version evidence as a STOP', 'STOP: no migration ledger' in pre and 'approved owners|1' in pre and 'accounts: approved, non-owner|4' in pre)
    c.note('scratch target has no migration ledger: the preflight must STOP, even though the runner applied 31 tracked files; no ledger is fabricated')
    for n in lib.DRAFTS: sql(lib.forward(n))
    lib.reload_api()
    c.ok('installing the five drafts changes no pre-existing record',lib.row_digests(list(rows))==rows)
    c.ok('transition closes four pre-existing non-owner accounts immediately, including coach and guardian; owner stays operational',all(x.call('has_approved_access') is False for x in (coach,parent,learner,adult)) and coach.call('is_team_staff',_team_id=team) is False and owner.call('owner_invariant')=={'approved_owners':1,'sole':True})
    if a.sql_only:
        reasons=sql(f"SET request.uid='{owner.id}'; SET ROLE authenticated; SELECT count(*) FROM public.owner_access_remediation();")
        forbidden=sql(f"SET request.uid='{coach.id}'; SET ROLE authenticated; SELECT count(*) FROM public.owner_access_remediation();")
        c.ok('owner can read the remediation inventory; non-owner cannot; no blanket grant',reasons=='4' and forbidden=='0')
    else:
        reasons=owner.call('owner_access_remediation'); c.ok('owner can read the remediation inventory; non-owner cannot; no blanket grant',len(reasons)==4 and coach.call('owner_access_remediation')==[])
    c.ok('default invitation switch remains locked, self-build has no grants, and no approved notice is invented',sql("SELECT public.access_invitation_prerequisites_met(gen_random_uuid(),'trainee');")=='f' and sql('SELECT count(*) FROM public.athlete_self_build;')=='0' and sql('SELECT count(*) FROM public.legal_documents WHERE approved;')=='0')
    post=sql(preflight.read_text()); c.ok('preflight after install reports four closed accounts without printing sensitive fields', 'approved non-owner accounts the rule closes now|4' in post and all(x.id not in post and x.email not in post for x in (owner,coach,parent,learner,adult)))
    sql(open(f'{here}/synthetic-prerequisites.sql').read()); c.note('synthetic approved notices now loaded only for the recovery and destructive-rollback checks')
    for who in (coach,parent,learner,adult):
        for kind in ('terms','privacy'): who.call('record_legal_receipt',_operation_id=U(),_kind=kind,_version='synthetic-1',_locale='he',_decision='accepted')
    c.ok('coach and private adult recover by accepting their own notices, without a new owner grant; family still needs eligibility and child receipts',coach.call('is_team_staff',_team_id=team) is True and adult.call('has_approved_access') is True and parent.call('has_approved_access') is False and learner.call('has_approved_access') is False)
    owner.call('owner_verify_eligibility',_athlete_id=child,_band='minor_10_17')
    c.ok('owner can verify a pre-existing athlete and the guardian can recover, with no broadened scope',parent.call('has_approved_access') is True and learner.call('has_approved_access') is False)
    c.ok('owner still has the operational suspension/recovery path after the transition', owner.rpc('owner_review_account',_user_id=coach.id,_state='suspended')[0]<300 and coach.call('has_approved_access') is False and owner.rpc('owner_review_account',_user_id=coach.id,_state='approved')[0]<300 and coach.call('is_team_staff',_team_id=team) is True)
    # Rollback comparison uses the moment just before rollback for row preservation, because the above recovery
    # deliberately appended receipts/review history. Original rows at installation were checked separately above.
    # Synthetic NEW records deliberately populated to prove destructive rollback, not merely empty-table removal.
    parent.call('record_child_document',_operation_id=U(),_athlete_id=child,_kind='terms',_version='synthetic-1',_locale='he',_decision='accepted')
    learner.call('acknowledge_child_explanation',_operation_id=U(),_version='synthetic-1',_locale='he')
    snapshot=json.dumps({'items':[{'name':'Synthetic rollback exercise','exerciseVersionId':None,'sets':1,'reps':1,'seconds':None,'restSec':0,'instructions':''}]})
    aid=sql(f"INSERT INTO public.workout_assignments(operation_id,payload_hash,organization_id,team_id,kind,source_kind,source_id,title,minutes,snapshot,mode,window_from,window_to,created_by) VALUES(gen_random_uuid(),'synthetic','{org}','{team}','volleyball','court_plan',gen_random_uuid(),'Synthetic rollback workout',20,'{snapshot}','personal',current_date,current_date+7,'{coach.id}') RETURNING id;")
    sql(f"INSERT INTO public.workout_assignment_recipients(assignment_id,athlete_id,team_id,organization_id,state,completed_at,done) VALUES('{aid}','{child}','{team}','{org}','completed',now(),'[0]');")
    owner.call('owner_issue_family_invitation',_team_id=team,_role='parent',_athlete_id=child,_hours=24)
    c.note('trusted synthetic rollback fixture: one new assignment and completed recipient (not a workout API test); child receipt and acknowledgement via caller functions; one unclaimed invitation')
    pre_rollback_rows=lib.row_digests(list(rows)); new_rows=lib.row_digests([x for x in lib.row_digests() if x not in rows])
    c.note('rollback destructive data: synthetic legal and child receipts, acknowledgement, eligibility, invitation, assignment and completed recipient exist and will be lost')
    for n in reversed(lib.DRAFTS):
        sql(lib.rollback(n)); print('ROLLBACK executed:',n)
    after=lib.inventory(); missing=sorted(set(before)-set(after)); extra=sorted(set(after)-set(before))
    c.ok('all five rollbacks execute in reverse order',True)
    c.ok('rollback restores every pre-existing row as of rollback start (including links, accounts, private workout, review history)',lib.row_digests(list(rows))==pre_rollback_rows)
    c.ok('rollback restores catalog definitions, table/column/function grants, policies, triggers, indexes and constraints exactly',after==before, f'{len(missing)} missing/changed signatures, {len(extra)} extra/changed signatures')
    if missing or extra:
        print('CATALOG DIFFERENCES (aggregate object labels, no row content):')
        for sign,line in [('-',x) for x in missing]+[('+',x) for x in extra]: print(sign,line)
    c.ok('rollback removes all new tables: any newly recorded legal/eligibility/child/workout/invitation data is destroyed', all(sql(f"SELECT to_regclass('public.{x}') IS NULL;")=='t' for x in new_rows))
    c.ok('after rollback the old access rule is restored: all four non-owners again have access, and the owner is still operational',all(x.call('has_approved_access') is True for x in (coach,parent,learner,adult,owner)))
    print(f'IMPACT: {len(c.passed)} passed, {len(c.failed)} failed, 0 skipped')
finally:
    if a.sql_only: db.stop()
    else: lib.stop(a.pg_bin)
    print('scratch target stopped and removed')
sys.exit(1 if c.failed else 0)

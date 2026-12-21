"""06A step 2: one family/workout journey on the scratch target (tracked migrations + the five draft install sections),
driven through the local REST layer with each synthetic account's own stand-in token. Every result that matters is read
back by a SECOND stand-in sign-in of the right account (a new token, a new request) and, for row counts, by trusted SQL.
MOCKED AUTHENTICATION: tokens are signed by the local stand-in gateway. Nothing here proves real sign-in, the hosted
backend, e-mail, storage or the app's server functions. Usage:
  python3 scripts/next-touch-integration/journey.py --pg-bin <dir> --postgrest <binary>"""
import argparse, json, os, sys
from datetime import date, timedelta
sys.path.insert(0, os.path.dirname(__file__)); import lib
from lib import Actor, U, sql, http, KEYS
p = argparse.ArgumentParser(); p.add_argument('--pg-bin', required=True); p.add_argument('--postgrest', required=True); p.add_argument('--keep', action='store_true'); a = p.parse_args()
here = os.path.dirname(os.path.abspath(__file__)); c = lib.Cases()
try:
    n = lib.start(a.pg_bin, a.postgrest); lib.install_drafts(); print(f'fresh scratch target: {n} tracked migrations + {len(lib.DRAFTS)} draft install sections', flush=True)
    c.note('mocked authentication — every account is synthetic and signs in through the local stand-in gateway')
    sql(open(f'{here}/synthetic-prerequisites.sql').read()); c.note('synthetic trusted fixture — placeholder approved notices and child explanation (no real approval exists)')
    owner, coach, wrong, parent_a, kid_a, parent_b, kid_b, adult, reviewer = (Actor(x) for x in ('owner', 'coach', 'wrongcoach', 'parenta', 'kida', 'parentb', 'kidb', 'adult', 'reviewer'))
    sql(f"INSERT INTO public.user_roles(user_id, role) VALUES ('{owner.id}','owner'); UPDATE public.account_access SET state='approved' WHERE user_id='{owner.id}';"); c.note('trusted bootstrap of the single synthetic owner (the app can never grant ownership)')
    org = sql('SELECT id FROM public.organizations LIMIT 1;'); team_a = owner.call('owner_create_team', _name='Synthetic A'); team_b = owner.call('owner_create_team', _name='Synthetic B')
    ath = lambda name, team, age='minor': sql(f"INSERT INTO public.athletes(team_id, organization_id, name, age_group) VALUES ('{team}','{org}','{name}','{age}') RETURNING id;")
    child_a, child_b, grown, elsewhere = ath('Synthetic child A', team_a), ath('Synthetic child B', team_a), ath('Synthetic adult', team_a, 'adult'), ath('Synthetic other team', team_b, 'adult')
    texts = {x: sql(f"INSERT INTO public.consent_texts(organization_id, purpose, locale, version, body, approved, created_by) VALUES ('{org}','{x}','he',1,'synthetic consent wording',true,'{owner.id}') RETURNING id;") for x in ('participation', 'data', 'internal_filming', 'publication')}
    sql(f"INSERT INTO public.progress_staff_notes(athlete_id, team_id, body, author_id) VALUES ('{child_a}','{team_a}','synthetic confidential note','{owner.id}');")
    c.note('trusted synthetic rows — roster athletes, approved consent wording for the four purposes, one staff note')
    V = 'synthetic-1'
    receipts = lambda who: [who.call('record_legal_receipt', _operation_id=U(), _kind=k, _version=V, _locale='he', _decision='accepted') for k in ('terms', 'privacy')]
    status = lambda who: who.call('my_access_status'); gate = lambda who: who.call('has_approved_access')
    visible = lambda who: sorted(r['id'] for r in (who.rows('athletes?select=id') or []))
    def invite(role, athlete): return owner.call('owner_issue_family_invitation', _team_id=team_a, _role=role, _athlete_id=athlete, _hours=48)
    def decide(inv, who, role, athlete, note=None): return owner.rpc('owner_decide_family_invitation', _id=inv['id'], _decision='approve', _expected_user=who.id, _expected_team=team_a, _expected_role=role, _expected_scopes=[], _expected_athlete=athlete, _verification_note=note)
    sign = lambda who, child, purpose, granted: who.rpc('sign_athlete_consent', _athlete_id=child, _text_id=texts[purpose], _granted=granted)
    doc = lambda who, child, kind, decision='accepted', op=None: who.rpc('record_child_document', _operation_id=op or U(), _athlete_id=child, _kind=kind, _version=V, _locale='he', _decision=decision)
    NOTE = 'Synthetic: relationship checked in person'

    # ---- coaches through the existing owner path, each with its own receipts ----
    for who, team in ((coach, team_a), (wrong, team_b)): receipts(who); owner.call('owner_review_account', _user_id=who.id, _state='approved', _role='coach', _team_id=team)
    c.ok('existing coach path still works after the drafts: named team only, read back on a second sign-in', coach.second_session().call('is_team_staff', _team_id=team_a) is True and coach.second_session().call('is_team_staff', _team_id=team_b) is False and gate(coach.second_session()) is True)

    # ---- owner verification -> linked guardian and receipts ----
    c.ok('eligibility is recorded by the owner only', coach.refused('owner_verify_eligibility', 'Forbidden', _athlete_id=child_a, _band='minor_10_17') and parent_a.refused('owner_verify_eligibility', 'Forbidden', _athlete_id=child_a, _band='minor_10_17') and owner.rpc('owner_verify_eligibility', _athlete_id=child_a, _band='minor_10_17')[0] < 300)
    p1 = invite('parent', child_a); parent_a.call('claim_access_invitation', _code=p1['code']); receipts(parent_a)
    s, b = decide(p1, parent_a, 'parent', child_a, NOTE)
    c.ok('DEFAULT LOCK: with every prerequisite met, approval through an invitation is refused while the switch is as installed', s >= 400 and 'Prerequisites not met' in json.dumps(b) and status(parent_a.second_session()).get('state') == 'pending', f'{s} {b}')
    sql(open(f'{here}/synthetic-switch-override.sql').read()); c.note('simulation — scratch-only override of the invitation switch from here on (positive path only)')
    c.ok('owner approves the verified guardian; the link and approval are read back on a second sign-in', decide(p1, parent_a, 'parent', child_a, NOTE)[0] < 300 and status(parent_a.second_session()) == {'open': True, 'state': 'approved'} and visible(parent_a.second_session()) == [child_a]
         and sql(f"SELECT count(*) FROM public.guardian_links WHERE guardian_id='{parent_a.id}' AND athlete_id='{child_a}' AND revoked_at IS NULL;") == '1')

    # ---- minor acknowledgement, child documents, consents ----
    k1 = invite('trainee', child_a); kid_a.call('claim_access_invitation', _code=k1['code'])
    c.ok('a child holding a code sees nothing and is asked only for their own acknowledgement', status(kid_a) == {'open': False, 'state': 'pending'} and visible(kid_a) == [] and kid_a.call('my_access_request').get('step') == 'acknowledge')
    c.ok('the child acknowledges the explanation; a guardian or stranger cannot do it for them', kid_a.rpc('acknowledge_child_explanation', _operation_id=U(), _version=V, _locale='he')[0] < 300 and parent_a.refused('acknowledge_child_explanation', '', _operation_id=U(), _version=V, _locale='he') and kid_a.second_session().call('my_access_request').get('next') == 'guardian')
    op = U(); first = doc(parent_a, child_a, 'terms', op=op); again = doc(parent_a, child_a, 'terms', op=op)
    c.ok('guardian accepts the child documents for the named child; a repeated submission is one receipt, a changed one is refused', first[0] < 300 and again == first and doc(parent_a, child_a, 'privacy', op=op)[0] >= 400 and doc(parent_a, child_a, 'privacy')[0] < 300
         and sql(f"SELECT count(*) FROM public.child_document_receipts WHERE athlete_id='{child_a}';") == '2' and doc(parent_a, child_b, 'terms')[0] >= 400 and doc(kid_a, child_a, 'terms')[0] >= 400)
    c.ok('activation is refused while a required permission is missing', decide(k1, kid_a, 'trainee', child_a)[0] >= 400 and status(kid_a.second_session())['state'] == 'pending')
    c.ok('required permissions granted, optional ones refused: the refusals block nothing', sign(parent_a, child_a, 'participation', True)[0] < 300 and sign(parent_a, child_a, 'data', True)[0] < 300 and sign(parent_a, child_a, 'internal_filming', False)[0] < 300 and sign(parent_a, child_a, 'publication', False)[0] < 300
         and kid_a.second_session().call('my_access_request').get('next') == 'owner')
    fifth = sql(f"INSERT INTO public.consent_texts(organization_id, purpose, locale, version, body, approved, created_by) VALUES ('{org}','match_data','he',1,'synthetic fifth purpose',true,'{owner.id}');", check=False)
    c.ok('a fifth consent purpose is undecided: the schema accepts only the four existing purposes, even from a trusted write', fifth.returncode != 0 and 'violates check constraint' in fifth.stderr)
    c.ok('approval: the child is activated and bound, with no adult-terms receipt of their own; read back on a second sign-in', decide(k1, kid_a, 'trainee', child_a)[0] < 300 and status(kid_a.second_session()) == {'open': True, 'state': 'approved'} and visible(kid_a.second_session()) == [child_a]
         and sql(f"SELECT count(*) FROM public.legal_receipts WHERE subject_id='{kid_a.id}';") == '0' and sql(f"SELECT user_id FROM public.athletes WHERE id='{child_a}';") == kid_a.id)

    # ---- a second, unrelated family and a verified adult ----
    owner.call('owner_verify_eligibility', _athlete_id=child_b, _band='minor_10_17'); pb = invite('parent', child_b); parent_b.call('claim_access_invitation', _code=pb['code']); receipts(parent_b); decide(pb, parent_b, 'parent', child_b, NOTE)
    kb = invite('trainee', child_b); kid_b.call('claim_access_invitation', _code=kb['code']); kid_b.call('acknowledge_child_explanation', _operation_id=U(), _version=V, _locale='he')
    for kind in ('terms', 'privacy'): doc(parent_b, child_b, kind)
    sign(parent_b, child_b, 'participation', True); sign(parent_b, child_b, 'data', True); decide(kb, kid_b, 'trainee', child_b)
    owner.call('owner_verify_eligibility', _athlete_id=grown, _band='adult'); ai = invite('trainee', grown); adult.call('claim_access_invitation', _code=ai['code']); receipts(adult); decide(ai, adult, 'trainee', grown)
    c.ok('family B and an owner-verified adult complete their own paths', gate(kid_b.second_session()) is True and gate(adult.second_session()) is True and visible(parent_b.second_session()) == [child_b])

    # ---- authorized coach assigns reviewed content ----
    ex = lambda: sql(f"INSERT INTO public.exercises(organization_id, domain, created_by) VALUES ('{org}','strength','{owner.id}') RETURNING id;")
    ver = lambda e: sql(f"INSERT INTO public.exercise_versions(exercise_id, version, attributes, texts, created_by) VALUES ('{e}',1,'{{}}','{{}}','{owner.id}') RETURNING id;")
    v_ok, v_no = ver(ex()), ver(ex()); scope = sql(f"INSERT INTO public.content_reviewer_scopes(user_id, domain, locale, basis, granted_by) VALUES ('{reviewer.id}','strength','he','synthetic reviewer','{owner.id}') RETURNING id;")
    sql(f"INSERT INTO public.exercise_reviews(version_id, locale, reviewer_id, scope_id, decision) VALUES ('{v_ok}','he','{reviewer.id}','{scope}','approved');")
    plan = U(); sql(f"INSERT INTO public.court_plans(id, team_id, organization_id, title, starts_at, minutes, participants, blocks, created_by) VALUES ('{plan}','{team_a}','{org}','Synthetic plan', now()+interval '3 days', 20, 8, '[]', '{owner.id}');")
    session = sql(f"INSERT INTO public.team_sessions(organization_id, team_id, title, starts_at, minutes, created_by) VALUES ('{org}','{team_a}','Synthetic practice', now()+interval '5 days', 60, '{owner.id}') RETURNING id;")
    c.note('simulation — the reviewed exercise version, its reviewer scope and approval, the plan and the practice are synthetic trusted rows; no real reviewer exists')
    today = date.fromisoformat(sql("SELECT (now() AT TIME ZONE 'Asia/Jerusalem')::date;")); D = lambda k: (today + timedelta(days=k)).isoformat()
    item = lambda v, name='Synthetic exercise': {'name': name, 'exerciseVersionId': v, 'sets': 3, 'reps': 10, 'seconds': None, 'restSec': 60, 'instructions': 'Synthetic player instruction'}
    def assign(who, op, ids, team=None, snapshot=None, to=7): return who.rpc('assign_workout', _operation_id=op, _team_id=team or team_a, _kind='volleyball', _source_kind='court_plan', _source_id=plan, _title='Synthetic 20-minute workout', _minutes=20, _snapshot=snapshot or {'items': [item(v_ok), item(v_ok, 'Second')]},
                                                                      _athlete_ids=ids, _whole_team=False, _mode='personal', _session_id=None, _window_from=D(0), _window_to=D(to), _staff_note='Synthetic confidential staff note')
    op1 = U(); a1 = assign(coach, op1, [child_a]); a2 = assign(coach, op1, [child_a])
    c.ok('the coach assigns a reviewed workout to one athlete; a duplicate submission is the same assignment, a changed one is refused', a1[0] < 300 and a1[1]['recipients'] == 1 and a2[0] < 300 and a2[1] == {**a1[1], 'replayed': True} and assign(coach, op1, [child_a], to=8)[0] >= 400
         and sql("SELECT count(*)||'/'||(SELECT count(*) FROM public.workout_assignment_recipients) FROM public.workout_assignments;") == '1/1')
    c.ok('unreviewed content never reaches a minor; another team, a parent and an athlete cannot assign', 'Unreviewed content' in json.dumps(assign(coach, U(), [child_a], snapshot={'items': [item(v_no)]})[1]) and assign(wrong, U(), [child_a])[0] >= 400 and assign(coach, U(), [child_a, elsewhere])[0] >= 400 and assign(parent_a, U(), [child_a])[0] >= 400 and assign(kid_a, U(), [child_a])[0] >= 400)

    # ---- personal scheduling, rescheduling, completion: stale and duplicate requests ----
    kid2 = kid_a.second_session(); mine = lambda who: who.call('my_workouts'); w = mine(kid2)['workouts']; rid = w[0]['recipientId']
    c.ok('the athlete reads exactly that workout on a second sign-in, with its exercises and no staff note', len(w) == 1 and w[0]['state'] == 'assigned' and len(w[0]['items']) == 2 and 'confidential' not in json.dumps(mine(kid2)))
    sched = lambda who, d, t, rev, op=None: who.rpc('schedule_my_workout', _operation_id=op or U(), _recipient_id=rid, _date=d, _time=t, _revision=rev)
    prog = lambda who, action, rev, done=None, op=None: who.rpc('progress_my_workout', _operation_id=op or U(), _recipient_id=rid, _action=action, _done=done, _revision=rev)
    at = lambda: sql(f"SELECT to_char(scheduled_at AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM-DD HH24:MI')||'/'||revision||'/'||state FROM public.workout_assignment_recipients WHERE id='{rid}';")
    s1 = sched(kid_a, D(1), '17:30', 1)
    c.ok('scheduling 17:30 venue time is stored once and read back by a second sign-in and by the database', s1 == (200, 2) and at() == f'{D(1)} 17:30/2/scheduled' and mine(kid_a.second_session())['workouts'][0]['state'] == 'scheduled')
    op2 = U(); s2 = sched(kid_a, D(1), '18:00', 2, op2)
    c.ok('rescheduling moves the same record; a duplicate tap changes nothing; a stale screen is refused', s2 == (200, 3) and sched(kid_a, D(1), '18:00', 2, op2) == (200, 3) and 'Conflict' in json.dumps(sched(kid_a, D(1), '19:00', 2)[1]) and at() == f'{D(1)} 18:00/3/scheduled' and sql('SELECT count(*) FROM public.workout_assignment_recipients;') == '1')
    op3 = U(); st = prog(kid_a, 'start', 3); done = prog(kid_a, 'complete', 4, [0, 1], op3)
    c.ok('start and completion are each recorded once; a duplicate completion returns the same result and a second one is refused', st == (200, 4) and done == (200, 5) and prog(kid_a, 'complete', 4, [0, 1], op3) == (200, 5) and 'Conflict' in json.dumps(prog(kid_a, 'complete', 5, [0])[1]) and at().endswith('/5/completed'))
    again_ = [x for x in mine(kid_a.second_session())['workouts'] if x['recipientId'] == rid][0]
    team_view = coach.second_session().call('team_workouts', _team_id=team_a); child_view = parent_a.second_session().call('child_workouts', _athlete_id=child_a)
    c.ok('persistence: athlete, coach (with the note) and linked guardian (without it) read the same completed record on fresh sign-ins', again_['state'] == 'completed' and again_['done'] == [0, 1] and [r['state'] for x in team_view for r in x['recipients']] == ['completed'] and 'confidential' in json.dumps(team_view)
         and [x['state'] for x in child_view] == ['completed'] and 'confidential' not in json.dumps(child_view) and 'note' not in json.dumps(child_view).lower())

    # ---- denials: unrelated family, peers, hidden notes, direct table access ----
    c.ok('the linked guardian reads only that child; the unrelated family reads nothing of it', parent_a.refused('child_workouts', 'Forbidden', _athlete_id=child_b) and parent_b.refused('child_workouts', 'Forbidden', _athlete_id=child_a) and parent_b.second_session().call('child_workouts', _athlete_id=child_b) == [] and mine(kid_b.second_session())['workouts'] == []
         and visible(parent_b) == [child_b] and parent_b.rows(f'consent_history?athlete_id=eq.{child_a}&select=id') == [] and kid_b.refused('progress_my_workout', 'Forbidden', _operation_id=U(), _recipient_id=rid, _action='start', _done=None, _revision=5))
    closed = lambda who, t: who.get(f'{t}?select=*')[0] >= 400 or who.rows(f'{t}?select=*') == []
    c.ok('no hidden staff note or peer data: athlete and guardian see only their own roster row, no staff note, no other membership, no assignment table', visible(kid_a) == [child_a] and all(who.rows('progress_staff_notes?select=id') == [] and who.rows('staff_handoffs?select=id') == [] and who.rows(f'team_memberships?user_id=neq.{who.id}&select=user_id') == []
         and who.refused('team_workouts', 'Forbidden', _team_id=team_a) and all(closed(who, t) for t in ('workout_assignments', 'workout_assignment_recipients', 'workout_assignment_notes', 'child_document_receipts')) for who in (kid_a, parent_a, parent_b)))
    c.ok('a guardian or another athlete cannot schedule or progress the workout', sched(parent_a, D(2), '10:00', 5)[0] >= 400 and prog(parent_a, 'start', 5)[0] >= 400 and sched(kid_b, D(2), '10:00', 5)[0] >= 400)

    # ---- wrong-team and suspended coach ----
    c.ok('a coach of another team is refused the team view', wrong.refused('team_workouts', 'Forbidden', _team_id=team_a) and wrong.rows(f'athletes?team_id=eq.{team_a}&select=id') == [])
    owner.call('owner_review_account', _user_id=coach.id, _state='suspended')
    c.ok('a suspended coach loses access on the SAME sign-in: team view, roster, assigning and match management', coach.refused('team_workouts', 'Forbidden', _team_id=team_a) and coach.rows('athletes?select=id') == [] and assign(coach, U(), [child_a])[0] >= 400 and coach.call('can_manage_matches', _team_id=team_a) is False and status(coach)['open'] is False)
    owner.call('owner_review_account', _user_id=coach.id, _state='approved')
    c.ok('the owner can reactivate that coach (recovery path) and the record is still there', coach.call('can_manage_matches', _team_id=team_a) is True and 'completed' in json.dumps(coach.call('team_workouts', _team_id=team_a)))

    # ---- youth match / stats / profile stay denied; adult match access is independent ----
    jersey = coach.get(f'athletes?id=eq.{child_a}'); patch = http('PATCH', f'/rest/v1/athletes?id=eq.{child_a}', coach.token, {'jersey_number': 7}, prefer='return=representation')
    trusted_profile = sql(f"UPDATE public.athletes SET jersey_number=7 WHERE id='{child_a}';", check=False)
    c.ok('youth match profile and data stay denied: no jersey or position for a minor (coach or trusted write), no match access for athlete or guardian', (patch[0] >= 400 or patch[1] == []) and trusted_profile.returncode != 0 and sql(f"SELECT jersey_number IS NULL FROM public.athletes WHERE id='{child_a}';") == 't'
         and all(who.call('can_manage_matches', _team_id=team_a) is False for who in (kid_a, parent_a, adult)) and all(closed(who, t) for who in (kid_a, parent_a) for t in ('matches', 'match_events', 'match_participants')))
    self_edit = http('PATCH', f'/rest/v1/athletes?id=eq.{child_a}', kid_a.token, {'name': 'changed'}, prefer='return=representation')
    c.ok('a minor cannot rewrite their own roster profile', (self_edit[0] >= 400 or self_edit[1] == []) and sql(f"SELECT name FROM public.athletes WHERE id='{child_a}';") == 'Synthetic child A')
    c.ok('adult match access is independent of the family rule: the assigned coach manages matches for the team, the other coach does not', coach.second_session().call('can_manage_matches', _team_id=team_a) is True and wrong.call('can_manage_matches', _team_id=team_a) is False and coach.call('can_manage_matches', _team_id=team_b) is False)
    c.note('the ten match database cases themselves run in suites.py (drafts-family-fixtures environment), not here')

    # ---- media: optional permission, then withdrawal on the same sign-in ----
    clip = lambda: coach.rpc('create_media_clip', _request_id=U(), _context='team', _team_id=team_a, _subjects=[child_a], _unknown_subjects=False, _title='Synthetic clip')
    c.ok('while internal filming is refused, no clip of that child can even be registered', 'Filming permission required' in json.dumps(clip()[1]))
    sign(parent_a, child_a, 'internal_filming', True); made = clip(); cid = made[1]['id'] if made[0] < 300 else None
    sql(f"UPDATE public.media_clips SET status='available', shared_with_subjects=true, mime='video/mp4', validated_at=now() WHERE id='{cid}';"); c.note('simulation — no storage service on the scratch target: the clip row is marked validated by a trusted write; no bytes exist and no upload or playback is exercised')
    play = lambda who: who.call('can_play_media_clip', _clip=cid)
    c.ok('with the permission granted, the viewing check passes for the coach, the child and the linked guardian only', cid is not None and play(coach) is True and play(kid_a) is True and play(parent_a) is True and play(parent_b) is False and play(wrong) is False)
    parent_a.call('withdraw_athlete_consent', _athlete_id=child_a, _purpose='internal_filming')
    c.ok('after the permission is withdrawn, the NEXT viewing check is refused for everyone on the same sign-in, and ordinary access is unaffected', play(coach) is False and play(kid_a) is False and play(parent_a) is False and gate(kid_a) is True and len(mine(kid_a)['workouts']) == 1)

    # ---- required permission withdrawn, then guardian revoked: same-session loss ----
    parent_a.call('withdraw_athlete_consent', _athlete_id=child_a, _purpose='participation')
    c.ok('withdrawing a required permission closes the child on the SAME sign-in and names who acts next; the coach still sees the record', kid_a.refused('my_workouts', 'Forbidden') and status(kid_a) == {'open': False, 'state': 'approved', 'next': 'guardian', 'reason': 'guardian'} and visible(kid_a) == [] and 'completed' in json.dumps(coach.call('team_workouts', _team_id=team_a)))
    sign(parent_a, child_a, 'participation', True)
    c.ok('a fresh grant by the guardian reopens the same sign-in', len(mine(kid_a)['workouts']) == 1 and gate(kid_a) is True)
    link = sql(f"SELECT id FROM public.guardian_links WHERE guardian_id='{parent_a.id}' AND athlete_id='{child_a}' AND revoked_at IS NULL;"); owner.call('revoke_guardian_access', _id=link)
    c.ok('a revoked guardian loses the child on the SAME sign-in: no child view, no roster, no signing; the child closes too; history is kept', parent_a.refused('child_workouts', 'Forbidden', _athlete_id=child_a) and visible(parent_a) == [] and sign(parent_a, child_a, 'data', True)[0] >= 400 and doc(parent_a, child_a, 'terms')[0] >= 400
         and gate(kid_a) is False and status(parent_a)['open'] is False and sql(f"SELECT count(*) FROM public.child_document_receipts WHERE athlete_id='{child_a}';") == '2' and sql(f"SELECT count(*) FROM public.guardian_links WHERE athlete_id='{child_a}';") == '1')
    c.ok('the other family and the owner are untouched; exactly one approved owner, never locked out', gate(kid_b) is True and visible(parent_b) == [child_b] and owner.call('owner_invariant') == {'approved_owners': 1, 'sole': True} and status(owner) == {'open': True, 'state': 'approved'})
    print(f'\nJOURNEY: {len(c.passed)} passed, {len(c.failed)} failed, 0 skipped (scratch target, stand-in sign-in, synthetic rows only)')
    for f in c.failed: print('  FAILED:', f)
finally:
    if not a.keep: lib.stop(a.pg_bin); print('scratch target stopped and removed')
sys.exit(1 if c.failed else 0)

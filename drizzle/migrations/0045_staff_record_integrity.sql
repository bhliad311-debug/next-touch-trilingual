-- Follow-up after the installed bundle: closes self-recorded "staff" results, unbound audit fields on direct staff
-- writes, archived-announcement reads, adult classification by coaches, roster unlinking and repeated withdrawals.
-- No data is changed.

-- True for requests made with a user session; false for trusted server work and maintenance.
CREATE FUNCTION public.nt_untrusted_caller() RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(auth.role(),'')<>'service_role' AND (auth.uid() IS NOT NULL OR coalesce(auth.role(),'') IN ('authenticated','anon'))
$$;
REVOKE ALL ON FUNCTION public.nt_untrusted_caller() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nt_untrusted_caller() TO authenticated, service_role;

-- 1. Staff-recorded results about the recorder's own roster record need another staff member.
CREATE FUNCTION public.forbid_own_staff_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE subject uuid;
BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='match_skill_samples' THEN
  SELECT p.athlete_id INTO subject FROM public.match_participants p WHERE p.id=NEW.participant_id;
 ELSIF TG_TABLE_NAME='assessments' THEN
  IF NEW.source='self_report' THEN RETURN NEW; END IF;
  subject:=NEW.athlete_id;
 ELSE subject:=NEW.athlete_id; END IF;
 IF EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=subject AND a.user_id=auth.uid()) THEN
  RAISE EXCEPTION 'Forbidden: own record needs another staff member' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.forbid_own_staff_record() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER attendance_not_own BEFORE INSERT OR UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.forbid_own_staff_record();
CREATE TRIGGER jump_tests_not_own BEFORE INSERT OR UPDATE ON public.jump_tests FOR EACH ROW EXECUTE FUNCTION public.forbid_own_staff_record();
CREATE TRIGGER assessments_not_own BEFORE INSERT OR UPDATE ON public.assessments FOR EACH ROW EXECUTE FUNCTION public.forbid_own_staff_record();
CREATE TRIGGER match_samples_not_own BEFORE INSERT ON public.match_skill_samples FOR EACH ROW EXECUTE FUNCTION public.forbid_own_staff_record();

-- 2. Team workouts: the whole-team choice skips the assigning coach's own record; naming it is refused.
CREATE OR REPLACE FUNCTION public.assign_workout(_operation_id uuid, _team_id uuid, _kind text, _source_kind text, _source_id uuid, _title text, _minutes integer, _snapshot jsonb,
  _athlete_ids uuid[], _whole_team boolean, _mode text, _session_id uuid, _window_from date, _window_to date, _staff_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid; prev public.workout_assignments; hash text; ids uuid[]; rev integer; result uuid; s public.team_sessions;
BEGIN
  IF auth.uid() IS NULL OR _operation_id IS NULL OR _team_id IS NULL OR NOT public.is_team_staff(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  hash = md5(jsonb_build_array(_team_id, _kind, _source_kind, _source_id, _title, _minutes, _snapshot, (SELECT array_agg(x ORDER BY x) FROM unnest(_athlete_ids) x), _whole_team, _mode, _session_id, _window_from, _window_to, _staff_note)::text);
  PERFORM pg_advisory_xact_lock(705, hashtext(_operation_id::text));
  SELECT * INTO prev FROM public.workout_assignments WHERE operation_id=_operation_id;
  IF FOUND THEN
    IF prev.created_by<>auth.uid() OR prev.payload_hash<>hash THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
    IF EXISTS(SELECT 1 FROM public.workout_assignment_recipients r WHERE r.assignment_id=prev.id AND NOT public.workout_subject_ok(r.athlete_id)) THEN RAISE EXCEPTION 'Recipient not eligible' USING ERRCODE='42501'; END IF;
    RETURN jsonb_build_object('id', prev.id, 'recipients', (SELECT count(*) FROM public.workout_assignment_recipients WHERE assignment_id=prev.id), 'replayed', true);
  END IF;
  SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
  IF _kind IS NULL OR _kind NOT IN ('fitness','volleyball') OR _source_kind IS NULL OR _source_kind NOT IN ('strength_version','court_plan') OR _source_id IS NULL OR _whole_team IS NULL OR _mode IS NULL OR NOT public.valid_workout_snapshot(_snapshot) THEN RAISE EXCEPTION 'Invalid assignment'; END IF;
  IF _source_kind='strength_version' THEN
    SELECT v.version INTO rev FROM public.strength_program_versions v JOIN public.strength_programs p ON p.id=v.program_id WHERE v.id=_source_id AND p.context='team' AND p.team_id=_team_id;
    IF rev IS NULL THEN RAISE EXCEPTION 'Wrong team' USING ERRCODE='42501'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.strength_assignments a WHERE a.version_id=_source_id AND a.team_id=_team_id AND a.status='approved') THEN RAISE EXCEPTION 'Unreviewed content'; END IF;
  ELSE
    SELECT p.revision INTO rev FROM public.court_plans p WHERE p.id=_source_id AND p.team_id=_team_id;
    IF rev IS NULL THEN RAISE EXCEPTION 'Wrong team' USING ERRCODE='42501'; END IF;
  END IF;
  IF _whole_team THEN SELECT array_agg(id ORDER BY id) INTO ids FROM public.athletes WHERE team_id=_team_id AND active AND user_id IS DISTINCT FROM auth.uid();
  ELSE
    SELECT array_agg(DISTINCT x ORDER BY x) INTO ids FROM unnest(_athlete_ids) x;
    IF ids IS NULL OR (SELECT count(*) FROM public.athletes WHERE id=ANY(ids) AND team_id=_team_id AND active)<>cardinality(ids) THEN RAISE EXCEPTION 'Wrong team' USING ERRCODE='42501'; END IF;
    -- A coach who is also on the roster never assigns team work to their own record.
    IF EXISTS(SELECT 1 FROM public.athletes WHERE id=ANY(ids) AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  END IF;
  IF ids IS NULL OR cardinality(ids) NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'Invalid assignment'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(ids) x WHERE NOT public.workout_subject_ok(x)) THEN RAISE EXCEPTION 'Recipient not eligible' USING ERRCODE='42501'; END IF;
  -- Youth: reviewed content only, for every exercise.
  IF EXISTS(SELECT 1 FROM public.athletes WHERE id=ANY(ids) AND age_group='minor') AND NOT public.workout_snapshot_reviewed(_snapshot) THEN RAISE EXCEPTION 'Unreviewed content'; END IF;
  IF _mode='session' THEN
    SELECT * INTO s FROM public.team_sessions WHERE id=_session_id AND team_id=_team_id;
    IF s.id IS NULL OR s.cancelled_at IS NOT NULL OR s.starts_at + make_interval(mins => s.minutes) <= now() OR _window_from IS NOT NULL OR _window_to IS NOT NULL THEN RAISE EXCEPTION 'Invalid schedule'; END IF;
  ELSIF _mode='personal' THEN
    IF _session_id IS NOT NULL OR _window_from IS NULL OR _window_to IS NULL OR _window_to<_window_from OR _window_to-_window_from>60 OR _window_to<public.venue_today() THEN RAISE EXCEPTION 'Invalid schedule'; END IF;
  ELSE RAISE EXCEPTION 'Invalid schedule'; END IF;
  INSERT INTO public.workout_assignments(operation_id, payload_hash, organization_id, team_id, kind, source_kind, source_id, source_revision, title, minutes, snapshot, mode, session_id, window_from, window_to, created_by)
    VALUES (_operation_id, hash, org, _team_id, _kind, _source_kind, _source_id, rev, btrim(_title), _minutes, _snapshot, _mode, _session_id, _window_from, _window_to, auth.uid()) RETURNING id INTO result;
  INSERT INTO public.workout_assignment_recipients(assignment_id, athlete_id, team_id, organization_id) SELECT result, x, _team_id, org FROM unnest(ids) x;
  IF _staff_note IS NOT NULL AND btrim(_staff_note)<>'' THEN INSERT INTO public.workout_assignment_notes(assignment_id, team_id, body, author_id) VALUES (result, _team_id, btrim(_staff_note), auth.uid()); END IF;
  RETURN jsonb_build_object('id', result, 'recipients', cardinality(ids), 'replayed', false);
END $$;

-- 3. Withdrawing evidence twice adds nothing.
CREATE OR REPLACE FUNCTION public.withdraw_dev_evidence(_id uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.dev_evidence; BEGIN
 SELECT * INTO e FROM public.dev_evidence WHERE id=_id FOR UPDATE;
 IF e.id IS NULL OR NOT public.is_team_staff(e.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF char_length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Reason required'; END IF;
 IF e.withdrawn_at IS NOT NULL THEN RETURN; END IF;
 UPDATE public.dev_evidence SET withdrawn_at=now() WHERE id=e.id AND withdrawn_at IS NULL;
 INSERT INTO public.dev_evidence_responses(evidence_id,team_id,author_id,author_role,stance,body) VALUES(e.id,e.team_id,auth.uid(),'staff','correction',trim(_reason));
 PERFORM public.dev_log(e.team_id,e.athlete_id,'evidence_withdrawn',e.id,jsonb_build_object('reason',_reason)); END $$;

-- 4. Archived announcements are read by team staff only.
ALTER POLICY announcements_read ON public.announcements USING (public.can_access_team(team_id) AND (archived_at IS NULL OR public.is_team_staff(team_id)));

-- 5. Announcements and handoffs carry the server's time; a new announcement is never born archived.
CREATE FUNCTION public.pin_created_now() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NOT public.nt_untrusted_caller() THEN RETURN NEW; END IF;
 NEW.created_at:=now();
 IF TG_TABLE_NAME='announcements' THEN NEW.archived_at:=NULL; NEW.archived_by:=NULL; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER announcements_created_now BEFORE INSERT ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.pin_created_now();
CREATE TRIGGER handoffs_created_now BEFORE INSERT ON public.staff_handoffs FOR EACH ROW EXECUTE FUNCTION public.pin_created_now();

-- 6. A practice is cancelled once, now, by the caller, with a reason; it is never un-cancelled or re-attributed.
CREATE FUNCTION public.guard_session_cancellation() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NOT public.nt_untrusted_caller() THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.cancelled_at IS NOT NULL OR NEW.cancelled_by IS NOT NULL OR NEW.cancel_reason<>'' THEN RAISE EXCEPTION 'Forbidden: cancellation record' USING ERRCODE='42501'; END IF;
  NEW.created_at:=now();
  RETURN NEW;
 END IF;
 IF NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'Forbidden: session origin is fixed' USING ERRCODE='42501'; END IF;
 IF OLD.cancelled_at IS NOT NULL THEN
  IF NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at OR NEW.cancelled_by IS DISTINCT FROM OLD.cancelled_by OR NEW.cancel_reason IS DISTINCT FROM OLD.cancel_reason THEN RAISE EXCEPTION 'Forbidden: cancellation record' USING ERRCODE='42501'; END IF;
 ELSIF NEW.cancelled_at IS NOT NULL THEN
  IF NEW.cancelled_at<>now() OR NEW.cancelled_by IS DISTINCT FROM auth.uid() OR char_length(btrim(NEW.cancel_reason))<3 THEN RAISE EXCEPTION 'Forbidden: cancellation record' USING ERRCODE='42501'; END IF;
 ELSIF NEW.cancelled_by IS NOT NULL OR NEW.cancel_reason<>'' THEN RAISE EXCEPTION 'Forbidden: cancellation record' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER session_cancel_guard BEFORE INSERT OR UPDATE ON public.team_sessions FOR EACH ROW EXECUTE FUNCTION public.guard_session_cancellation();

-- 7. Roster: only the approved owner records an adult or changes an existing account link.
CREATE OR REPLACE FUNCTION public.validate_athlete_account() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND NEW.age_group IS DISTINCT FROM OLD.age_group AND coalesce(auth.role(),'')<>'service_role' AND (auth.uid() IS NOT NULL OR auth.role() IN ('authenticated','anon')) THEN RAISE EXCEPTION 'Athlete age classification requires trusted verification' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' AND NEW.age_group='adult' AND public.nt_untrusted_caller() AND NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Athlete age classification requires trusted verification' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND OLD.user_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM OLD.user_id AND public.nt_untrusted_caller() AND NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Athlete account link requires the owner' USING ERRCODE='42501'; END IF;
 IF NEW.user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id WHERE m.user_id=NEW.user_id AND m.team_id=NEW.team_id AND m.role='trainee' AND a.state='approved') THEN RAISE EXCEPTION 'Athlete account requires approved team trainee scope'; END IF; RETURN NEW; END $$;

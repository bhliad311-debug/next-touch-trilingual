-- DRAFT — NOT APPLIED ANYWHERE. Review only. Lives outside drizzle/migrations on purpose.
-- The running app does not call these functions: ASSIGNMENTS_BACKEND_READY stays false in code.
-- Proven only on a throwaway local PostgreSQL (scripts/verify-beta-02b-03-drafts.py), never on a connected backend.
--
-- Beta 1.0 / Build 03 — a coach assigns a workout, the athlete schedules and completes it, a linked parent watches.
--   * An assignment stores a frozen, player-visible snapshot plus explicit references to the template it came from
--     (a team strength program version or a court plan and its revision). Editing the template later changes nothing.
--   * Recipients are roster athlete ids of the assignment's own team. One operation id = one assignment, whatever the
--     number of retries.
--   * mode 'session': tied to one team session by id (never by time); the athlete cannot move it.
--     mode 'personal': the athlete picks a time inside the coach's window of venue dates (Asia/Jerusalem). Picking a
--     time never touches team_sessions.
--   * Staff notes live in their own table and are never part of what a player or parent reads.
--   * A minor recipient requires reviewed content: every exercise must reference a catalog version whose newest review
--     in some language is "approved". A strength template must carry an approved strength review for that team.
--   * Self-building is off for everyone. Only the owner grants it, per athlete, for a bound athlete with a verified
--     eligibility band; it allows personal drafts from reviewed catalog versions only, and is re-checked at each write.
--   * Every read and write goes through has_approved_access() (the 02B rule), so a withdrawn permission or a revoked
--     link stops the same sign-in on its next call. Existing strength_assignments (team review requests),
--     progress_assignments and private adult strength_workouts are not touched or reused.
-- The tables have no grant for app roles: everything goes through the functions below.
--
-- INSTALL ORDER: sprint-17, beta-01, beta-02a, beta-02b, this file. ROLLBACK at the end.

BEGIN;
DO $$ BEGIN
  IF to_regprocedure('public.athlete_band_ok(uuid)') IS NULL THEN RAISE EXCEPTION 'Install beta-02b-family-eligibility.sql first'; END IF;
END $$;

CREATE TABLE public.workout_assignments(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid NOT NULL UNIQUE, payload_hash text NOT NULL,
  organization_id uuid NOT NULL, team_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('fitness','volleyball')),
  source_kind text NOT NULL CHECK (source_kind IN ('strength_version','court_plan','self')), source_id uuid, source_revision integer,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120), minutes integer NOT NULL CHECK (minutes BETWEEN 1 AND 240),
  snapshot jsonb NOT NULL,
  mode text NOT NULL CHECK (mode IN ('personal','session')), session_id uuid, window_from date, window_to date,
  created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), cancelled_at timestamptz, cancelled_by uuid,
  UNIQUE (id, team_id, organization_id),
  FOREIGN KEY (team_id, organization_id) REFERENCES public.teams(id, organization_id),
  FOREIGN KEY (session_id, team_id, organization_id) REFERENCES public.team_sessions(id, team_id, organization_id),
  CHECK ((source_kind='self') = (source_id IS NULL)),
  CHECK ((mode='session' AND session_id IS NOT NULL AND window_from IS NULL AND window_to IS NULL)
      OR (mode='personal' AND session_id IS NULL AND window_from IS NOT NULL AND window_to>=window_from AND window_to-window_from<=60)));
CREATE INDEX workout_assignments_team ON public.workout_assignments(team_id, created_at DESC);
CREATE INDEX workout_assignments_session ON public.workout_assignments(session_id) WHERE session_id IS NOT NULL;
-- Confidential to team staff. Never joined into a player or parent reply.
CREATE TABLE public.workout_assignment_notes(
  assignment_id uuid PRIMARY KEY REFERENCES public.workout_assignments(id) ON DELETE CASCADE, team_id uuid NOT NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000), author_id uuid NOT NULL);
CREATE TABLE public.workout_assignment_recipients(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), assignment_id uuid NOT NULL, athlete_id uuid NOT NULL, team_id uuid NOT NULL, organization_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'assigned' CHECK (state IN ('assigned','scheduled','in_progress','completed')),
  scheduled_at timestamptz, started_at timestamptz, completed_at timestamptz, done jsonb NOT NULL DEFAULT '[]', revision integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, athlete_id),
  FOREIGN KEY (assignment_id, team_id, organization_id) REFERENCES public.workout_assignments(id, team_id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id),
  CHECK ((state='completed') = (completed_at IS NOT NULL)), CHECK (state<>'scheduled' OR scheduled_at IS NOT NULL));
CREATE INDEX workout_recipients_athlete ON public.workout_assignment_recipients(athlete_id, updated_at DESC);
-- One row per accepted athlete write, so a retry with the same key returns the first result.
CREATE TABLE public.workout_assignment_operations(operation_id uuid PRIMARY KEY, actor_id uuid NOT NULL, recipient_id uuid NOT NULL, payload text NOT NULL, revision integer NOT NULL);
CREATE TABLE public.athlete_self_build(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete_id uuid NOT NULL, team_id uuid NOT NULL, organization_id uuid NOT NULL,
  granted_by uuid NOT NULL, granted_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz, revoked_by uuid,
  FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id) ON DELETE CASCADE);
CREATE UNIQUE INDEX athlete_self_build_active ON public.athlete_self_build(athlete_id) WHERE revoked_at IS NULL;
ALTER TABLE public.workout_assignments ENABLE ROW LEVEL SECURITY; ALTER TABLE public.workout_assignment_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_assignment_recipients ENABLE ROW LEVEL SECURITY; ALTER TABLE public.workout_assignment_operations ENABLE ROW LEVEL SECURITY; ALTER TABLE public.athlete_self_build ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workout_assignments, public.workout_assignment_notes, public.workout_assignment_recipients, public.workout_assignment_operations, public.athlete_self_build FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.workout_assignments, public.workout_assignment_notes, public.workout_assignment_recipients, public.workout_assignment_operations, public.athlete_self_build TO service_role;

-- The assigned version is frozen: only cancellation may change an assignment row.
CREATE FUNCTION public.workout_assignment_frozen() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF (to_jsonb(NEW) - 'cancelled_at' - 'cancelled_by') IS DISTINCT FROM (to_jsonb(OLD) - 'cancelled_at' - 'cancelled_by') OR OLD.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Assignment is frozen'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER workout_assignment_keep BEFORE UPDATE ON public.workout_assignments FOR EACH ROW EXECUTE FUNCTION public.workout_assignment_frozen();

CREATE FUNCTION public.exercise_version_reviewed(_version_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM (SELECT DISTINCT ON (r.locale) r.decision FROM public.exercise_reviews r WHERE r.version_id=_version_id ORDER BY r.locale, r.created_at DESC, r.id DESC) x WHERE x.decision='approved') $$;
-- Shape of the player-visible snapshot: 1–30 items, bounded text, no free-form keys that could carry staff notes.
CREATE FUNCTION public.valid_workout_snapshot(_s jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE x jsonb; k text;
BEGIN
  IF jsonb_typeof(_s) IS DISTINCT FROM 'object' OR jsonb_typeof(_s->'items') IS DISTINCT FROM 'array' OR jsonb_array_length(_s->'items') NOT BETWEEN 1 AND 30 OR octet_length(_s::text)>40000 OR (SELECT count(*) FROM jsonb_object_keys(_s))<>1 THEN RETURN false; END IF;
  FOR x IN SELECT value FROM jsonb_array_elements(_s->'items') LOOP
    IF jsonb_typeof(x)<>'object' OR char_length(btrim(coalesce(x->>'name',''))) NOT BETWEEN 1 AND 120 OR char_length(coalesce(x->>'instructions',''))>600 THEN RETURN false; END IF;
    FOR k IN SELECT jsonb_object_keys(x) LOOP IF k NOT IN ('name','exerciseVersionId','sets','reps','seconds','restSec','instructions') THEN RETURN false; END IF; END LOOP;
    IF jsonb_typeof(x->'exerciseVersionId') NOT IN ('null','string') OR (jsonb_typeof(x->'exerciseVersionId')='string' AND (x->>'exerciseVersionId') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN RETURN false; END IF;
    IF jsonb_typeof(x->'sets') NOT IN ('null','number') OR (jsonb_typeof(x->'sets')='number' AND (x->>'sets')::numeric NOT BETWEEN 1 AND 20) THEN RETURN false; END IF;
    IF jsonb_typeof(x->'reps') NOT IN ('null','number') OR (jsonb_typeof(x->'reps')='number' AND (x->>'reps')::numeric NOT BETWEEN 1 AND 100) THEN RETURN false; END IF;
    IF jsonb_typeof(x->'seconds') NOT IN ('null','number') OR (jsonb_typeof(x->'seconds')='number' AND (x->>'seconds')::numeric NOT BETWEEN 1 AND 3600) THEN RETURN false; END IF;
    IF jsonb_typeof(x->'restSec') IS DISTINCT FROM 'number' OR (x->>'restSec')::numeric NOT BETWEEN 0 AND 900 THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END $$;
ALTER TABLE public.workout_assignments ADD CONSTRAINT workout_snapshot_valid CHECK (public.valid_workout_snapshot(snapshot));
CREATE FUNCTION public.workout_snapshot_reviewed(_s jsonb) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT NOT EXISTS(SELECT 1 FROM jsonb_array_elements(_s->'items') x WHERE jsonb_typeof(x->'exerciseVersionId')<>'string' OR NOT public.exercise_version_reviewed((x->>'exerciseVersionId')::uuid)) $$;
CREATE FUNCTION public.venue_today() RETURNS date LANGUAGE sql STABLE SET search_path=public AS $$ SELECT (now() AT TIME ZONE 'Asia/Jerusalem')::date $$;

-- Caller eligibility and subject eligibility are separate. A linked parent can stay approved after
-- the child's data consent is withdrawn; neither the parent nor staff may read that child's workout records.
CREATE FUNCTION public.workout_subject_ok(_athlete_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete_id AND a.active
    AND public.athlete_band_ok(a.id) AND (a.age_group='adult' OR
    (public.athlete_permission_state(a.id,'data')='granted' AND public.athlete_permission_state(a.id,'participation')='granted'
     AND public.child_documents_state(a.id)='current'))) $$;
REVOKE ALL ON FUNCTION public.workout_subject_ok(uuid) FROM PUBLIC,anon,authenticated;

-- Coach → athletes. Returns the same assignment for a repeated operation id with the same content.
CREATE FUNCTION public.assign_workout(_operation_id uuid, _team_id uuid, _kind text, _source_kind text, _source_id uuid, _title text, _minutes integer, _snapshot jsonb,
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
  IF _whole_team THEN SELECT array_agg(id ORDER BY id) INTO ids FROM public.athletes WHERE team_id=_team_id AND active;
  ELSE
    SELECT array_agg(DISTINCT x ORDER BY x) INTO ids FROM unnest(_athlete_ids) x;
    IF ids IS NULL OR (SELECT count(*) FROM public.athletes WHERE id=ANY(ids) AND team_id=_team_id AND active)<>cardinality(ids) THEN RAISE EXCEPTION 'Wrong team' USING ERRCODE='42501'; END IF;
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

CREATE FUNCTION public.cancel_workout_assignment(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.workout_assignments;
BEGIN
  SELECT * INTO a FROM public.workout_assignments WHERE id=_id FOR UPDATE;
  IF a.id IS NULL OR NOT public.is_team_staff(a.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF a.cancelled_at IS NULL THEN UPDATE public.workout_assignments SET cancelled_at=now(), cancelled_by=auth.uid() WHERE id=_id; END IF;
END $$;

-- One recipient row as a player (or the linked parent) may read it. No staff note, no other athlete.
CREATE FUNCTION public.workout_row(r public.workout_assignment_recipients, a public.workout_assignments) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT jsonb_build_object('recipientId', r.id, 'assignmentId', a.id, 'athleteId', r.athlete_id, 'teamId', a.team_id, 'title', a.title, 'kind', a.kind, 'minutes', a.minutes, 'items', a.snapshot->'items',
    'mode', a.mode, 'windowFrom', a.window_from, 'windowTo', a.window_to, 'self', a.source_kind='self', 'cancelled', a.cancelled_at IS NOT NULL,
    'session', (SELECT jsonb_build_object('id', s.id, 'title', s.title, 'startsAt', s.starts_at, 'minutes', s.minutes, 'cancelled', s.cancelled_at IS NOT NULL) FROM public.team_sessions s WHERE s.id=a.session_id),
    'state', r.state, 'scheduledAt', r.scheduled_at, 'startedAt', r.started_at, 'completedAt', r.completed_at, 'done', r.done, 'revision', r.revision) $$;

CREATE FUNCTION public.my_workouts() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object(
    'workouts', COALESCE((SELECT jsonb_agg(public.workout_row(r, a) ORDER BY r.updated_at DESC) FROM public.workout_assignment_recipients r JOIN public.workout_assignments a ON a.id=r.assignment_id
      JOIN public.athletes x ON x.id=r.athlete_id WHERE x.user_id=auth.uid() AND public.workout_subject_ok(x.id)), '[]'),
    'sessions', COALESCE((SELECT jsonb_agg(jsonb_build_object('startsAt', s.starts_at, 'minutes', s.minutes)) FROM public.team_sessions s JOIN public.athletes x ON x.team_id=s.team_id
      WHERE x.user_id=auth.uid() AND public.workout_subject_ok(x.id) AND s.cancelled_at IS NULL AND s.starts_at>now()-interval '1 day' AND s.starts_at<now()+interval '62 days'), '[]'),
    'selfBuild', EXISTS(SELECT 1 FROM public.athlete_self_build g JOIN public.athletes x ON x.id=g.athlete_id WHERE x.user_id=auth.uid() AND public.workout_subject_ok(x.id) AND g.revoked_at IS NULL));
END $$;
-- A linked parent: the child's player-visible workouts, time and completion. Read-only by construction.
CREATE FUNCTION public.child_workouts(_athlete_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.is_linked_guardian(_athlete_id) OR NOT public.workout_subject_ok(_athlete_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  RETURN COALESCE((SELECT jsonb_agg(public.workout_row(r, a) ORDER BY r.updated_at DESC) FROM public.workout_assignment_recipients r JOIN public.workout_assignments a ON a.id=r.assignment_id WHERE r.athlete_id=_athlete_id AND a.source_kind<>'self'), '[]');
END $$;
-- Team staff: every assignment of the team with each athlete's state, plus the confidential note.
CREATE FUNCTION public.team_workouts(_team_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.is_team_staff(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'kind', a.kind, 'minutes', a.minutes, 'mode', a.mode, 'windowFrom', a.window_from, 'windowTo', a.window_to, 'sessionId', a.session_id,
      'sourceKind', a.source_kind, 'sourceId', a.source_id, 'sourceRevision', a.source_revision, 'createdAt', a.created_at, 'cancelled', a.cancelled_at IS NOT NULL,
      'note', CASE WHEN NOT EXISTS(SELECT 1 FROM public.workout_assignment_recipients r WHERE r.assignment_id=a.id AND NOT public.workout_subject_ok(r.athlete_id)) THEN (SELECT n.body FROM public.workout_assignment_notes n WHERE n.assignment_id=a.id) ELSE NULL END,
      'recipients', (SELECT jsonb_agg(jsonb_build_object('athleteId', r.athlete_id, 'state', r.state, 'scheduledAt', r.scheduled_at, 'completedAt', r.completed_at) ORDER BY r.athlete_id) FROM public.workout_assignment_recipients r WHERE r.assignment_id=a.id AND public.workout_subject_ok(r.athlete_id)))
    ORDER BY a.created_at DESC) FROM public.workout_assignments a WHERE a.team_id=_team_id AND a.source_kind<>'self' AND EXISTS(SELECT 1 FROM public.workout_assignment_recipients r WHERE r.assignment_id=a.id AND public.workout_subject_ok(r.athlete_id))), '[]');
END $$;

-- Locks the caller's own recipient row and re-checks access. Shared by the two athlete writes.
CREATE FUNCTION public.my_workout_for_update(_recipient_id uuid) RETURNS public.workout_assignment_recipients LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.workout_assignment_recipients;
BEGIN
  IF NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT r0.* INTO r FROM public.workout_assignment_recipients r0 JOIN public.athletes x ON x.id=r0.athlete_id WHERE r0.id=_recipient_id AND x.user_id=auth.uid() AND public.workout_subject_ok(x.id) FOR UPDATE OF r0;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  RETURN r;
END $$;

-- The athlete picks or changes their own time, as a venue date and wall-clock time. Never touches a team session.
CREATE FUNCTION public.schedule_my_workout(_operation_id uuid, _recipient_id uuid, _date date, _time time, _revision integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.workout_assignment_recipients; a public.workout_assignments; op public.workout_assignment_operations; at timestamptz; payload text;
BEGIN
  IF _operation_id IS NULL OR _date IS NULL OR _time IS NULL OR _revision IS NULL THEN RAISE EXCEPTION 'Invalid schedule'; END IF;
  r = public.my_workout_for_update(_recipient_id); payload = 'schedule|' || _date || '|' || _time;
  SELECT * INTO op FROM public.workout_assignment_operations WHERE operation_id=_operation_id;
  IF FOUND THEN IF op.actor_id<>auth.uid() OR op.recipient_id<>r.id OR op.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN op.revision; END IF;
  SELECT * INTO a FROM public.workout_assignments WHERE id=r.assignment_id;
  IF a.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Assignment cancelled'; END IF;
  IF a.mode<>'personal' THEN RAISE EXCEPTION 'Fixed session time'; END IF;
  IF r.revision<>_revision OR r.state NOT IN ('assigned','scheduled') THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  at = (_date + _time) AT TIME ZONE 'Asia/Jerusalem';
  -- A wall-clock time skipped by the daylight-saving change does not exist at the venue.
  IF (at AT TIME ZONE 'Asia/Jerusalem') <> (_date + _time) THEN RAISE EXCEPTION 'Invalid schedule'; END IF;
  IF _date NOT BETWEEN a.window_from AND a.window_to THEN RAISE EXCEPTION 'Outside window'; END IF;
  IF at<=now() THEN RAISE EXCEPTION 'Time passed'; END IF;
  IF EXISTS(SELECT 1 FROM public.team_sessions s WHERE s.team_id=a.team_id AND s.cancelled_at IS NULL AND s.starts_at < at + make_interval(mins => a.minutes) AND s.starts_at + make_interval(mins => s.minutes) > at) THEN RAISE EXCEPTION 'Overlaps practice'; END IF;
  UPDATE public.workout_assignment_recipients SET state='scheduled', scheduled_at=at, revision=revision+1, updated_at=now() WHERE id=r.id;
  INSERT INTO public.workout_assignment_operations VALUES (_operation_id, auth.uid(), r.id, payload, r.revision+1);
  RETURN r.revision+1;
END $$;

-- start → in progress; complete → completed with the list of finished item indexes. Each accepted once.
CREATE FUNCTION public.progress_my_workout(_operation_id uuid, _recipient_id uuid, _action text, _done jsonb, _revision integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.workout_assignment_recipients; a public.workout_assignments; op public.workout_assignment_operations; payload text; n integer;
BEGIN
  IF _operation_id IS NULL OR _action IS NULL OR _action NOT IN ('start','complete') OR _revision IS NULL THEN RAISE EXCEPTION 'Invalid progress'; END IF;
  r = public.my_workout_for_update(_recipient_id); payload = _action || '|' || coalesce(_done::text, '');
  SELECT * INTO op FROM public.workout_assignment_operations WHERE operation_id=_operation_id;
  IF FOUND THEN IF op.actor_id<>auth.uid() OR op.recipient_id<>r.id OR op.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN op.revision; END IF;
  SELECT * INTO a FROM public.workout_assignments WHERE id=r.assignment_id;
  IF a.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Assignment cancelled'; END IF;
  IF a.mode='session' AND EXISTS(SELECT 1 FROM public.team_sessions s WHERE s.id=a.session_id AND s.cancelled_at IS NOT NULL) THEN RAISE EXCEPTION 'Session cancelled'; END IF;
  IF r.revision<>_revision THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF _action='start' THEN
    IF r.state NOT IN ('assigned','scheduled') THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
    UPDATE public.workout_assignment_recipients SET state='in_progress', started_at=now(), revision=revision+1, updated_at=now() WHERE id=r.id;
  ELSE
    IF r.state<>'in_progress' THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
    n = jsonb_array_length(a.snapshot->'items');
    IF jsonb_typeof(_done) IS DISTINCT FROM 'array' OR jsonb_array_length(_done)>n OR EXISTS(SELECT 1 FROM jsonb_array_elements(_done) d WHERE jsonb_typeof(d)<>'number' OR (d::text)::numeric NOT BETWEEN 0 AND n-1 OR (d::text)::numeric<>floor((d::text)::numeric))
       OR (SELECT count(DISTINCT d::text) FROM jsonb_array_elements(_done) d)<>jsonb_array_length(_done) THEN RAISE EXCEPTION 'Invalid progress'; END IF;
    UPDATE public.workout_assignment_recipients SET state='completed', completed_at=now(), done=_done, revision=revision+1, updated_at=now() WHERE id=r.id;
  END IF;
  INSERT INTO public.workout_assignment_operations VALUES (_operation_id, auth.uid(), r.id, payload, r.revision+1);
  RETURN r.revision+1;
END $$;

-- Self-building: the owner's explicit, per-athlete switch. No age cutoff is applied here; the owner decides per person.
CREATE FUNCTION public.owner_set_self_build(_athlete_id uuid, _allowed boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.athletes;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT * INTO a FROM public.athletes WHERE id=_athlete_id FOR UPDATE;
  IF a.id IS NULL OR _allowed IS NULL THEN RAISE EXCEPTION 'Invalid athlete'; END IF;
  IF _allowed THEN
    IF a.user_id IS NULL OR NOT public.workout_subject_ok(a.id) THEN RAISE EXCEPTION 'Not eligible'; END IF;
    INSERT INTO public.athlete_self_build(athlete_id, team_id, organization_id, granted_by) VALUES (a.id, a.team_id, a.organization_id, auth.uid()) ON CONFLICT (athlete_id) WHERE revoked_at IS NULL DO NOTHING;
  ELSE UPDATE public.athlete_self_build SET revoked_at=now(), revoked_by=auth.uid() WHERE athlete_id=a.id AND revoked_at IS NULL; END IF;
  INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), auth.uid(), 'set_self_build', jsonb_build_object('athlete_id', a.id, 'allowed', _allowed));
END $$;
CREATE FUNCTION public.team_self_build(_team_id uuid) RETURNS TABLE(athlete_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT g.athlete_id FROM public.athlete_self_build g WHERE g.team_id=_team_id AND g.revoked_at IS NULL AND public.is_approved_owner() $$;
-- A personal draft for the caller only, from reviewed catalog versions only. The grant is checked at this write.
CREATE FUNCTION public.self_build_workout(_operation_id uuid, _title text, _minutes integer, _snapshot jsonb, _window_from date, _window_to date) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE x public.athletes; prev public.workout_assignments; hash text; result uuid;
BEGIN
  IF auth.uid() IS NULL OR _operation_id IS NULL OR NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT a.* INTO x FROM public.athletes a JOIN public.athlete_self_build g ON g.athlete_id=a.id AND g.revoked_at IS NULL WHERE a.user_id=auth.uid() AND public.workout_subject_ok(a.id) ORDER BY a.id LIMIT 1;
  IF x.id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  hash = md5(jsonb_build_array(_title, _minutes, _snapshot, _window_from, _window_to)::text);
  PERFORM pg_advisory_xact_lock(705, hashtext(_operation_id::text));
  SELECT * INTO prev FROM public.workout_assignments WHERE operation_id=_operation_id;
  IF FOUND THEN IF prev.created_by<>auth.uid() OR prev.payload_hash<>hash THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN prev.id; END IF;
  IF NOT public.valid_workout_snapshot(_snapshot) OR _window_from IS NULL OR _window_to IS NULL OR _window_to<_window_from OR _window_to-_window_from>60 OR _window_to<public.venue_today() THEN RAISE EXCEPTION 'Invalid assignment'; END IF;
  IF NOT public.workout_snapshot_reviewed(_snapshot) THEN RAISE EXCEPTION 'Unreviewed content'; END IF;
  INSERT INTO public.workout_assignments(operation_id, payload_hash, organization_id, team_id, kind, source_kind, title, minutes, snapshot, mode, window_from, window_to, created_by)
    VALUES (_operation_id, hash, x.organization_id, x.team_id, 'fitness', 'self', btrim(_title), _minutes, _snapshot, 'personal', _window_from, _window_to, auth.uid()) RETURNING id INTO result;
  INSERT INTO public.workout_assignment_recipients(assignment_id, athlete_id, team_id, organization_id) VALUES (result, x.id, x.team_id, x.organization_id);
  RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.workout_assignment_frozen(), public.exercise_version_reviewed(uuid), public.valid_workout_snapshot(jsonb), public.workout_snapshot_reviewed(jsonb), public.venue_today(),
  public.workout_row(public.workout_assignment_recipients, public.workout_assignments), public.my_workout_for_update(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_workout(uuid, uuid, text, text, uuid, text, integer, jsonb, uuid[], boolean, text, uuid, date, date, text), public.cancel_workout_assignment(uuid), public.my_workouts(), public.child_workouts(uuid),
  public.team_workouts(uuid), public.schedule_my_workout(uuid, uuid, date, time, integer), public.progress_my_workout(uuid, uuid, text, jsonb, integer), public.owner_set_self_build(uuid, boolean), public.team_self_build(uuid),
  public.self_build_workout(uuid, text, integer, jsonb, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_workout(uuid, uuid, text, text, uuid, text, integer, jsonb, uuid[], boolean, text, uuid, date, date, text), public.cancel_workout_assignment(uuid), public.my_workouts(), public.child_workouts(uuid),
  public.team_workouts(uuid), public.schedule_my_workout(uuid, uuid, date, time, integer), public.progress_my_workout(uuid, uuid, text, jsonb, integer), public.owner_set_self_build(uuid, boolean), public.team_self_build(uuid),
  public.self_build_workout(uuid, text, integer, jsonb, date, date) TO authenticated, service_role;

COMMIT;

-- ROLLBACK (returns to the state after beta-02b-family-eligibility.sql; assignments, recipients' progress and self-build
-- grants are dropped with their tables; team sessions, plans, programs and private workouts were never changed):
-- BEGIN;
-- DROP FUNCTION public.self_build_workout(uuid, text, integer, jsonb, date, date);
-- DROP FUNCTION public.team_self_build(uuid);
-- DROP FUNCTION public.owner_set_self_build(uuid, boolean);
-- DROP FUNCTION public.progress_my_workout(uuid, uuid, text, jsonb, integer);
-- DROP FUNCTION public.schedule_my_workout(uuid, uuid, date, time, integer);
-- DROP FUNCTION public.my_workout_for_update(uuid);
-- DROP FUNCTION public.team_workouts(uuid);
-- DROP FUNCTION public.child_workouts(uuid);
-- DROP FUNCTION public.my_workouts();
-- DROP FUNCTION public.workout_row(public.workout_assignment_recipients, public.workout_assignments);
-- DROP FUNCTION public.cancel_workout_assignment(uuid);
-- DROP FUNCTION public.assign_workout(uuid, uuid, text, text, uuid, text, integer, jsonb, uuid[], boolean, text, uuid, date, date, text);
-- DROP TABLE public.athlete_self_build, public.workout_assignment_operations, public.workout_assignment_recipients, public.workout_assignment_notes, public.workout_assignments;
-- DROP FUNCTION public.venue_today();
-- DROP FUNCTION public.workout_snapshot_reviewed(jsonb);
-- DROP FUNCTION public.valid_workout_snapshot(jsonb);
-- DROP FUNCTION public.exercise_version_reviewed(uuid);
-- DROP FUNCTION public.workout_assignment_frozen();
-- DROP FUNCTION public.workout_subject_ok(uuid);
-- COMMIT;

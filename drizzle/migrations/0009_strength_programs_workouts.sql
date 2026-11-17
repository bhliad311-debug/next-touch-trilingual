CREATE TABLE public.strength_programs(
 id uuid PRIMARY KEY,
 context text NOT NULL CHECK (context IN ('private','team')),
 owner_user_id uuid,
 team_id uuid REFERENCES public.teams(id),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 current_version integer NOT NULL DEFAULT 0,
 created_by uuid NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((context='private' AND owner_user_id IS NOT NULL AND team_id IS NULL) OR (context='team' AND team_id IS NOT NULL AND owner_user_id IS NULL)));
CREATE TABLE public.strength_program_versions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 program_id uuid NOT NULL REFERENCES public.strength_programs(id) ON DELETE CASCADE,
 version integer NOT NULL CHECK (version>0),
 title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
 sessions jsonb NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(program_id,version));
CREATE TABLE public.strength_assignments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 program_id uuid NOT NULL REFERENCES public.strength_programs(id) ON DELETE CASCADE,
 version_id uuid NOT NULL REFERENCES public.strength_program_versions(id) ON DELETE CASCADE,
 team_id uuid NOT NULL REFERENCES public.teams(id),
 status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','approved','rejected')),
 reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 1000),
 requested_by uuid NOT NULL,
 requested_at timestamptz NOT NULL DEFAULT now(),
 reviewer_id uuid,
 scope_id uuid REFERENCES public.content_reviewer_scopes(id) ON DELETE SET NULL,
 review_note text NOT NULL DEFAULT '',
 reviewed_at timestamptz);
CREATE TABLE public.strength_workouts(
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 program_version_id uuid REFERENCES public.strength_program_versions(id) ON DELETE SET NULL,
 session_id text,
 title text NOT NULL,
 state text NOT NULL CHECK (state IN ('running','paused','completed')),
 sets jsonb NOT NULL,
 active_seconds numeric NOT NULL DEFAULT 0,
 running_since timestamptz,
 rest_until timestamptz,
 notes text NOT NULL DEFAULT '',
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 revision integer NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.strength_workout_corrections(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 workout_id uuid NOT NULL REFERENCES public.strength_workouts(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 from_revision integer NOT NULL,
 sets_before jsonb NOT NULL,
 sets_after jsonb NOT NULL,
 reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.strength_operations(
 operation_id uuid PRIMARY KEY,
 actor_id uuid NOT NULL,
 target_id uuid NOT NULL,
 payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now());

GRANT SELECT ON public.strength_programs, public.strength_program_versions, public.strength_assignments, public.strength_workouts, public.strength_workout_corrections TO authenticated;
GRANT ALL ON public.strength_programs, public.strength_program_versions, public.strength_assignments, public.strength_workouts, public.strength_workout_corrections, public.strength_operations TO service_role;
ALTER TABLE public.strength_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strength_program_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strength_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strength_workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strength_workout_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strength_operations ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.is_strength_reviewer() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_approved_access() AND EXISTS(SELECT 1 FROM public.content_reviewer_scopes WHERE user_id=auth.uid() AND domain='strength' AND revoked_at IS NULL) $$;
CREATE FUNCTION public.can_keep_private_strength() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_approved_access() AND (EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('owner','adult_player')) OR EXISTS(SELECT 1 FROM public.team_memberships WHERE user_id=auth.uid() AND role='coach')) $$;
CREATE FUNCTION public.can_read_strength_program(_program_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.strength_programs p WHERE p.id=_program_id AND public.has_approved_access() AND (
  (p.context='private' AND p.owner_user_id=auth.uid()) OR
  (p.context='team' AND (public.is_team_staff(p.team_id) OR (public.is_strength_reviewer() AND EXISTS(SELECT 1 FROM public.strength_assignments a WHERE a.program_id=p.id)))))) $$;
REVOKE EXECUTE ON FUNCTION public.is_strength_reviewer(), public.can_keep_private_strength(), public.can_read_strength_program(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_strength_reviewer(), public.can_keep_private_strength(), public.can_read_strength_program(uuid) TO authenticated;

CREATE POLICY "read authorized strength programs" ON public.strength_programs FOR SELECT TO authenticated USING (public.can_read_strength_program(id));
CREATE POLICY "read authorized strength versions" ON public.strength_program_versions FOR SELECT TO authenticated USING (public.can_read_strength_program(program_id));
CREATE POLICY "staff or reviewer read assignments" ON public.strength_assignments FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR public.is_strength_reviewer());
CREATE POLICY "own workouts only" ON public.strength_workouts FOR SELECT TO authenticated USING (user_id=auth.uid() AND public.has_approved_access());
CREATE POLICY "own corrections only" ON public.strength_workout_corrections FOR SELECT TO authenticated USING (user_id=auth.uid() AND public.has_approved_access());

CREATE TRIGGER strength_versions_immutable BEFORE UPDATE ON public.strength_program_versions FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
CREATE TRIGGER strength_corrections_immutable BEFORE UPDATE ON public.strength_workout_corrections FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();

CREATE FUNCTION public.valid_strength_sets(_s jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE x jsonb; m text;
BEGIN
 IF jsonb_typeof(_s) IS DISTINCT FROM 'array' OR jsonb_array_length(_s)>150 THEN RETURN false; END IF;
 FOR x IN SELECT value FROM jsonb_array_elements(_s) LOOP
  m=x->>'loadMode';
  IF jsonb_typeof(x)<>'object' OR coalesce(x->>'id','')='' OR char_length(trim(coalesce(x->>'exercise','')))  NOT BETWEEN 1 AND 120 OR coalesce(x->>'status','') NOT IN ('pending','done','skipped') OR coalesce(m,'') NOT IN ('external','bodyweight','assisted','not_recorded') THEN RETURN false; END IF;
  IF jsonb_typeof(x->'reps') NOT IN ('null','number') OR (jsonb_typeof(x->'reps')='number' AND (x->>'reps')::numeric NOT BETWEEN 0 AND 1000) THEN RETURN false; END IF;
  IF jsonb_typeof(x->'loadKg') NOT IN ('null','number') OR (jsonb_typeof(x->'loadKg')='number' AND (x->>'loadKg')::numeric NOT BETWEEN 0 AND 1000) THEN RETURN false; END IF;
  IF m IN ('bodyweight','not_recorded') AND jsonb_typeof(x->'loadKg')='number' THEN RETURN false; END IF;
  IF coalesce(x->>'convention','') NOT IN ('total','per_hand','') THEN RETURN false; END IF;
  IF jsonb_typeof(x->'effort') NOT IN ('null','number') OR (jsonb_typeof(x->'effort')='number' AND (x->>'effort')::numeric NOT BETWEEN 1 AND 10) THEN RETURN false; END IF;
  IF x->>'status'='pending' AND (jsonb_typeof(x->'reps')='number') THEN RETURN false; END IF;
  IF octet_length(x::text)>3000 THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END $$;
ALTER TABLE public.strength_workouts ADD CONSTRAINT strength_sets_valid CHECK (public.valid_strength_sets(sets));

CREATE FUNCTION public.save_strength_program(_id uuid, _context text, _team_id uuid, _expected_version integer, _operation_id uuid, _title text, _sessions jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.strength_programs; org uuid; old public.strength_operations; payload jsonb; vid uuid; s jsonb; e jsonb;
BEGIN
 payload=jsonb_build_object('kind','program','id',_id,'context',_context,'team',_team_id,'v',_expected_version,'title',_title,'sessions',_sessions);
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
 SELECT * INTO old FROM public.strength_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; SELECT id INTO vid FROM public.strength_program_versions WHERE program_id=_id AND version=_expected_version+1; RETURN vid; END IF;
 IF _context='private' THEN IF _team_id IS NOT NULL OR NOT public.can_keep_private_strength() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 ELSIF _context='team' THEN IF _team_id IS NULL OR NOT public.is_team_staff(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 ELSE RAISE EXCEPTION 'Invalid context'; END IF;
 IF jsonb_typeof(_sessions) IS DISTINCT FROM 'array' OR jsonb_array_length(_sessions) NOT BETWEEN 1 AND 14 OR octet_length(_sessions::text)>100000 THEN RAISE EXCEPTION 'Invalid sessions'; END IF;
 FOR s IN SELECT value FROM jsonb_array_elements(_sessions) LOOP
  IF char_length(trim(coalesce(s->>'title',''))) NOT BETWEEN 1 AND 120 OR jsonb_typeof(s->'exercises') IS DISTINCT FROM 'array' OR jsonb_array_length(s->'exercises') NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Invalid session'; END IF;
  FOR e IN SELECT value FROM jsonb_array_elements(s->'exercises') LOOP
   IF char_length(trim(coalesce(e->>'name',''))) NOT BETWEEN 1 AND 120 OR (e->>'sets')::int NOT BETWEEN 1 AND 20 OR coalesce(e->>'loadMode','') NOT IN ('external','bodyweight','assisted','not_recorded') OR (e->>'restSec')::int NOT BETWEEN 0 AND 900 OR (jsonb_typeof(e->'reps')='number' AND (e->>'reps')::int NOT BETWEEN 1 AND 100) THEN RAISE EXCEPTION 'Invalid exercise'; END IF;
   IF _context='team' AND jsonb_typeof(e->'plannedLoadKg')='number' THEN RAISE EXCEPTION 'Team drafts do not prescribe loads'; END IF;
  END LOOP;
 END LOOP;
 SELECT * INTO p FROM public.strength_programs WHERE id=_id FOR UPDATE;
 IF FOUND THEN
  IF p.context<>_context OR p.team_id IS DISTINCT FROM _team_id OR (p.context='private' AND p.owner_user_id<>auth.uid()) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF p.current_version<>_expected_version THEN RAISE EXCEPTION 'Conflict'; END IF;
 ELSE
  IF _expected_version<>0 THEN RAISE EXCEPTION 'Conflict'; END IF;
  SELECT id INTO org FROM public.organizations WHERE singleton LIMIT 1;
  INSERT INTO public.strength_programs(id,context,owner_user_id,team_id,organization_id,created_by) VALUES(_id,_context,CASE WHEN _context='private' THEN auth.uid() END,_team_id,org,auth.uid());
 END IF;
 INSERT INTO public.strength_program_versions(program_id,version,title,sessions,created_by) VALUES(_id,_expected_version+1,trim(_title),_sessions,auth.uid()) RETURNING id INTO vid;
 UPDATE public.strength_programs SET current_version=_expected_version+1, updated_at=now() WHERE id=_id;
 INSERT INTO public.strength_operations(operation_id,actor_id,target_id,payload) VALUES(_operation_id,auth.uid(),_id,payload);
 RETURN vid;
END $$;

CREATE FUNCTION public.request_strength_assignment(_version_id uuid, _reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.strength_program_versions; p public.strength_programs; aid uuid;
BEGIN
 SELECT * INTO v FROM public.strength_program_versions WHERE id=_version_id;
 SELECT * INTO p FROM public.strength_programs WHERE id=v.program_id;
 IF p.id IS NULL OR p.context<>'team' OR NOT public.is_team_staff(p.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.strength_assignments WHERE version_id=_version_id AND status='pending_review') THEN RAISE EXCEPTION 'Already pending'; END IF;
 INSERT INTO public.strength_assignments(program_id,version_id,team_id,reason,requested_by) VALUES(p.id,v.id,p.team_id,trim(_reason),auth.uid()) RETURNING id INTO aid;
 RETURN aid;
END $$;
CREATE FUNCTION public.review_strength_assignment(_assignment_id uuid, _decision text, _note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.strength_assignments; sid uuid;
BEGIN
 IF NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT id INTO sid FROM public.content_reviewer_scopes WHERE user_id=auth.uid() AND domain='strength' AND revoked_at IS NULL LIMIT 1;
 IF sid IS NULL THEN RAISE EXCEPTION 'No reviewer scope' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.strength_assignments WHERE id=_assignment_id FOR UPDATE;
 IF a.id IS NULL OR a.status<>'pending_review' THEN RAISE EXCEPTION 'Not pending'; END IF;
 IF a.requested_by=auth.uid() OR EXISTS(SELECT 1 FROM public.strength_program_versions WHERE id=a.version_id AND created_by=auth.uid()) THEN RAISE EXCEPTION 'Requester or author cannot review' USING ERRCODE='42501'; END IF;
 IF coalesce(_decision,'') NOT IN ('approved','rejected') OR (_decision='rejected' AND char_length(trim(coalesce(_note,'')))=0) THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 UPDATE public.strength_assignments SET status=_decision, reviewer_id=auth.uid(), scope_id=sid, review_note=coalesce(_note,''), reviewed_at=now() WHERE id=a.id;
END $$;

CREATE FUNCTION public.command_strength_workout(_id uuid, _operation_id uuid, _revision integer, _action text, _payload jsonb) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.strength_workouts; old public.strength_operations; payload jsonb; stamp timestamptz=clock_timestamp(); add numeric; vid uuid;
BEGIN
 IF NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 payload=jsonb_build_object('kind','workout','id',_id,'revision',_revision,'action',_action,'payload',_payload);
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
 SELECT * INTO old FROM public.strength_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; SELECT revision INTO w.revision FROM public.strength_workouts WHERE id=_id; RETURN w.revision; END IF;
 SELECT * INTO w FROM public.strength_workouts WHERE id=_id FOR UPDATE;
 IF _action='start' THEN
  IF w.id IS NOT NULL THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF NOT public.can_keep_private_strength() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  vid=nullif(_payload->>'programVersionId','')::uuid;
  IF vid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.strength_program_versions v JOIN public.strength_programs p ON p.id=v.program_id WHERE v.id=vid AND p.context='private' AND p.owner_user_id=auth.uid()) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF char_length(trim(coalesce(_payload->>'title',''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Invalid title'; END IF;
  INSERT INTO public.strength_workouts(id,user_id,program_version_id,session_id,title,state,sets,running_since) VALUES(_id,auth.uid(),vid,_payload->>'sessionId',trim(_payload->>'title'),'running',_payload->'sets',stamp);
  w.revision=1;
 ELSE
  IF w.id IS NULL OR w.user_id<>auth.uid() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF w.revision<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
  add=CASE WHEN w.state='running' AND w.running_since IS NOT NULL THEN greatest(0,extract(epoch FROM stamp-w.running_since)) ELSE 0 END;
  IF _action='update' THEN
   IF w.state='completed' THEN RAISE EXCEPTION 'Completed workouts need a correction'; END IF;
   UPDATE public.strength_workouts SET sets=_payload->'sets', rest_until=CASE WHEN jsonb_typeof(_payload->'restSec')='number' AND (_payload->>'restSec')::int BETWEEN 1 AND 900 THEN stamp+make_interval(secs=>(_payload->>'restSec')::int) WHEN _payload ? 'restSec' THEN NULL ELSE rest_until END, revision=revision+1, updated_at=now() WHERE id=_id;
  ELSIF _action='pause' THEN IF w.state<>'running' THEN RAISE EXCEPTION 'Conflict'; END IF; UPDATE public.strength_workouts SET state='paused', active_seconds=active_seconds+add, running_since=NULL, revision=revision+1, updated_at=now() WHERE id=_id;
  ELSIF _action='resume' THEN IF w.state<>'paused' THEN RAISE EXCEPTION 'Conflict'; END IF; UPDATE public.strength_workouts SET state='running', running_since=stamp, revision=revision+1, updated_at=now() WHERE id=_id;
  ELSIF _action='finish' THEN IF w.state='completed' THEN RAISE EXCEPTION 'Conflict'; END IF; IF char_length(coalesce(_payload->>'notes',''))>4000 THEN RAISE EXCEPTION 'Too long'; END IF;
   UPDATE public.strength_workouts SET state='completed', active_seconds=active_seconds+add, running_since=NULL, rest_until=NULL, finished_at=stamp, notes=coalesce(_payload->>'notes',''), sets=coalesce(_payload->'sets',sets), revision=revision+1, updated_at=now() WHERE id=_id;
  ELSIF _action='correct' THEN
   IF w.state<>'completed' THEN RAISE EXCEPTION 'Only completed workouts are corrected'; END IF;
   IF char_length(trim(coalesce(_payload->>'reason',''))) NOT BETWEEN 3 AND 1000 THEN RAISE EXCEPTION 'Reason required'; END IF;
   INSERT INTO public.strength_workout_corrections(workout_id,user_id,from_revision,sets_before,sets_after,reason) VALUES(_id,auth.uid(),w.revision,w.sets,_payload->'sets',trim(_payload->>'reason'));
   UPDATE public.strength_workouts SET sets=_payload->'sets', revision=revision+1, updated_at=now() WHERE id=_id;
  ELSE RAISE EXCEPTION 'Invalid action'; END IF;
  w.revision=w.revision+1;
 END IF;
 INSERT INTO public.strength_operations(operation_id,actor_id,target_id,payload) VALUES(_operation_id,auth.uid(),_id,payload);
 RETURN w.revision;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_strength_program(uuid,text,uuid,integer,uuid,text,jsonb), public.request_strength_assignment(uuid,text), public.review_strength_assignment(uuid,text,text), public.command_strength_workout(uuid,uuid,integer,text,jsonb) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.save_strength_program(uuid,text,uuid,integer,uuid,text,jsonb), public.request_strength_assignment(uuid,text), public.review_strength_assignment(uuid,text,text), public.command_strength_workout(uuid,uuid,integer,text,jsonb) TO authenticated;
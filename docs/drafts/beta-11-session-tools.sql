-- Draft only; depends on 02B. RSVP is intent, not actual attendance. Staff plan links are not player workout assignments.
BEGIN;
CREATE TABLE public.session_rsvps(
 session_id uuid NOT NULL REFERENCES public.team_sessions(id), athlete_id uuid NOT NULL REFERENCES public.athletes(id),
 response text NOT NULL CHECK(response IN ('yes','no','maybe')), revision integer NOT NULL CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT now(), event_start timestamptz NOT NULL,event_minutes integer NOT NULL, stale boolean NOT NULL DEFAULT false, PRIMARY KEY(session_id,athlete_id)
);
CREATE TABLE public.session_plan_links(
 session_id uuid PRIMARY KEY REFERENCES public.team_sessions(id), plan_id uuid UNIQUE REFERENCES public.court_plans(id),
 plan_revision integer, revision integer NOT NULL CHECK(revision>0), event_start timestamptz NOT NULL,event_minutes integer NOT NULL, stale boolean NOT NULL DEFAULT false,
 CHECK((plan_id IS NULL)=(plan_revision IS NULL))
);
CREATE TABLE public.session_tool_receipts(
 operation_id uuid PRIMARY KEY, actor uuid NOT NULL, payload jsonb NOT NULL, result jsonb NOT NULL
);
ALTER TABLE public.session_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_plan_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_tool_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_rsvps, public.session_plan_links, public.session_tool_receipts FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.session_subject_ok(_athlete uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete AND a.active AND public.athlete_band_ok(a.id)
 AND (a.age_group='adult' OR (public.athlete_permission_state(a.id,'data')='granted'
 AND public.athlete_permission_state(a.id,'participation')='granted' AND public.child_documents_state(a.id)='current')))
$$;
CREATE FUNCTION public.read_session_tools(_session uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.team_sessions; staff boolean; rows jsonb; plans jsonb:='[]'; link jsonb:=NULL;
BEGIN
 SELECT * INTO s FROM public.team_sessions WHERE id=_session;
 IF s.id IS NULL OR NOT public.can_access_team(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 staff:=public.is_team_staff(s.team_id);
 SELECT coalesce(jsonb_agg(jsonb_build_object('athlete',a.id,'name',a.name,'response',CASE WHEN NOT r.stale AND r.event_start=s.starts_at AND r.event_minutes=s.minutes THEN r.response ELSE NULL END,
 'revision',coalesce(r.revision,0),'editable',public.is_athlete_self(a.id) AND s.cancelled_at IS NULL AND s.starts_at>now()) ORDER BY a.name,a.id),'[]')
 INTO rows FROM public.athletes a LEFT JOIN public.session_rsvps r ON r.athlete_id=a.id AND r.session_id=s.id
 WHERE a.team_id=s.team_id AND public.session_subject_ok(a.id)
 AND (staff OR public.is_athlete_self(a.id) OR public.is_linked_guardian(a.id));
 IF staff THEN
  SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.title,p.id),'[]') INTO plans FROM (
   SELECT p.id,p.title,p.revision,p.minutes FROM public.court_plans p WHERE p.team_id=s.team_id
   AND NOT EXISTS(SELECT 1 FROM public.court_runs r WHERE r.plan_id=p.id)
   AND NOT EXISTS(SELECT 1 FROM public.session_plan_links l WHERE l.plan_id=p.id AND l.session_id<>s.id)
   ORDER BY p.updated_at DESC LIMIT 100) p;
  SELECT jsonb_build_object('revision',l.revision,'planId',l.plan_id,'title',p.title,'planRevision',l.plan_revision,'currentRevision',p.revision,
  'eventChanged',l.stale OR l.event_start<>s.starts_at OR l.event_minutes<>s.minutes,'started',EXISTS(SELECT 1 FROM public.court_runs r WHERE r.plan_id=p.id)) INTO link
  FROM public.session_plan_links l LEFT JOIN public.court_plans p ON p.id=l.plan_id WHERE l.session_id=s.id;
 END IF;
 RETURN jsonb_build_object('staff',staff,'eventStart',s.starts_at,'eventMinutes',s.minutes,'closed',s.cancelled_at IS NOT NULL OR s.starts_at<=now(),'rows',rows,'plans',plans,'link',link);
END $$;

CREATE FUNCTION public.save_session_rsvp(_session uuid,_athlete uuid,_response text,_revision integer,_operation uuid,_event_start timestamptz,_event_minutes integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.team_sessions; old public.session_rsvps; receipt public.session_tool_receipts; payload jsonb; result jsonb;
BEGIN
 IF NOT public.is_athlete_self(_athlete) OR NOT public.session_subject_ok(_athlete) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO s FROM public.team_sessions WHERE id=_session FOR UPDATE;
 IF s.id IS NULL OR NOT public.is_athlete_self(_athlete) OR NOT public.session_subject_ok(_athlete) OR NOT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete AND a.team_id=s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation IS NULL OR _revision IS NULL OR _revision<0 OR _response IS NULL OR _response NOT IN ('yes','no','maybe') THEN RAISE EXCEPTION 'Invalid response'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_operation::text,0));
 payload:=jsonb_build_array('rsvp',_session,_athlete,_response,_revision,_event_start,_event_minutes);
 SELECT * INTO receipt FROM public.session_tool_receipts WHERE operation_id=_operation;
 IF FOUND THEN
 IF receipt.actor IS DISTINCT FROM auth.uid() OR receipt.payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
 RETURN receipt.result; END IF;
 IF s.starts_at IS DISTINCT FROM _event_start OR s.minutes IS DISTINCT FROM _event_minutes THEN RAISE EXCEPTION 'Event changed'; END IF;
 IF s.cancelled_at IS NOT NULL OR s.starts_at<=now() THEN RAISE EXCEPTION 'Session closed'; END IF;
 SELECT * INTO old FROM public.session_rsvps WHERE session_id=_session AND athlete_id=_athlete FOR UPDATE;
 IF coalesce(old.revision,0)<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 INSERT INTO public.session_rsvps VALUES(_session,_athlete,_response,_revision+1,now(),s.starts_at,s.minutes,false)
 ON CONFLICT(session_id,athlete_id) DO UPDATE SET response=excluded.response,revision=excluded.revision,updated_at=excluded.updated_at,event_start=excluded.event_start,event_minutes=excluded.event_minutes,stale=false;
 result:=jsonb_build_object('revision',_revision+1,'response',_response);
 INSERT INTO public.session_tool_receipts VALUES(_operation,auth.uid(),payload,result);
 RETURN result;
END $$;

-- A stored association, explicit revision check and one plan per event; no time/title inference.
CREATE FUNCTION public.set_session_plan(_session uuid,_plan uuid,_plan_revision integer,_revision integer,_operation uuid,_event_start timestamptz,_event_minutes integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.team_sessions; p public.court_plans; old public.session_plan_links; previous_plan uuid; lock_id uuid; receipt public.session_tool_receipts; payload jsonb; result jsonb;
BEGIN
 SELECT * INTO s FROM public.team_sessions WHERE id=_session;
 IF s.id IS NULL OR NOT public.is_team_staff(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation IS NULL OR _revision IS NULL OR _revision<0 OR (_plan IS NULL)<> (_plan_revision IS NULL) THEN RAISE EXCEPTION 'Invalid link'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_operation::text,0));
 payload:=jsonb_build_array('plan',_session,_plan,_plan_revision,_revision,_event_start,_event_minutes);
 SELECT * INTO receipt FROM public.session_tool_receipts WHERE operation_id=_operation;
 IF FOUND THEN
 IF receipt.actor IS DISTINCT FROM auth.uid() OR receipt.payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
 RETURN receipt.result; END IF;
 SELECT plan_id INTO previous_plan FROM public.session_plan_links WHERE session_id=_session;
 -- Same lock order used by command_court_run on its plan, then the session row.
 FOR lock_id IN SELECT DISTINCT x FROM unnest(ARRAY[previous_plan,_plan]) x WHERE x IS NOT NULL ORDER BY x LOOP
 PERFORM pg_advisory_xact_lock(hashtextextended(lock_id::text,0)); END LOOP;
 SELECT * INTO s FROM public.team_sessions WHERE id=_session FOR UPDATE;
 IF NOT public.is_team_staff(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF s.starts_at IS DISTINCT FROM _event_start OR s.minutes IS DISTINCT FROM _event_minutes THEN RAISE EXCEPTION 'Event changed'; END IF;
 IF s.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Session closed'; END IF;
 SELECT * INTO old FROM public.session_plan_links WHERE session_id=_session FOR UPDATE;
 IF coalesce(old.revision,0)<>_revision OR old.plan_id IS DISTINCT FROM previous_plan THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF EXISTS(SELECT 1 FROM public.court_runs WHERE plan_id=old.plan_id) THEN RAISE EXCEPTION 'Plan already started'; END IF;
 IF _plan IS NOT NULL THEN
 SELECT * INTO p FROM public.court_plans WHERE id=_plan;
 IF p.id IS NULL OR p.team_id<>s.team_id OR p.revision<>_plan_revision OR p.minutes>s.minutes OR EXISTS(SELECT 1 FROM public.court_runs WHERE plan_id=p.id) THEN RAISE EXCEPTION 'Plan unavailable'; END IF;
 END IF;
 INSERT INTO public.session_plan_links VALUES(_session,_plan,_plan_revision,_revision+1,s.starts_at,s.minutes,false)
 ON CONFLICT(session_id) DO UPDATE SET plan_id=excluded.plan_id,plan_revision=excluded.plan_revision,revision=excluded.revision,event_start=excluded.event_start,event_minutes=excluded.event_minutes,stale=false;
 result:=jsonb_build_object('revision',_revision+1);
 INSERT INTO public.session_tool_receipts VALUES(_operation,auth.uid(),payload,result);
 RETURN result;
END $$;

-- The existing run command takes the plan advisory lock before inserting. Refuse a cancelled or stale linked event even via direct RPC.
CREATE FUNCTION public.guard_linked_court_start() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE l public.session_plan_links; s public.team_sessions; p public.court_plans;
BEGIN
 SELECT * INTO l FROM public.session_plan_links WHERE plan_id=NEW.plan_id;
 IF l.session_id IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO s FROM public.team_sessions WHERE id=l.session_id FOR UPDATE;
 SELECT * INTO p FROM public.court_plans WHERE id=NEW.plan_id;
 IF s.cancelled_at IS NOT NULL OR p.revision<>l.plan_revision OR p.minutes>s.minutes OR l.stale OR s.starts_at<>l.event_start OR s.minutes<>l.event_minutes THEN RAISE EXCEPTION 'Linked session or plan changed'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_linked_court_start BEFORE INSERT ON public.court_runs FOR EACH ROW EXECUTE FUNCTION public.guard_linked_court_start();
-- Once rescheduled, returning to the former time never revives old replies or confirmation.
CREATE FUNCTION public.invalidate_session_tools() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.minutes IS DISTINCT FROM OLD.minutes THEN
 UPDATE public.session_rsvps SET stale=true WHERE session_id=NEW.id;
 UPDATE public.session_plan_links SET stale=true WHERE session_id=NEW.id;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER invalidate_session_tools AFTER UPDATE ON public.team_sessions FOR EACH ROW EXECUTE FUNCTION public.invalidate_session_tools();
CREATE FUNCTION public.read_court_link_states() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('planId',p.id,'blocked',s.cancelled_at IS NOT NULL OR p.revision<>l.plan_revision OR p.minutes>s.minutes OR l.stale OR s.starts_at<>l.event_start OR s.minutes<>l.event_minutes)),'[]')
 FROM public.session_plan_links l JOIN public.team_sessions s ON s.id=l.session_id JOIN public.court_plans p ON p.id=l.plan_id
 WHERE public.is_team_staff(s.team_id)
$$;
REVOKE ALL ON FUNCTION public.session_subject_ok(uuid),public.read_session_tools(uuid),public.save_session_rsvp(uuid,uuid,text,integer,uuid,timestamptz,integer),public.set_session_plan(uuid,uuid,integer,integer,uuid,timestamptz,integer),public.guard_linked_court_start(),public.invalidate_session_tools(),public.read_court_link_states() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_session_tools(uuid),public.save_session_rsvp(uuid,uuid,text,integer,uuid,timestamptz,integer),public.set_session_plan(uuid,uuid,integer,integer,uuid,timestamptz,integer),public.read_court_link_states() TO authenticated;
COMMIT;
-- Rollback only (destructive, backup first):
-- DROP TRIGGER guard_linked_court_start ON public.court_runs;
-- DROP TRIGGER invalidate_session_tools ON public.team_sessions;
-- DROP FUNCTION public.guard_linked_court_start(),public.invalidate_session_tools(),public.read_court_link_states(),public.set_session_plan(uuid,uuid,integer,integer,uuid,timestamptz,integer),public.save_session_rsvp(uuid,uuid,text,integer,uuid,timestamptz,integer),public.read_session_tools(uuid),public.session_subject_ok(uuid);
-- DROP TABLE public.session_tool_receipts,public.session_plan_links,public.session_rsvps;

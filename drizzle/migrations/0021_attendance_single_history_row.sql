CREATE OR REPLACE FUNCTION public.mark_attendance(_session_id uuid,_athlete_id uuid,_state text,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s public.team_sessions; a public.athletes; prev text; BEGIN
 SELECT * INTO s FROM public.team_sessions WHERE id=_session_id; SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
 IF s.id IS NULL OR a.id IS NULL OR a.team_id<>s.team_id OR NOT public.is_team_staff(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF s.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Session cancelled'; END IF;
 IF _state NOT IN('attended','absent','not_marked') THEN RAISE EXCEPTION 'Invalid state'; END IF;
 IF _state='attended' AND a.age_group<>'adult' AND NOT public.athlete_has_permission(a.id,'participation') THEN RAISE EXCEPTION 'Participation permission required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.id::text||a.id::text,7));
 SELECT state INTO prev FROM public.attendance WHERE session_id=s.id AND athlete_id=a.id FOR UPDATE;
 IF prev IS NOT NULL AND prev<>'not_marked' AND prev<>_state AND char_length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Correction reason required'; END IF;
 IF prev=_state THEN RETURN; END IF;
 PERFORM set_config('next_touch.reason',coalesce(_reason,''),true);
 IF prev IS NULL THEN INSERT INTO public.attendance(session_id,athlete_id,team_id,organization_id,state,marked_by) VALUES(s.id,a.id,s.team_id,s.organization_id,_state,auth.uid());
 ELSE UPDATE public.attendance SET state=_state,marked_by=auth.uid() WHERE session_id=s.id AND athlete_id=a.id; END IF;
 PERFORM set_config('next_touch.reason','',true); END $$;
-- Draft for review. Requires 0035, 0039 and 0041. Never run from the app.
BEGIN;
CREATE TABLE public.nt_court_weeks (
  athlete_id uuid NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  actor uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start date NOT NULL CHECK(extract(dow FROM week_start)=0),
  track text NOT NULL CHECK(track IN ('outside','opposite','middle','setter','libero','learning')),
  hits boolean[] NOT NULL CHECK(array_ndims(hits)=1 AND array_lower(hits,1)=1 AND cardinality(hits)=3 AND array_position(hits,NULL) IS NULL),
  shared boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
  PRIMARY KEY (athlete_id,actor,team_id,week_start,track)
);
ALTER TABLE public.nt_court_weeks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nt_court_weeks FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nt_court_history(_athlete uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
 a public.athletes;
 d date:=(now() AT TIME ZONE 'Asia/Jerusalem')::date;
 w date:=d-extract(dow FROM d)::int;
 mine boolean;
BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete;
 IF NOT FOUND OR a.user_id IS NULL OR public.has_approved_access() IS NOT TRUE
 OR public.card_can_read(a.id) IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 mine:=a.user_id=auth.uid() AND public.is_athlete_self(a.id);
 IF mine IS NOT TRUE AND public.jump_tests_staff(a.id) IS NOT TRUE THEN
  RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
 END IF;
 RETURN jsonb_build_object('week',w,'self',mine,'rows',coalesce((
  SELECT jsonb_agg(jsonb_build_object('week',r.week_start,'track',r.track,'hits',r.hits,
    'shared',r.shared,'revision',r.revision) ORDER BY r.week_start DESC,r.track)
  FROM public.nt_court_weeks r WHERE r.athlete_id=a.id AND r.team_id=a.team_id AND r.actor=a.user_id
    AND r.week_start BETWEEN w-49 AND w AND (mine OR r.shared)
 ),'[]'::jsonb));
END $$;

-- Only the subject may record a weekly result. Raw guesses are never stored.
CREATE FUNCTION public.nt_court_save(_athlete uuid,_week date,_track text,_answers int[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 a public.athletes;
 state jsonb;
 targets int[];
 flags boolean[];
 start_at int;
BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 state:=public.nt_court_history(_athlete);
 IF (state->>'self')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _week IS DISTINCT FROM (state->>'week')::date THEN RAISE EXCEPTION 'Week changed'; END IF;
 targets:=CASE _track WHEN 'outside' THEN ARRAY[4,1,5,3,6] WHEN 'opposite' THEN ARRAY[2,5,1,6,2]
   WHEN 'setter' THEN ARRAY[4,2,3,6,1] WHEN 'middle' THEN ARRAY[3,2,4,2,4]
   WHEN 'libero' THEN ARRAY[5,6,1,5,5] WHEN 'learning' THEN ARRAY[1,6,5,2,4] END;
 IF targets IS NULL OR cardinality(_answers) IS DISTINCT FROM 3 OR array_ndims(_answers)<>1
   OR array_lower(_answers,1)<>1 OR EXISTS(SELECT 1 FROM unnest(_answers) z WHERE z IS NULL OR z NOT BETWEEN 1 AND 6)
 THEN RAISE EXCEPTION 'Invalid'; END IF;
 start_at:=(((_week-DATE '1970-01-01')/7)*2)%5;
 SELECT array_agg(_answers[i]=targets[1+((start_at+i-1)%5)] ORDER BY i) INTO flags FROM generate_series(1,3) i;
 INSERT INTO public.nt_court_weeks AS r(athlete_id,team_id,actor,week_start,track,hits)
 VALUES (a.id,a.team_id,auth.uid(),_week,_track,flags)
 ON CONFLICT DO NOTHING;
 IF NOT FOUND AND NOT EXISTS(SELECT 1 FROM public.nt_court_weeks r WHERE r.athlete_id=a.id AND r.team_id=a.team_id
  AND r.actor=auth.uid() AND r.week_start=_week AND r.track=_track AND r.hits=flags)
 THEN RAISE EXCEPTION 'Already recorded'; END IF;
 DELETE FROM public.nt_court_weeks WHERE athlete_id=a.id AND actor=auth.uid() AND week_start<_week-49;
 RETURN public.nt_court_history(_athlete);
END $$;

CREATE FUNCTION public.nt_court_share(_athlete uuid,_week date,_track text,_revision int,_shared boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes; state jsonb;
BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 state:=public.nt_court_history(a.id);
 IF (state->>'self')::boolean IS NOT TRUE OR _shared IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 UPDATE public.nt_court_weeks SET shared=_shared,revision=revision+1 WHERE athlete_id=a.id AND actor=auth.uid()
 AND team_id=a.team_id AND week_start=_week AND _week BETWEEN (state->>'week')::date-49 AND (state->>'week')::date
 AND track=_track AND revision=_revision;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conflict'; END IF;
 RETURN public.nt_court_history(a.id);
END $$;

REVOKE ALL ON FUNCTION public.nt_court_history(uuid), public.nt_court_save(uuid,date,text,int[]),
 public.nt_court_share(uuid,date,text,int,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nt_court_history(uuid), public.nt_court_save(uuid,date,text,int[]),
 public.nt_court_share(uuid,date,text,int,boolean) TO authenticated;
COMMIT;

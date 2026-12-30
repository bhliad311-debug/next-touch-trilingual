-- Smart Training. Only self-reported totals out of ten, no attempts or match mutations.
CREATE TABLE public.nt_training_weeks (
  actor uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  athlete uuid NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  team uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  since_at timestamptz NOT NULL,
  week_start date NOT NULL CHECK (extract(dow FROM week_start)=0),
  skill text NOT NULL CHECK (skill IN ('attack','serve','receive','dig','block')),
  baseline smallint CHECK (baseline BETWEEN 0 AND 10),
  practice smallint CHECK (practice BETWEEN 0 AND 10),
  retest smallint CHECK (retest BETWEEN 0 AND 10),
  revision integer NOT NULL CHECK (revision>0),
  PRIMARY KEY(actor,athlete,team,since_at,week_start,skill)
);
ALTER TABLE public.nt_training_weeks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nt_training_weeks FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nt_training_scope(_athlete uuid)
RETURNS TABLE(team_id uuid,window_start timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes;
BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete AND active AND user_id=auth.uid();
 IF a.id IS NULL OR public.has_approved_access() IS NOT TRUE OR public.can_access_team(a.team_id) IS NOT TRUE
    OR public.is_athlete_self(a.id) IS NOT TRUE OR public.session_subject_ok(a.id) IS NOT TRUE THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
 END IF;
 team_id:=a.team_id;
 window_start:=CASE WHEN a.age_group='adult' THEN '-infinity'::timestamptz ELSE public.match_stat_window(a.id) END;
 IF window_start IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.nt_training_scope(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nt_training_read(_athlete uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE d date:=(now() AT TIME ZONE 'Asia/Jerusalem')::date; w date:=d-extract(dow FROM d)::int; scope record;
BEGIN
 SELECT * INTO STRICT scope FROM public.nt_training_scope(_athlete);
 RETURN jsonb_build_object('week',w,'rows',coalesce((
 SELECT jsonb_agg(jsonb_build_object('week',week_start,'skill',skill,'revision',revision,
   'scores',jsonb_build_array(baseline,practice,retest)) ORDER BY week_start DESC,skill)
 FROM public.nt_training_weeks WHERE actor=auth.uid() AND athlete=_athlete AND team=scope.team_id
 AND since_at=scope.window_start AND week_start BETWEEN w-49 AND w),'[]'::jsonb));
END $$;

CREATE FUNCTION public.nt_training_save(_athlete uuid,_week date,_skill text,_revision int,_baseline int,_practice int,_retest int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d date:=(now() AT TIME ZONE 'Asia/Jerusalem')::date; w date:=d-extract(dow FROM d)::int;
 scope record; old_row public.nt_training_weeks;
BEGIN
 IF _week IS DISTINCT FROM w THEN RAISE EXCEPTION 'Week changed'; END IF;
 IF _skill IS NULL OR _skill NOT IN ('attack','serve','receive','dig','block') OR _revision IS NULL OR _revision<0
 OR _baseline NOT BETWEEN 0 AND 10 OR _practice NOT BETWEEN 0 AND 10 OR _retest NOT BETWEEN 0 AND 10
 THEN RAISE EXCEPTION 'Invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_athlete::text,0));
 SELECT * INTO STRICT scope FROM public.nt_training_scope(_athlete);
 SELECT * INTO old_row FROM public.nt_training_weeks WHERE actor=auth.uid() AND athlete=_athlete
 AND team=scope.team_id AND since_at=scope.window_start AND week_start=w AND skill=_skill;
 IF old_row.revision IS NOT NULL AND ROW(old_row.baseline,old_row.practice,old_row.retest)
    IS NOT DISTINCT FROM ROW(_baseline,_practice,_retest) THEN RETURN public.nt_training_read(_athlete); END IF;
 IF coalesce(old_row.revision,0)<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF _revision=0 AND coalesce(_baseline,_practice,_retest) IS NULL THEN RAISE EXCEPTION 'Empty'; END IF;
 INSERT INTO public.nt_training_weeks AS h(actor,athlete,team,since_at,week_start,skill,baseline,practice,retest,revision)
 VALUES(auth.uid(),_athlete,scope.team_id,scope.window_start,w,_skill,_baseline,_practice,_retest,_revision+1)
 ON CONFLICT(actor,athlete,team,since_at,week_start,skill) DO UPDATE
 SET baseline=excluded.baseline,practice=excluded.practice,retest=excluded.retest,revision=excluded.revision
 WHERE h.revision=_revision;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conflict'; END IF;
 DELETE FROM public.nt_training_weeks WHERE actor=auth.uid() AND athlete=_athlete AND week_start<w-49;
 RETURN public.nt_training_read(_athlete);
END $$;
REVOKE ALL ON FUNCTION public.nt_training_read(uuid),public.nt_training_save(uuid,date,text,int,int,int,int) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nt_training_read(uuid),public.nt_training_save(uuid,date,text,int,int,int,int) TO authenticated;

-- Review copy only. Requires 0035 and 0040. Server week is Sunday through Saturday in Israel.
BEGIN;
CREATE TABLE public.nt_weekly_marks (
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  athlete_id uuid NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  actor uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  personal boolean NOT NULL,
  together boolean NOT NULL,
  revision integer NOT NULL CHECK (revision>0),
  PRIMARY KEY(team_id,actor,week_start)
);
ALTER TABLE public.nt_weekly_marks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nt_weekly_marks FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nt_weekly_read(_team uuid,_athlete uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
 d date := (now() AT TIME ZONE 'Asia/Jerusalem')::date;
 w date := d-extract(dow FROM d)::int;
 mine public.nt_weekly_marks;
 n int; c int; prior boolean:=false;
BEGIN
 IF NOT public.has_approved_access() OR NOT public.can_access_team(_team) THEN
  RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
 END IF;
 IF _athlete IS NULL THEN
  IF NOT public.is_team_staff(_team) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete AND a.team_id=_team
    AND public.is_athlete_self(a.id) AND public.session_subject_ok(a.id)) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
  END IF;
  SELECT * INTO mine FROM public.nt_weekly_marks WHERE team_id=_team AND actor=auth.uid() AND week_start=w AND athlete_id=_athlete;
  prior:=EXISTS(SELECT 1 FROM public.nt_weekly_marks WHERE team_id=_team AND actor=auth.uid() AND week_start=w-7 AND athlete_id=_athlete AND personal);
 END IF;
 SELECT count(DISTINCT a.user_id), count(DISTINCT a.user_id) FILTER (WHERE m.together)
 INTO n,c FROM public.athletes a JOIN public.account_access x ON x.user_id=a.user_id
 LEFT JOIN public.nt_weekly_marks m ON m.team_id=a.team_id AND m.actor=a.user_id AND m.athlete_id=a.id AND m.week_start=w
 WHERE a.team_id=_team AND a.active AND x.state='approved' AND public.session_subject_ok(a.id)
 AND cardinality(public.family_access_blockers(a.user_id))=0;
 RETURN jsonb_build_object('week',w,'target',CASE WHEN n<2 THEN 0 ELSE least(3,n) END,
  'count',CASE WHEN n<2 THEN 0 ELSE least(3,c) END,
  'own',CASE WHEN _athlete IS NOT NULL THEN jsonb_build_object('personal',coalesce(mine.personal,false),
    'together',coalesce(mine.together,false),'revision',coalesce(mine.revision,0),'prior',prior) END);
END $$;

CREATE FUNCTION public.nt_weekly_mark(_team uuid,_athlete uuid,_week date,_revision int,_personal boolean,_together boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE snapshot jsonb;
BEGIN
 IF _athlete IS NULL OR _week IS NULL OR _revision IS NULL OR _personal IS NULL OR _together IS NULL THEN RAISE EXCEPTION 'Invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||_team::text,0));
 snapshot:=public.nt_weekly_read(_team,_athlete);
 IF (snapshot->>'week')::date<>_week THEN RAISE EXCEPTION 'Week changed'; END IF;
 IF (snapshot#>>'{own,revision}')::integer<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF _together AND (snapshot->>'target')::int=0 AND NOT (snapshot#>>'{own,together}')::boolean THEN
   RAISE EXCEPTION 'Team goal unavailable';
 END IF;
 INSERT INTO public.nt_weekly_marks AS m(team_id,athlete_id,actor,week_start,personal,together,revision)
 VALUES (_team,_athlete,auth.uid(),_week,_personal,_together,_revision+1)
 ON CONFLICT(team_id,actor,week_start) DO UPDATE SET personal=excluded.personal,together=excluded.together,revision=excluded.revision
 WHERE m.revision=_revision AND m.athlete_id=_athlete;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conflict'; END IF;
 DELETE FROM public.nt_weekly_marks WHERE actor=auth.uid() AND team_id=_team AND week_start<_week-7;
 RETURN public.nt_weekly_read(_team,_athlete);
END $$;
REVOKE ALL ON FUNCTION public.nt_weekly_read(uuid,uuid),public.nt_weekly_mark(uuid,uuid,date,int,boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.nt_weekly_read(uuid,uuid),public.nt_weekly_mark(uuid,uuid,date,int,boolean,boolean) TO authenticated;
COMMIT;

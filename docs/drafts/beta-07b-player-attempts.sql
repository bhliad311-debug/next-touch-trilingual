-- 07B isolated proposal only. Requires match schema 0028–0030 and 02B eligibility. No scoring side effects.
-- A sample is a coach observation, never inferred from the score. No youth or family access.
BEGIN;
CREATE TABLE public.match_observations (
  match_id uuid NOT NULL REFERENCES public.matches(id),
  seq integer NOT NULL CHECK (seq > 0),
  op uuid NOT NULL,
  observation uuid NOT NULL,
  actor uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  request jsonb NOT NULL,
  sample jsonb, -- null is an irreversible tombstone
  PRIMARY KEY (match_id,seq),
  UNIQUE(match_id,op)
);
CREATE INDEX match_observations_latest ON public.match_observations(match_id,observation,seq DESC);
ALTER TABLE public.match_observations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.match_observations FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.write_match_observation(
  _match uuid, _op uuid, _expected integer, _match_revision integer,
  _target uuid, _set uuid, _participant uuid, _skill text, _result text, _area text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  who uuid := auth.uid();
  m public.matches;
  p public.match_participants;
  prior public.match_observations;
  prev jsonb;
  item jsonb;
  req jsonb := jsonb_build_array(_expected,_match_revision,_target,_set,_participant,_skill,_result,_area);
  cursor_now integer;
  ref uuid := coalesce(_target,_op);
BEGIN
  IF who IS NULL OR _op IS NULL THEN RAISE EXCEPTION 'unavailable'; END IF;
  SELECT * INTO m FROM public.matches
    WHERE id=_match AND public.can_manage_matches(team_id) FOR UPDATE;
  IF NOT FOUND OR m.status NOT IN ('live','completed') OR public.can_manage_matches(m.team_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'unavailable';
  END IF;
  SELECT * INTO prior FROM public.match_observations WHERE match_id=_match AND op=_op;
  IF FOUND THEN
    IF prior.actor <> who OR prior.request <> req THEN RAISE EXCEPTION 'operation conflict'; END IF;
    RETURN jsonb_build_object('id',prior.observation,'revision',prior.seq);
  END IF;
  SELECT coalesce(max(seq),0) INTO cursor_now FROM public.match_observations WHERE match_id=_match;
  IF _expected IS DISTINCT FROM cursor_now OR _match_revision IS DISTINCT FROM m.revision THEN
    RAISE EXCEPTION 'refresh required';
  END IF;
  IF _target IS NOT NULL THEN
    SELECT sample INTO prev FROM public.match_observations
      WHERE match_id=_match AND observation=_target ORDER BY seq DESC LIMIT 1;
    IF prev IS NULL THEN RAISE EXCEPTION 'missing attempt'; END IF;
  END IF;
  IF _participant IS NULL THEN
    IF _target IS NULL OR num_nonnulls(_set,_skill,_result,_area) <> 0 THEN RAISE EXCEPTION 'bad undo'; END IF;
  ELSE
    IF NOT EXISTS (SELECT FROM public.match_sets s WHERE s.id=_set AND s.match_id=m.id AND s.team_id=m.team_id
       AND ((_target IS NULL AND m.status='live' AND s.status='live')
         OR (_target IS NOT NULL AND prev->>'setId'=_set::text))) THEN RAISE EXCEPTION 'bad set'; END IF;
    SELECT mp.* INTO p FROM public.match_participants mp
      JOIN public.athletes a ON a.id=mp.athlete_id AND a.team_id=mp.team_id AND a.organization_id=mp.organization_id
      WHERE mp.id=_participant AND mp.match_id=m.id AND mp.team_id=m.team_id
        AND mp.organization_id=m.organization_id AND a.active AND a.age_group='adult' AND public.athlete_band_ok(a.id) FOR SHARE OF mp,a;
    IF NOT FOUND THEN RAISE EXCEPTION 'unavailable'; END IF;
    IF ((_skill='attack' AND _result IN ('kill','defended','error'))
        OR (_skill='serve' AND _result IN ('ace','inPlay','error'))
        OR (_skill='receive' AND _result IN ('positive','playable','error'))
        OR (_skill='dig' AND _result IN ('saved','missed'))
        OR (_skill='block' AND _result IN ('stuff','touch','missed'))) IS NOT TRUE
      OR (CASE WHEN _skill='serve' THEN _area='service'
               ELSE _area IN ('1','2','3','4','5','6','unknown') END) IS NOT TRUE
      THEN RAISE EXCEPTION 'bad observation'; END IF;
    item := jsonb_build_object('id',ref,'teamId',m.team_id,'matchId',m.id,'setId',_set,
      'athleteId',p.athlete_id,'side',p.side,'skill',_skill,'result',_result,
      'area',CASE WHEN _area IN ('service','unknown') THEN to_jsonb(_area) ELSE to_jsonb(_area::integer) END);
  END IF;
  INSERT INTO public.match_observations(match_id,seq,op,observation,actor,request,sample)
    VALUES(m.id,cursor_now+1,_op,ref,who,req,item);
  RETURN jsonb_build_object('id',ref,'revision',cursor_now+1);
END $$;

CREATE FUNCTION public.read_match_observations(_match uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE m public.matches;
BEGIN
  SELECT * INTO m FROM public.matches WHERE id=_match AND status IN ('live','completed');
  IF NOT FOUND OR auth.uid() IS NULL OR public.can_manage_matches(m.team_id) IS NOT TRUE THEN
    RAISE EXCEPTION 'unavailable';
  END IF;
  RETURN (WITH latest AS (
    SELECT DISTINCT ON (observation) observation,seq,sample FROM public.match_observations
    WHERE match_id=m.id ORDER BY observation,seq DESC
  )
  SELECT jsonb_build_object('matchRevision',m.revision,'revision',coalesce(max(seq),0),
    'samples',coalesce(jsonb_agg(sample ORDER BY seq) FILTER (WHERE a.id IS NOT NULL),'[]'::jsonb))
  FROM latest LEFT JOIN public.athletes a ON a.id=(sample->>'athleteId')::uuid
    AND a.team_id=m.team_id AND a.organization_id=m.organization_id AND a.age_group='adult' AND a.active AND public.athlete_band_ok(a.id));
END $$;

REVOKE ALL ON FUNCTION public.write_match_observation(uuid,uuid,integer,integer,uuid,uuid,uuid,text,text,text),
  public.read_match_observations(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.write_match_observation(uuid,uuid,integer,integer,uuid,uuid,uuid,text,text,text),
  public.read_match_observations(uuid) TO authenticated;
COMMIT;

-- ROLLBACK only on an empty scratch ledger. Preserve any history for review.
-- BEGIN;
-- LOCK TABLE public.match_observations IN ACCESS EXCLUSIVE MODE;
-- DO $$ BEGIN IF EXISTS(SELECT FROM public.match_observations) THEN RAISE EXCEPTION 'history present'; END IF; END $$;
-- DROP FUNCTION public.read_match_observations(uuid);
-- DROP FUNCTION public.write_match_observation(uuid,uuid,integer,integer,uuid,uuid,uuid,text,text,text);
-- DROP TABLE public.match_observations;
-- COMMIT;

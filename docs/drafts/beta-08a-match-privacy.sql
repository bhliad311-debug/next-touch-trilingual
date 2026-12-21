-- 08A PROPOSAL ONLY. Requires 02B and 07B. Never enables youth roster entry or observation writes.
-- No notices supplied. Activation deliberately unavailable. No general-purpose changes to consent_history.
BEGIN;
CREATE TABLE public.match_stat_notices (
  organization_id uuid NOT NULL, version integer NOT NULL CHECK(version>0),
  he text NOT NULL CHECK(length(btrim(he))>0), en text NOT NULL CHECK(length(btrim(en))>0),
  ru text NOT NULL CHECK(length(btrim(ru))>0), PRIMARY KEY(organization_id,version)
);
CREATE TABLE public.match_stat_decisions (
  n bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  link_revision integer NOT NULL CHECK(link_revision>0), UNIQUE(link_id,child_id,link_revision),
  operation_id uuid NOT NULL UNIQUE, organization_id uuid NOT NULL, team_id uuid NOT NULL,
  athlete_id uuid NOT NULL, child_id uuid NOT NULL, link_id uuid NOT NULL, signer_id uuid NOT NULL,
  version integer NOT NULL, locale text NOT NULL CHECK(locale IN ('he','en','ru')),
  granted boolean NOT NULL, decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(organization_id,version) REFERENCES public.match_stat_notices
);
CREATE INDEX match_stat_latest ON public.match_stat_decisions(athlete_id,link_id,n DESC);
ALTER TABLE public.match_stat_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_stat_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.match_stat_decisions,public.match_stat_notices FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.match_stat_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'append only'; END $$;
CREATE TRIGGER stat_history_keep BEFORE UPDATE OR DELETE ON public.match_stat_decisions
FOR EACH ROW EXECUTE FUNCTION public.match_stat_immutable();
CREATE TRIGGER stat_notice_keep BEFORE UPDATE OR DELETE ON public.match_stat_notices
FOR EACH ROW EXECUTE FUNCTION public.match_stat_immutable();

CREATE FUNCTION public.match_stat_enabled() RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT false $$;

-- Internal. Never expose other families' relationship data.
CREATE FUNCTION public.match_stat_link(_athlete uuid,_actor uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT g.id FROM public.guardian_links g JOIN public.athletes a ON a.id=g.athlete_id
    JOIN public.account_access x ON x.user_id=g.guardian_id AND x.state='approved'
    JOIN public.team_memberships t ON t.user_id=g.guardian_id AND t.team_id=a.team_id
      AND t.organization_id=a.organization_id AND t.role='parent'
  WHERE g.guardian_id=_actor AND g.athlete_id=_athlete AND a.user_id<>_actor
    AND g.revoked_at IS NULL AND g.verified_at IS NOT NULL AND g.verified_by IS NOT NULL
    AND g.team_id=a.team_id AND g.organization_id=a.organization_id AND a.age_group='minor'
  ORDER BY g.verified_at DESC,g.id LIMIT 1
$$;

CREATE FUNCTION public.my_match_stat_notice(_athlete uuid,_locale text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes; link uuid; doc public.match_stat_notices; last_decision public.match_stat_decisions;
BEGIN
  link:=public.match_stat_link(_athlete,auth.uid());
  IF link IS NULL OR _locale IS NULL OR _locale NOT IN ('he','en','ru') THEN RAISE EXCEPTION 'unavailable'; END IF;
  SELECT * INTO a FROM public.athletes WHERE id=_athlete;
  SELECT * INTO doc FROM public.match_stat_notices WHERE organization_id=a.organization_id ORDER BY version DESC LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'unavailable'; END IF;
  SELECT * INTO last_decision FROM public.match_stat_decisions WHERE athlete_id=a.id AND link_id=link
    AND child_id=a.user_id AND signer_id=auth.uid() ORDER BY n DESC LIMIT 1;
  RETURN jsonb_build_object('version',doc.version,'text',to_jsonb(doc)->>_locale,'locale',_locale,
    'accepting',public.match_stat_enabled(),'revision',coalesce(last_decision.link_revision,0),
    'decision',CASE WHEN last_decision.version=doc.version THEN last_decision.granted ELSE NULL END);
END $$;

CREATE FUNCTION public.decide_match_stats(_athlete uuid,_op uuid,_expected bigint,_version int,_locale text,_grant boolean)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes; who uuid:=auth.uid(); link uuid; prev public.match_stat_decisions; seq bigint;
BEGIN
  IF who IS NULL OR _op IS NULL OR _grant IS NULL OR _version IS NULL OR _locale IS NULL OR _locale NOT IN ('he','en','ru')
    THEN RAISE EXCEPTION 'unavailable'; END IF;
  SELECT * INTO a FROM public.athletes WHERE id=_athlete AND age_group='minor' AND user_id IS NOT NULL FOR UPDATE;
  link:=public.match_stat_link(a.id,who);
  IF link IS NULL THEN RAISE EXCEPTION 'unavailable'; END IF;
  SELECT * INTO prev FROM public.match_stat_decisions WHERE operation_id=_op;
  IF FOUND THEN
    IF (prev.athlete_id,prev.child_id,prev.signer_id,prev.link_id,prev.version,prev.locale,prev.granted)
       IS DISTINCT FROM (a.id,a.user_id,who,link,_version,_locale,_grant) THEN RAISE EXCEPTION 'conflict'; END IF;
    RETURN prev.link_revision;
  END IF;
  -- Withdrawal remains possible while the processing gate is closed.
  IF _grant AND (public.match_stat_enabled() IS NOT TRUE OR public.has_approved_access() IS NOT TRUE
    OR public.legal_receipts_current(who) IS NOT TRUE OR public.athlete_band_ok(a.id) IS NOT TRUE OR a.active IS NOT TRUE)
    THEN RAISE EXCEPTION 'unavailable'; END IF;
  IF _version IS DISTINCT FROM (SELECT max(version) FROM public.match_stat_notices WHERE organization_id=a.organization_id)
    OR _expected IS DISTINCT FROM (SELECT coalesce(max(link_revision),0) FROM public.match_stat_decisions WHERE athlete_id=a.id
       AND child_id=a.user_id AND link_id=link AND signer_id=who) THEN RAISE EXCEPTION 'refresh required'; END IF;
  INSERT INTO public.match_stat_decisions(link_revision,operation_id,organization_id,team_id,athlete_id,child_id,link_id,signer_id,version,locale,granted)
    VALUES(_expected+1,_op,a.organization_id,a.team_id,a.id,a.user_id,link,who,_version,_locale,_grant) RETURNING link_revision INTO seq;
  RETURN seq;
END $$;

-- A closed gate, missing decision, obsolete notice or conflicting decision returns no window.
-- Conservative rehearsal rule: every currently linked guardian must give a fresh affirmative decision.
CREATE FUNCTION public.match_stat_window(_athlete uuid) RETURNS timestamptz
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes; since_at timestamptz;
BEGIN
  SELECT * INTO a FROM public.athletes WHERE id=_athlete AND active AND age_group='minor';
  IF public.match_stat_enabled() IS NOT TRUE OR a.user_id IS NULL OR public.athlete_band_ok(a.id) IS NOT TRUE
    OR NOT EXISTS(SELECT FROM public.account_access WHERE user_id=a.user_id AND state='approved')
    OR NOT EXISTS(SELECT FROM public.team_memberships WHERE team_id=a.team_id AND organization_id=a.organization_id
      AND user_id=a.user_id AND role='trainee')
    OR cardinality(public.family_access_blockers(a.user_id)) IS DISTINCT FROM 0
    OR cardinality(public.access_prerequisite_blockers(a.user_id,'trainee',a.team_id,a.id)) IS DISTINCT FROM 0 THEN RETURN NULL; END IF;
  SELECT CASE WHEN bool_and(coalesce(d.granted AND d.version=(SELECT max(version) FROM public.match_stat_notices
       WHERE organization_id=a.organization_id) AND public.match_stat_link(a.id,g.guardian_id)=g.id
       AND public.legal_receipts_current(g.guardian_id) AND cardinality(public.family_access_blockers(g.guardian_id))=0,false))
    THEN max(d.decided_at) END INTO since_at
  FROM public.guardian_links g LEFT JOIN LATERAL (
    SELECT q.* FROM public.match_stat_decisions q WHERE q.link_id=g.id AND q.signer_id=g.guardian_id
      AND q.child_id=a.user_id AND q.athlete_id=a.id AND q.team_id=a.team_id AND q.organization_id=a.organization_id
    ORDER BY q.n DESC LIMIT 1
  ) d ON true WHERE g.athlete_id=a.id AND g.revoked_at IS NULL;
  IF EXISTS(SELECT FROM public.match_stat_decisions WHERE athlete_id=a.id AND NOT granted AND decided_at>=since_at) THEN RETURN NULL; END IF;
  IF since_at IS NULL THEN RETURN NULL; END IF;
  -- Removing a link must never move the observation boundary backwards.
  RETURN (SELECT max(decided_at) FROM public.match_stat_decisions
    WHERE athlete_id=a.id AND team_id=a.team_id AND child_id=a.user_id AND granted);
END $$;

CREATE FUNCTION public.my_match_stat_counts(_athlete uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes; since_at timestamptz; who uuid:=auth.uid();
BEGIN
  SELECT * INTO a FROM public.athletes WHERE id=_athlete AND active AND age_group='minor';
  IF who IS NULL OR a.id IS NULL OR public.has_approved_access() IS NOT TRUE OR
     (who IS DISTINCT FROM a.user_id AND public.match_stat_link(a.id,who) IS NULL) THEN RAISE EXCEPTION 'unavailable'; END IF;
  since_at:=public.match_stat_window(a.id);
  IF since_at IS NULL THEN RAISE EXCEPTION 'unavailable'; END IF;
  -- Resolve corrections BEFORE filtering the player. Never return raw event rows or shared identifiers.
  RETURN (WITH latest AS (
    SELECT DISTINCT ON (o.match_id,o.observation) o.match_id,o.sample,
      min(o.recorded_at) OVER (PARTITION BY o.match_id,o.observation) AS first_at,m.started_at
    FROM public.match_observations o JOIN public.matches m ON m.id=o.match_id
    WHERE m.team_id=a.team_id AND m.organization_id=a.organization_id AND m.status='completed' AND m.started_at>=since_at
    ORDER BY o.match_id,o.observation,o.seq DESC
  ), grouped AS (
    SELECT dense_rank() OVER (ORDER BY started_at,match_id) AS game,
      sample->>'skill' AS skill,sample->>'result' AS result,sample->'area' AS area,count(*) AS attempts
    FROM latest WHERE first_at>=since_at AND sample->>'athleteId'=a.id::text
      AND sample->>'teamId'=a.team_id::text AND sample->>'matchId'=match_id::text
    GROUP BY started_at,match_id,sample->>'skill',sample->>'result',sample->'area'
  ) SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY game,skill,result,area),'[]'::jsonb) FROM grouped g);
END $$;
REVOKE ALL ON FUNCTION public.match_stat_immutable(),public.match_stat_enabled(),public.match_stat_link(uuid,uuid),
  public.match_stat_window(uuid),public.my_match_stat_notice(uuid,text),public.decide_match_stats(uuid,uuid,bigint,int,text,boolean),
  public.my_match_stat_counts(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.my_match_stat_notice(uuid,text),public.decide_match_stats(uuid,uuid,bigint,int,text,boolean),
  public.my_match_stat_counts(uuid) TO authenticated;
COMMIT;

-- ROLLBACK only in an empty rehearsal. Never discard signed history.
-- BEGIN;
-- LOCK TABLE public.match_stat_decisions, public.match_stat_notices IN ACCESS EXCLUSIVE MODE;
-- DO $$ BEGIN IF EXISTS(SELECT FROM public.match_stat_decisions) OR EXISTS(SELECT FROM public.match_stat_notices) THEN RAISE EXCEPTION 'preserve history'; END IF; END $$;
-- DROP TRIGGER stat_history_keep ON public.match_stat_decisions;
-- DROP TRIGGER stat_notice_keep ON public.match_stat_notices;
-- DROP FUNCTION public.my_match_stat_counts(uuid), public.decide_match_stats(uuid,uuid,bigint,int,text,boolean), public.my_match_stat_notice(uuid,text), public.match_stat_window(uuid), public.match_stat_link(uuid,uuid), public.match_stat_enabled(), public.match_stat_immutable();
-- DROP TABLE public.match_stat_decisions, public.match_stat_notices;
-- COMMIT;

-- DRAFT ONLY — requires 02B, 09, 12. Gate false. Replaces the obsolete 08A/07B proposal; do not install both.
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
    AND g.team_id=a.team_id AND g.organization_id=a.organization_id AND a.age_group='minor' AND a.active AND a.user_id IS NOT NULL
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
    OR public.legal_receipts_current(who) IS NOT TRUE OR public.athlete_band_ok(a.id) IS NOT TRUE OR a.active IS NOT TRUE
    OR cardinality(public.family_access_blockers(who)) IS DISTINCT FROM 0
    OR NOT EXISTS(SELECT FROM public.account_access WHERE user_id=a.user_id AND state='approved')
    OR cardinality(public.family_access_blockers(a.user_id)) IS DISTINCT FROM 0
    OR cardinality(public.access_prerequisite_blockers(a.user_id,'trainee',a.team_id,a.id)) IS DISTINCT FROM 0)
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
  RETURN greatest(since_at,
   (SELECT max(decided_at) FROM public.match_stat_decisions WHERE athlete_id=a.id AND team_id=a.team_id AND child_id=a.user_id AND granted),
   (SELECT max(signed_at) FROM public.consent_history WHERE athlete_id=a.id AND purpose IN ('participation','data') AND granted),
   (SELECT max(verified_at) FROM public.athlete_eligibility WHERE athlete_id=a.id),
   (SELECT max(recorded_at) FROM public.child_document_receipts WHERE athlete_id=a.id AND decision='accepted'));
END $$;


ALTER TABLE public.match_participants ADD COLUMN youth_subject uuid;
REVOKE SELECT ON public.match_participants FROM authenticated;
GRANT SELECT(id,match_id,team_id,organization_id,athlete_id,side,name,jersey_number,primary_position,secondary_position,added_by,created_at) ON public.match_participants TO authenticated;
-- All shared match data is withheld if any minor's authorization ceases.
-- A new consent never reopens an older match. Adults must also have an owner-verified age band.
CREATE FUNCTION public.match_data_ok(_match uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.matches m WHERE m.id=_match AND NOT EXISTS(
   SELECT 1 FROM public.match_participants p JOIN public.athletes a ON a.id=p.athlete_id
   WHERE p.match_id=m.id AND (
     (p.youth_subject IS NULL AND (a.age_group<>'adult' OR NOT public.athlete_band_ok(a.id)))
     OR (p.youth_subject IS NOT NULL AND (a.user_id IS DISTINCT FROM p.youth_subject OR public.match_stat_window(a.id) IS NULL OR m.created_at<public.match_stat_window(a.id)
     OR p.created_at<public.match_stat_window(a.id))))))
$$;
CREATE FUNCTION public.match_data_staff(_match uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.matches m WHERE m.id=_match AND public.can_manage_matches(m.team_id) AND public.match_data_ok(m.id))
$$;
CREATE FUNCTION public.match_eligible(_athlete uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete AND a.active AND
   ((a.age_group='adult' AND public.athlete_band_ok(a.id)) OR public.match_stat_window(a.id) IS NOT NULL))
$$;
-- Youth role and number reuse the existing athlete card; the base adult-only profile fields stay untouched.
CREATE FUNCTION public.match_roster(_team uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.can_manage_matches(_team) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'active',a.active,
 'jersey_number',CASE WHEN a.age_group='adult' THEN a.jersey_number ELSE c.jersey END,
 'primary_position',CASE WHEN a.age_group='adult' THEN a.primary_position ELSE CASE c.position WHEN 'setter' THEN 'S' WHEN 'outside' THEN 'OH' WHEN 'middle' THEN 'MB' WHEN 'opposite' THEN 'OPP' WHEN 'libero' THEN 'L' END END,
 'secondary_position',a.secondary_position,'youth',a.age_group<>'adult') ORDER BY a.name,a.id)
 FROM public.athletes a LEFT JOIN public.athlete_cards c ON c.athlete_id=a.id WHERE a.team_id=_team AND public.match_eligible(a.id)),'[]'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION public.validate_match_participant() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=NEW.athlete_id AND a.team_id=NEW.team_id AND public.match_eligible(a.id) AND (a.age_group='adult' OR EXISTS(SELECT 1 FROM public.matches m WHERE m.id=NEW.match_id AND m.created_at>=public.match_stat_window(a.id)))) THEN RAISE EXCEPTION 'Match participant is not eligible'; END IF;
 IF NEW.side<>0 AND EXISTS(SELECT 1 FROM public.matches m WHERE m.id=NEW.match_id AND m.kind='external') THEN RAISE EXCEPTION 'External opponents have no roster'; END IF;
 SELECT CASE WHEN a.age_group='minor' THEN a.user_id ELSE NULL END INTO NEW.youth_subject FROM public.athletes a WHERE a.id=NEW.athlete_id;
 RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.save_match(_id uuid,_team_id uuid,_operation_id uuid,_revision integer,_match jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.matches; old public.match_operations; payload jsonb; result jsonb; org uuid; knd text; home text; away text; sched timestamptz; people jsonb; n integer;
BEGIN
 IF _team_id IS NULL OR NOT public.can_manage_matches(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _id IS NULL OR _operation_id IS NULL OR _match IS NULL OR jsonb_typeof(_match)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_match) x WHERE x NOT IN ('kind','home_label','away_label','scheduled_at','participants')) THEN RAISE EXCEPTION 'Invalid match'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
 IF EXISTS(SELECT 1 FROM public.matches WHERE id=_id) AND NOT public.match_data_staff(_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 payload=jsonb_build_object('kind','match','id',_id,'team',_team_id,'revision',_revision,'match',_match);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 knd=_match->>'kind'; home=trim(coalesce(_match->>'home_label','')); away=trim(coalesce(_match->>'away_label','')); sched=(_match->>'scheduled_at')::timestamptz; people=coalesce(_match->'participants','[]'::jsonb);
 IF knd IS NULL OR knd NOT IN ('external','internal') OR char_length(home)>80 OR char_length(away)>80 OR (knd='external' AND away='') OR jsonb_typeof(people)<>'array' OR jsonb_array_length(people)>40 THEN RAISE EXCEPTION 'Invalid match'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE jsonb_typeof(x)<>'object' OR x->>'athlete_id' IS NULL OR x->>'side' IS NULL OR x->>'side' NOT IN ('0','1') OR (knd='external' AND x->>'side'<>'0'))
  OR (SELECT count(*)<>count(DISTINCT x->>'athlete_id') FROM jsonb_array_elements(people) x) THEN RAISE EXCEPTION 'Invalid match'; END IF;
 SELECT * INTO m FROM public.matches WHERE id=_id FOR UPDATE;
 IF m.id IS NULL THEN
  IF _revision IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Conflict'; END IF;
  SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
  INSERT INTO public.matches(id,organization_id,team_id,kind,home_label,away_label,scheduled_at,created_by) VALUES(_id,org,_team_id,knd,home,away,sched,auth.uid()) RETURNING * INTO m;
 ELSE
  IF m.team_id<>_team_id THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF m.revision IS DISTINCT FROM _revision OR m.status NOT IN ('draft','live') OR (m.status='live' AND m.kind<>knd) THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF m.status='live' AND EXISTS(SELECT 1 FROM public.match_participants p WHERE p.match_id=_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE (x->>'athlete_id')::uuid=p.athlete_id AND (x->>'side')::smallint=p.side)) THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF m.status='draft' THEN DELETE FROM public.match_participants p WHERE p.match_id=_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE (x->>'athlete_id')::uuid=p.athlete_id AND (x->>'side')::smallint=p.side); END IF;
  UPDATE public.matches SET kind=knd,home_label=home,away_label=away,scheduled_at=sched,revision=revision+1 WHERE id=_id RETURNING * INTO m;
 END IF;
 INSERT INTO public.match_participants(match_id,team_id,organization_id,athlete_id,side,name,jersey_number,primary_position,secondary_position,added_by)
  SELECT m.id,m.team_id,m.organization_id,a.id,(x->>'side')::smallint,a.name,CASE WHEN a.age_group='adult' THEN a.jersey_number ELSE c.jersey END,CASE WHEN a.age_group='adult' THEN a.primary_position ELSE CASE c.position WHEN 'setter' THEN 'S' WHEN 'outside' THEN 'OH' WHEN 'middle' THEN 'MB' WHEN 'opposite' THEN 'OPP' WHEN 'libero' THEN 'L' END END,a.secondary_position,auth.uid()
  FROM jsonb_array_elements(people) x JOIN public.athletes a ON a.id=(x->>'athlete_id')::uuid AND a.team_id=m.team_id LEFT JOIN public.athlete_cards c ON c.athlete_id=a.id
  WHERE NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.match_id=m.id AND p.athlete_id=a.id);
 SELECT count(*) INTO n FROM public.match_participants p WHERE p.match_id=m.id;
 IF NOT public.match_data_ok(m.id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.match_participants WHERE match_id=m.id AND jersey_number IS NOT NULL GROUP BY side,jersey_number HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate jersey'; END IF;
 IF n<>jsonb_array_length(people) THEN RAISE EXCEPTION 'Unknown athlete'; END IF;
 result=jsonb_build_object('id',m.id,'status',m.status,'revision',m.revision);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),m.id,m.team_id,payload,result);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.command_match(_match_id uuid,_operation_id uuid,_revision integer,_action text,_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.matches; old public.match_operations; payload jsonb; result jsonb; body jsonb=coalesce(_payload,'{}'::jsonb); setid uuid; n integer; first smallint; sd integer; picks jsonb; lbr uuid; why text; stamp timestamptz=clock_timestamp();
BEGIN
 SELECT * INTO m FROM public.matches WHERE id=_match_id;
 IF m.id IS NULL OR NOT public.match_data_staff(m.id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL OR jsonb_typeof(body)<>'object' THEN RAISE EXCEPTION 'Invalid command'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_match_id::text,0));
 payload=jsonb_build_object('kind','command','match',_match_id,'revision',_revision,'action',_action,'payload',body);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO m FROM public.matches WHERE id=_match_id FOR UPDATE;
 IF m.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF _action='start' THEN
  IF m.status<>'draft' THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF EXISTS(SELECT 1 FROM public.match_participants p JOIN public.athletes a ON a.id=p.athlete_id WHERE p.match_id=m.id AND NOT public.match_eligible(a.id)) THEN RAISE EXCEPTION 'Match participant is not eligible'; END IF;
  UPDATE public.match_participants p SET name=a.name,jersey_number=CASE WHEN a.age_group='adult' THEN a.jersey_number ELSE c.jersey END,primary_position=CASE WHEN a.age_group='adult' THEN a.primary_position ELSE CASE c.position WHEN 'setter' THEN 'S' WHEN 'outside' THEN 'OH' WHEN 'middle' THEN 'MB' WHEN 'opposite' THEN 'OPP' WHEN 'libero' THEN 'L' END END,secondary_position=a.secondary_position FROM public.athletes a LEFT JOIN public.athlete_cards c ON c.athlete_id=a.id WHERE p.match_id=m.id AND a.id=p.athlete_id;
  IF EXISTS(SELECT 1 FROM public.match_participants WHERE match_id=m.id AND jersey_number IS NOT NULL GROUP BY side,jersey_number HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate jersey'; END IF;
  UPDATE public.matches SET status='live',started_at=stamp,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='open_set' THEN
  SELECT count(*)+1 INTO n FROM public.match_sets x WHERE x.match_id=m.id;
  IF m.status<>'live' OR n>5 OR EXISTS(SELECT 1 FROM public.match_sets x WHERE x.match_id=m.id AND x.status='live') THEN RAISE EXCEPTION 'Conflict'; END IF;
  first=(body->>'first_serving_side')::smallint;
  IF first IS NULL OR first NOT IN (0,1) THEN RAISE EXCEPTION 'Invalid command'; END IF;
  INSERT INTO public.match_sets(match_id,team_id,number,first_serving_side,serving_side,started_at) VALUES(m.id,m.team_id,n,first,first,stamp) RETURNING id INTO setid;
  FOR sd IN 0..1 LOOP
   picks=body->'lineups'->sd::text->'slots'; lbr=(body->'lineups'->sd::text->>'libero')::uuid;
   IF picks IS NULL OR jsonb_typeof(picks)='null' THEN IF lbr IS NOT NULL THEN RAISE EXCEPTION 'Invalid command'; END IF; CONTINUE; END IF;
   IF jsonb_typeof(picks)<>'array' OR jsonb_array_length(picks)<>6 THEN RAISE EXCEPTION 'Invalid command'; END IF;
   INSERT INTO public.match_lineup_slots(set_id,match_id,team_id,side,slot,participant_id) SELECT setid,m.id,m.team_id,sd,t.o::smallint,(t.v#>>'{}')::uuid FROM jsonb_array_elements(picks) WITH ORDINALITY t(v,o);
   IF lbr IS NOT NULL THEN INSERT INTO public.match_lineup_slots(set_id,match_id,team_id,side,slot,participant_id) VALUES(setid,m.id,m.team_id,sd,0,lbr); END IF;
  END LOOP;
  PERFORM public.match_refresh_set(setid);
  UPDATE public.matches SET revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='finish_set' THEN
  UPDATE public.match_sets x SET status='completed',finished_at=stamp,revision=x.revision+1 WHERE x.match_id=m.id AND x.status='live' RETURNING x.id INTO setid;
  IF m.status<>'live' OR setid IS NULL THEN RAISE EXCEPTION 'Conflict'; END IF;
  UPDATE public.matches SET revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='complete' THEN
  IF m.status<>'live' OR EXISTS(SELECT 1 FROM public.match_sets x WHERE x.match_id=m.id AND x.status='live') THEN RAISE EXCEPTION 'Conflict'; END IF;
  UPDATE public.matches SET status='completed',finished_at=stamp,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='cancel' THEN
  why=trim(coalesce(body->>'reason',''));
  IF m.status NOT IN ('draft','live') THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF char_length(why) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required'; END IF;
  UPDATE public.match_sets x SET status='completed',finished_at=stamp,revision=x.revision+1 WHERE x.match_id=m.id AND x.status='live';
  UPDATE public.matches SET status='cancelled',finished_at=stamp,cancel_reason=why,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSE RAISE EXCEPTION 'Invalid command'; END IF;
 result=jsonb_build_object('id',m.id,'status',m.status,'revision',m.revision,'set_id',setid);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),m.id,m.team_id,payload,result);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.record_match_event(_set_id uuid,_operation_id uuid,_revision integer,_event jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.match_sets; m public.matches; old public.match_operations; payload jsonb; result jsonb; st jsonb; lb jsonb; k text; act text; win smallint; aside smallint; pin uuid; pout uuid; area text; zone smallint; srv uuid; eid uuid;
BEGIN
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id;
 IF s.id IS NULL OR NOT public.match_data_staff(s.match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL OR _event IS NULL OR jsonb_typeof(_event)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_event) x WHERE x NOT IN ('kind','winner_side','action','acting_side','participant_id','participant_out_id','contact_area','contact_zone')) THEN RAISE EXCEPTION 'Invalid event'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
 payload=jsonb_build_object('kind','event','set',_set_id,'revision',_revision,'event',_event);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=s.match_id;
 IF m.status<>'live' OR s.status<>'live' OR s.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 st=s.state; srv=(st->>'server')::uuid; k=_event->>'kind'; pin=(_event->>'participant_id')::uuid; pout=(_event->>'participant_out_id')::uuid;
 IF k='rally' THEN
  win=(_event->>'winner_side')::smallint; act=_event->>'action'; area=coalesce(_event->>'contact_area','unknown'); zone=(_event->>'contact_zone')::smallint;
  IF win IS NULL OR win NOT IN (0,1) OR act IS NULL OR pout IS NOT NULL THEN RAISE EXCEPTION 'Invalid event'; END IF;
  aside=CASE WHEN act IN ('attack_kill','block','ace','tip') THEN win WHEN act IN ('serve_error','other_error') THEN 1-win END;
  IF _event ? 'acting_side' AND (_event->>'acting_side')::smallint IS DISTINCT FROM aside THEN RAISE EXCEPTION 'Invalid event'; END IF;
  IF act IN ('ace','serve_error') AND pin IS NOT NULL AND srv IS NOT NULL AND pin<>srv THEN RAISE EXCEPTION 'Invalid event'; END IF;
 ELSIF k IN ('timeout','substitution','libero_in','libero_out') THEN
  aside=(_event->>'acting_side')::smallint;
  IF aside IS NULL OR aside NOT IN (0,1) OR _event ?| ARRAY['winner_side','action','contact_area','contact_zone'] THEN RAISE EXCEPTION 'Invalid event'; END IF;
  IF k='timeout' THEN
   IF pin IS NOT NULL OR pout IS NOT NULL THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF (st->'timeouts'->>aside::integer)::integer>=2 THEN RAISE EXCEPTION 'Conflict'; END IF;
  ELSE
   lb=st->'libero'->aside::integer;
   IF pin IS NULL OR pout IS NULL
    OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(st->'court'->aside::integer) c WHERE c->>'participant_id'=pout::text)
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(st->'court'->aside::integer) c WHERE c->>'participant_id'=pin::text) THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF k='substitution' AND (pin::text=lb->>'participant_id' OR pin::text=lb->>'replaced' OR pout::text=lb->>'participant_id') THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF k='libero_in' AND (lb->>'participant_id' IS DISTINCT FROM pin::text OR lb->>'replaced' IS NOT NULL) THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF k='libero_out' AND (lb->>'participant_id' IS DISTINCT FROM pout::text OR lb->>'replaced' IS DISTINCT FROM pin::text) THEN RAISE EXCEPTION 'Invalid event'; END IF;
  END IF;
 ELSE RAISE EXCEPTION 'Invalid event'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY[pin,pout]) x(id) WHERE x.id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=x.id AND p.match_id=s.match_id AND p.side=aside)) THEN RAISE EXCEPTION 'Invalid event'; END IF;
 INSERT INTO public.match_events(match_id,set_id,team_id,sequence,kind,acting_side,winner_side,action,participant_id,participant_out_id,contact_area,contact_zone,serving_side,home_rotation,away_rotation,server_participant_id,recorded_at,recorded_by,operation_id)
  VALUES(s.match_id,s.id,s.team_id,s.next_sequence,k,aside,win,act,pin,pout,area,zone,(st->>'serving_side')::smallint,(st->'rotations'->>0)::smallint,(st->'rotations'->>1)::smallint,srv,clock_timestamp(),auth.uid(),_operation_id) RETURNING id INTO eid;
 UPDATE public.match_sets SET next_sequence=next_sequence+1 WHERE id=s.id;
 st=public.match_refresh_set(s.id);
 result=jsonb_build_object('event_id',eid,'sequence',s.next_sequence,'revision',s.revision+1,'state',st);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),s.match_id,s.team_id,payload,result);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.undo_match_event(_set_id uuid,_operation_id uuid,_revision integer,_reason text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.match_sets; m public.matches; old public.match_operations; payload jsonb; result jsonb; st jsonb; ev public.match_events; nev public.match_events; why text=left(trim(coalesce(_reason,'')),500);
BEGIN
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id;
 IF s.id IS NULL OR NOT public.match_data_staff(s.match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL THEN RAISE EXCEPTION 'Invalid command'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
 payload=jsonb_build_object('kind','undo','set',_set_id,'revision',_revision,'reason',why);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=s.match_id;
 IF m.status<>'live' OR s.status<>'live' OR s.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 SELECT * INTO ev FROM public.match_events x WHERE x.set_id=_set_id AND x.voided_at IS NULL ORDER BY x.sequence DESC LIMIT 1;
 IF ev.id IS NULL THEN RAISE EXCEPTION 'Nothing to undo'; END IF;
 UPDATE public.match_events SET voided_at=clock_timestamp(),voided_by=auth.uid(),void_reason=why WHERE id=ev.id RETURNING * INTO nev;
 INSERT INTO public.match_event_history(event_id,match_id,team_id,change,before,after,reason,actor_id) VALUES(ev.id,ev.match_id,ev.team_id,'undo',to_jsonb(ev),to_jsonb(nev),why,auth.uid());
 st=public.match_refresh_set(s.id);
 result=jsonb_build_object('event_id',ev.id,'sequence',ev.sequence,'revision',s.revision+1,'state',st);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),s.match_id,s.team_id,payload,result);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.correct_match_event(_event_id uuid,_operation_id uuid,_revision integer,_patch jsonb,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ev public.match_events; nev public.match_events; m public.matches; old public.match_operations; payload jsonb; result jsonb; act text; aside smallint; pin uuid; area text; zone smallint; why text=trim(coalesce(_reason,''));
BEGIN
 SELECT * INTO ev FROM public.match_events WHERE id=_event_id;
 IF ev.id IS NULL OR NOT public.match_data_staff(ev.match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL OR _patch IS NULL OR jsonb_typeof(_patch)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_patch) x WHERE x NOT IN ('action','participant_id','contact_area','contact_zone')) THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(ev.match_id::text,0));
 payload=jsonb_build_object('kind','correction','event',_event_id,'revision',_revision,'patch',_patch,'reason',why);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO ev FROM public.match_events WHERE id=_event_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=ev.match_id;
 IF m.status NOT IN ('live','completed') OR ev.kind<>'rally' OR ev.voided_at IS NOT NULL OR ev.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF char_length(why) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required'; END IF;
 act=_patch->>'action'; pin=(_patch->>'participant_id')::uuid; area=coalesce(_patch->>'contact_area','unknown'); zone=(_patch->>'contact_zone')::smallint;
 IF act IS NULL THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 aside=CASE WHEN act IN ('attack_kill','block','ace','tip') THEN ev.winner_side WHEN act IN ('serve_error','other_error') THEN 1-ev.winner_side END;
 IF act IN ('ace','serve_error') AND pin IS NOT NULL AND ev.server_participant_id IS NOT NULL AND pin<>ev.server_participant_id THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 IF pin IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=pin AND p.match_id=ev.match_id AND p.side=aside) THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 UPDATE public.match_events SET action=act,acting_side=aside,participant_id=pin,contact_area=area,contact_zone=zone,revision=revision+1 WHERE id=ev.id RETURNING * INTO nev;
 INSERT INTO public.match_event_history(event_id,match_id,team_id,change,before,after,reason,actor_id) VALUES(ev.id,ev.match_id,ev.team_id,'correction',to_jsonb(ev),to_jsonb(nev),why,auth.uid());
 result=jsonb_build_object('event_id',ev.id,'revision',nev.revision);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),ev.match_id,ev.team_id,payload,result);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.match_statistics(_team_id uuid,_from timestamptz DEFAULT NULL,_to timestamptz DEFAULT NULL,_match_id uuid DEFAULT NULL,_set_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; BEGIN
 IF _team_id IS NULL OR NOT public.can_manage_matches(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 WITH scope AS (SELECT m.id,m.kind FROM public.matches m WHERE m.team_id=_team_id AND public.match_data_ok(m.id) AND m.status IN ('live','completed') AND (_match_id IS NULL OR m.id=_match_id) AND (_from IS NULL OR m.started_at>=_from) AND (_to IS NULL OR m.started_at<_to)),
 ev AS (SELECT sc.kind AS mk,e.set_id,e.winner_side AS win_side,e.acting_side AS act_side,e.action,e.participant_id,CASE e.contact_area WHEN 'zone' THEN e.contact_zone::text ELSE e.contact_area END AS z
  FROM public.match_events e JOIN scope sc ON sc.id=e.match_id WHERE e.kind='rally' AND e.voided_at IS NULL AND (_set_id IS NULL OR e.set_id=_set_id)),
 sides AS (SELECT ev.mk AS match_kind,v.sd AS side,
   count(*) FILTER (WHERE ev.win_side=v.sd) AS points,
   count(*) FILTER (WHERE ev.win_side=v.sd AND ev.action='point') AS unattributed_points,
   count(*) FILTER (WHERE ev.win_side=v.sd AND ev.action IN ('serve_error','other_error')) AS opponent_error_points,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='attack_kill') AS attack_kills,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='block') AS blocks,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='ace') AS aces,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='tip') AS tips,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='serve_error') AS serve_errors,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='other_error') AS other_errors,
   (SELECT coalesce(jsonb_object_agg(q.z,q.c),'{}'::jsonb) FROM (SELECT e2.z,count(*) AS c FROM ev e2 WHERE e2.mk=ev.mk AND e2.act_side=v.sd GROUP BY e2.z) q) AS zones
  FROM ev CROSS JOIN (VALUES (0),(1)) v(sd) GROUP BY ev.mk,v.sd),
 players AS (SELECT a.id AS athlete_id,a.name,a.jersey_number,
   count(*) FILTER (WHERE ev.action IN ('attack_kill','block','ace','tip')) AS points,
   count(*) FILTER (WHERE ev.action='attack_kill') AS attack_kills,
   count(*) FILTER (WHERE ev.action='block') AS blocks,
   count(*) FILTER (WHERE ev.action='ace') AS aces,
   count(*) FILTER (WHERE ev.action='tip') AS tips,
   count(*) FILTER (WHERE ev.action='serve_error') AS serve_errors,
   count(*) FILTER (WHERE ev.action='other_error') AS other_errors,
   (SELECT coalesce(jsonb_object_agg(q.z,q.c),'{}'::jsonb) FROM (SELECT e2.z,count(*) AS c FROM ev e2 JOIN public.match_participants p2 ON p2.id=e2.participant_id WHERE p2.athlete_id=a.id GROUP BY e2.z) q) AS zones
  FROM ev JOIN public.match_participants p ON p.id=ev.participant_id JOIN public.athletes a ON a.id=p.athlete_id GROUP BY a.id,a.name,a.jersey_number)
 SELECT jsonb_build_object('matches',(SELECT count(*) FROM scope),'sets',(SELECT count(DISTINCT ev.set_id) FROM ev),
  'sides',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.match_kind,x.side) FROM sides x),'[]'::jsonb),
  'players',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.points DESC,x.name,x.athlete_id) FROM players x),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.correct_match_with_observation(_event_id uuid,_operation_id uuid,_revision integer,_patch jsonb,_reason text,_detail jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.match_events; r jsonb; existing jsonb; expected text; b jsonb; rec jsonb;
BEGIN
 SELECT * INTO e FROM public.match_events WHERE id=_event_id;
 IF e.id IS NULL OR NOT public.match_data_staff(e.match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(e.match_id::text,0));
 IF _detail IS NULL OR jsonb_typeof(_detail)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_detail) k WHERE k NOT IN ('finish','target','block','receive')) THEN RAISE EXCEPTION 'Invalid observations'; END IF;
 expected=_detail->>'finish';
 IF expected IS NULL OR NOT (expected=_patch->>'action' OR (expected='blockOut' AND _patch->>'action'='attack_kill') OR (expected='attackError' AND _patch->>'action'='other_error')) THEN RAISE EXCEPTION 'Invalid finish'; END IF;
 IF _detail ? 'target' THEN
   IF expected NOT IN ('attack_kill','tip') OR (_detail->'target'<>'null'::jsonb AND (jsonb_typeof(_detail->'target')<>'number' OR _detail->>'target' !~ '^[1-6]$')) THEN RAISE EXCEPTION 'Invalid target'; END IF;
 END IF;
 b=_detail->'block'; rec=_detail->'receive';
 IF b IS NOT NULL THEN
   IF expected NOT IN ('attack_kill','tip','blockOut') OR jsonb_typeof(b)<>'object'
      OR EXISTS(SELECT 1 FROM jsonb_object_keys(b) k WHERE k NOT IN ('player','zone','result'))
      OR coalesce(b->>'zone','') NOT IN ('2','3','4') OR coalesce(b->>'result','') NOT IN ('touch','missed')
      OR (expected='blockOut' AND b->>'result'<>'touch')
      OR coalesce(public.observation_slot(_event_id,(b->>'player')::uuid),0) NOT IN (2,3,4)
      OR NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=(b->>'player')::uuid AND p.match_id=e.match_id AND p.side=1-e.winner_side AND p.primary_position IS DISTINCT FROM 'L') THEN RAISE EXCEPTION 'Invalid block'; END IF;
 END IF;
 IF rec IS NOT NULL THEN
   IF expected='serve_error' OR jsonb_typeof(rec)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(rec) k WHERE k NOT IN ('player','zone','result'))
     OR NOT(rec?'zone') OR (rec->'zone'<>'null'::jsonb AND (jsonb_typeof(rec->'zone')<>'number' OR rec->>'zone' !~ '^[1-6]$'))
     OR coalesce(rec->>'result','') NOT IN ('positive','playable','error')
     OR (expected='ace') IS DISTINCT FROM (rec->>'result'='error')
     OR public.observation_slot(_event_id,(rec->>'player')::uuid) IS NULL
     OR NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=(rec->>'player')::uuid AND p.match_id=e.match_id AND p.side=1-e.serving_side) THEN RAISE EXCEPTION 'Invalid reception'; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.match_operations WHERE operation_id=_operation_id)
 AND NOT EXISTS(SELECT 1 FROM public.match_observations WHERE event_id=_event_id AND revision=_revision+1) THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
 r=public.correct_match_event(_event_id,_operation_id,_revision,_patch,_reason);
 SELECT detail INTO existing FROM public.match_observations WHERE event_id=_event_id AND revision=(r->>'revision')::int;
 IF FOUND THEN
   IF existing IS DISTINCT FROM _detail THEN RAISE EXCEPTION 'Observation operation mismatch'; END IF;
 ELSE
   IF EXISTS(SELECT 1 FROM public.match_events WHERE id=_event_id AND (revision<>(r->>'revision')::int OR voided_at IS NOT NULL)) THEN RAISE EXCEPTION 'Conflict'; END IF;
   INSERT INTO public.match_observations(event_id,revision,detail,actor_id) VALUES(_event_id,(r->>'revision')::int,_detail,auth.uid());
 END IF;
 RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.record_other_match_sample(_id uuid,_set_id uuid,_player uuid,_skill text,_result text,_area text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.match_sets; p public.match_participants; old public.match_skill_samples;
BEGIN
 SELECT * INTO m FROM public.match_sets WHERE id=_set_id;
 IF m.id IS NULL OR NOT public.match_data_staff(m.match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(m.match_id::text,0));
 SELECT * INTO old FROM public.match_skill_samples WHERE id=_id;
 IF FOUND THEN
   IF old.actor_id<>auth.uid() OR old.set_id<>_set_id OR old.participant_id<>_player OR old.skill<>_skill OR old.result<>_result OR old.area<>_area OR old.voided_at IS NOT NULL THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
   RETURN true;
 END IF;
 SELECT * INTO m FROM public.match_sets WHERE id=_set_id;
 SELECT * INTO p FROM public.match_participants WHERE id=_player AND match_id=m.match_id;
 IF p.id IS NULL OR m.status<>'live' OR NOT EXISTS(SELECT 1 FROM public.matches WHERE id=m.match_id AND status='live') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.match_set_state(_set_id)->'court'->p.side) c WHERE c->>'participant_id'=_player::text) THEN RAISE EXCEPTION 'Invalid sample'; END IF;
 INSERT INTO public.match_skill_samples(id,match_id,set_id,participant_id,skill,result,area,actor_id) VALUES(_id,m.match_id,_set_id,_player,_skill,_result,_area,auth.uid());
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.read_match_observations(_match_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid;
BEGIN
 SELECT team_id INTO t FROM public.matches WHERE id=_match_id AND status<>'cancelled';
 IF t IS NULL OR NOT public.match_data_staff(_match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_object_agg(o.event_id::text,o.detail||jsonb_build_object('id',o.event_id,'revision',o.revision)) FROM public.match_observations o JOIN public.match_events e ON e.id=o.event_id AND e.revision=o.revision WHERE e.match_id=_match_id AND e.voided_at IS NULL),'{}'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION public.read_other_match_samples(_match_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid;
BEGIN
 SELECT team_id INTO t FROM public.matches WHERE id=_match_id AND status<>'cancelled';
 IF t IS NULL OR NOT public.match_data_staff(_match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'teamId',t,'matchId',s.match_id,'setId',s.set_id,'athleteId',p.athlete_id,'side',p.side,'skill',s.skill,'result',s.result,'area',CASE WHEN s.area~'^[1-6]$' THEN to_jsonb(s.area::int) ELSE to_jsonb(s.area) END) ORDER BY s.recorded_at,s.id)
 FROM public.match_skill_samples s JOIN public.match_participants p ON p.id=s.participant_id WHERE s.match_id=_match_id AND s.voided_at IS NULL),'[]'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION public.void_other_match_sample(_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.match_skill_samples; t uuid;
BEGIN
 SELECT * INTO s FROM public.match_skill_samples WHERE id=_id;
 SELECT team_id INTO t FROM public.matches WHERE id=s.match_id AND status IN ('live','completed');
 IF t IS NULL OR NOT public.match_data_staff(s.match_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
 UPDATE public.match_skill_samples SET voided_at=coalesce(voided_at,now()) WHERE id=_id;
 RETURN true;
END $$;
ALTER POLICY matches_coach_read ON public.matches USING (public.match_data_staff(id));
ALTER POLICY match_participants_coach_read ON public.match_participants USING (public.match_data_staff(match_id));
ALTER POLICY match_sets_coach_read ON public.match_sets USING (public.match_data_staff(match_id));
ALTER POLICY match_lineup_slots_coach_read ON public.match_lineup_slots USING (public.match_data_staff(match_id));
ALTER POLICY match_events_coach_read ON public.match_events USING (public.match_data_staff(match_id));
ALTER POLICY match_event_history_coach_read ON public.match_event_history USING (public.match_data_staff(match_id));
ALTER POLICY match_operations_own_read ON public.match_operations USING (actor_id=(SELECT auth.uid()) AND public.match_data_staff(match_id));

CREATE FUNCTION public.my_match_stat_counts(_athlete uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes; since_at timestamptz; who uuid:=auth.uid();
BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete AND active;
 IF who IS NULL OR a.id IS NULL OR public.has_approved_access() IS NOT TRUE OR
   NOT (public.can_manage_matches(a.team_id) OR who=a.user_id OR public.match_stat_link(a.id,who) IS NOT NULL)
   THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF a.age_group='adult' AND public.athlete_band_ok(a.id) THEN since_at='-infinity'; ELSE since_at=public.match_stat_window(a.id); END IF;
 IF since_at IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN (WITH scope AS (
 SELECT m.id,m.started_at,p.id AS player FROM public.matches m JOIN public.match_participants p ON p.match_id=m.id
 WHERE m.team_id=a.team_id AND p.athlete_id=a.id AND m.status='completed' AND m.started_at>=since_at AND public.match_data_ok(m.id)
 ), events AS (
 SELECT e.*,o.detail,sc.player FROM public.match_events e JOIN scope sc ON sc.id=e.match_id
 LEFT JOIN public.match_observations o ON o.event_id=e.id AND o.revision=e.revision
 WHERE e.voided_at IS NULL AND e.kind='rally'
 ), raw AS (
 SELECT e.match_id,CASE WHEN e.action IN ('attack_kill','tip') OR (e.action='other_error' AND e.detail->>'finish'='attackError') THEN 'attack' WHEN e.action IN ('ace','serve_error') THEN 'serve' WHEN e.action='block' THEN 'block' END skill,
 CASE WHEN e.action IN ('attack_kill','tip') THEN 'kill' WHEN e.action IN ('serve_error','other_error') THEN 'error' WHEN e.action='ace' THEN 'ace' WHEN e.action='block' THEN 'stuff' END result,
 CASE WHEN e.action IN ('ace','serve_error') THEN to_jsonb('service'::text) ELSE coalesce(to_jsonb(e.contact_zone),to_jsonb('unknown'::text)) END area
 FROM events e WHERE e.participant_id=e.player
 UNION ALL SELECT e.match_id,'block',e.detail->'block'->>'result',e.detail->'block'->'zone' FROM events e
 WHERE e.detail->'block'->>'player'=e.player::text AND e.action IN ('attack_kill','tip')
 UNION ALL SELECT e.match_id,'receive',e.detail->'receive'->>'result',coalesce(nullif(e.detail->'receive'->'zone','null'::jsonb),to_jsonb('unknown'::text)) FROM events e
 WHERE e.detail->'receive'->>'player'=e.player::text
 UNION ALL SELECT s.match_id,s.skill,s.result,CASE WHEN s.area~'^[1-6]$' THEN to_jsonb(s.area::int) ELSE to_jsonb(s.area) END
 FROM public.match_skill_samples s JOIN scope sc ON sc.id=s.match_id AND sc.player=s.participant_id WHERE s.voided_at IS NULL
 ), grouped AS (
 SELECT dense_rank() OVER(ORDER BY sc.started_at,sc.id) game,r.skill,r.result,r.area,count(*) attempts
 FROM raw r JOIN scope sc ON sc.id=r.match_id WHERE r.skill IS NOT NULL AND r.result IS NOT NULL
 GROUP BY sc.started_at,sc.id,r.skill,r.result,r.area
 ) SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY game,skill,result,area),'[]'::jsonb) FROM grouped g);
END $$;

CREATE FUNCTION public.my_match_stat_landings(_athlete uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.athletes; since_at timestamptz;
BEGIN
 -- Reuse the exact same actor/consent decision; the result is not returned or cached.
 PERFORM public.my_match_stat_counts(_athlete);
 SELECT * INTO a FROM public.athletes WHERE id=_athlete;
 since_at=CASE WHEN a.age_group='adult' THEN '-infinity'::timestamptz ELSE public.match_stat_window(a.id) END;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.area),'[]'::jsonb) FROM (
 SELECT (o.detail->>'target')::int area,count(*) attempts
 FROM public.match_observations o JOIN public.match_events e ON e.id=o.event_id AND e.revision=o.revision
 JOIN public.matches m ON m.id=e.match_id JOIN public.match_participants p ON p.id=e.participant_id AND p.match_id=m.id
 WHERE p.athlete_id=a.id AND m.team_id=a.team_id AND m.status='completed' AND m.started_at>=since_at AND public.match_data_ok(m.id)
 AND e.voided_at IS NULL AND e.action IN ('attack_kill','tip') AND o.detail->>'finish' IN ('attack_kill','tip') AND o.detail->>'target'~'^[1-6]$'
 GROUP BY (o.detail->>'target')::int) q);
END $$;
REVOKE ALL ON FUNCTION public.match_stat_immutable(),public.match_stat_enabled(),public.match_stat_link(uuid,uuid),public.match_stat_window(uuid),public.match_eligible(uuid),public.match_data_ok(uuid),public.match_data_staff(uuid),public.match_roster(uuid),public.my_match_stat_notice(uuid,text),public.decide_match_stats(uuid,uuid,bigint,int,text,boolean),public.my_match_stat_counts(uuid),public.my_match_stat_landings(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.match_data_staff(uuid),public.match_roster(uuid),public.my_match_stat_notice(uuid,text),public.decide_match_stats(uuid,uuid,bigint,int,text,boolean),public.my_match_stat_counts(uuid),public.my_match_stat_landings(uuid) TO authenticated;
COMMIT;
-- Rollback only on empty rehearsal
-- BEGIN;
-- -- Never destroy real consent or youth match history. Restore requires separately approved data handling.
-- DO $$ BEGIN IF EXISTS(SELECT FROM public.match_stat_decisions) OR EXISTS(SELECT FROM public.match_stat_notices) OR EXISTS(SELECT 1 FROM public.match_participants p JOIN public.athletes a ON a.id=p.athlete_id WHERE p.youth_subject IS NOT NULL OR a.age_group<>'adult') THEN RAISE EXCEPTION 'Preserve match history; restore or approved migration required'; END IF; END $$;
-- ALTER POLICY matches_coach_read ON public.matches USING (public.can_manage_matches(team_id));
-- ALTER POLICY match_participants_coach_read ON public.match_participants USING (public.can_manage_matches(team_id));
-- ALTER POLICY match_sets_coach_read ON public.match_sets USING (public.can_manage_matches(team_id));
-- ALTER POLICY match_lineup_slots_coach_read ON public.match_lineup_slots USING (public.can_manage_matches(team_id));
-- ALTER POLICY match_events_coach_read ON public.match_events USING (public.can_manage_matches(team_id));
-- ALTER POLICY match_event_history_coach_read ON public.match_event_history USING (public.can_manage_matches(team_id));
-- ALTER POLICY match_operations_own_read ON public.match_operations USING (actor_id=(SELECT auth.uid()) AND public.can_manage_matches(team_id));
-- CREATE OR REPLACE FUNCTION public.validate_match_participant() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
--  IF NOT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=NEW.athlete_id AND a.team_id=NEW.team_id AND a.age_group='adult' AND a.active) THEN RAISE EXCEPTION 'Match data is limited to active adult athletes'; END IF;
--  IF NEW.side<>0 AND EXISTS(SELECT 1 FROM public.matches m WHERE m.id=NEW.match_id AND m.kind='external') THEN RAISE EXCEPTION 'External opponents have no roster'; END IF;
--  RETURN NEW; END $$;
-- CREATE OR REPLACE FUNCTION public.save_match(_id uuid,_team_id uuid,_operation_id uuid,_revision integer,_match jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE m public.matches; old public.match_operations; payload jsonb; result jsonb; org uuid; knd text; home text; away text; sched timestamptz; people jsonb; n integer;
-- BEGIN
--  IF _team_id IS NULL OR NOT public.can_manage_matches(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  IF _id IS NULL OR _operation_id IS NULL OR _match IS NULL OR jsonb_typeof(_match)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_match) x WHERE x NOT IN ('kind','home_label','away_label','scheduled_at','participants')) THEN RAISE EXCEPTION 'Invalid match'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
--  payload=jsonb_build_object('kind','match','id',_id,'team',_team_id,'revision',_revision,'match',_match);
--  SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
--  IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
--  knd=_match->>'kind'; home=trim(coalesce(_match->>'home_label','')); away=trim(coalesce(_match->>'away_label','')); sched=(_match->>'scheduled_at')::timestamptz; people=coalesce(_match->'participants','[]'::jsonb);
--  IF knd IS NULL OR knd NOT IN ('external','internal') OR char_length(home)>80 OR char_length(away)>80 OR (knd='external' AND away='') OR jsonb_typeof(people)<>'array' OR jsonb_array_length(people)>40 THEN RAISE EXCEPTION 'Invalid match'; END IF;
--  IF EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE jsonb_typeof(x)<>'object' OR x->>'athlete_id' IS NULL OR x->>'side' IS NULL OR x->>'side' NOT IN ('0','1') OR (knd='external' AND x->>'side'<>'0'))
--   OR (SELECT count(*)<>count(DISTINCT x->>'athlete_id') FROM jsonb_array_elements(people) x) THEN RAISE EXCEPTION 'Invalid match'; END IF;
--  SELECT * INTO m FROM public.matches WHERE id=_id FOR UPDATE;
--  IF m.id IS NULL THEN
--   IF _revision IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Conflict'; END IF;
--   SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
--   INSERT INTO public.matches(id,organization_id,team_id,kind,home_label,away_label,scheduled_at,created_by) VALUES(_id,org,_team_id,knd,home,away,sched,auth.uid()) RETURNING * INTO m;
--  ELSE
--   IF m.team_id<>_team_id THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--   IF m.revision IS DISTINCT FROM _revision OR m.status NOT IN ('draft','live') OR (m.status='live' AND m.kind<>knd) THEN RAISE EXCEPTION 'Conflict'; END IF;
--   IF m.status='live' AND EXISTS(SELECT 1 FROM public.match_participants p WHERE p.match_id=_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE (x->>'athlete_id')::uuid=p.athlete_id AND (x->>'side')::smallint=p.side)) THEN RAISE EXCEPTION 'Conflict'; END IF;
--   IF m.status='draft' THEN DELETE FROM public.match_participants p WHERE p.match_id=_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE (x->>'athlete_id')::uuid=p.athlete_id AND (x->>'side')::smallint=p.side); END IF;
--   UPDATE public.matches SET kind=knd,home_label=home,away_label=away,scheduled_at=sched,revision=revision+1 WHERE id=_id RETURNING * INTO m;
--  END IF;
--  INSERT INTO public.match_participants(match_id,team_id,organization_id,athlete_id,side,name,jersey_number,primary_position,secondary_position,added_by)
--   SELECT m.id,m.team_id,m.organization_id,a.id,(x->>'side')::smallint,a.name,a.jersey_number,a.primary_position,a.secondary_position,auth.uid()
--   FROM jsonb_array_elements(people) x JOIN public.athletes a ON a.id=(x->>'athlete_id')::uuid AND a.team_id=m.team_id
--   WHERE NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.match_id=m.id AND p.athlete_id=a.id);
--  SELECT count(*) INTO n FROM public.match_participants p WHERE p.match_id=m.id;
--  IF n<>jsonb_array_length(people) THEN RAISE EXCEPTION 'Unknown athlete'; END IF;
--  result=jsonb_build_object('id',m.id,'status',m.status,'revision',m.revision);
--  INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),m.id,m.team_id,payload,result);
--  RETURN result;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.command_match(_match_id uuid,_operation_id uuid,_revision integer,_action text,_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE m public.matches; old public.match_operations; payload jsonb; result jsonb; body jsonb=coalesce(_payload,'{}'::jsonb); setid uuid; n integer; first smallint; sd integer; picks jsonb; lbr uuid; why text; stamp timestamptz=clock_timestamp();
-- BEGIN
--  SELECT * INTO m FROM public.matches WHERE id=_match_id;
--  IF m.id IS NULL OR NOT public.can_manage_matches(m.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  IF _operation_id IS NULL OR jsonb_typeof(body)<>'object' THEN RAISE EXCEPTION 'Invalid command'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(_match_id::text,0));
--  payload=jsonb_build_object('kind','command','match',_match_id,'revision',_revision,'action',_action,'payload',body);
--  SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
--  IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
--  SELECT * INTO m FROM public.matches WHERE id=_match_id FOR UPDATE;
--  IF m.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
--  IF _action='start' THEN
--   IF m.status<>'draft' THEN RAISE EXCEPTION 'Conflict'; END IF;
--   IF EXISTS(SELECT 1 FROM public.match_participants p JOIN public.athletes a ON a.id=p.athlete_id WHERE p.match_id=m.id AND (a.age_group<>'adult' OR NOT a.active)) THEN RAISE EXCEPTION 'Match data is limited to active adult athletes'; END IF;
--   UPDATE public.match_participants p SET name=a.name,jersey_number=a.jersey_number,primary_position=a.primary_position,secondary_position=a.secondary_position FROM public.athletes a WHERE p.match_id=m.id AND a.id=p.athlete_id;
--   UPDATE public.matches SET status='live',started_at=stamp,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
--  ELSIF _action='open_set' THEN
--   SELECT count(*)+1 INTO n FROM public.match_sets x WHERE x.match_id=m.id;
--   IF m.status<>'live' OR n>5 OR EXISTS(SELECT 1 FROM public.match_sets x WHERE x.match_id=m.id AND x.status='live') THEN RAISE EXCEPTION 'Conflict'; END IF;
--   first=(body->>'first_serving_side')::smallint;
--   IF first IS NULL OR first NOT IN (0,1) THEN RAISE EXCEPTION 'Invalid command'; END IF;
--   INSERT INTO public.match_sets(match_id,team_id,number,first_serving_side,serving_side,started_at) VALUES(m.id,m.team_id,n,first,first,stamp) RETURNING id INTO setid;
--   FOR sd IN 0..1 LOOP
--    picks=body->'lineups'->sd::text->'slots'; lbr=(body->'lineups'->sd::text->>'libero')::uuid;
--    IF picks IS NULL OR jsonb_typeof(picks)='null' THEN IF lbr IS NOT NULL THEN RAISE EXCEPTION 'Invalid command'; END IF; CONTINUE; END IF;
--    IF jsonb_typeof(picks)<>'array' OR jsonb_array_length(picks)<>6 THEN RAISE EXCEPTION 'Invalid command'; END IF;
--    INSERT INTO public.match_lineup_slots(set_id,match_id,team_id,side,slot,participant_id) SELECT setid,m.id,m.team_id,sd,t.o::smallint,(t.v#>>'{}')::uuid FROM jsonb_array_elements(picks) WITH ORDINALITY t(v,o);
--    IF lbr IS NOT NULL THEN INSERT INTO public.match_lineup_slots(set_id,match_id,team_id,side,slot,participant_id) VALUES(setid,m.id,m.team_id,sd,0,lbr); END IF;
--   END LOOP;
--   PERFORM public.match_refresh_set(setid);
--   UPDATE public.matches SET revision=revision+1 WHERE id=m.id RETURNING * INTO m;
--  ELSIF _action='finish_set' THEN
--   UPDATE public.match_sets x SET status='completed',finished_at=stamp,revision=x.revision+1 WHERE x.match_id=m.id AND x.status='live' RETURNING x.id INTO setid;
--   IF m.status<>'live' OR setid IS NULL THEN RAISE EXCEPTION 'Conflict'; END IF;
--   UPDATE public.matches SET revision=revision+1 WHERE id=m.id RETURNING * INTO m;
--  ELSIF _action='complete' THEN
--   IF m.status<>'live' OR EXISTS(SELECT 1 FROM public.match_sets x WHERE x.match_id=m.id AND x.status='live') THEN RAISE EXCEPTION 'Conflict'; END IF;
--   UPDATE public.matches SET status='completed',finished_at=stamp,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
--  ELSIF _action='cancel' THEN
--   why=trim(coalesce(body->>'reason',''));
--   IF m.status NOT IN ('draft','live') THEN RAISE EXCEPTION 'Conflict'; END IF;
--   IF char_length(why) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required'; END IF;
--   UPDATE public.match_sets x SET status='completed',finished_at=stamp,revision=x.revision+1 WHERE x.match_id=m.id AND x.status='live';
--   UPDATE public.matches SET status='cancelled',finished_at=stamp,cancel_reason=why,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
--  ELSE RAISE EXCEPTION 'Invalid command'; END IF;
--  result=jsonb_build_object('id',m.id,'status',m.status,'revision',m.revision,'set_id',setid);
--  INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),m.id,m.team_id,payload,result);
--  RETURN result;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.record_match_event(_set_id uuid,_operation_id uuid,_revision integer,_event jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE s public.match_sets; m public.matches; old public.match_operations; payload jsonb; result jsonb; st jsonb; lb jsonb; k text; act text; win smallint; aside smallint; pin uuid; pout uuid; area text; zone smallint; srv uuid; eid uuid;
-- BEGIN
--  SELECT * INTO s FROM public.match_sets WHERE id=_set_id;
--  IF s.id IS NULL OR NOT public.can_manage_matches(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  IF _operation_id IS NULL OR _event IS NULL OR jsonb_typeof(_event)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_event) x WHERE x NOT IN ('kind','winner_side','action','acting_side','participant_id','participant_out_id','contact_area','contact_zone')) THEN RAISE EXCEPTION 'Invalid event'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
--  payload=jsonb_build_object('kind','event','set',_set_id,'revision',_revision,'event',_event);
--  SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
--  IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
--  SELECT * INTO s FROM public.match_sets WHERE id=_set_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=s.match_id;
--  IF m.status<>'live' OR s.status<>'live' OR s.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
--  st=s.state; srv=(st->>'server')::uuid; k=_event->>'kind'; pin=(_event->>'participant_id')::uuid; pout=(_event->>'participant_out_id')::uuid;
--  IF k='rally' THEN
--   win=(_event->>'winner_side')::smallint; act=_event->>'action'; area=coalesce(_event->>'contact_area','unknown'); zone=(_event->>'contact_zone')::smallint;
--   IF win IS NULL OR win NOT IN (0,1) OR act IS NULL OR pout IS NOT NULL THEN RAISE EXCEPTION 'Invalid event'; END IF;
--   aside=CASE WHEN act IN ('attack_kill','block','ace','tip') THEN win WHEN act IN ('serve_error','other_error') THEN 1-win END;
--   IF _event ? 'acting_side' AND (_event->>'acting_side')::smallint IS DISTINCT FROM aside THEN RAISE EXCEPTION 'Invalid event'; END IF;
--   IF act IN ('ace','serve_error') AND pin IS NOT NULL AND srv IS NOT NULL AND pin<>srv THEN RAISE EXCEPTION 'Invalid event'; END IF;
--  ELSIF k IN ('timeout','substitution','libero_in','libero_out') THEN
--   aside=(_event->>'acting_side')::smallint;
--   IF aside IS NULL OR aside NOT IN (0,1) OR _event ?| ARRAY['winner_side','action','contact_area','contact_zone'] THEN RAISE EXCEPTION 'Invalid event'; END IF;
--   IF k='timeout' THEN
--    IF pin IS NOT NULL OR pout IS NOT NULL THEN RAISE EXCEPTION 'Invalid event'; END IF;
--    IF (st->'timeouts'->>aside::integer)::integer>=2 THEN RAISE EXCEPTION 'Conflict'; END IF;
--   ELSE
--    lb=st->'libero'->aside::integer;
--    IF pin IS NULL OR pout IS NULL
--     OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(st->'court'->aside::integer) c WHERE c->>'participant_id'=pout::text)
--     OR EXISTS(SELECT 1 FROM jsonb_array_elements(st->'court'->aside::integer) c WHERE c->>'participant_id'=pin::text) THEN RAISE EXCEPTION 'Invalid event'; END IF;
--    IF k='substitution' AND (pin::text=lb->>'participant_id' OR pin::text=lb->>'replaced' OR pout::text=lb->>'participant_id') THEN RAISE EXCEPTION 'Invalid event'; END IF;
--    IF k='libero_in' AND (lb->>'participant_id' IS DISTINCT FROM pin::text OR lb->>'replaced' IS NOT NULL) THEN RAISE EXCEPTION 'Invalid event'; END IF;
--    IF k='libero_out' AND (lb->>'participant_id' IS DISTINCT FROM pout::text OR lb->>'replaced' IS DISTINCT FROM pin::text) THEN RAISE EXCEPTION 'Invalid event'; END IF;
--   END IF;
--  ELSE RAISE EXCEPTION 'Invalid event'; END IF;
--  IF EXISTS(SELECT 1 FROM unnest(ARRAY[pin,pout]) x(id) WHERE x.id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=x.id AND p.match_id=s.match_id AND p.side=aside)) THEN RAISE EXCEPTION 'Invalid event'; END IF;
--  INSERT INTO public.match_events(match_id,set_id,team_id,sequence,kind,acting_side,winner_side,action,participant_id,participant_out_id,contact_area,contact_zone,serving_side,home_rotation,away_rotation,server_participant_id,recorded_at,recorded_by,operation_id)
--   VALUES(s.match_id,s.id,s.team_id,s.next_sequence,k,aside,win,act,pin,pout,area,zone,(st->>'serving_side')::smallint,(st->'rotations'->>0)::smallint,(st->'rotations'->>1)::smallint,srv,clock_timestamp(),auth.uid(),_operation_id) RETURNING id INTO eid;
--  UPDATE public.match_sets SET next_sequence=next_sequence+1 WHERE id=s.id;
--  st=public.match_refresh_set(s.id);
--  result=jsonb_build_object('event_id',eid,'sequence',s.next_sequence,'revision',s.revision+1,'state',st);
--  INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),s.match_id,s.team_id,payload,result);
--  RETURN result;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.undo_match_event(_set_id uuid,_operation_id uuid,_revision integer,_reason text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE s public.match_sets; m public.matches; old public.match_operations; payload jsonb; result jsonb; st jsonb; ev public.match_events; nev public.match_events; why text=left(trim(coalesce(_reason,'')),500);
-- BEGIN
--  SELECT * INTO s FROM public.match_sets WHERE id=_set_id;
--  IF s.id IS NULL OR NOT public.can_manage_matches(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  IF _operation_id IS NULL THEN RAISE EXCEPTION 'Invalid command'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
--  payload=jsonb_build_object('kind','undo','set',_set_id,'revision',_revision,'reason',why);
--  SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
--  IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
--  SELECT * INTO s FROM public.match_sets WHERE id=_set_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=s.match_id;
--  IF m.status<>'live' OR s.status<>'live' OR s.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
--  SELECT * INTO ev FROM public.match_events x WHERE x.set_id=_set_id AND x.voided_at IS NULL ORDER BY x.sequence DESC LIMIT 1;
--  IF ev.id IS NULL THEN RAISE EXCEPTION 'Nothing to undo'; END IF;
--  UPDATE public.match_events SET voided_at=clock_timestamp(),voided_by=auth.uid(),void_reason=why WHERE id=ev.id RETURNING * INTO nev;
--  INSERT INTO public.match_event_history(event_id,match_id,team_id,change,before,after,reason,actor_id) VALUES(ev.id,ev.match_id,ev.team_id,'undo',to_jsonb(ev),to_jsonb(nev),why,auth.uid());
--  st=public.match_refresh_set(s.id);
--  result=jsonb_build_object('event_id',ev.id,'sequence',ev.sequence,'revision',s.revision+1,'state',st);
--  INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),s.match_id,s.team_id,payload,result);
--  RETURN result;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.correct_match_event(_event_id uuid,_operation_id uuid,_revision integer,_patch jsonb,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE ev public.match_events; nev public.match_events; m public.matches; old public.match_operations; payload jsonb; result jsonb; act text; aside smallint; pin uuid; area text; zone smallint; why text=trim(coalesce(_reason,''));
-- BEGIN
--  SELECT * INTO ev FROM public.match_events WHERE id=_event_id;
--  IF ev.id IS NULL OR NOT public.can_manage_matches(ev.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  IF _operation_id IS NULL OR _patch IS NULL OR jsonb_typeof(_patch)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_patch) x WHERE x NOT IN ('action','participant_id','contact_area','contact_zone')) THEN RAISE EXCEPTION 'Invalid correction'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(ev.match_id::text,0));
--  payload=jsonb_build_object('kind','correction','event',_event_id,'revision',_revision,'patch',_patch,'reason',why);
--  SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
--  IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
--  SELECT * INTO ev FROM public.match_events WHERE id=_event_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=ev.match_id;
--  IF m.status NOT IN ('live','completed') OR ev.kind<>'rally' OR ev.voided_at IS NOT NULL OR ev.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
--  IF char_length(why) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required'; END IF;
--  act=_patch->>'action'; pin=(_patch->>'participant_id')::uuid; area=coalesce(_patch->>'contact_area','unknown'); zone=(_patch->>'contact_zone')::smallint;
--  IF act IS NULL THEN RAISE EXCEPTION 'Invalid correction'; END IF;
--  aside=CASE WHEN act IN ('attack_kill','block','ace','tip') THEN ev.winner_side WHEN act IN ('serve_error','other_error') THEN 1-ev.winner_side END;
--  IF act IN ('ace','serve_error') AND pin IS NOT NULL AND ev.server_participant_id IS NOT NULL AND pin<>ev.server_participant_id THEN RAISE EXCEPTION 'Invalid correction'; END IF;
--  IF pin IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=pin AND p.match_id=ev.match_id AND p.side=aside) THEN RAISE EXCEPTION 'Invalid correction'; END IF;
--  UPDATE public.match_events SET action=act,acting_side=aside,participant_id=pin,contact_area=area,contact_zone=zone,revision=revision+1 WHERE id=ev.id RETURNING * INTO nev;
--  INSERT INTO public.match_event_history(event_id,match_id,team_id,change,before,after,reason,actor_id) VALUES(ev.id,ev.match_id,ev.team_id,'correction',to_jsonb(ev),to_jsonb(nev),why,auth.uid());
--  result=jsonb_build_object('event_id',ev.id,'revision',nev.revision);
--  INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),ev.match_id,ev.team_id,payload,result);
--  RETURN result;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.match_statistics(_team_id uuid,_from timestamptz DEFAULT NULL,_to timestamptz DEFAULT NULL,_match_id uuid DEFAULT NULL,_set_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
-- DECLARE result jsonb; BEGIN
--  IF _team_id IS NULL OR NOT public.can_manage_matches(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  WITH scope AS (SELECT m.id,m.kind FROM public.matches m WHERE m.team_id=_team_id AND m.status IN ('live','completed') AND (_match_id IS NULL OR m.id=_match_id) AND (_from IS NULL OR m.started_at>=_from) AND (_to IS NULL OR m.started_at<_to)),
--  ev AS (SELECT sc.kind AS mk,e.set_id,e.winner_side AS win_side,e.acting_side AS act_side,e.action,e.participant_id,CASE e.contact_area WHEN 'zone' THEN e.contact_zone::text ELSE e.contact_area END AS z
--   FROM public.match_events e JOIN scope sc ON sc.id=e.match_id WHERE e.kind='rally' AND e.voided_at IS NULL AND (_set_id IS NULL OR e.set_id=_set_id)),
--  sides AS (SELECT ev.mk AS match_kind,v.sd AS side,
--    count(*) FILTER (WHERE ev.win_side=v.sd) AS points,
--    count(*) FILTER (WHERE ev.win_side=v.sd AND ev.action='point') AS unattributed_points,
--    count(*) FILTER (WHERE ev.win_side=v.sd AND ev.action IN ('serve_error','other_error')) AS opponent_error_points,
--    count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='attack_kill') AS attack_kills,
--    count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='block') AS blocks,
--    count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='ace') AS aces,
--    count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='tip') AS tips,
--    count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='serve_error') AS serve_errors,
--    count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='other_error') AS other_errors,
--    (SELECT coalesce(jsonb_object_agg(q.z,q.c),'{}'::jsonb) FROM (SELECT e2.z,count(*) AS c FROM ev e2 WHERE e2.mk=ev.mk AND e2.act_side=v.sd GROUP BY e2.z) q) AS zones
--   FROM ev CROSS JOIN (VALUES (0),(1)) v(sd) GROUP BY ev.mk,v.sd),
--  players AS (SELECT a.id AS athlete_id,a.name,a.jersey_number,
--    count(*) FILTER (WHERE ev.action IN ('attack_kill','block','ace','tip')) AS points,
--    count(*) FILTER (WHERE ev.action='attack_kill') AS attack_kills,
--    count(*) FILTER (WHERE ev.action='block') AS blocks,
--    count(*) FILTER (WHERE ev.action='ace') AS aces,
--    count(*) FILTER (WHERE ev.action='tip') AS tips,
--    count(*) FILTER (WHERE ev.action='serve_error') AS serve_errors,
--    count(*) FILTER (WHERE ev.action='other_error') AS other_errors,
--    (SELECT coalesce(jsonb_object_agg(q.z,q.c),'{}'::jsonb) FROM (SELECT e2.z,count(*) AS c FROM ev e2 JOIN public.match_participants p2 ON p2.id=e2.participant_id WHERE p2.athlete_id=a.id GROUP BY e2.z) q) AS zones
--   FROM ev JOIN public.match_participants p ON p.id=ev.participant_id JOIN public.athletes a ON a.id=p.athlete_id GROUP BY a.id,a.name,a.jersey_number)
--  SELECT jsonb_build_object('matches',(SELECT count(*) FROM scope),'sets',(SELECT count(DISTINCT ev.set_id) FROM ev),
--   'sides',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.match_kind,x.side) FROM sides x),'[]'::jsonb),
--   'players',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.points DESC,x.name,x.athlete_id) FROM players x),'[]'::jsonb)) INTO result;
--  RETURN result;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.correct_match_with_observation(_event_id uuid,_operation_id uuid,_revision integer,_patch jsonb,_reason text,_detail jsonb) RETURNS jsonb
-- LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE e public.match_events; r jsonb; existing jsonb; expected text; b jsonb; rec jsonb;
-- BEGIN
--  SELECT * INTO e FROM public.match_events WHERE id=_event_id;
--  IF e.id IS NULL OR NOT public.can_manage_matches(e.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(e.match_id::text,0));
--  IF _detail IS NULL OR jsonb_typeof(_detail)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_detail) k WHERE k NOT IN ('finish','target','block','receive')) THEN RAISE EXCEPTION 'Invalid observations'; END IF;
--  expected=_detail->>'finish';
--  IF expected IS NULL OR NOT (expected=_patch->>'action' OR (expected='blockOut' AND _patch->>'action'='attack_kill') OR (expected='attackError' AND _patch->>'action'='other_error')) THEN RAISE EXCEPTION 'Invalid finish'; END IF;
--  IF _detail ? 'target' THEN
--    IF expected NOT IN ('attack_kill','tip') OR (_detail->'target'<>'null'::jsonb AND (jsonb_typeof(_detail->'target')<>'number' OR _detail->>'target' !~ '^[1-6]$')) THEN RAISE EXCEPTION 'Invalid target'; END IF;
--  END IF;
--  b=_detail->'block'; rec=_detail->'receive';
--  IF b IS NOT NULL THEN
--    IF expected NOT IN ('attack_kill','tip','blockOut') OR jsonb_typeof(b)<>'object'
--       OR EXISTS(SELECT 1 FROM jsonb_object_keys(b) k WHERE k NOT IN ('player','zone','result'))
--       OR coalesce(b->>'zone','') NOT IN ('2','3','4') OR coalesce(b->>'result','') NOT IN ('touch','missed')
--       OR (expected='blockOut' AND b->>'result'<>'touch')
--       OR coalesce(public.observation_slot(_event_id,(b->>'player')::uuid),0) NOT IN (2,3,4)
--       OR NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=(b->>'player')::uuid AND p.match_id=e.match_id AND p.side=1-e.winner_side AND p.primary_position IS DISTINCT FROM 'L') THEN RAISE EXCEPTION 'Invalid block'; END IF;
--  END IF;
--  IF rec IS NOT NULL THEN
--    IF expected='serve_error' OR jsonb_typeof(rec)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(rec) k WHERE k NOT IN ('player','zone','result'))
--      OR NOT(rec?'zone') OR (rec->'zone'<>'null'::jsonb AND (jsonb_typeof(rec->'zone')<>'number' OR rec->>'zone' !~ '^[1-6]$'))
--      OR coalesce(rec->>'result','') NOT IN ('positive','playable','error')
--      OR (expected='ace') IS DISTINCT FROM (rec->>'result'='error')
--      OR public.observation_slot(_event_id,(rec->>'player')::uuid) IS NULL
--      OR NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=(rec->>'player')::uuid AND p.match_id=e.match_id AND p.side=1-e.serving_side) THEN RAISE EXCEPTION 'Invalid reception'; END IF;
--  END IF;
--  IF EXISTS(SELECT 1 FROM public.match_operations WHERE operation_id=_operation_id)
--  AND NOT EXISTS(SELECT 1 FROM public.match_observations WHERE event_id=_event_id AND revision=_revision+1) THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
--  r=public.correct_match_event(_event_id,_operation_id,_revision,_patch,_reason);
--  SELECT detail INTO existing FROM public.match_observations WHERE event_id=_event_id AND revision=(r->>'revision')::int;
--  IF FOUND THEN
--    IF existing IS DISTINCT FROM _detail THEN RAISE EXCEPTION 'Observation operation mismatch'; END IF;
--  ELSE
--    IF EXISTS(SELECT 1 FROM public.match_events WHERE id=_event_id AND (revision<>(r->>'revision')::int OR voided_at IS NOT NULL)) THEN RAISE EXCEPTION 'Conflict'; END IF;
--    INSERT INTO public.match_observations(event_id,revision,detail,actor_id) VALUES(_event_id,(r->>'revision')::int,_detail,auth.uid());
--  END IF;
--  RETURN r;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.record_other_match_sample(_id uuid,_set_id uuid,_player uuid,_skill text,_result text,_area text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE m public.match_sets; p public.match_participants; old public.match_skill_samples;
-- BEGIN
--  SELECT * INTO m FROM public.match_sets WHERE id=_set_id;
--  IF m.id IS NULL OR NOT public.can_manage_matches(m.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(m.match_id::text,0));
--  SELECT * INTO old FROM public.match_skill_samples WHERE id=_id;
--  IF FOUND THEN
--    IF old.actor_id<>auth.uid() OR old.set_id<>_set_id OR old.participant_id<>_player OR old.skill<>_skill OR old.result<>_result OR old.area<>_area OR old.voided_at IS NOT NULL THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
--    RETURN true;
--  END IF;
--  SELECT * INTO m FROM public.match_sets WHERE id=_set_id;
--  SELECT * INTO p FROM public.match_participants WHERE id=_player AND match_id=m.match_id;
--  IF p.id IS NULL OR m.status<>'live' OR NOT EXISTS(SELECT 1 FROM public.matches WHERE id=m.match_id AND status='live') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.match_set_state(_set_id)->'court'->p.side) c WHERE c->>'participant_id'=_player::text) THEN RAISE EXCEPTION 'Invalid sample'; END IF;
--  INSERT INTO public.match_skill_samples(id,match_id,set_id,participant_id,skill,result,area,actor_id) VALUES(_id,m.match_id,_set_id,_player,_skill,_result,_area,auth.uid());
--  RETURN true;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.read_match_observations(_match_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
-- DECLARE t uuid;
-- BEGIN
--  SELECT team_id INTO t FROM public.matches WHERE id=_match_id AND status<>'cancelled';
--  IF t IS NULL OR NOT public.can_manage_matches(t) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  RETURN coalesce((SELECT jsonb_object_agg(o.event_id::text,o.detail||jsonb_build_object('id',o.event_id,'revision',o.revision)) FROM public.match_observations o JOIN public.match_events e ON e.id=o.event_id AND e.revision=o.revision WHERE e.match_id=_match_id AND e.voided_at IS NULL),'{}'::jsonb);
-- END $$;
-- CREATE OR REPLACE FUNCTION public.read_other_match_samples(_match_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
-- DECLARE t uuid;
-- BEGIN
--  SELECT team_id INTO t FROM public.matches WHERE id=_match_id AND status<>'cancelled';
--  IF t IS NULL OR NOT public.can_manage_matches(t) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'teamId',t,'matchId',s.match_id,'setId',s.set_id,'athleteId',p.athlete_id,'side',p.side,'skill',s.skill,'result',s.result,'area',CASE WHEN s.area~'^[1-6]$' THEN to_jsonb(s.area::int) ELSE to_jsonb(s.area) END) ORDER BY s.recorded_at,s.id)
--  FROM public.match_skill_samples s JOIN public.match_participants p ON p.id=s.participant_id WHERE s.match_id=_match_id AND s.voided_at IS NULL),'[]'::jsonb);
-- END $$;
-- CREATE OR REPLACE FUNCTION public.void_other_match_sample(_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE s public.match_skill_samples; t uuid;
-- BEGIN
--  SELECT * INTO s FROM public.match_skill_samples WHERE id=_id;
--  SELECT team_id INTO t FROM public.matches WHERE id=s.match_id AND status IN ('live','completed');
--  IF t IS NULL OR NOT public.can_manage_matches(t) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--  PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
--  UPDATE public.match_skill_samples SET voided_at=coalesce(voided_at,now()) WHERE id=_id;
--  RETURN true;
-- END $$;
-- DROP FUNCTION public.my_match_stat_landings(uuid),public.my_match_stat_counts(uuid),public.match_roster(uuid),public.match_data_staff(uuid),public.match_data_ok(uuid),public.match_eligible(uuid),public.match_stat_window(uuid),public.decide_match_stats(uuid,uuid,bigint,int,text,boolean),public.my_match_stat_notice(uuid,text),public.match_stat_link(uuid,uuid),public.match_stat_enabled();
-- ALTER TABLE public.match_participants DROP COLUMN youth_subject;
-- GRANT SELECT ON public.match_participants TO authenticated;
-- DROP TABLE public.match_stat_decisions,public.match_stat_notices;
-- DROP FUNCTION public.match_stat_immutable();
-- COMMIT;

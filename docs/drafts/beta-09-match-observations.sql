-- DRAFT: after 02B and personal entry. Adult-only match scope is unchanged.
BEGIN;
CREATE TABLE public.match_observations (
 event_id uuid NOT NULL REFERENCES public.match_events(id) ON DELETE CASCADE,
 revision integer NOT NULL CHECK(revision>1),
 detail jsonb NOT NULL,
 actor_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(event_id,revision)
);
ALTER TABLE public.match_observations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.match_observations FROM PUBLIC,anon,authenticated;
-- Reconstruct a participant's roster slot as of the selected rally, including replacements.
CREATE FUNCTION public.observation_slot(_event uuid,_player uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH RECURSIVE e AS (SELECT * FROM public.match_events WHERE id=_event),
 walk(side,slot,player,seq) AS (
  SELECT l.side,l.slot,l.participant_id,0 FROM public.match_lineup_slots l JOIN e ON l.set_id=e.set_id WHERE l.slot>0
  UNION ALL
  SELECT w.side,w.slot,x.participant_id,x.sequence FROM walk w CROSS JOIN e
  JOIN LATERAL (SELECT p.participant_id,p.sequence FROM public.match_events p WHERE p.set_id=e.set_id AND p.sequence>w.seq AND p.sequence<e.sequence AND p.voided_at IS NULL AND p.kind IN ('substitution','libero_in','libero_out') AND p.participant_out_id=w.player AND p.acting_side=w.side ORDER BY p.sequence LIMIT 1) x ON true
 )
 SELECT ((w.slot-1-(CASE WHEN w.side=0 THEN e.home_rotation ELSE e.away_rotation END-1))%6+6)%6+1 FROM walk w CROSS JOIN e
 WHERE w.player=_player AND NOT EXISTS(SELECT 1 FROM walk a WHERE a.side=w.side AND a.slot=w.slot AND a.seq>w.seq) LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.observation_slot(uuid,uuid) FROM PUBLIC,anon,authenticated;
-- Same operation id and payload retry is safe, including the observation. A changed payload rolls back.
CREATE FUNCTION public.correct_match_with_observation(_event_id uuid,_operation_id uuid,_revision integer,_patch jsonb,_reason text,_detail jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.match_events; r jsonb; existing jsonb; expected text; b jsonb; rec jsonb;
BEGIN
 SELECT * INTO e FROM public.match_events WHERE id=_event_id;
 IF e.id IS NULL OR NOT public.can_manage_matches(e.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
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
CREATE FUNCTION public.read_match_observations(_match_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid;
BEGIN
 SELECT team_id INTO t FROM public.matches WHERE id=_match_id AND status<>'cancelled';
 IF t IS NULL OR NOT public.can_manage_matches(t) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_object_agg(o.event_id::text,o.detail||jsonb_build_object('id',o.event_id,'revision',o.revision)) FROM public.match_observations o JOIN public.match_events e ON e.id=o.event_id AND e.revision=o.revision WHERE e.match_id=_match_id AND e.voided_at IS NULL),'{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.correct_match_with_observation(uuid,uuid,integer,jsonb,text,jsonb),public.read_match_observations(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.correct_match_with_observation(uuid,uuid,integer,jsonb,text,jsonb),public.read_match_observations(uuid) TO authenticated;
-- Other observed contacts. No inferred attempts and no second recording of a point.
CREATE TABLE public.match_skill_samples(
 id uuid PRIMARY KEY,
 match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
 set_id uuid NOT NULL REFERENCES public.match_sets(id) ON DELETE CASCADE,
 participant_id uuid NOT NULL REFERENCES public.match_participants(id) ON DELETE CASCADE,
 skill text NOT NULL,
 result text NOT NULL,
 area text NOT NULL,
 actor_id uuid NOT NULL,
 voided_at timestamptz,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((skill='attack' AND result='defended') OR (skill='serve' AND result='inPlay') OR
 (skill='receive' AND result IN ('positive','playable')) OR (skill='dig' AND result IN ('saved','missed')) OR
 (skill='block' AND result IN ('touch','missed'))),
 CHECK ((skill='serve' AND area='service') OR (skill<>'serve' AND area IN ('1','2','3','4','5','6','unknown')))
);
ALTER TABLE public.match_skill_samples ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.match_skill_samples FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.record_other_match_sample(_id uuid,_set_id uuid,_player uuid,_skill text,_result text,_area text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.match_sets; p public.match_participants; old public.match_skill_samples;
BEGIN
 SELECT * INTO m FROM public.match_sets WHERE id=_set_id;
 IF m.id IS NULL OR NOT public.can_manage_matches(m.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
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
CREATE FUNCTION public.void_other_match_sample(_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.match_skill_samples; t uuid;
BEGIN
 SELECT * INTO s FROM public.match_skill_samples WHERE id=_id;
 SELECT team_id INTO t FROM public.matches WHERE id=s.match_id AND status IN ('live','completed');
 IF t IS NULL OR NOT public.can_manage_matches(t) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
 UPDATE public.match_skill_samples SET voided_at=coalesce(voided_at,now()) WHERE id=_id;
 RETURN true;
END $$;
CREATE FUNCTION public.read_other_match_samples(_match_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid;
BEGIN
 SELECT team_id INTO t FROM public.matches WHERE id=_match_id AND status<>'cancelled';
 IF t IS NULL OR NOT public.can_manage_matches(t) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'teamId',t,'matchId',s.match_id,'setId',s.set_id,'athleteId',p.athlete_id,'side',p.side,'skill',s.skill,'result',s.result,'area',CASE WHEN s.area~'^[1-6]$' THEN to_jsonb(s.area::int) ELSE to_jsonb(s.area) END) ORDER BY s.recorded_at,s.id)
 FROM public.match_skill_samples s JOIN public.match_participants p ON p.id=s.participant_id WHERE s.match_id=_match_id AND s.voided_at IS NULL),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.record_other_match_sample(uuid,uuid,uuid,text,text,text),public.void_other_match_sample(uuid),public.read_other_match_samples(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_other_match_sample(uuid,uuid,uuid,text,text,text),public.void_other_match_sample(uuid),public.read_other_match_samples(uuid) TO authenticated;
COMMIT;
-- Rollback only with backup; removes observations.
-- BEGIN;
-- DROP FUNCTION public.correct_match_with_observation(uuid,uuid,integer,jsonb,text,jsonb),public.read_match_observations(uuid);
-- DROP FUNCTION public.observation_slot(uuid,uuid);
-- DROP FUNCTION public.record_other_match_sample(uuid,uuid,uuid,text,text,text),public.void_other_match_sample(uuid),public.read_other_match_samples(uuid);
-- DROP TABLE public.match_skill_samples;
-- DROP TABLE public.match_observations;
-- COMMIT;

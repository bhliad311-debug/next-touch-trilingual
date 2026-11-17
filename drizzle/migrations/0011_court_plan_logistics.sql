ALTER TABLE public.court_plans ADD COLUMN logistics jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(logistics)='object' AND octet_length(logistics::text)<2000);
CREATE OR REPLACE FUNCTION public.save_court_plan(_id uuid,_team_id uuid,_revision integer,_operation_id uuid,_plan jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.court_plans; org uuid; b jsonb; seen integer; payload jsonb; old public.court_operations; lg jsonb=coalesce(_plan->'logistics','{}'::jsonb);
BEGIN
 IF NOT public.is_team_staff(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 payload=jsonb_build_object('kind','save','id',_id,'team',_team_id,'revision',_revision,'plan',_plan);
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
 SELECT * INTO old FROM public.court_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN _id; END IF;
 SELECT * INTO p FROM public.court_plans WHERE id=_id FOR UPDATE;
 IF FOUND AND (p.team_id<>_team_id OR p.revision<>_revision OR EXISTS(SELECT 1 FROM public.court_runs WHERE plan_id=_id)) THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF p.id IS NULL AND _revision<>0 THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF jsonb_typeof(_plan->'blocks') IS DISTINCT FROM 'array' OR jsonb_typeof(lg)<>'object' THEN RAISE EXCEPTION 'Invalid blocks'; END IF;
 IF lg<>'{}'::jsonb AND (coalesce((lg->>'balls')::integer,-1) NOT BETWEEN 0 AND 100 OR coalesce((lg->>'courts')::integer,-1) NOT BETWEEN 0 AND 6 OR coalesce((lg->>'staff')::integer,-1) NOT BETWEEN 0 AND 10 OR jsonb_typeof(lg->'openArea')<>'boolean') THEN RAISE EXCEPTION 'Invalid logistics'; END IF;
 IF char_length(trim(_plan->>'title')) NOT BETWEEN 1 AND 120 OR (_plan->>'minutes')::integer NOT BETWEEN 1 AND 240 OR (_plan->>'participants')::integer NOT BETWEEN 1 AND 100 OR char_length(_plan->>'equipment')>2000 OR jsonb_array_length(_plan->'blocks') NOT BETWEEN 1 AND 40 THEN RAISE EXCEPTION 'Invalid plan'; END IF;
 FOR b IN SELECT value FROM jsonb_array_elements(_plan->'blocks') LOOP
  IF b->>'id' IS NULL OR b->>'name' IS NULL OR b->>'kind' IS NULL OR b->>'minutes' IS NULL THEN RAISE EXCEPTION 'Missing block fields'; END IF;
  PERFORM (b->>'id')::uuid;
  IF char_length(trim(b->>'name')) NOT BETWEEN 1 AND 120 OR b->>'kind' NOT IN ('exercise','transition','water','closing') OR (b->>'minutes')::integer NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'Invalid block'; END IF;
  IF b->>'kind'='exercise' AND (coalesce(char_length(trim(b->>'instructions')),0)=0 OR coalesce(char_length(trim(b->>'setup')),0)=0 OR coalesce(char_length(trim(b->>'cue')),0)=0 OR coalesce(char_length(trim(b->>'easier')),0)=0 OR coalesce(char_length(trim(b->>'harder')),0)=0) THEN RAISE EXCEPTION 'Exercise details required'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each_text(b) v WHERE char_length(v.value)>4000) THEN RAISE EXCEPTION 'Block too long'; END IF;
 END LOOP;
 SELECT count(DISTINCT value->>'id') INTO seen FROM jsonb_array_elements(_plan->'blocks');
 IF seen<>jsonb_array_length(_plan->'blocks') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(_plan->'blocks') WHERE value->>'kind'='transition') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(_plan->'blocks') WHERE value->>'kind'='water') THEN RAISE EXCEPTION 'Transition and water required'; END IF;
 SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
 INSERT INTO public.court_plans(id,team_id,organization_id,title,starts_at,minutes,participants,equipment,blocks,logistics,created_by) VALUES(_id,_team_id,org,trim(_plan->>'title'),(_plan->>'startsAt')::timestamptz,(_plan->>'minutes')::integer,(_plan->>'participants')::integer,coalesce(_plan->>'equipment',''),_plan->'blocks',lg,auth.uid()) ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,starts_at=EXCLUDED.starts_at,minutes=EXCLUDED.minutes,participants=EXCLUDED.participants,equipment=EXCLUDED.equipment,blocks=EXCLUDED.blocks,logistics=EXCLUDED.logistics,revision=court_plans.revision+1,updated_at=now();
 INSERT INTO public.court_operations(operation_id,actor_id,plan_id,payload) VALUES(_operation_id,auth.uid(),_id,payload); RETURN _id;
END $$;
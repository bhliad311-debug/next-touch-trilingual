CREATE TABLE public.court_plans (
 id uuid PRIMARY KEY, team_id uuid NOT NULL, organization_id uuid NOT NULL,
 title text NOT NULL, starts_at timestamptz NOT NULL, minutes integer NOT NULL CHECK(minutes BETWEEN 1 AND 240), participants integer NOT NULL CHECK(participants BETWEEN 1 AND 100), equipment text NOT NULL DEFAULT '', blocks jsonb NOT NULL, review_state text NOT NULL DEFAULT 'draft' CHECK(review_state='draft'), revision integer NOT NULL DEFAULT 1, created_by uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(team_id,organization_id) REFERENCES public.teams(id,organization_id)
);
GRANT SELECT ON public.court_plans TO authenticated;
GRANT ALL ON public.court_plans TO service_role;
ALTER TABLE public.court_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY court_plans_staff_read ON public.court_plans FOR SELECT TO authenticated USING(public.is_team_staff(team_id));
CREATE TABLE public.court_runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), plan_id uuid NOT NULL UNIQUE REFERENCES public.court_plans(id), team_id uuid NOT NULL, organization_id uuid NOT NULL, snapshot jsonb NOT NULL, state text NOT NULL CHECK(state IN ('running','paused','completed')), current_index integer NOT NULL DEFAULT 0, results jsonb NOT NULL DEFAULT '{}', running_since timestamptz, started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz, notes text NOT NULL DEFAULT '', next_focus text NOT NULL DEFAULT '', revision integer NOT NULL DEFAULT 1, FOREIGN KEY(team_id,organization_id) REFERENCES public.teams(id,organization_id)
);
GRANT SELECT ON public.court_runs TO authenticated;
GRANT ALL ON public.court_runs TO service_role;
ALTER TABLE public.court_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY court_runs_staff_read ON public.court_runs FOR SELECT TO authenticated USING(public.is_team_staff(team_id));
CREATE TABLE public.court_operations (operation_id uuid PRIMARY KEY, actor_id uuid NOT NULL, plan_id uuid NOT NULL REFERENCES public.court_plans(id), payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.court_operations TO authenticated;
GRANT ALL ON public.court_operations TO service_role;
ALTER TABLE public.court_operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY court_operations_own_read ON public.court_operations FOR SELECT TO authenticated USING(actor_id=auth.uid() AND EXISTS(SELECT 1 FROM public.court_plans p WHERE p.id=plan_id AND public.is_team_staff(p.team_id)));
CREATE FUNCTION public.save_court_plan(_id uuid,_team_id uuid,_revision integer,_operation_id uuid,_plan jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.court_plans; org uuid; b jsonb; seen integer; payload jsonb; old public.court_operations;
BEGIN
 IF NOT public.is_team_staff(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 payload=jsonb_build_object('kind','save','id',_id,'team',_team_id,'revision',_revision,'plan',_plan);
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
 SELECT * INTO old FROM public.court_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN _id; END IF;
 SELECT * INTO p FROM public.court_plans WHERE id=_id FOR UPDATE;
 IF FOUND AND (p.team_id<>_team_id OR p.revision<>_revision OR EXISTS(SELECT 1 FROM public.court_runs WHERE plan_id=_id)) THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF p.id IS NULL AND _revision<>0 THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF jsonb_typeof(_plan->'blocks') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid blocks'; END IF;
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
 INSERT INTO public.court_plans(id,team_id,organization_id,title,starts_at,minutes,participants,equipment,blocks,created_by) VALUES(_id,_team_id,org,trim(_plan->>'title'),(_plan->>'startsAt')::timestamptz,(_plan->>'minutes')::integer,(_plan->>'participants')::integer,coalesce(_plan->>'equipment',''),_plan->'blocks',auth.uid()) ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,starts_at=EXCLUDED.starts_at,minutes=EXCLUDED.minutes,participants=EXCLUDED.participants,equipment=EXCLUDED.equipment,blocks=EXCLUDED.blocks,revision=court_plans.revision+1,updated_at=now();
 INSERT INTO public.court_operations(operation_id,actor_id,plan_id,payload) VALUES(_operation_id,auth.uid(),_id,payload); RETURN _id;
END $$;
CREATE FUNCTION public.command_court_run(_plan_id uuid,_operation_id uuid,_revision integer,_action text,_note text DEFAULT '',_focus text DEFAULT '') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.court_plans; r public.court_runs; old public.court_operations; payload jsonb; bid text; result jsonb; seconds numeric; stamp timestamptz=clock_timestamp();
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_plan_id::text,0));
 SELECT * INTO p FROM public.court_plans WHERE id=_plan_id;
 IF p.id IS NULL OR NOT public.is_team_staff(p.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _action NOT IN ('start','pause','resume','next','previous','skip','finish') OR char_length(_note)>4000 OR char_length(_focus)>1000 THEN RAISE EXCEPTION 'Invalid command'; END IF;
 payload=jsonb_build_object('kind','run','plan',_plan_id,'revision',_revision,'action',_action,'note',_note,'focus',_focus);
 SELECT * INTO old FROM public.court_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; SELECT id INTO r.id FROM public.court_runs WHERE plan_id=_plan_id; RETURN r.id; END IF;
 SELECT * INTO r FROM public.court_runs WHERE plan_id=_plan_id FOR UPDATE;
 IF _action='start' THEN
  IF r.id IS NOT NULL THEN RAISE EXCEPTION 'Conflict'; END IF;
  INSERT INTO public.court_runs(plan_id,team_id,organization_id,snapshot,state,running_since) VALUES(p.id,p.team_id,p.organization_id,to_jsonb(p),'running',stamp) RETURNING id INTO r.id;
 ELSE
  IF r.id IS NULL OR r.revision<>_revision OR r.state='completed' THEN RAISE EXCEPTION 'Conflict'; END IF;
  bid=r.snapshot->'blocks'->r.current_index->>'id';
  result=coalesce(r.results->bid,jsonb_build_object('seconds',0,'status','pending','note',''));
  seconds=coalesce((result->>'seconds')::numeric,0)+CASE WHEN r.state='running' THEN greatest(0,extract(epoch FROM stamp-r.running_since)) ELSE 0 END;
  result=jsonb_set(result,'{seconds}',to_jsonb(seconds));
  IF _action='pause' AND r.state<>'running' OR _action='resume' AND r.state<>'paused' THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF _action IN ('next','skip') THEN result=jsonb_set(result,'{status}',to_jsonb(CASE WHEN _action='skip' THEN 'skipped' ELSE 'completed' END)); result=jsonb_set(result,'{note}',to_jsonb(_note)); END IF;
  r.results=jsonb_set(r.results,ARRAY[bid],result);
  IF _action IN ('next','skip') THEN
   IF r.current_index<jsonb_array_length(r.snapshot->'blocks')-1 THEN r.current_index=r.current_index+1; ELSE r.state='paused'; END IF;
  ELSIF _action='previous' THEN r.current_index=greatest(0,r.current_index-1); r.state='paused';
  ELSIF _action='pause' THEN r.state='paused';
  ELSIF _action='resume' THEN r.state='running';
  ELSIF _action='finish' THEN r.state='completed'; r.finished_at=stamp; r.notes=_note; r.next_focus=_focus;
  END IF;
  UPDATE public.court_runs SET state=r.state,current_index=r.current_index,results=r.results,running_since=CASE WHEN r.state='running' THEN stamp ELSE NULL END,finished_at=r.finished_at,notes=r.notes,next_focus=r.next_focus,revision=revision+1 WHERE id=r.id;
 END IF;
 INSERT INTO public.court_operations(operation_id,actor_id,plan_id,payload) VALUES(_operation_id,auth.uid(),_plan_id,payload); RETURN r.id;
END $$;
REVOKE ALL ON FUNCTION public.save_court_plan(uuid,uuid,integer,uuid,jsonb),public.command_court_run(uuid,uuid,integer,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_court_plan(uuid,uuid,integer,uuid,jsonb),public.command_court_run(uuid,uuid,integer,text,text,text) TO authenticated,service_role;
COMMENT ON TABLE public.court_plans IS 'Staff-only manually entered draft court plans. No real youth assignment or professional approval. Frozen after execution starts.';
COMMENT ON TABLE public.court_runs IS 'Snapshot plus server timestamp timer; paused intervals excluded, explicit advancement only, finish never marks unperformed blocks completed.';
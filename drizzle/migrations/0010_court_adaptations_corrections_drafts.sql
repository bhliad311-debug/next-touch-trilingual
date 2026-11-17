CREATE TABLE public.court_run_corrections(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 run_id uuid NOT NULL REFERENCES public.court_runs(id) ON DELETE CASCADE,
 team_id uuid NOT NULL REFERENCES public.teams(id),
 actor_id uuid NOT NULL,
 from_revision integer NOT NULL,
 before jsonb NOT NULL,
 after jsonb NOT NULL,
 reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.court_plan_drafts(
 user_id uuid NOT NULL,
 plan_id uuid NOT NULL,
 payload jsonb NOT NULL CHECK (octet_length(payload::text)<200000),
 base_revision integer NOT NULL DEFAULT 0,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,plan_id));
GRANT SELECT ON public.court_run_corrections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.court_plan_drafts TO authenticated;
GRANT ALL ON public.court_run_corrections, public.court_plan_drafts TO service_role;
ALTER TABLE public.court_run_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.court_plan_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "team staff read court corrections" ON public.court_run_corrections FOR SELECT TO authenticated USING (public.is_team_staff(team_id));
CREATE POLICY "own drafts read" ON public.court_plan_drafts FOR SELECT TO authenticated USING (user_id=auth.uid() AND public.has_approved_access());
CREATE POLICY "own drafts add" ON public.court_plan_drafts FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND public.is_catalog_author());
CREATE POLICY "own drafts change" ON public.court_plan_drafts FOR UPDATE TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid() AND public.is_catalog_author());
CREATE POLICY "own drafts remove" ON public.court_plan_drafts FOR DELETE TO authenticated USING (user_id=auth.uid());
CREATE TRIGGER court_corrections_immutable BEFORE UPDATE ON public.court_run_corrections FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();

CREATE OR REPLACE FUNCTION public.command_court_run(_plan_id uuid, _operation_id uuid, _revision integer, _action text, _note text DEFAULT ''::text, _focus text DEFAULT ''::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE p public.court_plans; r public.court_runs; old public.court_operations; payload jsonb; bid text; result jsonb; seconds numeric; stamp timestamptz=clock_timestamp();
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_plan_id::text,0));
 SELECT * INTO p FROM public.court_plans WHERE id=_plan_id;
 IF p.id IS NULL OR NOT public.is_team_staff(p.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _action NOT IN ('start','pause','resume','next','previous','skip','finish','adapt','observe') OR char_length(_note)>4000 OR char_length(_focus)>1000 THEN RAISE EXCEPTION 'Invalid command'; END IF;
 IF _action='adapt' AND (_note NOT IN ('easier','harder','custom') OR char_length(trim(_focus)) NOT BETWEEN 1 AND 1000) THEN RAISE EXCEPTION 'Invalid adaptation'; END IF;
 IF _action='observe' AND char_length(trim(_note)) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Invalid observation'; END IF;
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
  IF _action='adapt' THEN result=jsonb_set(result,'{adaptations}',coalesce(result->'adaptations','[]'::jsonb)||jsonb_build_array(jsonb_build_object('kind',_note,'text',trim(_focus),'at',stamp,'by',auth.uid()))); END IF;
  IF _action='observe' THEN result=jsonb_set(result,'{observations}',coalesce(result->'observations','[]'::jsonb)||jsonb_build_array(jsonb_build_object('kind','coach_observation','text',trim(_note),'at',stamp,'by',auth.uid()))); END IF;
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
END $function$;

CREATE FUNCTION public.correct_court_run(_plan_id uuid, _operation_id uuid, _revision integer, _notes text, _focus text, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.court_runs; old public.court_operations; payload jsonb;
BEGIN
 payload=jsonb_build_object('kind','correct','plan',_plan_id,'revision',_revision,'notes',_notes,'focus',_focus,'reason',_reason);
 PERFORM pg_advisory_xact_lock(hashtextextended(_plan_id::text,0));
 SELECT * INTO old FROM public.court_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN; END IF;
 SELECT * INTO r FROM public.court_runs WHERE plan_id=_plan_id FOR UPDATE;
 IF r.id IS NULL OR NOT public.is_team_staff(r.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF r.state<>'completed' THEN RAISE EXCEPTION 'Only completed runs are corrected'; END IF;
 IF r.revision<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF char_length(trim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 OR char_length(coalesce(_notes,''))>4000 OR char_length(coalesce(_focus,''))>1000 THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 INSERT INTO public.court_run_corrections(run_id,team_id,actor_id,from_revision,before,after,reason) VALUES(r.id,r.team_id,auth.uid(),r.revision,jsonb_build_object('notes',r.notes,'next_focus',r.next_focus),jsonb_build_object('notes',coalesce(_notes,''),'next_focus',coalesce(_focus,'')),trim(_reason));
 UPDATE public.court_runs SET notes=coalesce(_notes,''), next_focus=coalesce(_focus,''), revision=revision+1 WHERE id=r.id;
 INSERT INTO public.court_operations(operation_id,actor_id,plan_id,payload) VALUES(_operation_id,auth.uid(),_plan_id,payload);
END $$;
REVOKE EXECUTE ON FUNCTION public.correct_court_run(uuid,uuid,integer,text,text,text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.correct_court_run(uuid,uuid,integer,text,text,text) TO authenticated;
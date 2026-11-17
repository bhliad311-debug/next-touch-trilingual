CREATE TABLE public.dev_reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),athlete_id uuid NOT NULL REFERENCES public.athletes(id),team_id uuid NOT NULL REFERENCES public.teams(id),author_id uuid NOT NULL,kind text NOT NULL DEFAULT 'initial' CHECK(kind IN('initial','follow_up')),plan_version_id uuid,state text NOT NULL DEFAULT 'draft' CHECK(state IN('draft','submitted','reviewed')),difficulty text CHECK(difficulty IS NULL OR difficulty ~ '^[a-z_]{2,40}$'),difficulty_text text NOT NULL DEFAULT '' CHECK(char_length(difficulty_text)<=1000),enjoyed text CHECK(enjoyed IS NULL OR enjoyed ~ '^[a-z_]{2,40}$'),enjoyed_text text NOT NULL DEFAULT '' CHECK(char_length(enjoyed_text)<=1000),question text NOT NULL DEFAULT '' CHECK(char_length(question)<=1000),goal text CHECK(goal IS NULL OR goal ~ '^[a-z_]{2,40}$'),attempted boolean,experience text CHECK(experience IS NULL OR experience IN('easier','same','harder','not_tried')),revision integer NOT NULL DEFAULT 1,review_note text NOT NULL DEFAULT '',reviewed_by uuid,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),submitted_at timestamptz,reviewed_at timestamptz);
GRANT SELECT ON public.dev_reports TO authenticated; GRANT ALL ON public.dev_reports TO service_role; ALTER TABLE public.dev_reports ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.dev_evidence(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),athlete_id uuid NOT NULL REFERENCES public.athletes(id),team_id uuid NOT NULL REFERENCES public.teams(id),kind text NOT NULL CHECK(kind IN('self_report','observation','measured')),statement text NOT NULL CHECK(char_length(trim(statement)) BETWEEN 1 AND 500),report_id uuid REFERENCES public.dev_reports(id),assessment_id uuid REFERENCES public.assessments(id),confidence text NOT NULL CHECK(confidence IN('low','medium','high')),limitations text NOT NULL DEFAULT '' CHECK(char_length(limitations)<=500),observed_on date NOT NULL,shared boolean NOT NULL DEFAULT false,withdrawn_at timestamptz,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),CHECK((kind='self_report')=(report_id IS NOT NULL)),CHECK(kind='self_report' OR assessment_id IS NOT NULL));
GRANT SELECT ON public.dev_evidence TO authenticated; GRANT ALL ON public.dev_evidence TO service_role; ALTER TABLE public.dev_evidence ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.dev_evidence_responses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),evidence_id uuid NOT NULL REFERENCES public.dev_evidence(id),team_id uuid NOT NULL,author_id uuid NOT NULL,author_role text NOT NULL CHECK(author_role IN('athlete','staff')),stance text NOT NULL CHECK(stance IN('agree','disagree','correction')),body text NOT NULL DEFAULT '' CHECK(char_length(body)<=1000),created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.dev_evidence_responses TO authenticated; GRANT ALL ON public.dev_evidence_responses TO service_role; ALTER TABLE public.dev_evidence_responses ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.dev_plans(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),athlete_id uuid NOT NULL REFERENCES public.athletes(id),team_id uuid NOT NULL REFERENCES public.teams(id),current_version integer NOT NULL DEFAULT 0,active_version_id uuid,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.dev_plans TO authenticated; GRANT ALL ON public.dev_plans TO service_role; ALTER TABLE public.dev_plans ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.dev_plan_versions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),plan_id uuid NOT NULL REFERENCES public.dev_plans(id),team_id uuid NOT NULL,version integer NOT NULL,focus text NOT NULL CHECK(char_length(trim(focus)) BETWEEN 1 AND 200),lesson_version_ids uuid[] NOT NULL DEFAULT '{}',exercise_version_ids uuid[] NOT NULL DEFAULT '{}',sessions_per_week integer NOT NULL CHECK(sessions_per_week BETWEEN 1 AND 7),minutes integer NOT NULL CHECK(minutes BETWEEN 5 AND 90),equipment text NOT NULL DEFAULT '' CHECK(char_length(equipment)<=300),success_criterion text NOT NULL CHECK(char_length(trim(success_criterion)) BETWEEN 1 AND 300),review_on date NOT NULL,evidence_ids uuid[] NOT NULL DEFAULT '{}',status text NOT NULL DEFAULT 'draft' CHECK(status IN('draft','pending_review','changes_requested','rejected','active','superseded')),author_id uuid NOT NULL,reviewer_id uuid,scope_id uuid REFERENCES public.content_reviewer_scopes(id),review_note text NOT NULL DEFAULT '',reviewed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(plan_id,version));
GRANT SELECT ON public.dev_plan_versions TO authenticated; GRANT ALL ON public.dev_plan_versions TO service_role; ALTER TABLE public.dev_plan_versions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.dev_plan_responses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),version_id uuid NOT NULL REFERENCES public.dev_plan_versions(id),team_id uuid NOT NULL,author_id uuid NOT NULL,stance text NOT NULL CHECK(stance IN('accept','question','disagree')),body text NOT NULL DEFAULT '' CHECK(char_length(body)<=1000),created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.dev_plan_responses TO authenticated; GRANT ALL ON public.dev_plan_responses TO service_role; ALTER TABLE public.dev_plan_responses ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.dev_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL,athlete_id uuid NOT NULL,actor_id uuid NOT NULL,action text NOT NULL,target_id uuid NOT NULL,details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.dev_events TO authenticated; GRANT ALL ON public.dev_events TO service_role; ALTER TABLE public.dev_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY dev_reports_read ON public.dev_reports FOR SELECT TO authenticated USING ((author_id=auth.uid() AND public.is_athlete_self(athlete_id)) OR (state<>'draft' AND public.is_team_staff(team_id)));
CREATE POLICY dev_evidence_read ON public.dev_evidence FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR (shared AND withdrawn_at IS NULL AND public.is_athlete_self(athlete_id)));
CREATE POLICY dev_evidence_responses_read ON public.dev_evidence_responses FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR EXISTS(SELECT 1 FROM public.dev_evidence e WHERE e.id=evidence_id AND e.shared AND e.withdrawn_at IS NULL AND public.is_athlete_self(e.athlete_id)));
CREATE POLICY dev_plans_read ON public.dev_plans FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR public.can_view_published_progress(athlete_id));
CREATE POLICY dev_plan_versions_read ON public.dev_plan_versions FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR (status IN('active','superseded') AND EXISTS(SELECT 1 FROM public.dev_plans p WHERE p.id=plan_id AND public.can_view_published_progress(p.athlete_id))));
CREATE POLICY dev_plan_responses_read ON public.dev_plan_responses FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR author_id=auth.uid());
CREATE POLICY dev_events_read ON public.dev_events FOR SELECT TO authenticated USING (public.is_team_staff(team_id));

CREATE FUNCTION public.dev_log(_team uuid,_athlete uuid,_action text,_target uuid,_details jsonb) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ INSERT INTO public.dev_events(team_id,athlete_id,actor_id,action,target_id,details) VALUES(_team,_athlete,auth.uid(),_action,_target,coalesce(_details,'{}')) $$;
REVOKE ALL ON FUNCTION public.dev_log(uuid,uuid,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;

-- Learner: save draft (create/edit with revision) and deliberate submit; submitted reports are frozen.
CREATE FUNCTION public.save_dev_report(_id uuid,_athlete_id uuid,_revision integer,_kind text,_plan_version_id uuid,_difficulty text,_difficulty_text text,_enjoyed text,_enjoyed_text text,_question text,_goal text,_attempted boolean,_experience text,_submit boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.athletes; r public.dev_reports; BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id AND active;
 IF a.id IS NULL OR NOT public.is_athlete_self(a.id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _plan_version_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.dev_plan_versions v JOIN public.dev_plans p ON p.id=v.plan_id WHERE v.id=_plan_version_id AND p.athlete_id=a.id AND v.status IN('active','superseded')) THEN RAISE EXCEPTION 'Plan mismatch'; END IF;
 IF _kind='follow_up' AND _plan_version_id IS NULL THEN RAISE EXCEPTION 'Follow-up needs plan'; END IF;
 IF _submit AND coalesce(_difficulty,'')='' AND trim(coalesce(_difficulty_text,''))='' AND coalesce(_experience,'')='' AND trim(coalesce(_question,''))='' THEN RAISE EXCEPTION 'Empty report'; END IF;
 IF _id IS NULL THEN
  INSERT INTO public.dev_reports(athlete_id,team_id,author_id,kind,plan_version_id,difficulty,difficulty_text,enjoyed,enjoyed_text,question,goal,attempted,experience,state,submitted_at) VALUES(a.id,a.team_id,auth.uid(),_kind,_plan_version_id,nullif(_difficulty,''),coalesce(_difficulty_text,''),nullif(_enjoyed,''),coalesce(_enjoyed_text,''),coalesce(_question,''),nullif(_goal,''),_attempted,nullif(_experience,''),CASE WHEN _submit THEN 'submitted' ELSE 'draft' END,CASE WHEN _submit THEN now() END) RETURNING * INTO r;
 ELSE
  SELECT * INTO r FROM public.dev_reports WHERE id=_id AND author_id=auth.uid() AND athlete_id=a.id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF r.state<>'draft' THEN RAISE EXCEPTION 'Submitted reports are frozen'; END IF;
  IF r.revision<>_revision THEN RAISE EXCEPTION 'Revision conflict' USING ERRCODE='40001'; END IF;
  UPDATE public.dev_reports SET kind=_kind,plan_version_id=_plan_version_id,difficulty=nullif(_difficulty,''),difficulty_text=coalesce(_difficulty_text,''),enjoyed=nullif(_enjoyed,''),enjoyed_text=coalesce(_enjoyed_text,''),question=coalesce(_question,''),goal=nullif(_goal,''),attempted=_attempted,experience=nullif(_experience,''),revision=revision+1,updated_at=now(),state=CASE WHEN _submit THEN 'submitted' ELSE 'draft' END,submitted_at=CASE WHEN _submit THEN now() END WHERE id=r.id RETURNING * INTO r;
 END IF;
 IF _submit THEN PERFORM public.dev_log(a.team_id,a.id,'report_submitted',r.id,to_jsonb(r)); END IF;
 RETURN jsonb_build_object('id',r.id,'revision',r.revision,'state',r.state); END $$;
CREATE FUNCTION public.delete_dev_report_draft(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN DELETE FROM public.dev_reports WHERE id=_id AND author_id=auth.uid() AND state='draft'; IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF; END $$;
CREATE FUNCTION public.review_dev_report(_id uuid,_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r public.dev_reports; BEGIN
 SELECT * INTO r FROM public.dev_reports WHERE id=_id FOR UPDATE;
 IF r.id IS NULL OR NOT public.is_team_staff(r.team_id) OR r.state='draft' THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF r.state='reviewed' THEN RAISE EXCEPTION 'Already reviewed'; END IF;
 UPDATE public.dev_reports SET state='reviewed',review_note=left(coalesce(_note,''),1000),reviewed_by=auth.uid(),reviewed_at=now() WHERE id=r.id;
 PERFORM public.dev_log(r.team_id,r.athlete_id,'report_reviewed',r.id,jsonb_build_object('note',_note)); END $$;

-- Staff: evidence entries are hypotheses with source, confidence and limitations; never diagnoses.
CREATE FUNCTION public.add_dev_evidence(_athlete_id uuid,_kind text,_statement text,_report_id uuid,_assessment_id uuid,_confidence text,_limitations text,_observed_on date,_shared boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.athletes; s text; r uuid; BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id AND active;
 IF a.id IS NULL OR NOT public.is_team_staff(a.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _kind='self_report' AND NOT EXISTS(SELECT 1 FROM public.dev_reports WHERE id=_report_id AND athlete_id=a.id AND state<>'draft') THEN RAISE EXCEPTION 'Report mismatch'; END IF;
 IF _kind<>'self_report' THEN SELECT source INTO s FROM public.assessments WHERE id=_assessment_id AND athlete_id=a.id; IF s IS NULL OR (_kind='measured' AND s<>'measured') OR (_kind='observation' AND s<>'observation') THEN RAISE EXCEPTION 'Assessment mismatch'; END IF; END IF;
 IF _kind='measured' AND _confidence IS NULL THEN RAISE EXCEPTION 'Confidence'; END IF;
 INSERT INTO public.dev_evidence(athlete_id,team_id,kind,statement,report_id,assessment_id,confidence,limitations,observed_on,shared,created_by) VALUES(a.id,a.team_id,_kind,trim(_statement),CASE WHEN _kind='self_report' THEN _report_id END,CASE WHEN _kind<>'self_report' THEN _assessment_id END,_confidence,coalesce(_limitations,''),_observed_on,_shared,auth.uid()) RETURNING id INTO r;
 PERFORM public.dev_log(a.team_id,a.id,'evidence_added',r,jsonb_build_object('kind',_kind,'shared',_shared)); RETURN r; END $$;
CREATE FUNCTION public.withdraw_dev_evidence(_id uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.dev_evidence; BEGIN
 SELECT * INTO e FROM public.dev_evidence WHERE id=_id FOR UPDATE;
 IF e.id IS NULL OR NOT public.is_team_staff(e.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF char_length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Reason required'; END IF;
 UPDATE public.dev_evidence SET withdrawn_at=now() WHERE id=e.id AND withdrawn_at IS NULL;
 INSERT INTO public.dev_evidence_responses(evidence_id,team_id,author_id,author_role,stance,body) VALUES(e.id,e.team_id,auth.uid(),'staff','correction',trim(_reason));
 PERFORM public.dev_log(e.team_id,e.athlete_id,'evidence_withdrawn',e.id,jsonb_build_object('reason',_reason)); END $$;
CREATE FUNCTION public.respond_dev_evidence(_id uuid,_stance text,_body text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.dev_evidence; role text; r uuid; BEGIN
 SELECT * INTO e FROM public.dev_evidence WHERE id=_id AND withdrawn_at IS NULL;
 IF e.id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF public.is_team_staff(e.team_id) THEN role='staff'; ELSIF e.shared AND public.is_athlete_self(e.athlete_id) THEN role='athlete'; ELSE RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _stance<>'agree' AND char_length(trim(coalesce(_body,'')))<2 THEN RAISE EXCEPTION 'Explain'; END IF;
 INSERT INTO public.dev_evidence_responses(evidence_id,team_id,author_id,author_role,stance,body) VALUES(e.id,e.team_id,auth.uid(),role,_stance,trim(coalesce(_body,''))) RETURNING id INTO r;
 PERFORM public.dev_log(e.team_id,e.athlete_id,'evidence_response',r,jsonb_build_object('stance',_stance,'role',role)); RETURN r; END $$;

-- Staff: every plan edit is a new immutable version.
CREATE FUNCTION public.save_dev_plan_version(_plan_id uuid,_athlete_id uuid,_expected_version integer,_focus text,_lessons uuid[],_exercises uuid[],_sessions integer,_minutes integer,_equipment text,_criterion text,_review_on date,_evidence uuid[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.athletes; p public.dev_plans; v uuid; BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id AND active;
 IF a.id IS NULL OR NOT public.is_team_staff(a.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(coalesce(_lessons,'{}')) x WHERE NOT EXISTS(SELECT 1 FROM public.learn_versions WHERE id=x)) THEN RAISE EXCEPTION 'Unknown lesson'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(coalesce(_exercises,'{}')) x WHERE NOT EXISTS(SELECT 1 FROM public.exercise_versions ev JOIN public.exercises e ON e.id=ev.exercise_id WHERE ev.id=x AND e.domain='court')) THEN RAISE EXCEPTION 'Unknown or non-court drill'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(coalesce(_evidence,'{}')) x WHERE NOT EXISTS(SELECT 1 FROM public.dev_evidence WHERE id=x AND athlete_id=a.id)) THEN RAISE EXCEPTION 'Evidence mismatch'; END IF;
 IF _plan_id IS NULL THEN IF _expected_version<>0 THEN RAISE EXCEPTION 'Revision conflict' USING ERRCODE='40001'; END IF; INSERT INTO public.dev_plans(athlete_id,team_id,created_by) VALUES(a.id,a.team_id,auth.uid()) RETURNING * INTO p;
 ELSE SELECT * INTO p FROM public.dev_plans WHERE id=_plan_id AND athlete_id=a.id FOR UPDATE; IF p.id IS NULL THEN RAISE EXCEPTION 'Not found'; END IF; IF p.current_version<>_expected_version THEN RAISE EXCEPTION 'Revision conflict' USING ERRCODE='40001'; END IF; END IF;
 INSERT INTO public.dev_plan_versions(plan_id,team_id,version,focus,lesson_version_ids,exercise_version_ids,sessions_per_week,minutes,equipment,success_criterion,review_on,evidence_ids,author_id) VALUES(p.id,a.team_id,p.current_version+1,trim(_focus),coalesce(_lessons,'{}'),coalesce(_exercises,'{}'),_sessions,_minutes,coalesce(_equipment,''),trim(_criterion),_review_on,coalesce(_evidence,'{}'),auth.uid()) RETURNING id INTO v;
 UPDATE public.dev_plans SET current_version=current_version+1 WHERE id=p.id;
 PERFORM public.dev_log(a.team_id,a.id,'plan_version_saved',v,jsonb_build_object('version',p.current_version+1));
 RETURN jsonb_build_object('plan_id',p.id,'version_id',v,'version',p.current_version+1); END $$;
-- Transitions: draft/changes_requested -> pending_review (minor) or active (adult); pending_review -> active/changes_requested/rejected by a separate court-scoped reviewer.
CREATE FUNCTION public.transition_dev_plan(_version_id uuid,_action text,_note text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v public.dev_plan_versions; p public.dev_plans; a public.athletes; sc uuid; nxt text; BEGIN
 SELECT * INTO v FROM public.dev_plan_versions WHERE id=_version_id FOR UPDATE;
 IF v.id IS NULL OR NOT public.is_team_staff(v.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO p FROM public.dev_plans WHERE id=v.plan_id FOR UPDATE; SELECT * INTO a FROM public.athletes WHERE id=p.athlete_id;
 IF v.version<>p.current_version THEN RAISE EXCEPTION 'Not the latest version'; END IF;
 IF _action='submit' THEN
  IF v.status NOT IN('draft','changes_requested') THEN RAISE EXCEPTION 'Invalid transition'; END IF;
  nxt=CASE WHEN a.age_group='minor' THEN 'pending_review' ELSE 'active' END;
 ELSIF _action IN('approve','request_changes','reject') THEN
  IF v.status<>'pending_review' THEN RAISE EXCEPTION 'Invalid transition'; END IF;
  IF v.author_id=auth.uid() THEN RAISE EXCEPTION 'Author cannot review' USING ERRCODE='42501'; END IF;
  SELECT id INTO sc FROM public.content_reviewer_scopes WHERE user_id=auth.uid() AND domain='court' AND revoked_at IS NULL LIMIT 1;
  IF sc IS NULL THEN RAISE EXCEPTION 'Reviewer scope required' USING ERRCODE='42501'; END IF;
  IF _action<>'approve' AND char_length(trim(coalesce(_note,'')))<3 THEN RAISE EXCEPTION 'Reason required'; END IF;
  nxt=CASE _action WHEN 'approve' THEN 'active' WHEN 'request_changes' THEN 'changes_requested' ELSE 'rejected' END;
  UPDATE public.dev_plan_versions SET reviewer_id=auth.uid(),scope_id=sc,review_note=coalesce(_note,''),reviewed_at=now() WHERE id=v.id;
 ELSE RAISE EXCEPTION 'Invalid transition'; END IF;
 IF nxt='active' THEN UPDATE public.dev_plan_versions SET status='superseded' WHERE plan_id=p.id AND status='active'; UPDATE public.dev_plans SET active_version_id=v.id WHERE id=p.id; END IF;
 UPDATE public.dev_plan_versions SET status=nxt WHERE id=v.id;
 PERFORM public.dev_log(v.team_id,p.athlete_id,'plan_'||_action,v.id,jsonb_build_object('from',v.status,'to',nxt,'note',_note));
 RETURN nxt; END $$;
CREATE FUNCTION public.respond_dev_plan(_version_id uuid,_stance text,_body text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v public.dev_plan_versions; p public.dev_plans; r uuid; BEGIN
 SELECT * INTO v FROM public.dev_plan_versions WHERE id=_version_id; SELECT * INTO p FROM public.dev_plans WHERE id=v.plan_id;
 IF v.id IS NULL OR v.status<>'active' OR NOT public.is_athlete_self(p.athlete_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _stance<>'accept' AND char_length(trim(coalesce(_body,'')))<2 THEN RAISE EXCEPTION 'Explain'; END IF;
 INSERT INTO public.dev_plan_responses(version_id,team_id,author_id,stance,body) VALUES(v.id,v.team_id,auth.uid(),_stance,trim(coalesce(_body,''))) RETURNING id INTO r;
 PERFORM public.dev_log(v.team_id,p.athlete_id,'plan_response',r,jsonb_build_object('stance',_stance)); RETURN r; END $$;
REVOKE ALL ON FUNCTION public.save_dev_report(uuid,uuid,integer,text,uuid,text,text,text,text,text,text,boolean,text,boolean),public.delete_dev_report_draft(uuid),public.review_dev_report(uuid,text),public.add_dev_evidence(uuid,text,text,uuid,uuid,text,text,date,boolean),public.withdraw_dev_evidence(uuid,text),public.respond_dev_evidence(uuid,text,text),public.save_dev_plan_version(uuid,uuid,integer,text,uuid[],uuid[],integer,integer,text,text,date,uuid[]),public.transition_dev_plan(uuid,text,text),public.respond_dev_plan(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_dev_report(uuid,uuid,integer,text,uuid,text,text,text,text,text,text,boolean,text,boolean),public.delete_dev_report_draft(uuid),public.review_dev_report(uuid,text),public.add_dev_evidence(uuid,text,text,uuid,uuid,text,text,date,boolean),public.withdraw_dev_evidence(uuid,text),public.respond_dev_evidence(uuid,text,text),public.save_dev_plan_version(uuid,uuid,integer,text,uuid[],uuid[],integer,integer,text,text,date,uuid[]),public.transition_dev_plan(uuid,text,text),public.respond_dev_plan(uuid,text,text) TO authenticated;
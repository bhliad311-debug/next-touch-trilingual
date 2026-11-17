CREATE TABLE public.assessment_protocols(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id), skill text NOT NULL CHECK(skill ~ '^[a-z_]{2,40}$'), difficulty text NOT NULL CHECK(difficulty IN ('intro','basic','developing','advanced')), version integer NOT NULL CHECK(version>=1), texts jsonb NOT NULL, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,skill,difficulty,version));
CREATE TABLE public.assessments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete_id uuid NOT NULL REFERENCES public.athletes(id), team_id uuid NOT NULL REFERENCES public.teams(id), protocol_id uuid NOT NULL REFERENCES public.assessment_protocols(id), source text NOT NULL CHECK(source IN ('measured','observation','self_report')), successes integer, attempts integer, conditions text NOT NULL DEFAULT '' CHECK(char_length(conditions)<=500), observed_on date NOT NULL, recorder_id uuid NOT NULL, published boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((successes IS NULL)=(attempts IS NULL)), CHECK(attempts IS NULL OR (attempts>0 AND successes BETWEEN 0 AND attempts)), CHECK(source<>'measured' OR attempts IS NOT NULL));
CREATE TABLE public.assessment_corrections(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE, team_id uuid NOT NULL, actor_id uuid NOT NULL, before jsonb NOT NULL, after jsonb NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.progress_goals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete_id uuid NOT NULL REFERENCES public.athletes(id), team_id uuid NOT NULL REFERENCES public.teams(id), title text NOT NULL CHECK(char_length(trim(title)) BETWEEN 1 AND 160), skill text, is_primary boolean NOT NULL DEFAULT false, milestones jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(milestones)='array' AND jsonb_array_length(milestones)<=10), due_on date, review_on date, active boolean NOT NULL DEFAULT true, published boolean NOT NULL DEFAULT false, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX one_primary_goal ON public.progress_goals(athlete_id) WHERE is_primary AND active;
CREATE TABLE public.progress_assignments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete_id uuid NOT NULL REFERENCES public.athletes(id), team_id uuid NOT NULL REFERENCES public.teams(id), goal_id uuid REFERENCES public.progress_goals(id), title text NOT NULL CHECK(char_length(trim(title)) BETWEEN 1 AND 160), state text NOT NULL DEFAULT 'assigned' CHECK(state IN ('assigned','attempted','self_complete','coach_reviewed')), due_on date, review_on date, published boolean NOT NULL DEFAULT false, created_by uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.progress_staff_notes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete_id uuid NOT NULL REFERENCES public.athletes(id), team_id uuid NOT NULL REFERENCES public.teams(id), body text NOT NULL CHECK(char_length(trim(body)) BETWEEN 1 AND 2000), author_id uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.journal_entries(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), kind text NOT NULL CHECK(kind IN ('court','gym','match','reflection','goal')), title text NOT NULL CHECK(char_length(trim(title)) BETWEEN 1 AND 160), body text NOT NULL DEFAULT '' CHECK(char_length(body)<=4000), played_minutes integer CHECK(played_minutes IS NULL OR played_minutes BETWEEN 0 AND 600), occurred_on date NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.journal_grants(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entry_id uuid NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE, owner_id uuid NOT NULL DEFAULT auth.uid(), grantee_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz, CHECK(owner_id<>grantee_id));

GRANT SELECT ON public.assessment_protocols, public.assessments, public.assessment_corrections, public.progress_goals, public.progress_assignments TO authenticated;
GRANT SELECT, INSERT ON public.progress_staff_notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.journal_grants TO authenticated;
GRANT ALL ON public.assessment_protocols, public.assessments, public.assessment_corrections, public.progress_goals, public.progress_assignments, public.progress_staff_notes, public.journal_entries, public.journal_grants TO service_role;
ALTER TABLE public.assessment_protocols ENABLE ROW LEVEL SECURITY; ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY; ALTER TABLE public.assessment_corrections ENABLE ROW LEVEL SECURITY; ALTER TABLE public.progress_goals ENABLE ROW LEVEL SECURITY; ALTER TABLE public.progress_assignments ENABLE ROW LEVEL SECURITY; ALTER TABLE public.progress_staff_notes ENABLE ROW LEVEL SECURITY; ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY; ALTER TABLE public.journal_grants ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.is_athlete_self(_athlete_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_approved_access() AND EXISTS(SELECT 1 FROM public.athletes WHERE id=_athlete_id AND user_id=auth.uid() AND active) $$;
CREATE FUNCTION public.can_view_published_progress(_athlete_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_approved_access() AND (public.is_athlete_self(_athlete_id) OR public.is_linked_guardian(_athlete_id)) $$;
REVOKE EXECUTE ON FUNCTION public.is_athlete_self(uuid), public.can_view_published_progress(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_athlete_self(uuid), public.can_view_published_progress(uuid) TO authenticated;

CREATE POLICY protocols_read ON public.assessment_protocols FOR SELECT TO authenticated USING (public.has_approved_access());
CREATE POLICY assessments_read ON public.assessments FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR (published AND public.can_view_published_progress(athlete_id)) OR (source='self_report' AND public.is_athlete_self(athlete_id)));
CREATE POLICY corrections_read ON public.assessment_corrections FOR SELECT TO authenticated USING (public.is_team_staff(team_id));
CREATE POLICY goals_read ON public.progress_goals FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR (published AND public.can_view_published_progress(athlete_id)));
CREATE POLICY assignments_read ON public.progress_assignments FOR SELECT TO authenticated USING (public.is_team_staff(team_id) OR (published AND public.can_view_published_progress(athlete_id)));
CREATE POLICY staff_notes_read ON public.progress_staff_notes FOR SELECT TO authenticated USING (public.is_team_staff(team_id));
CREATE POLICY staff_notes_add ON public.progress_staff_notes FOR INSERT TO authenticated WITH CHECK (public.is_team_staff(team_id) AND author_id=auth.uid() AND EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=athlete_id AND a.team_id=progress_staff_notes.team_id));
CREATE POLICY journal_own_read ON public.journal_entries FOR SELECT TO authenticated USING ((user_id=auth.uid() AND public.has_approved_access()) OR (public.has_approved_access() AND EXISTS(SELECT 1 FROM public.journal_grants g WHERE g.entry_id=id AND g.grantee_id=auth.uid() AND g.revoked_at IS NULL)));
CREATE POLICY journal_own_add ON public.journal_entries FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND public.has_approved_access());
CREATE POLICY journal_own_change ON public.journal_entries FOR UPDATE TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid() AND public.has_approved_access());
CREATE POLICY journal_own_remove ON public.journal_entries FOR DELETE TO authenticated USING (user_id=auth.uid());
CREATE POLICY grants_read ON public.journal_grants FOR SELECT TO authenticated USING (owner_id=auth.uid() OR grantee_id=auth.uid());
CREATE POLICY grants_add ON public.journal_grants FOR INSERT TO authenticated WITH CHECK (owner_id=auth.uid() AND public.has_approved_access() AND revoked_at IS NULL AND EXISTS(SELECT 1 FROM public.journal_entries e WHERE e.id=entry_id AND e.user_id=auth.uid()));
CREATE POLICY grants_revoke ON public.journal_grants FOR UPDATE TO authenticated USING (owner_id=auth.uid()) WITH CHECK (owner_id=auth.uid() AND revoked_at IS NOT NULL);

CREATE FUNCTION public.guard_journal_grant() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF TG_OP='UPDATE' AND (NEW.entry_id<>OLD.entry_id OR NEW.grantee_id<>OLD.grantee_id OR NEW.owner_id<>OLD.owner_id OR OLD.revoked_at IS NOT NULL) THEN RAISE EXCEPTION 'Grants can only be revoked once'; END IF; RETURN NEW; END $$;
CREATE TRIGGER journal_grant_guard BEFORE UPDATE ON public.journal_grants FOR EACH ROW EXECUTE FUNCTION public.guard_journal_grant();
CREATE TRIGGER assessment_corrections_immutable BEFORE UPDATE ON public.assessment_corrections FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
CREATE TRIGGER assessment_protocols_immutable BEFORE UPDATE ON public.assessment_protocols FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();

CREATE FUNCTION public.create_assessment_protocol(_skill text,_difficulty text,_texts jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE org uuid; v integer; r uuid; BEGIN
 IF NOT public.is_catalog_author() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_texts)<>'object' OR octet_length(_texts::text)>6000 THEN RAISE EXCEPTION 'Invalid protocol'; END IF;
 SELECT id INTO org FROM public.organizations LIMIT 1; PERFORM pg_advisory_xact_lock(hashtextextended(_skill||_difficulty,0));
 SELECT coalesce(max(version),0)+1 INTO v FROM public.assessment_protocols WHERE organization_id=org AND skill=_skill AND difficulty=_difficulty;
 INSERT INTO public.assessment_protocols(organization_id,skill,difficulty,version,texts,created_by) VALUES(org,_skill,_difficulty,v,_texts,auth.uid()) RETURNING id INTO r; RETURN r; END $$;

CREATE FUNCTION public.record_assessment(_athlete_id uuid,_protocol_id uuid,_source text,_successes integer,_attempts integer,_conditions text,_observed_on date,_published boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.athletes; r uuid; BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id AND active;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _source='self_report' THEN IF NOT public.is_athlete_self(a.id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF; _published=false;
 ELSIF _source IN ('measured','observation') THEN IF NOT public.is_team_staff(a.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 ELSE RAISE EXCEPTION 'Invalid source'; END IF;
 IF _observed_on>current_date+1 THEN RAISE EXCEPTION 'Future date'; END IF;
 INSERT INTO public.assessments(athlete_id,team_id,protocol_id,source,successes,attempts,conditions,observed_on,recorder_id,published) VALUES(a.id,a.team_id,_protocol_id,_source,_successes,_attempts,coalesce(_conditions,''),_observed_on,auth.uid(),coalesce(_published,false)) RETURNING id INTO r; RETURN r; END $$;

CREATE FUNCTION public.correct_assessment(_id uuid,_revision integer,_successes integer,_attempts integer,_conditions text,_published boolean,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE x public.assessments; BEGIN
 SELECT * INTO x FROM public.assessments WHERE id=_id FOR UPDATE;
 IF x.id IS NULL OR NOT public.is_team_staff(x.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF x.revision<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF char_length(trim(coalesce(_reason,''))) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required'; END IF;
 INSERT INTO public.assessment_corrections(assessment_id,team_id,actor_id,before,after,reason) VALUES(x.id,x.team_id,auth.uid(),jsonb_build_object('successes',x.successes,'attempts',x.attempts,'conditions',x.conditions,'published',x.published),jsonb_build_object('successes',_successes,'attempts',_attempts,'conditions',coalesce(_conditions,''),'published',coalesce(_published,x.published)),trim(_reason));
 UPDATE public.assessments SET successes=_successes,attempts=_attempts,conditions=coalesce(_conditions,''),published=CASE WHEN source='self_report' THEN false ELSE coalesce(_published,published) END,revision=revision+1 WHERE id=x.id; END $$;

CREATE FUNCTION public.save_progress_goal(_id uuid,_athlete_id uuid,_title text,_skill text,_is_primary boolean,_milestones jsonb,_due_on date,_review_on date,_active boolean,_published boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.athletes; r uuid; BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id AND active;
 IF a.id IS NULL OR NOT public.is_team_staff(a.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _is_primary AND _active THEN UPDATE public.progress_goals SET is_primary=false WHERE athlete_id=a.id AND is_primary AND active AND id IS DISTINCT FROM _id; END IF;
 IF _id IS NULL THEN INSERT INTO public.progress_goals(athlete_id,team_id,title,skill,is_primary,milestones,due_on,review_on,active,published,created_by) VALUES(a.id,a.team_id,trim(_title),_skill,_is_primary,coalesce(_milestones,'[]'),_due_on,_review_on,_active,_published,auth.uid()) RETURNING id INTO r;
 ELSE UPDATE public.progress_goals SET title=trim(_title),skill=_skill,is_primary=_is_primary,milestones=coalesce(_milestones,'[]'),due_on=_due_on,review_on=_review_on,active=_active,published=_published WHERE id=_id AND athlete_id=a.id RETURNING id INTO r; IF r IS NULL THEN RAISE EXCEPTION 'Not found'; END IF; END IF;
 RETURN r; END $$;

CREATE FUNCTION public.save_progress_assignment(_id uuid,_athlete_id uuid,_goal_id uuid,_title text,_due_on date,_review_on date,_published boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.athletes; r uuid; BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id AND active;
 IF a.id IS NULL OR NOT public.is_team_staff(a.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _goal_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.progress_goals WHERE id=_goal_id AND athlete_id=a.id) THEN RAISE EXCEPTION 'Goal mismatch'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(a.id::text,1));
 IF _id IS NULL THEN
  IF (SELECT count(*) FROM public.progress_assignments WHERE athlete_id=a.id AND state<>'coach_reviewed')>=2 THEN RAISE EXCEPTION 'At most two active assignments'; END IF;
  INSERT INTO public.progress_assignments(athlete_id,team_id,goal_id,title,due_on,review_on,published,created_by) VALUES(a.id,a.team_id,_goal_id,trim(_title),_due_on,_review_on,_published,auth.uid()) RETURNING id INTO r;
 ELSE UPDATE public.progress_assignments SET goal_id=_goal_id,title=trim(_title),due_on=_due_on,review_on=_review_on,published=_published,updated_at=now() WHERE id=_id AND athlete_id=a.id RETURNING id INTO r; IF r IS NULL THEN RAISE EXCEPTION 'Not found'; END IF; END IF;
 RETURN r; END $$;

CREATE FUNCTION public.set_assignment_state(_id uuid,_state text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE x public.progress_assignments; BEGIN
 SELECT * INTO x FROM public.progress_assignments WHERE id=_id FOR UPDATE;
 IF x.id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _state IN ('attempted','self_complete') THEN IF NOT (public.is_athlete_self(x.athlete_id) AND x.published) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF; IF x.state='coach_reviewed' THEN RAISE EXCEPTION 'Already reviewed'; END IF;
 ELSIF _state IN ('coach_reviewed','assigned') THEN IF NOT public.is_team_staff(x.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 ELSE RAISE EXCEPTION 'Invalid state'; END IF;
 IF _state='assigned' AND x.state='coach_reviewed' AND (SELECT count(*) FROM public.progress_assignments WHERE athlete_id=x.athlete_id AND state<>'coach_reviewed')>=2 THEN RAISE EXCEPTION 'At most two active assignments'; END IF;
 UPDATE public.progress_assignments SET state=_state,updated_at=now() WHERE id=x.id; END $$;

REVOKE EXECUTE ON FUNCTION public.create_assessment_protocol(text,text,jsonb), public.record_assessment(uuid,uuid,text,integer,integer,text,date,boolean), public.correct_assessment(uuid,integer,integer,integer,text,boolean,text), public.save_progress_goal(uuid,uuid,text,text,boolean,jsonb,date,date,boolean,boolean), public.save_progress_assignment(uuid,uuid,uuid,text,date,date,boolean), public.set_assignment_state(uuid,text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_assessment_protocol(text,text,jsonb), public.record_assessment(uuid,uuid,text,integer,integer,text,date,boolean), public.correct_assessment(uuid,integer,integer,integer,text,boolean,text), public.save_progress_goal(uuid,uuid,text,text,boolean,jsonb,date,date,boolean,boolean), public.save_progress_assignment(uuid,uuid,uuid,text,date,date,boolean), public.set_assignment_state(uuid,text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_journal_grant() FROM anon, public, authenticated;
ALTER TABLE public.content_reviewer_scopes DROP CONSTRAINT content_reviewer_scopes_domain_check;
ALTER TABLE public.content_reviewer_scopes ADD CONSTRAINT content_reviewer_scopes_domain_check CHECK(domain IN ('court','strength','learn','wellness'));
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK(kind IN('announcement','session_cancelled','guardian_invitation','consent_recorded','report_submitted','plan_active','concern_raised'));

CREATE TABLE public.habit_goals(user_id uuid NOT NULL DEFAULT auth.uid(),habit text NOT NULL CHECK(habit IN('sleep_routine','hydration','preparation','meal_timing','recovery')),target text NOT NULL DEFAULT '' CHECK(char_length(target)<=120),reminders boolean NOT NULL DEFAULT false,reminder_time time,active boolean NOT NULL DEFAULT true,updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,habit));
CREATE TABLE public.habit_logs(user_id uuid NOT NULL DEFAULT auth.uid(),habit text NOT NULL CHECK(habit IN('sleep_routine','hydration','preparation','meal_timing','recovery')),day date NOT NULL,state text NOT NULL CHECK(state IN('done','skipped')),note text NOT NULL DEFAULT '' CHECK(char_length(note)<=200),updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,habit,day));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.habit_goals,public.habit_logs TO authenticated;GRANT ALL ON public.habit_goals,public.habit_logs TO service_role;
ALTER TABLE public.habit_goals ENABLE ROW LEVEL SECURITY;ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY habit_goals_own ON public.habit_goals FOR ALL TO authenticated USING(user_id=auth.uid() AND public.has_approved_access()) WITH CHECK(user_id=auth.uid() AND public.has_approved_access());
CREATE POLICY habit_logs_own ON public.habit_logs FOR ALL TO authenticated USING(user_id=auth.uid() AND public.has_approved_access()) WITH CHECK(user_id=auth.uid() AND public.has_approved_access());
CREATE FUNCTION public.validate_habit_log() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.day>current_date+1 OR NEW.day<current_date-60 THEN RAISE EXCEPTION 'Day out of range'; END IF; NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER habit_log_day BEFORE INSERT OR UPDATE ON public.habit_logs FOR EACH ROW EXECUTE FUNCTION public.validate_habit_log();

CREATE TABLE public.wellness_cards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),slug text NOT NULL UNIQUE CHECK(slug ~ '^[a-z0-9_]{2,60}$'),topic text NOT NULL CHECK(topic IN('sleep_routine','hydration','preparation','meal_timing','recovery')),audience text NOT NULL DEFAULT 'all' CHECK(audience IN('all','adult')),sort integer NOT NULL DEFAULT 0,current_version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.wellness_versions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),card_id uuid NOT NULL REFERENCES public.wellness_cards(id),version integer NOT NULL,texts jsonb NOT NULL,sources text NOT NULL CHECK(char_length(trim(sources))>0),created_by uuid,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(card_id,version));
CREATE TABLE public.wellness_reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),version_id uuid NOT NULL REFERENCES public.wellness_versions(id),locale text NOT NULL CHECK(locale IN('he','ru','en')),reviewer_id uuid NOT NULL,scope_id uuid NOT NULL REFERENCES public.content_reviewer_scopes(id),decision text NOT NULL CHECK(decision IN('approved','changes_requested','rejected')),note text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.wellness_cards,public.wellness_versions,public.wellness_reviews TO authenticated;GRANT ALL ON public.wellness_cards,public.wellness_versions,public.wellness_reviews TO service_role;
ALTER TABLE public.wellness_cards ENABLE ROW LEVEL SECURITY;ALTER TABLE public.wellness_versions ENABLE ROW LEVEL SECURITY;ALTER TABLE public.wellness_reviews ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER wellness_versions_immutable BEFORE UPDATE OR DELETE ON public.wellness_versions FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
CREATE TRIGGER wellness_reviews_immutable BEFORE UPDATE OR DELETE ON public.wellness_reviews FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
CREATE FUNCTION public.can_author_wellness() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_catalog_author() OR (public.has_approved_access() AND EXISTS(SELECT 1 FROM public.content_reviewer_scopes WHERE user_id=auth.uid() AND domain='wellness' AND revoked_at IS NULL)) $$;
CREATE FUNCTION public.wellness_approved(_version_id uuid,_locale text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce((SELECT decision='approved' FROM public.wellness_reviews WHERE version_id=_version_id AND locale=_locale ORDER BY created_at DESC,id DESC LIMIT 1),false) $$;
CREATE FUNCTION public.is_adult_user() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_approved_access() AND NOT EXISTS(SELECT 1 FROM public.athletes WHERE user_id=auth.uid() AND age_group<>'adult') AND (EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN('owner','adult_player')) OR EXISTS(SELECT 1 FROM public.team_memberships WHERE user_id=auth.uid() AND role IN('coach','parent'))) $$;
CREATE FUNCTION public.wellness_version_visible(_version_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_approved_access() AND EXISTS(SELECT 1 FROM public.wellness_versions v JOIN public.wellness_cards c ON c.id=v.card_id WHERE v.id=_version_id AND (public.can_author_wellness() OR ((c.audience='all' OR public.is_adult_user()) AND (public.wellness_approved(v.id,'he') OR public.wellness_approved(v.id,'ru') OR public.wellness_approved(v.id,'en'))))) $$;
CREATE POLICY wellness_cards_read ON public.wellness_cards FOR SELECT TO authenticated USING(public.has_approved_access());
CREATE POLICY wellness_versions_read ON public.wellness_versions FOR SELECT TO authenticated USING(public.wellness_version_visible(id));
CREATE POLICY wellness_reviews_read ON public.wellness_reviews FOR SELECT TO authenticated USING(public.wellness_version_visible(version_id));
CREATE FUNCTION public.create_wellness_version(_card_id uuid,_expected_version integer,_texts jsonb,_sources text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c public.wellness_cards; r uuid; BEGIN
 IF NOT public.can_author_wellness() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.wellness_cards WHERE id=_card_id FOR UPDATE; IF c.id IS NULL THEN RAISE EXCEPTION 'Not found'; END IF;
 IF c.current_version<>_expected_version THEN RAISE EXCEPTION 'Version conflict' USING ERRCODE='P0001'; END IF;
 IF jsonb_typeof(_texts)<>'object' OR NOT (_texts ?| ARRAY['he','ru','en']) OR char_length(trim(coalesce(_sources,'')))=0 THEN RAISE EXCEPTION 'Invalid content'; END IF;
 INSERT INTO public.wellness_versions(card_id,version,texts,sources,created_by) VALUES(c.id,c.current_version+1,_texts,trim(_sources),auth.uid()) RETURNING id INTO r;
 UPDATE public.wellness_cards SET current_version=current_version+1 WHERE id=c.id; RETURN r; END $$;
CREATE FUNCTION public.review_wellness_version(_version_id uuid,_locale text,_decision text,_note text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v public.wellness_versions; sid uuid; rid uuid; BEGIN
 IF NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO v FROM public.wellness_versions WHERE id=_version_id; IF v.id IS NULL THEN RAISE EXCEPTION 'Not found'; END IF;
 SELECT id INTO sid FROM public.content_reviewer_scopes WHERE user_id=auth.uid() AND domain='wellness' AND locale=_locale AND revoked_at IS NULL;
 IF sid IS NULL THEN RAISE EXCEPTION 'No reviewer scope' USING ERRCODE='42501'; END IF;
 IF v.created_by=auth.uid() THEN RAISE EXCEPTION 'Authors cannot review own version' USING ERRCODE='42501'; END IF;
 IF NOT (v.texts ? _locale) THEN RAISE EXCEPTION 'Locale missing'; END IF;
 IF coalesce(_decision,'') NOT IN('approved','changes_requested','rejected') OR (_decision<>'approved' AND char_length(trim(coalesce(_note,'')))=0) THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 INSERT INTO public.wellness_reviews(version_id,locale,reviewer_id,scope_id,decision,note) VALUES(v.id,_locale,auth.uid(),sid,_decision,coalesce(_note,'')) RETURNING id INTO rid; RETURN rid; END $$;

CREATE TABLE public.adult_wellness_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,kind text NOT NULL CHECK(kind IN('personal_goal','professional_plan')),title text NOT NULL CHECK(char_length(trim(title)) BETWEEN 1 AND 120),body text NOT NULL DEFAULT '' CHECK(char_length(body)<=3000),source text NOT NULL CHECK(source IN('self','entered_from_professional','user_provided_document')),professional_label text NOT NULL DEFAULT '' CHECK(char_length(professional_label)<=120),created_at timestamptz NOT NULL DEFAULT now(),archived_at timestamptz,CHECK(kind='professional_plan' OR source='self'),CHECK(kind='personal_goal' OR source<>'self'));
GRANT SELECT ON public.adult_wellness_items TO authenticated;GRANT ALL ON public.adult_wellness_items TO service_role;
ALTER TABLE public.adult_wellness_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY adult_wellness_own ON public.adult_wellness_items FOR SELECT TO authenticated USING(user_id=auth.uid() AND public.is_adult_user());
CREATE FUNCTION public.save_adult_wellness_item(_id uuid,_kind text,_title text,_body text,_source text,_label text,_archive boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r uuid; BEGIN
 IF NOT public.is_adult_user() THEN RAISE EXCEPTION 'Adults only' USING ERRCODE='42501'; END IF;
 IF _id IS NULL THEN INSERT INTO public.adult_wellness_items(user_id,kind,title,body,source,professional_label) VALUES(auth.uid(),_kind,trim(_title),coalesce(_body,''),_source,coalesce(_label,'')) RETURNING id INTO r; RETURN r; END IF;
 UPDATE public.adult_wellness_items SET title=trim(_title),body=coalesce(_body,''),professional_label=coalesce(_label,''),archived_at=CASE WHEN _archive THEN coalesce(archived_at,now()) ELSE NULL END WHERE id=_id AND user_id=auth.uid() RETURNING id INTO r;
 IF r IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF; RETURN r; END $$;

CREATE TABLE public.concern_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL REFERENCES public.teams(id),author_id uuid NOT NULL,category text NOT NULL CHECK(category IN('uncomfortable','talk_to_coach')),body text NOT NULL DEFAULT '' CHECK(char_length(body)<=500),shared_with_staff boolean NOT NULL CHECK(shared_with_staff),created_at timestamptz NOT NULL DEFAULT now(),acknowledged_at timestamptz,acknowledged_by uuid);
GRANT SELECT ON public.concern_requests TO authenticated;GRANT ALL ON public.concern_requests TO service_role;
ALTER TABLE public.concern_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY concern_read ON public.concern_requests FOR SELECT TO authenticated USING(public.has_approved_access() AND (author_id=auth.uid() OR public.is_team_staff(team_id)));
CREATE FUNCTION public.raise_concern(_team_id uuid,_category text,_body text,_share boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r uuid; BEGIN
 IF NOT public.has_approved_access() OR NOT public.can_access_team(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _share IS NOT TRUE THEN RAISE EXCEPTION 'Explicit sharing required'; END IF;
 IF (SELECT count(*) FROM public.concern_requests WHERE author_id=auth.uid() AND created_at>now()-interval '1 hour')>=5 THEN RAISE EXCEPTION 'Too many requests' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.concern_requests(team_id,author_id,category,body,shared_with_staff) VALUES(_team_id,auth.uid(),_category,left(coalesce(_body,''),500),true) RETURNING id INTO r;
 PERFORM public.notify_team(_team_id,'concern_raised',r,true); RETURN r; END $$;
CREATE FUNCTION public.acknowledge_concern(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 UPDATE public.concern_requests SET acknowledged_at=now(),acknowledged_by=auth.uid() WHERE id=_id AND acknowledged_at IS NULL AND public.is_team_staff(team_id) AND public.has_approved_access(); IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF; END $$;

REVOKE EXECUTE ON FUNCTION public.can_author_wellness(),public.wellness_approved(uuid,text),public.is_adult_user(),public.wellness_version_visible(uuid),public.create_wellness_version(uuid,integer,jsonb,text),public.review_wellness_version(uuid,text,text,text),public.save_adult_wellness_item(uuid,text,text,text,text,text,boolean),public.raise_concern(uuid,text,text,boolean),public.acknowledge_concern(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.can_author_wellness(),public.wellness_approved(uuid,text),public.is_adult_user(),public.wellness_version_visible(uuid),public.create_wellness_version(uuid,integer,jsonb,text),public.review_wellness_version(uuid,text,text,text),public.save_adult_wellness_item(uuid,text,text,text,text,text,boolean),public.raise_concern(uuid,text,text,boolean),public.acknowledge_concern(uuid) TO authenticated,service_role;
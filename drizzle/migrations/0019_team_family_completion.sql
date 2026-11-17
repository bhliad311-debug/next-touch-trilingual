ALTER TABLE public.attendance_history ADD COLUMN reason text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.record_attendance_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN NEW.marked_at=now(); NEW.marked_by=COALESCE(auth.uid(),NEW.marked_by); INSERT INTO public.attendance_history(session_id,athlete_id,team_id,state,actor_id,reason) VALUES(NEW.session_id,NEW.athlete_id,NEW.team_id,NEW.state,NEW.marked_by,coalesce(current_setting('next_touch.reason',true),'')); RETURN NEW; END $$;
ALTER TABLE public.team_sessions ADD COLUMN cancelled_at timestamptz, ADD COLUMN cancelled_by uuid, ADD COLUMN cancel_reason text NOT NULL DEFAULT '';
ALTER TABLE public.announcements ADD COLUMN archived_at timestamptz, ADD COLUMN archived_by uuid;

CREATE TABLE public.record_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),team_id uuid NOT NULL,entity text NOT NULL CHECK(entity IN('athlete','session','announcement')),entity_id uuid NOT NULL,actor_id uuid,before jsonb NOT NULL,after jsonb NOT NULL,reason text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.record_history TO authenticated; GRANT ALL ON public.record_history TO service_role; ALTER TABLE public.record_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY record_history_read ON public.record_history FOR SELECT TO authenticated USING(public.is_team_staff(team_id));
CREATE FUNCTION public.track_record_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.team_id IS DISTINCT FROM OLD.team_id THEN RAISE EXCEPTION 'Team scope cannot change'; END IF;
 IF TG_TABLE_NAME='team_sessions' AND OLD.cancelled_at IS NOT NULL AND to_jsonb(NEW)-'cancelled_at'-'cancelled_by'-'cancel_reason' IS DISTINCT FROM to_jsonb(OLD)-'cancelled_at'-'cancelled_by'-'cancel_reason' THEN RAISE EXCEPTION 'Cancelled session is read-only'; END IF;
 INSERT INTO public.record_history(team_id,entity,entity_id,actor_id,before,after,reason) VALUES(NEW.team_id,CASE TG_TABLE_NAME WHEN 'athletes' THEN 'athlete' WHEN 'team_sessions' THEN 'session' ELSE 'announcement' END,NEW.id,auth.uid(),to_jsonb(OLD),to_jsonb(NEW),coalesce(current_setting('next_touch.reason',true),''));
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.track_record_change() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER athletes_history BEFORE UPDATE ON public.athletes FOR EACH ROW EXECUTE FUNCTION public.track_record_change();
CREATE TRIGGER sessions_history BEFORE UPDATE ON public.team_sessions FOR EACH ROW EXECUTE FUNCTION public.track_record_change();
CREATE TRIGGER announcements_history BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.track_record_change();

-- Attendance only through this RPC: changing an existing mark is a correction and needs a reason.
CREATE FUNCTION public.mark_attendance(_session_id uuid,_athlete_id uuid,_state text,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s public.team_sessions; a public.athletes; prev text; BEGIN
 SELECT * INTO s FROM public.team_sessions WHERE id=_session_id; SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
 IF s.id IS NULL OR a.id IS NULL OR a.team_id<>s.team_id OR NOT public.is_team_staff(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF s.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Session cancelled'; END IF;
 IF _state NOT IN('attended','absent','not_marked') THEN RAISE EXCEPTION 'Invalid state'; END IF;
 SELECT state INTO prev FROM public.attendance WHERE session_id=s.id AND athlete_id=a.id FOR UPDATE;
 IF prev IS NOT NULL AND prev<>'not_marked' AND prev<>_state AND char_length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Correction reason required'; END IF;
 PERFORM set_config('next_touch.reason',coalesce(_reason,''),true);
 INSERT INTO public.attendance(session_id,athlete_id,team_id,organization_id,state,marked_by) VALUES(s.id,a.id,s.team_id,s.organization_id,_state,auth.uid()) ON CONFLICT(session_id,athlete_id) DO UPDATE SET state=EXCLUDED.state;
 PERFORM set_config('next_touch.reason','',true); END $$;
REVOKE INSERT,UPDATE ON public.attendance FROM authenticated;
CREATE FUNCTION public.update_team_record(_entity text,_id uuid,_patch jsonb,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE team uuid; BEGIN
 IF _entity='athlete' THEN SELECT team_id INTO team FROM public.athletes WHERE id=_id; ELSIF _entity='session' THEN SELECT team_id INTO team FROM public.team_sessions WHERE id=_id; ELSIF _entity='announcement' THEN SELECT team_id INTO team FROM public.announcements WHERE id=_id; END IF;
 IF team IS NULL OR NOT public.is_team_staff(team) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 PERFORM set_config('next_touch.reason',left(coalesce(_reason,''),500),true);
 IF _entity='athlete' THEN UPDATE public.athletes SET name=coalesce(trim(_patch->>'name'),name),grade=CASE WHEN _patch ? 'grade' THEN (_patch->>'grade')::smallint ELSE grade END,active=coalesce((_patch->>'active')::boolean,active) WHERE id=_id;
 ELSIF _entity='session' THEN
  IF (_patch->>'cancel')::boolean THEN IF char_length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Reason required'; END IF; UPDATE public.team_sessions SET cancelled_at=now(),cancelled_by=auth.uid(),cancel_reason=trim(_reason) WHERE id=_id AND cancelled_at IS NULL; IF NOT FOUND THEN RAISE EXCEPTION 'Already cancelled'; END IF;
  ELSE UPDATE public.team_sessions SET title=coalesce(trim(_patch->>'title'),title),starts_at=coalesce((_patch->>'starts_at')::timestamptz,starts_at),minutes=coalesce((_patch->>'minutes')::integer,minutes),location=coalesce(_patch->>'location',location) WHERE id=_id; END IF;
 ELSE UPDATE public.announcements SET archived_at=now(),archived_by=auth.uid() WHERE id=_id AND archived_at IS NULL; END IF;
 PERFORM set_config('next_touch.reason','',true); END $$;

-- Withdrawal is always possible for an active guardian of a purpose previously granted.
CREATE FUNCTION public.withdraw_athlete_consent(_athlete_id uuid,_purpose text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE g public.guardian_links; last public.consent_history; r uuid; BEGIN
 IF NOT public.is_linked_guardian(_athlete_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO g FROM public.guardian_links WHERE athlete_id=_athlete_id AND guardian_id=auth.uid() AND revoked_at IS NULL;
 SELECT * INTO last FROM public.consent_history WHERE athlete_id=_athlete_id AND purpose=_purpose ORDER BY signed_at DESC LIMIT 1;
 IF last.id IS NULL OR NOT last.granted THEN RAISE EXCEPTION 'Nothing to withdraw'; END IF;
 INSERT INTO public.consent_history(athlete_id,team_id,organization_id,guardian_link_id,text_id,purpose,version,text_snapshot,locale,granted,signer_id) VALUES(g.athlete_id,g.team_id,g.organization_id,g.id,last.text_id,last.purpose,last.version,last.text_snapshot,last.locale,false,auth.uid()) RETURNING id INTO r; RETURN r; END $$;

CREATE TABLE public.organization_settings(organization_id uuid PRIMARY KEY REFERENCES public.organizations(id),operator_contact text CHECK(operator_contact IS NULL OR char_length(trim(operator_contact)) BETWEEN 3 AND 300),retention_policy text CHECK(retention_policy IS NULL OR char_length(trim(retention_policy)) BETWEEN 3 AND 3000),updated_by uuid NOT NULL,updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.organization_settings TO authenticated; GRANT ALL ON public.organization_settings TO service_role; ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_settings_read ON public.organization_settings FOR SELECT TO authenticated USING(public.has_approved_access());
CREATE TABLE public.organization_settings_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL,operator_contact text,retention_policy text,actor_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.organization_settings_history TO authenticated; GRANT ALL ON public.organization_settings_history TO service_role; ALTER TABLE public.organization_settings_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_settings_history_read ON public.organization_settings_history FOR SELECT TO authenticated USING(public.is_approved_owner());
CREATE FUNCTION public.set_organization_settings(_contact text,_retention text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE org uuid; BEGIN
 IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF; SELECT id INTO org FROM public.organizations;
 INSERT INTO public.organization_settings(organization_id,operator_contact,retention_policy,updated_by) VALUES(org,nullif(trim(_contact),''),nullif(trim(_retention),''),auth.uid()) ON CONFLICT(organization_id) DO UPDATE SET operator_contact=EXCLUDED.operator_contact,retention_policy=EXCLUDED.retention_policy,updated_by=EXCLUDED.updated_by,updated_at=now();
 INSERT INTO public.organization_settings_history(organization_id,operator_contact,retention_policy,actor_id) VALUES(org,nullif(trim(_contact),''),nullif(trim(_retention),''),auth.uid()); END $$;

CREATE TABLE public.notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,kind text NOT NULL CHECK(kind IN('announcement','session_cancelled','guardian_invitation','consent_recorded','report_submitted','plan_active')),team_id uuid,target_id uuid,created_at timestamptz NOT NULL DEFAULT now(),read_at timestamptz);
CREATE INDEX notifications_user_idx ON public.notifications(user_id,created_at DESC);
GRANT SELECT ON public.notifications TO authenticated; GRANT ALL ON public.notifications TO service_role; ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_own ON public.notifications FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE FUNCTION public.mark_notifications_read(_ids uuid[]) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE n integer; BEGIN UPDATE public.notifications SET read_at=now() WHERE user_id=auth.uid() AND read_at IS NULL AND (_ids IS NULL OR id=ANY(_ids)); GET DIAGNOSTICS n=ROW_COUNT; RETURN n; END $$;
CREATE FUNCTION public.notify_team(_team uuid,_kind text,_target uuid,_staff_only boolean) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO public.notifications(user_id,kind,team_id,target_id) SELECT DISTINCT u,_kind,_team,_target FROM (
  SELECT m.user_id u FROM public.team_memberships m JOIN public.account_access x ON x.user_id=m.user_id AND x.state='approved' WHERE m.team_id=_team AND (NOT _staff_only OR m.role='coach')
  UNION SELECT g.guardian_id FROM public.guardian_links g JOIN public.athletes a ON a.id=g.athlete_id AND a.active WHERE g.team_id=_team AND g.revoked_at IS NULL AND NOT _staff_only) q WHERE u IS DISTINCT FROM auth.uid() $$;
CREATE FUNCTION public.notify_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_TABLE_NAME='announcements' THEN PERFORM public.notify_team(NEW.team_id,'announcement',NEW.id,false);
 ELSIF TG_TABLE_NAME='team_sessions' THEN IF NEW.cancelled_at IS NOT NULL AND OLD.cancelled_at IS NULL THEN PERFORM public.notify_team(NEW.team_id,'session_cancelled',NEW.id,false); END IF;
 ELSIF TG_TABLE_NAME='guardian_invitations' THEN INSERT INTO public.notifications(user_id,kind,team_id,target_id) VALUES(NEW.guardian_id,'guardian_invitation',NEW.team_id,NEW.id);
 ELSIF TG_TABLE_NAME='consent_history' THEN PERFORM public.notify_team(NEW.team_id,'consent_recorded',NEW.id,true);
 ELSIF TG_TABLE_NAME='dev_reports' THEN IF NEW.state='submitted' AND (TG_OP='INSERT' OR OLD.state='draft') THEN PERFORM public.notify_team(NEW.team_id,'report_submitted',NEW.id,true); END IF;
 ELSIF TG_TABLE_NAME='dev_plan_versions' THEN IF NEW.status='active' AND OLD.status<>'active' THEN INSERT INTO public.notifications(user_id,kind,team_id,target_id) SELECT DISTINCT u,'plan_active',NEW.team_id,NEW.id FROM (SELECT a.user_id u FROM public.dev_plans p JOIN public.athletes a ON a.id=p.athlete_id WHERE p.id=NEW.plan_id UNION SELECT g.guardian_id FROM public.dev_plans p JOIN public.guardian_links g ON g.athlete_id=p.athlete_id AND g.revoked_at IS NULL WHERE p.id=NEW.plan_id) q WHERE u IS NOT NULL; END IF;
 END IF; RETURN NULL; END $$;
REVOKE ALL ON FUNCTION public.notify_trigger(),public.notify_team(uuid,text,uuid,boolean) FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notify_announcement AFTER INSERT ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.notify_trigger();
CREATE TRIGGER notify_session AFTER UPDATE ON public.team_sessions FOR EACH ROW EXECUTE FUNCTION public.notify_trigger();
CREATE TRIGGER notify_invitation AFTER INSERT ON public.guardian_invitations FOR EACH ROW EXECUTE FUNCTION public.notify_trigger();
CREATE TRIGGER notify_consent AFTER INSERT ON public.consent_history FOR EACH ROW EXECUTE FUNCTION public.notify_trigger();
CREATE TRIGGER notify_report AFTER INSERT OR UPDATE ON public.dev_reports FOR EACH ROW EXECUTE FUNCTION public.notify_trigger();
CREATE TRIGGER notify_plan AFTER UPDATE ON public.dev_plan_versions FOR EACH ROW EXECUTE FUNCTION public.notify_trigger();
REVOKE ALL ON FUNCTION public.mark_attendance(uuid,uuid,text,text),public.update_team_record(text,uuid,jsonb,text),public.withdraw_athlete_consent(uuid,text),public.set_organization_settings(text,text),public.mark_notifications_read(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mark_attendance(uuid,uuid,text,text),public.update_team_record(text,uuid,jsonb,text),public.withdraw_athlete_consent(uuid,text),public.set_organization_settings(text,text),public.mark_notifications_read(uuid[]) TO authenticated;
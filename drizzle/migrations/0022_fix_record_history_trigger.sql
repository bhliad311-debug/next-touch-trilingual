CREATE OR REPLACE FUNCTION public.track_record_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.team_id IS DISTINCT FROM OLD.team_id THEN RAISE EXCEPTION 'Team scope cannot change'; END IF;
 IF TG_TABLE_NAME='team_sessions' THEN
  IF (to_jsonb(OLD)->>'cancelled_at') IS NOT NULL AND to_jsonb(NEW)-'cancelled_at'-'cancelled_by'-'cancel_reason' IS DISTINCT FROM to_jsonb(OLD)-'cancelled_at'-'cancelled_by'-'cancel_reason' THEN RAISE EXCEPTION 'Cancelled session is read-only'; END IF;
 END IF;
 INSERT INTO public.record_history(team_id,entity,entity_id,actor_id,before,after,reason) VALUES(NEW.team_id,CASE TG_TABLE_NAME WHEN 'athletes' THEN 'athlete' WHEN 'team_sessions' THEN 'session' ELSE 'announcement' END,NEW.id,auth.uid(),to_jsonb(OLD),to_jsonb(NEW),coalesce(current_setting('next_touch.reason',true),''));
 RETURN NEW; END $$;
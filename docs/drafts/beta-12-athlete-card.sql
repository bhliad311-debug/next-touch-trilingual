-- Draft only; depends on 02B, 03 and 10. Private roster-scoped card, not a public profile.
BEGIN;
CREATE TABLE public.athlete_cards(
 athlete_id uuid PRIMARY KEY REFERENCES public.athletes(id),
 position text CHECK(position IN ('setter','outside','opposite','middle','libero','learning')),
 jersey integer CHECK(jersey BETWEEN 1 AND 99),
 dominant_hand text CHECK(dominant_hand IN ('left','right')), hitting_arm text CHECK(hitting_arm IN ('left','right')),
 accent text NOT NULL DEFAULT 'cobalt' CHECK(accent IN ('cobalt','lime','mint','violet')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0)
);
CREATE TABLE public.athlete_numeric_goals(
 athlete_id uuid PRIMARY KEY REFERENCES public.athletes(id),
 metric text NOT NULL CHECK(metric IN ('approach_touch','approach_jump','block_touch','block_jump')),
 method text NOT NULL CHECK(method IN ('wall','vane','tape','other')),
 shoes text NOT NULL CHECK(shoes IN ('shoes','barefoot')),
 target integer NOT NULL CHECK(target BETWEEN 1 AND 400),
 baseline integer CHECK(baseline BETWEEN 0 AND 400), due_on date,
 active boolean NOT NULL DEFAULT true, revision integer NOT NULL CHECK(revision>0)
);
CREATE TABLE public.athlete_card_receipts(
 operation_id uuid PRIMARY KEY, athlete_id uuid NOT NULL REFERENCES public.athletes(id),
 actor uuid NOT NULL,payload jsonb NOT NULL,result jsonb NOT NULL,previous jsonb,created_at timestamptz NOT NULL DEFAULT now()
);
-- Generic internal updates; not push, e-mail or an external delivery queue.
CREATE TABLE public.athlete_card_updates(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),athlete_id uuid NOT NULL REFERENCES public.athletes(id),
 kind text NOT NULL CHECK(kind IN ('goal_changed','measurement_shared','workout_assigned')),
 target_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX athlete_card_updates_subject ON public.athlete_card_updates(athlete_id,created_at DESC);
CREATE TABLE public.athlete_card_reads(
 update_id uuid NOT NULL REFERENCES public.athlete_card_updates(id) ON DELETE CASCADE,user_id uuid NOT NULL,
 read_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(update_id,user_id)
);
ALTER TABLE public.athlete_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_numeric_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_card_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_card_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_card_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.athlete_cards,public.athlete_numeric_goals,public.athlete_card_receipts,public.athlete_card_updates,public.athlete_card_reads FROM PUBLIC,anon,authenticated;

-- Exact comparable published test series, no guesses from private or different-method measurements.
CREATE FUNCTION public.card_best(_athlete uuid,_metric text,_method text,_shoes text) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT max(v - CASE WHEN _metric IN ('approach_jump','block_jump') THEN j.reach ELSE 0 END)
 FROM public.jump_tests j CROSS JOIN LATERAL unnest(CASE WHEN _metric IN ('approach_touch','approach_jump') THEN j.approach ELSE j.block END) v
 WHERE j.athlete_id=_athlete AND j.published AND j.method=_method AND j.shoes=_shoes
 AND _metric IN ('approach_touch','approach_jump','block_touch','block_jump')
$$;
CREATE FUNCTION public.card_can_read(_athlete uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.jump_subject_ok(_athlete) AND (public.jump_tests_staff(_athlete) OR public.can_view_published_progress(_athlete))
$$;
CREATE FUNCTION public.card_update_visible(_update uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.athlete_card_updates u WHERE u.id=_update AND public.card_can_read(u.athlete_id)
 AND (public.is_athlete_self(u.athlete_id) OR public.is_linked_guardian(u.athlete_id))
 AND (u.kind='goal_changed' OR (u.kind='measurement_shared' AND EXISTS(SELECT 1 FROM public.jump_tests j WHERE j.id=u.target_id AND j.athlete_id=u.athlete_id AND j.published))
 OR (u.kind='workout_assigned' AND EXISTS(SELECT 1 FROM public.workout_assignment_recipients r JOIN public.workout_assignments a ON a.id=r.assignment_id
 WHERE r.id=u.target_id AND r.athlete_id=u.athlete_id AND a.source_kind<>'self' AND a.cancelled_at IS NULL AND NOT EXISTS(SELECT 1 FROM public.team_sessions s WHERE s.id=a.session_id AND s.cancelled_at IS NOT NULL)))))
$$;
CREATE FUNCTION public.read_athlete_card(_athlete uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.athletes; c public.athlete_cards; g public.athlete_numeric_goals; staff boolean; self boolean; week_start date; today date; attended integer; marked integer; workouts integer; tests integer; inbox jsonb; history jsonb; best integer;
BEGIN
 IF NOT public.card_can_read(_athlete) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.athletes WHERE id=_athlete;
 SELECT * INTO c FROM public.athlete_cards WHERE athlete_id=_athlete;
 SELECT * INTO g FROM public.athlete_numeric_goals WHERE athlete_id=_athlete;
 staff:=public.jump_tests_staff(_athlete); self:=public.is_athlete_self(_athlete);
 today:=(now() AT TIME ZONE 'Asia/Jerusalem')::date;
 week_start:=today-extract(dow from today)::integer;
 SELECT count(*) FILTER(WHERE x.state='attended'),count(*) FILTER(WHERE x.state IN ('attended','absent')) INTO attended,marked
 FROM public.attendance x JOIN public.team_sessions s ON s.id=x.session_id WHERE x.athlete_id=_athlete AND s.cancelled_at IS NULL
 AND (s.starts_at AT TIME ZONE 'Asia/Jerusalem')::date BETWEEN week_start AND today AND s.starts_at<=now();
 SELECT count(*) INTO workouts FROM public.workout_assignment_recipients r JOIN public.workout_assignments w ON w.id=r.assignment_id
 WHERE r.athlete_id=_athlete AND r.state='completed' AND w.cancelled_at IS NULL AND w.source_kind<>'self'
 AND NOT EXISTS(SELECT 1 FROM public.team_sessions s WHERE s.id=w.session_id AND s.cancelled_at IS NOT NULL)
 AND r.completed_at<=now() AND (r.completed_at AT TIME ZONE 'Asia/Jerusalem')::date BETWEEN week_start AND today;
 SELECT count(*) INTO tests FROM public.jump_tests j WHERE j.athlete_id=_athlete AND j.published AND j.observed_on BETWEEN week_start AND today;
 best:=CASE WHEN g.active THEN public.card_best(_athlete,g.metric,g.method,g.shoes) ELSE NULL END;
 SELECT coalesce(jsonb_agg(to_jsonb(u) ORDER BY u."createdAt" DESC,u.id),'[]') INTO inbox FROM (
 SELECT u.id,u.kind,u.created_at AS "createdAt",r.read_at IS NOT NULL AS read FROM public.athlete_card_updates u LEFT JOIN public.athlete_card_reads r ON r.update_id=u.id AND r.user_id=auth.uid()
 WHERE u.athlete_id=_athlete AND public.card_update_visible(u.id) ORDER BY u.created_at DESC,u.id LIMIT 20) u;
 SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h."changedAt" DESC),'[]') INTO history FROM (
 SELECT r.created_at AS "changedAt",r.result->>'metric' AS metric,(r.result->>'target')::integer AS target,r.result->>'method' AS method,r.result->>'shoes' AS shoes,(r.result->>'active')::boolean AS active
 FROM public.athlete_card_receipts r WHERE r.athlete_id=_athlete AND r.payload->>0='goal' ORDER BY r.created_at DESC LIMIT 20) h;
 RETURN jsonb_build_object('name',a.name,'staff',staff,'self',self,'profile',jsonb_build_object('position',c.position,'jersey',c.jersey,'dominantHand',c.dominant_hand,'hittingArm',c.hitting_arm,'accent',coalesce(c.accent,'cobalt'),'revision',coalesce(c.revision,0)),
 'goal',CASE WHEN g.athlete_id IS NULL THEN NULL ELSE jsonb_build_object('metric',g.metric,'method',g.method,'shoes',g.shoes,'target',g.target,'baseline',CASE WHEN EXISTS(SELECT 1 FROM public.jump_tests j CROSS JOIN LATERAL unnest(CASE WHEN g.metric IN ('approach_touch','approach_jump') THEN j.approach ELSE j.block END) v WHERE j.athlete_id=_athlete AND j.published AND j.method=g.method AND j.shoes=g.shoes AND v-CASE WHEN g.metric IN ('approach_jump','block_jump') THEN j.reach ELSE 0 END=g.baseline) THEN g.baseline ELSE NULL END,'dueOn',g.due_on,'active',g.active,'revision',g.revision,'best',best) END,
 'week',jsonb_build_object('from',week_start,'to',today,'attended',attended,'marked',marked,'workouts',workouts,'tests',tests),
 'updates',inbox,'history',history);
END $$;

-- The write locks the athlete row to serialize both profile and goal edits. The complete payload is replay checked.
CREATE FUNCTION public.save_athlete_card(_athlete uuid,_operation uuid,_revision integer,_position text,_jersey integer,_hand text,_arm text,_accent text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.athlete_cards; r public.athlete_card_receipts; payload jsonb; result jsonb;
BEGIN
 IF NOT public.card_can_read(_athlete) OR NOT(public.jump_tests_staff(_athlete) OR public.is_athlete_self(_athlete)) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation IS NULL OR _revision IS NULL OR _revision<0 THEN RAISE EXCEPTION 'Invalid revision'; END IF;
 PERFORM 1 FROM public.athletes WHERE id=_athlete FOR UPDATE;
 PERFORM pg_advisory_xact_lock(hashtextextended(_operation::text,0));
 IF NOT public.card_can_read(_athlete) OR NOT(public.jump_tests_staff(_athlete) OR public.is_athlete_self(_athlete)) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.athlete_cards WHERE athlete_id=_athlete;
 IF NOT public.jump_tests_staff(_athlete) AND (c.position IS DISTINCT FROM _position OR c.jersey IS DISTINCT FROM _jersey OR c.dominant_hand IS DISTINCT FROM _hand OR c.hitting_arm IS DISTINCT FROM _arm) THEN RAISE EXCEPTION 'Staff fields' USING ERRCODE='42501'; END IF;
 payload:=jsonb_build_array('profile',_athlete,_revision,_position,_jersey,_hand,_arm,_accent);
 SELECT * INTO r FROM public.athlete_card_receipts WHERE operation_id=_operation;
 IF FOUND THEN IF r.actor IS DISTINCT FROM auth.uid() OR r.payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN r.result; END IF;
 IF coalesce(c.revision,0)<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 INSERT INTO public.athlete_cards VALUES(_athlete,_position,_jersey,_hand,_arm,_accent,_revision+1)
 ON CONFLICT(athlete_id) DO UPDATE SET position=excluded.position,jersey=excluded.jersey,dominant_hand=excluded.dominant_hand,hitting_arm=excluded.hitting_arm,accent=excluded.accent,revision=excluded.revision;
 result:=jsonb_build_object('revision',_revision+1);
 INSERT INTO public.athlete_card_receipts(operation_id,athlete_id,actor,payload,result,previous) VALUES(_operation,_athlete,auth.uid(),payload,result,CASE WHEN c.revision IS NULL THEN NULL ELSE to_jsonb(c) END);
 RETURN result;
END $$;
CREATE FUNCTION public.save_numeric_goal(_athlete uuid,_operation uuid,_revision integer,_metric text,_method text,_shoes text,_target integer,_due date,_active boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g public.athlete_numeric_goals; r public.athlete_card_receipts; payload jsonb; result jsonb; b integer;
BEGIN
 IF NOT public.jump_tests_staff(_athlete) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation IS NULL OR _revision IS NULL OR _revision<0 OR (_due IS NOT NULL AND (_due<'2000-01-01' OR _due>'2100-01-01')) THEN RAISE EXCEPTION 'Invalid goal'; END IF;
 PERFORM 1 FROM public.athletes WHERE id=_athlete FOR UPDATE;
 PERFORM pg_advisory_xact_lock(hashtextextended(_operation::text,0));
 IF NOT public.jump_tests_staff(_athlete) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 payload:=jsonb_build_array('goal',_athlete,_revision,_metric,_method,_shoes,_target,_due,_active);
 SELECT * INTO r FROM public.athlete_card_receipts WHERE operation_id=_operation;
 IF FOUND THEN IF r.actor IS DISTINCT FROM auth.uid() OR r.payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN r.result; END IF;
 SELECT * INTO g FROM public.athlete_numeric_goals WHERE athlete_id=_athlete;
 IF coalesce(g.revision,0)<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 -- The baseline is an honest published snapshot; a different series starts a separate baseline.
 b:=CASE WHEN g.revision IS NOT NULL AND g.active AND _active AND g.metric=_metric AND g.method=_method AND g.shoes=_shoes THEN g.baseline ELSE public.card_best(_athlete,_metric,_method,_shoes) END;
 INSERT INTO public.athlete_numeric_goals VALUES(_athlete,_metric,_method,_shoes,_target,b,_due,_active,_revision+1)
 ON CONFLICT(athlete_id) DO UPDATE SET metric=excluded.metric,method=excluded.method,shoes=excluded.shoes,target=excluded.target,baseline=excluded.baseline,due_on=excluded.due_on,active=excluded.active,revision=excluded.revision;
 result:=jsonb_build_object('revision',_revision+1,'metric',_metric,'method',_method,'shoes',_shoes,'target',_target,'active',_active);
 INSERT INTO public.athlete_card_receipts(operation_id,athlete_id,actor,payload,result,previous) VALUES(_operation,_athlete,auth.uid(),payload,result,CASE WHEN g.revision IS NULL THEN NULL ELSE to_jsonb(g) END);
 INSERT INTO public.athlete_card_updates(athlete_id,kind,target_id) VALUES(_athlete,'goal_changed',_athlete);
 RETURN result;
END $$;
CREATE FUNCTION public.card_measurement_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.published AND (TG_OP='INSERT' OR NOT OLD.published) THEN INSERT INTO public.athlete_card_updates(athlete_id,kind,target_id) VALUES(NEW.athlete_id,'measurement_shared',NEW.id); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER card_measurement_update AFTER INSERT OR UPDATE ON public.jump_tests FOR EACH ROW EXECUTE FUNCTION public.card_measurement_update();
CREATE FUNCTION public.card_workout_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.workout_assignments a WHERE a.id=NEW.assignment_id AND a.source_kind<>'self') THEN INSERT INTO public.athlete_card_updates(athlete_id,kind,target_id) VALUES(NEW.athlete_id,'workout_assigned',NEW.id); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER card_workout_update AFTER INSERT ON public.workout_assignment_recipients FOR EACH ROW EXECUTE FUNCTION public.card_workout_update();
CREATE FUNCTION public.mark_card_update_read(_update uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.card_update_visible(_update) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 INSERT INTO public.athlete_card_reads(update_id,user_id) VALUES(_update,auth.uid()) ON CONFLICT DO NOTHING;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.card_best(uuid,text,text,text),public.card_can_read(uuid),public.card_update_visible(uuid),public.read_athlete_card(uuid),public.save_athlete_card(uuid,uuid,integer,text,integer,text,text,text),public.save_numeric_goal(uuid,uuid,integer,text,text,text,integer,date,boolean),public.card_measurement_update(),public.card_workout_update(),public.mark_card_update_read(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_athlete_card(uuid),public.save_athlete_card(uuid,uuid,integer,text,integer,text,text,text),public.save_numeric_goal(uuid,uuid,integer,text,text,text,integer,date,boolean),public.mark_card_update_read(uuid) TO authenticated;
COMMIT;
-- Rollback only (destructive, backup and restore first):
-- DROP TRIGGER card_measurement_update ON public.jump_tests;
-- DROP TRIGGER card_workout_update ON public.workout_assignment_recipients;
-- DROP FUNCTION public.mark_card_update_read(uuid),public.card_workout_update(),public.card_measurement_update(),public.save_numeric_goal(uuid,uuid,integer,text,text,text,integer,date,boolean),public.save_athlete_card(uuid,uuid,integer,text,integer,text,text,text),public.read_athlete_card(uuid),public.card_update_visible(uuid),public.card_can_read(uuid),public.card_best(uuid,text,text,text);
-- DROP TABLE public.athlete_card_reads,public.athlete_card_updates,public.athlete_card_receipts,public.athlete_numeric_goals,public.athlete_cards;

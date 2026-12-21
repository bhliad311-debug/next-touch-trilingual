-- Draft only. Install after 02B; replaces the unimplemented Sprint 11 scalar proposal for paired jump tests.
-- One explicit measurement session, not a calendar event and never paired by date.
BEGIN;
CREATE TABLE public.jump_tests(
 id uuid PRIMARY KEY, athlete_id uuid NOT NULL REFERENCES public.athletes(id),
 observed_on date NOT NULL, shoes text NOT NULL CHECK(shoes IN ('shoes','barefoot')),
 method text NOT NULL CHECK(method IN ('wall','vane','tape','other')),
 reach integer NOT NULL CHECK(reach BETWEEN 1 AND 400),
 approach integer[] NOT NULL, block integer[] NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 published boolean NOT NULL, revision integer NOT NULL CHECK(revision>=1),
 CHECK(cardinality(approach) BETWEEN 0 AND 6 AND cardinality(block) BETWEEN 0 AND 6
 AND cardinality(approach)+cardinality(block)>0
 AND coalesce(array_ndims(approach),1)=1 AND coalesce(array_ndims(block),1)=1
 AND array_position(approach,NULL) IS NULL AND array_position(block,NULL) IS NULL
 AND reach<=ALL(approach) AND reach<=ALL(block) AND 400>=ALL(approach) AND 400>=ALL(block))
);
CREATE TABLE public.jump_test_receipts(
 operation_id uuid PRIMARY KEY, test_id uuid NOT NULL REFERENCES public.jump_tests(id),
 actor uuid NOT NULL, payload jsonb NOT NULL, result jsonb NOT NULL, previous jsonb,
 reason text, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.jump_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jump_test_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.jump_tests, public.jump_test_receipts FROM PUBLIC,anon,authenticated;
CREATE INDEX jump_tests_athlete_date ON public.jump_tests(athlete_id,observed_on DESC,created_at DESC,id);

CREATE FUNCTION public.jump_subject_ok(_athlete uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete AND a.active
 AND public.athlete_band_ok(a.id)
 AND (a.age_group='adult' OR (public.athlete_permission_state(a.id,'data')='granted'
 AND public.athlete_permission_state(a.id,'participation')='granted'
 AND public.child_documents_state(a.id)='current')))
$$;
CREATE FUNCTION public.jump_tests_staff(_athlete uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.jump_subject_ok(_athlete) AND EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete AND public.is_team_staff(a.team_id))
$$;
CREATE FUNCTION public.read_jump_tests(_athlete uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE staff boolean:=public.jump_tests_staff(_athlete);
BEGIN
 IF NOT public.jump_subject_ok(_athlete) OR NOT(staff OR public.can_view_published_progress(_athlete)) THEN
 RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(t)-'athlete_id' ORDER BY observed_on DESC,created_at DESC,id),'[]'::jsonb)
 FROM (SELECT * FROM public.jump_tests WHERE athlete_id=_athlete AND (staff OR published) ORDER BY observed_on DESC,created_at DESC,id LIMIT 200) t);
END $$;
CREATE FUNCTION public.save_jump_test(_athlete uuid,_id uuid,_operation uuid,_revision integer,_date date,_shoes text,_method text,_reach integer,_approach integer[],_block integer[],_published boolean,_reason text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old public.jump_tests; receipt public.jump_test_receipts; payload jsonb; result jsonb;
BEGIN
 IF NOT public.jump_tests_staff(_athlete) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation IS NULL OR _id IS NULL OR _revision IS NULL OR _revision<0 OR _date IS NULL OR _date<'2000-01-01' OR _date>(now() AT TIME ZONE 'Asia/Jerusalem')::date
 OR (_revision>0 AND (length(trim(coalesce(_reason,''))) NOT BETWEEN 3 AND 500)) THEN RAISE EXCEPTION 'Invalid test'; END IF;
 -- Serialize retries for this operation; lock the measurement row for competing corrections.
 PERFORM pg_advisory_xact_lock(hashtextextended(_operation::text,0));
 payload:=jsonb_build_array(_athlete,_id,_revision,_date,_shoes,_method,_reach,_approach,_block,_published,_reason);
 SELECT * INTO receipt FROM public.jump_test_receipts WHERE operation_id=_operation;
 IF FOUND THEN
 IF receipt.actor IS DISTINCT FROM auth.uid() OR receipt.payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF;
 RETURN receipt.result; END IF;
 SELECT * INTO old FROM public.jump_tests WHERE id=_id FOR UPDATE;
 IF FOUND THEN
 IF old.athlete_id<>_athlete OR old.revision<>_revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 UPDATE public.jump_tests SET observed_on=_date,shoes=_shoes,method=_method,reach=_reach,approach=_approach,block=_block,published=_published,revision=revision+1 WHERE id=_id;
 ELSE
 IF _revision<>0 THEN RAISE EXCEPTION 'Conflict'; END IF;
 INSERT INTO public.jump_tests(id,athlete_id,observed_on,shoes,method,reach,approach,block,published,revision) VALUES(_id,_athlete,_date,_shoes,_method,_reach,_approach,_block,_published,1);
 END IF;
 SELECT to_jsonb(t)-'athlete_id' INTO result FROM public.jump_tests t WHERE id=_id;
 INSERT INTO public.jump_test_receipts(operation_id,test_id,actor,payload,result,previous,reason)
 VALUES(_operation,_id,auth.uid(),payload,result,CASE WHEN _revision>0 THEN to_jsonb(old) ELSE NULL END,_reason);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.jump_subject_ok(uuid),public.jump_tests_staff(uuid),public.read_jump_tests(uuid),public.save_jump_test(uuid,uuid,uuid,integer,date,text,text,integer,integer[],integer[],boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_jump_tests(uuid),public.save_jump_test(uuid,uuid,uuid,integer,date,text,text,integer,integer[],integer[],boolean,text) TO authenticated;
COMMIT;
-- Rollback only (destructive; restore proven backup before removing saved records):
-- DROP FUNCTION public.save_jump_test(uuid,uuid,uuid,integer,date,text,text,integer,integer[],integer[],boolean,text);
-- DROP FUNCTION public.read_jump_tests(uuid), public.jump_tests_staff(uuid),public.jump_subject_ok(uuid);
-- DROP TABLE public.jump_test_receipts,public.jump_tests;

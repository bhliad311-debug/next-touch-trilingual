CREATE OR REPLACE FUNCTION public.complete_learn_lesson(_version_id uuid,_locale text,_answers integer[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v public.learn_versions; quiz jsonb; total integer; correct integer=0; i integer; BEGIN
 SELECT * INTO v FROM public.learn_versions WHERE id=_version_id;
 IF v.id IS NULL OR NOT public.learn_version_visible(v.id) OR NOT (public.can_author_learn() OR public.learn_version_approved(v.id,_locale)) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 quiz=coalesce(v.texts->_locale->'quiz','[]'); total=jsonb_array_length(quiz);
 IF coalesce(cardinality(_answers),0)<>total THEN RAISE EXCEPTION 'Answer every question'; END IF;
 FOR i IN 0..total-1 LOOP IF coalesce(quiz->i->>'a',quiz->i->>'answer')::integer=_answers[i+1] THEN correct=correct+1; END IF; END LOOP;
 INSERT INTO public.learn_progress(user_id,version_id,locale,quiz_correct,quiz_total) VALUES(auth.uid(),v.id,_locale,correct,total) ON CONFLICT(user_id,version_id) DO UPDATE SET locale=EXCLUDED.locale,quiz_correct=EXCLUDED.quiz_correct,quiz_total=EXCLUDED.quiz_total,completed_at=now();
 RETURN jsonb_build_object('correct',correct,'total',total); END $$;
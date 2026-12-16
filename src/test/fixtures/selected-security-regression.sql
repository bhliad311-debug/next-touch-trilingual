\set ON_ERROR_STOP on
SELECT set_config('test.uid','11111111-1111-4111-8111-111111111111',false);
SELECT set_config('test.role','authenticated',false);
INSERT INTO public.teams VALUES ('77777777-7777-4777-8777-777777777777');
INSERT INTO public.media_clips VALUES ('22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','adult_private','available',3000);
INSERT INTO public.athletes VALUES ('44444444-4444-4444-8444-444444444444',null,null,'minor','Synthetic child');
CREATE OR REPLACE TRIGGER athlete_account_scope BEFORE INSERT OR UPDATE ON public.athletes FOR EACH ROW EXECUTE FUNCTION public.validate_athlete_account();
DO $$ BEGIN
 BEGIN
  PERFORM public.add_media_annotation('22222222-2222-4222-8222-222222222222',100,'Viewer annotation','learner',null,null);
  RAISE EXCEPTION 'FAIL: viewer created annotation';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF EXISTS(SELECT 1 FROM public.media_annotations) THEN RAISE EXCEPTION 'FAIL: denied annotation was persisted'; END IF;
END $$;
\echo PASS: playback-only viewer cannot add private notes
-- Existing viewer-authored notes stay in history, but no longer grant edit rights.
INSERT INTO public.media_annotations(id,clip_id,body,author_id) VALUES ('55555555-5555-4555-8555-555555555555','22222222-2222-4222-8222-222222222222','Existing note',auth.uid());
DO $$ BEGIN
 BEGIN
  PERFORM public.correct_media_annotation('55555555-5555-4555-8555-555555555555',1,'Changed','learner','Synthetic reason');
  RAISE EXCEPTION 'FAIL: viewer corrected annotation';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF (SELECT body FROM public.media_annotations WHERE id='55555555-5555-4555-8555-555555555555')<>'Existing note' THEN RAISE EXCEPTION 'FAIL: history changed'; END IF;
END $$;
\echo PASS: viewer cannot edit historical private notes
SELECT set_config('test.uid','33333333-3333-4333-8333-333333333333',false);
SELECT public.add_media_annotation('22222222-2222-4222-8222-222222222222',100,'Owner annotation','learner',null,null);
\echo PASS: owner can still annotate
SET ROLE authenticated;
DO $$ BEGIN
 BEGIN
  UPDATE public.athletes SET age_group='adult' WHERE id='44444444-4444-4444-8444-444444444444';
  RAISE EXCEPTION 'FAIL: coach changed child to adult';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF (SELECT age_group FROM public.athletes WHERE id='44444444-4444-4444-8444-444444444444')<>'minor' THEN RAISE EXCEPTION 'FAIL: classification changed'; END IF;
 UPDATE public.athletes SET name='Renamed synthetic child' WHERE id='44444444-4444-4444-8444-444444444444';
END $$;
RESET ROLE;
\echo PASS: direct roster update cannot bypass minor classification; ordinary edits work
DO $$ BEGIN
 IF has_function_privilege('authenticated','public.ai_finish(uuid,text,jsonb,integer,integer,integer,text)','EXECUTE') THEN RAISE EXCEPTION 'FAIL: authenticated can finalize usage'; END IF;
 IF has_function_privilege('anon','public.ai_finish(uuid,text,jsonb,integer,integer,integer,text)','EXECUTE') THEN RAISE EXCEPTION 'FAIL: anon can finalize usage'; END IF;
 IF NOT has_function_privilege('service_role','public.ai_finish(uuid,text,jsonb,integer,integer,integer,text)','EXECUTE') THEN RAISE EXCEPTION 'FAIL: server cannot finalize usage'; END IF;
END $$;
\echo PASS: AI usage finalization is server-only
SET ROLE authenticated;
DO $$ BEGIN
 BEGIN
  PERFORM public.ai_finish('66666666-6666-4666-8666-666666666666','ok','[]',0,0,1,null);
  RAISE EXCEPTION 'FAIL: direct authenticated finalization accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('test.role','service_role',false);
INSERT INTO public.ai_requests(id,user_id,team_id,action,model,prompt_version) VALUES ('66666666-6666-4666-8666-666666666666',auth.uid(),'77777777-7777-4777-8777-777777777777','new_drill','synthetic','test');
DO $$ BEGIN
 BEGIN
  PERFORM public.ai_finish('66666666-6666-4666-8666-666666666666','ok','[]',-50,10,1,null);
  RAISE EXCEPTION 'FAIL: negative tokens accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'ai_bad_usage' THEN RAISE; END IF; END;
 IF (SELECT status FROM public.ai_requests WHERE id='66666666-6666-4666-8666-666666666666')<>'reserved' THEN RAISE EXCEPTION 'FAIL: invalid usage persisted'; END IF;
 PERFORM public.ai_finish('66666666-6666-4666-8666-666666666666','ok','[]',20,10,1,null);
 IF (SELECT input_tokens+output_tokens FROM public.ai_requests WHERE id='66666666-6666-4666-8666-666666666666')<>30 THEN RAISE EXCEPTION 'FAIL: server usage not recorded'; END IF;
END $$;
\echo PASS: negative usage rejected; valid provider usage recorded
-- Legacy negatives cannot offset valid usage; no historical row is rewritten.
INSERT INTO public.ai_requests(user_id,team_id,action,model,prompt_version,input_tokens,output_tokens) VALUES(auth.uid(),'77777777-7777-4777-8777-777777777777','new_drill','synthetic','test',-1000,-1000);
UPDATE public.ai_settings SET monthly_token_ceiling=30;
SELECT set_config('test.role','authenticated',false);
DO $$ BEGIN
 BEGIN
  PERFORM public.ai_reserve('77777777-7777-4777-8777-777777777777','new_drill','synthetic','test');
  RAISE EXCEPTION 'FAIL: historical negatives offset quota';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'ai_ceiling' THEN RAISE; END IF; END;
END $$;
\echo PASS: historical negative usage cannot reduce monthly total
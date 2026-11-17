DO $$ DECLARE f text; BEGIN FOR f IN SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN('save_dev_report','save_dev_plan_version') LOOP
 EXECUTE replace(pg_get_functiondef(f::regprocedure),'''Revision conflict'' USING ERRCODE=''40001''','''Revision conflict'' USING ERRCODE=''P0409''');
END LOOP; END $$;
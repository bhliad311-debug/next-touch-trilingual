-- Stage 17A, scratch target only: checks the prepared invitation switch right after chain.mjs loads it (the synthetic
-- three-language publication exists at that point). Each negative case edits the synthetic publication inside a block
-- that is always rolled back, so the chain continues from an unchanged database.
DO $$
DECLARE u uuid := gen_random_uuid(); r public.app_role;
BEGIN
  FOREACH r IN ARRAY ARRAY['coach','parent','trainee']::public.app_role[] LOOP
    ASSERT public.access_invitation_prerequisites_met(u, r), 'full publication must open ' || r;
    ASSERT NOT public.access_invitation_prerequisites_met(NULL, r), 'unknown account must stay closed';
  END LOOP;
  ASSERT NOT public.access_invitation_prerequisites_met(u, 'owner') AND NOT public.access_invitation_prerequisites_met(u, 'adult_player'), 'other roles must stay closed';
  ASSERT NOT has_function_privilege('authenticated', 'public.access_invitation_prerequisites_met(uuid, public.app_role)', 'EXECUTE')
     AND NOT has_function_privilege('anon', 'public.access_invitation_prerequisites_met(uuid, public.app_role)', 'EXECUTE'), 'app roles must not call the switch';
  BEGIN  -- a missing child explanation in one language closes family roles only
    SET LOCAL session_replication_role = replica;
    UPDATE public.child_explanations SET approved = false WHERE locale = 'ru';
    ASSERT NOT public.access_invitation_prerequisites_met(u, 'parent') AND NOT public.access_invitation_prerequisites_met(u, 'trainee'), 'child explanation missing in ru';
    ASSERT public.access_invitation_prerequisites_met(u, 'coach'), 'coach does not need the child explanation';
    RAISE EXCEPTION 'nt_rollback';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'nt_rollback' THEN RAISE; END IF; END;
  BEGIN  -- one missing notice in one language closes everyone
    SET LOCAL session_replication_role = replica;
    UPDATE public.legal_documents SET approved = false WHERE kind = 'privacy' AND locale = 'en';
    FOREACH r IN ARRAY ARRAY['coach','parent','trainee']::public.app_role[] LOOP
      ASSERT NOT public.access_invitation_prerequisites_met(u, r), 'privacy missing in en must close ' || r;
    END LOOP;
    RAISE EXCEPTION 'nt_rollback';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'nt_rollback' THEN RAISE; END IF; END;
  BEGIN  -- nothing published: the state of the connected backend today
    SET LOCAL session_replication_role = replica;
    UPDATE public.legal_documents SET approved = false; UPDATE public.child_explanations SET approved = false;
    FOREACH r IN ARRAY ARRAY['coach','parent','trainee']::public.app_role[] LOOP
      ASSERT NOT public.access_invitation_prerequisites_met(u, r), 'nothing published must close ' || r;
    END LOOP;
    RAISE EXCEPTION 'nt_rollback';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'nt_rollback' THEN RAISE; END IF; END;
  ASSERT public.access_invitation_prerequisites_met(u, 'parent'), 'rollback must restore the synthetic publication';
  RAISE NOTICE 'stage 17A switch assertions passed';
END $$;

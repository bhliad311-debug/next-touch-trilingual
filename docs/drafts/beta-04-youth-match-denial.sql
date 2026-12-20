-- Build 04 • PROPOSAL ONLY. Not installed. No role, consent wording, release gate or 0028–0030 change.
-- Requires the 02B draft in an ISOLATED database. This additive diagnostic NEVER authorizes a match record.
-- Gap: participation + necessary data in 02B are NOT explicit match-event/statistics authorization.
-- No match-specific purpose, approved text, immutable receipt, revocation rule or trusted activation exists.
-- Until the operator defines those, children remain denied even with all general prerequisites met.
BEGIN;
CREATE FUNCTION public.youth_match_blocker(_team_id uuid, _athlete_id uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.athletes;
BEGIN
 IF NOT public.can_manage_matches(_team_id) THEN RETURN 'denied'; END IF;
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id AND team_id=_team_id AND active AND age_group='minor';
 IF a.id IS NULL THEN RETURN 'denied'; END IF;
 IF NOT public.athlete_band_ok(a.id) THEN RETURN 'eligibility'; END IF;
 IF public.child_documents_state(a.id)<>'current' THEN RETURN 'guardian_documents'; END IF;
 IF public.athlete_permission_state(a.id,'participation')<>'granted' OR public.athlete_permission_state(a.id,'data')<>'granted' THEN RETURN 'guardian_permissions'; END IF;
 IF a.user_id IS NULL OR NOT public.child_ack_current(a.user_id,a.id) THEN RETURN 'child_acknowledgement'; END IF;
 -- An undefined match-specific authorization always fails closed. A browser flag, role or general grant cannot open it.
 RETURN 'match_authorization_undefined';
END $$;
REVOKE ALL ON FUNCTION public.youth_match_blocker(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.youth_match_blocker(uuid,uuid) TO authenticated;
-- No existing policy, participant trigger, adult profile CHECK or roster filter changes.
ROLLBACK;
-- A future reviewed installation would replace only the final ROLLBACK with COMMIT.
-- Exact rollback for that hypothetical installation:
-- BEGIN; DROP FUNCTION public.youth_match_blocker(uuid,uuid); COMMIT;

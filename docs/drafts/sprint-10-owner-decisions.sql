-- DRAFT — NOT APPLIED ANYWHERE. Review only. Lives outside drizzle/migrations on purpose.
-- The running app does not call these functions and the live schema does not enforce what they do.
--
-- Problem on the current schema: public.owner_review_account() takes a target state and writes it
-- unconditionally. It cannot tell whether the owner saw the account's current state or access, and a
-- coach grant cannot be made without re-sending a state. The app now re-reads state and access on
-- the server before calling it, which removes stale-screen writes but is not atomic.
--
-- This draft makes the check and the write one transaction. Every owner function locks the target's
-- account row FOR UPDATE, so decisions on one account are serialized.
-- Conflicts use SQLSTATE P0001 with message 'Conflict' (never 40001, which makes the REST layer retry).
-- Apply to the disposable stack only, after a clean baseline of the existing suites; add suite cases
-- for: stale state, unseen membership, coach grant to non-approved account, two simultaneous decisions.

BEGIN;

CREATE FUNCTION public.owner_account_scopes(_user_id uuid) RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE(array_agg(k ORDER BY k), '{}') FROM (
    SELECT role::text || ':' || team_id::text AS k FROM public.team_memberships
      WHERE user_id=_user_id AND role IN ('coach','trainee','parent')
    UNION
    SELECT 'adult_player:' FROM public.user_roles WHERE user_id=_user_id AND role='adult_player'
  ) s
$$;
REVOKE ALL ON FUNCTION public.owner_account_scopes(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.owner_decide_account(
  _user_id uuid, _expected_state public.account_state, _new_state public.account_state,
  _expected_scopes text[], _grant_role public.app_role DEFAULT NULL, _grant_team uuid DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cur public.account_state; org uuid;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT state INTO cur FROM public.account_access WHERE user_id=_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='owner') OR _grant_role='owner' THEN
    RAISE EXCEPTION 'Owner configuration is trusted-only' USING ERRCODE='42501'; END IF;
  IF _new_state IS NULL OR _expected_state IS NULL OR _expected_scopes IS NULL THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  IF cur <> _expected_state THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF public.owner_account_scopes(_user_id) <> (SELECT COALESCE(array_agg(x ORDER BY x), '{}') FROM unnest(_expected_scopes) x) THEN
    RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF _grant_role IS NOT NULL THEN
    IF _new_state <> 'approved' THEN RAISE EXCEPTION 'Access is granted only with approval'; END IF;
    IF _grant_role='coach' AND cur <> 'pending' THEN RAISE EXCEPTION 'Coach onboarding is for pending accounts'; END IF;
    IF _grant_role='adult_player' THEN
      IF _grant_team IS NOT NULL THEN RAISE EXCEPTION 'Adult player scope is private'; END IF;
      INSERT INTO public.user_roles(user_id,role) VALUES(_user_id,_grant_role) ON CONFLICT(user_id,role) DO NOTHING;
    ELSE
      SELECT organization_id INTO org FROM public.teams WHERE id=_grant_team;
      IF org IS NULL THEN RAISE EXCEPTION 'Team scope required'; END IF;
      INSERT INTO public.team_memberships(organization_id,team_id,user_id,role,assigned_by)
        VALUES(org,_grant_team,_user_id,_grant_role,auth.uid()) ON CONFLICT(team_id,user_id,role) DO NOTHING;
    END IF;
  ELSIF _grant_team IS NOT NULL THEN RAISE EXCEPTION 'Role required'; END IF;
  IF _new_state='approved' AND cardinality(public.owner_account_scopes(_user_id))=0 THEN RAISE EXCEPTION 'Approval requires explicit scope'; END IF;
  UPDATE public.account_access SET state=_new_state, reviewed_at=now(), reviewed_by=auth.uid() WHERE user_id=_user_id;
  INSERT INTO public.account_review_events(actor_id,user_id,action,details)
    VALUES(auth.uid(),_user_id,'review_account',jsonb_build_object('state',_new_state,'role',_grant_role,'team_id',_grant_team,'from',cur));
END $$;

-- Coach team for an account that is already approved. Writes no account state.
CREATE FUNCTION public.owner_grant_coach(_user_id uuid, _team_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cur public.account_state; org uuid;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT state INTO cur FROM public.account_access WHERE user_id=_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='owner') THEN
    RAISE EXCEPTION 'Owner configuration is trusted-only' USING ERRCODE='42501'; END IF;
  IF cur <> 'approved' THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
  IF org IS NULL THEN RAISE EXCEPTION 'Team scope required'; END IF;
  INSERT INTO public.team_memberships(organization_id,team_id,user_id,role,assigned_by)
    VALUES(org,_team_id,_user_id,'coach',auth.uid()) ON CONFLICT(team_id,user_id,role) DO NOTHING;
  INSERT INTO public.account_review_events(actor_id,user_id,action,details)
    VALUES(auth.uid(),_user_id,'grant_coach',jsonb_build_object('team_id',_team_id));
END $$;

REVOKE ALL ON FUNCTION public.owner_decide_account(uuid,public.account_state,public.account_state,text[],public.app_role,uuid),
                       public.owner_grant_coach(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_decide_account(uuid,public.account_state,public.account_state,text[],public.app_role,uuid),
                          public.owner_grant_coach(uuid,uuid) TO authenticated, service_role;
COMMIT;

-- LATER, separate step, only after the app calls the new functions everywhere: close the direct path.
--   REVOKE EXECUTE ON FUNCTION public.owner_review_account(uuid,public.account_state,public.app_role,uuid) FROM authenticated;
-- Until then an approved owner calling owner_review_account directly bypasses the expected-state check.

-- ROLLBACK:
-- BEGIN;
-- DROP FUNCTION public.owner_grant_coach(uuid,uuid);
-- DROP FUNCTION public.owner_decide_account(uuid,public.account_state,public.account_state,text[],public.app_role,uuid);
-- DROP FUNCTION public.owner_account_scopes(uuid);
-- GRANT EXECUTE ON FUNCTION public.owner_review_account(uuid,public.account_state,public.app_role,uuid) TO authenticated;  -- only if it was revoked
-- COMMIT;

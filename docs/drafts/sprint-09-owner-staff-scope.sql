-- DRAFT — NOT APPLIED ANYWHERE. Review only. Lives outside drizzle/migrations on purpose.
-- Purpose: least privilege. Today, public.is_team_staff() treats an approved owner as staff of
-- every team, so an owner can read and write team records (rosters, attendance, court plans,
-- guardian link rows, staff notes, private clips of a team) without being that team's coach.
-- The Today screen already requires an explicit coach membership; this draft makes the
-- database agree. Administration (accounts, teams, memberships, review history) is unaffected:
-- those policies call is_approved_owner() directly.
--
-- Apply only to the disposable test stack first, then run the complete database suite.
-- Expected fallout to check there: owner-run fixtures in the suites that act on a team without
-- a coach membership; owner_assign_self_coach remains the explicit way for an owner to coach.

BEGIN;
CREATE OR REPLACE FUNCTION public.is_team_staff(_team_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.has_approved_access()
     AND EXISTS(SELECT 1 FROM public.team_memberships
                WHERE team_id=_team_id AND user_id=auth.uid() AND role='coach')
$$;
COMMIT;

-- ROLLBACK (restores the current definition from migration 0002):
-- BEGIN;
-- CREATE OR REPLACE FUNCTION public.is_team_staff(_team_id uuid) RETURNS boolean
-- LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
--   SELECT public.has_approved_access() AND (public.is_approved_owner() OR EXISTS(
--     SELECT 1 FROM public.team_memberships WHERE team_id=_team_id AND user_id=auth.uid() AND role='coach'))
-- $$;
-- COMMIT;
--
-- Not included (needs its own review): public.can_access_team() also admits an approved owner
-- to every team's basic record; the Owner center relies on that to list teams.

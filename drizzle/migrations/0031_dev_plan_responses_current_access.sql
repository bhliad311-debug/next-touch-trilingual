CREATE OR REPLACE FUNCTION public.is_dev_plan_version_athlete(_version_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.dev_plan_versions v
  JOIN public.dev_plans p ON p.id = v.plan_id
  WHERE v.id = _version_id AND public.is_athlete_self(p.athlete_id))
$$;
REVOKE ALL ON FUNCTION public.is_dev_plan_version_athlete(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_dev_plan_version_athlete(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS dev_plan_responses_read ON public.dev_plan_responses;
CREATE POLICY dev_plan_responses_read ON public.dev_plan_responses
 FOR SELECT TO authenticated
 USING (
  public.is_team_staff(team_id)
  OR (author_id = auth.uid() AND public.has_approved_access() AND public.is_dev_plan_version_athlete(version_id))
 );
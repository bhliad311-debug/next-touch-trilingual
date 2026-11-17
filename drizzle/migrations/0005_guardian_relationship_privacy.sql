ALTER POLICY link_read ON public.guardian_links USING (public.is_team_staff(team_id));
CREATE FUNCTION public.get_guardian_relationships(_team_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid, athlete_id uuid, team_id uuid, guardian_id uuid, verified_at timestamptz, revoked_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT g.id, g.athlete_id, g.team_id, g.guardian_id, g.verified_at, g.revoked_at
 FROM public.guardian_links g
 WHERE public.has_approved_access()
 AND (_team_id IS NULL OR g.team_id = _team_id)
 AND (public.is_team_staff(g.team_id) OR (
   g.guardian_id = auth.uid() AND g.revoked_at IS NULL
   AND EXISTS (SELECT 1 FROM public.team_memberships m
     WHERE m.team_id = g.team_id AND m.organization_id = g.organization_id
     AND m.user_id = auth.uid() AND m.role = 'parent')
 ));
$$;
REVOKE ALL ON FUNCTION public.get_guardian_relationships(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_guardian_relationships(uuid) TO authenticated, service_role;
ALTER POLICY texts_read ON public.consent_texts USING (
 public.is_approved_owner() OR (approved AND public.has_approved_access() AND EXISTS (
   SELECT 1 FROM public.get_guardian_relationships(NULL) g
   JOIN public.teams t ON t.id = g.team_id
   WHERE g.guardian_id = auth.uid() AND g.revoked_at IS NULL
   AND t.organization_id = consent_texts.organization_id
 ))
);
COMMENT ON FUNCTION public.get_guardian_relationships(uuid) IS 'Minimal authorized guardian summaries. No internal verification notes, verifier identity, invitation ID or organization ID. Revoked relationships visible only to approved team staff.';
-- NEXT TOUCH · security fixes requested from the scan (not part of the Stage 16B bundle). Access is only narrowed; no row, account, role or release switch changes.
-- 1. Own learning history, saved lessons and team notices are readable only while the account has current access (not suspended, pending or blocked).
ALTER POLICY learn_progress_own ON public.learn_progress USING (user_id=auth.uid() AND public.has_approved_access());
ALTER POLICY learn_bookmarks_own ON public.learn_bookmarks USING (user_id=auth.uid() AND public.has_approved_access());
ALTER POLICY notifications_own ON public.notifications USING (user_id=auth.uid() AND public.has_approved_access());
-- 2. A child's permission state is answered only to someone who may read that athlete (team staff, a linked guardian, the athlete). Everyone else gets false,
--    exactly as for "no permission". The clip check asks the caller-independent rule directly, so a permitted viewer is not affected by who else is in the clip.
CREATE OR REPLACE FUNCTION public.media_subjects_permitted(_clip uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT NOT EXISTS(SELECT 1 FROM public.media_clip_subjects s JOIN public.athletes a ON a.id=s.athlete_id WHERE s.clip_id=_clip AND (a.age_group='adult' OR NOT a.active OR NOT public.athlete_permission_active(a.id,'internal_filming'))) $$;
CREATE OR REPLACE FUNCTION public.athlete_has_permission(_athlete_id uuid,_purpose text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.can_read_athlete(_athlete_id) AND public.athlete_permission_state(_athlete_id, _purpose)='granted' $$;

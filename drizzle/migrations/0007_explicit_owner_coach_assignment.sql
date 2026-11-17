CREATE FUNCTION public.owner_assign_self_coach(_team_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid; inserted_id uuid;
BEGIN
 PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
 IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
 IF org IS NULL THEN RAISE EXCEPTION 'Team not found'; END IF;
 INSERT INTO public.team_memberships(organization_id,team_id,user_id,role,assigned_by) VALUES(org,_team_id,auth.uid(),'coach',auth.uid()) ON CONFLICT(team_id,user_id,role) DO NOTHING RETURNING id INTO inserted_id;
 IF inserted_id IS NOT NULL THEN INSERT INTO public.account_review_events(actor_id,user_id,action,details) VALUES(auth.uid(),auth.uid(),'assign_self_coach',jsonb_build_object('team_id',_team_id,'role','coach')); END IF;
END $$;
REVOKE ALL ON FUNCTION public.owner_assign_self_coach(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.owner_assign_self_coach(uuid) TO authenticated,service_role;
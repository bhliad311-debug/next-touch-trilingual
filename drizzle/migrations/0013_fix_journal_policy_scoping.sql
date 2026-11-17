CREATE FUNCTION public.journal_shared_with_me(_entry_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_approved_access() AND EXISTS(SELECT 1 FROM public.journal_grants g JOIN public.journal_entries e ON e.id=g.entry_id AND e.user_id=g.owner_id WHERE g.entry_id=_entry_id AND g.grantee_id=auth.uid() AND g.revoked_at IS NULL) $$;
CREATE FUNCTION public.owns_journal_entry(_entry_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.journal_entries WHERE id=_entry_id AND user_id=auth.uid()) $$;
REVOKE EXECUTE ON FUNCTION public.journal_shared_with_me(uuid), public.owns_journal_entry(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.journal_shared_with_me(uuid), public.owns_journal_entry(uuid) TO authenticated;
DROP POLICY journal_own_read ON public.journal_entries;
CREATE POLICY journal_own_read ON public.journal_entries FOR SELECT TO authenticated USING ((user_id=auth.uid() AND public.has_approved_access()) OR public.journal_shared_with_me(id));
DROP POLICY grants_add ON public.journal_grants;
CREATE POLICY grants_add ON public.journal_grants FOR INSERT TO authenticated WITH CHECK (owner_id=auth.uid() AND public.has_approved_access() AND revoked_at IS NULL AND public.owns_journal_entry(entry_id));
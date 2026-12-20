-- SYNTHETIC SWITCH OVERRIDE — scratch target only, positive-path scenarios only. The drafts leave this switch returning
-- false (approval through an invitation stays locked) and the rehearsal checks that default before loading this file.
-- Replacing it on a real backend is a separate, trusted, reviewed step that 06A does not take.
CREATE OR REPLACE FUNCTION public.access_invitation_prerequisites_met(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SET search_path=public AS $$ SELECT true $$;

-- DRAFT, disposable DB only. After 01,02a,02b,03 and before issuing invitations.
-- Provider must disable public signup separately. No changes to auth schema.
BEGIN;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM public.access_invitations WHERE revoked_at IS NULL AND resolved_at IS NULL AND expires_at>now())
 THEN RAISE EXCEPTION 'Review outstanding invitations first'; END IF;
END $$;
CREATE SCHEMA nt_recipients;
REVOKE ALL ON SCHEMA nt_recipients FROM PUBLIC,anon,authenticated;
CREATE TABLE nt_recipients.binding(
 invitation_id uuid PRIMARY KEY REFERENCES public.access_invitations(id) ON DELETE CASCADE,
 recipient uuid NOT NULL
);
ALTER TABLE nt_recipients.binding ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON nt_recipients.binding FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.owner_bind_recipient(_invite uuid,_email text,_expected uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE recipient_id uuid;
BEGIN
 IF public.is_approved_owner() IS NOT TRUE OR auth.uid() IS NULL THEN RETURN false; END IF;
 SELECT u.id INTO STRICT recipient_id FROM auth.users u JOIN public.account_access a ON a.user_id=u.id
 WHERE lower(u.email)=lower(btrim(_email)) AND a.state='pending'
   AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=u.id AND r.role='owner')
 FOR UPDATE OF a;
 IF _expected IS NOT NULL AND _expected<>recipient_id THEN RETURN false; END IF;
 PERFORM 1 FROM public.access_invitations i WHERE i.id=_invite AND i.created_by=auth.uid()
   AND i.athlete_id IS NOT NULL AND i.role IN ('parent','trainee') AND i.claimed_by IS NULL
   AND i.revoked_at IS NULL AND i.resolved_at IS NULL AND i.expires_at>clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO nt_recipients.binding VALUES (_invite,recipient_id) ON CONFLICT DO NOTHING;
 RETURN FOUND;
EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN false;
END $$;

CREATE FUNCTION nt_recipients.guard_claim() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.claimed_by IS DISTINCT FROM OLD.claimed_by THEN
   IF OLD.claimed_by IS NOT NULL OR NEW.claimed_by IS DISTINCT FROM auth.uid()
      OR NEW.revoked_at IS NOT NULL OR NEW.resolved_at IS NOT NULL OR NEW.expires_at<=clock_timestamp()
      OR NOT EXISTS (SELECT 1 FROM nt_recipients.binding b JOIN auth.users u ON u.id=b.recipient
        WHERE b.invitation_id=NEW.id AND b.recipient=NEW.claimed_by AND u.email_confirmed_at IS NOT NULL)
   THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER nt_personal_claim BEFORE UPDATE OF claimed_by ON public.access_invitations
 FOR EACH ROW EXECUTE FUNCTION nt_recipients.guard_claim();

-- 02A resolves the bound invitation in the approval transaction before changing state.
-- Reject old pending/rejected -> approved paths. Suspensions remain subject to 02B.
CREATE FUNCTION nt_recipients.guard_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.state='approved' AND OLD.state IN ('pending','rejected') AND NOT EXISTS(
   SELECT 1 FROM public.access_invitations i JOIN nt_recipients.binding b ON b.invitation_id=i.id
   JOIN auth.users u ON u.id=b.recipient
   WHERE i.claimed_by=NEW.user_id AND b.recipient=NEW.user_id AND u.email_confirmed_at IS NOT NULL
     AND i.resolution='approved' AND i.resolved_by=auth.uid() AND i.resolved_at=transaction_timestamp()
     AND i.revoked_at IS NULL AND i.expires_at>clock_timestamp() AND public.is_approved_owner()
 ) THEN RAISE EXCEPTION 'Personal invitation required' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER nt_personal_approval BEFORE UPDATE OF state ON public.account_access
 FOR EACH ROW EXECUTE FUNCTION nt_recipients.guard_approval();
CREATE FUNCTION public.owner_personal_entry_ready() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.is_approved_owner() IS TRUE AND
 EXISTS(SELECT 1 FROM pg_catalog.pg_trigger WHERE tgrelid='public.access_invitations'::regclass AND tgname='nt_personal_claim' AND tgenabled IN ('O','A')) AND
 EXISTS(SELECT 1 FROM pg_catalog.pg_trigger WHERE tgrelid='public.account_access'::regclass AND tgname='nt_personal_approval' AND tgenabled IN ('O','A'))
$$;
REVOKE ALL ON FUNCTION nt_recipients.guard_claim(),nt_recipients.guard_approval() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.owner_personal_entry_ready(),public.owner_bind_recipient(uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.owner_personal_entry_ready(),public.owner_bind_recipient(uuid,text,uuid) TO authenticated;
COMMIT;
-- Rollback only after stopping issuance, closing outstanding invites and verifying backup.
-- BEGIN;
-- DROP TRIGGER nt_personal_approval ON public.account_access;
-- DROP TRIGGER nt_personal_claim ON public.access_invitations;
-- DROP FUNCTION public.owner_personal_entry_ready(),public.owner_bind_recipient(uuid,text,uuid);
-- DROP FUNCTION nt_recipients.guard_claim(),nt_recipients.guard_approval();
-- DROP TABLE nt_recipients.binding;
-- DROP SCHEMA nt_recipients;
-- COMMIT;

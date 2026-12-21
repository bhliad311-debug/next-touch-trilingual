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
   AND ((i.role IN ('parent','trainee') AND i.athlete_id IS NOT NULL) OR (i.role='coach' AND i.athlete_id IS NULL)) AND i.claimed_by IS NULL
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

-- Explicit owner-issued team coaching invitation. No athlete or owner promotion is invented.
ALTER TABLE public.access_invitations DROP CONSTRAINT access_invitations_role_check;
ALTER TABLE public.access_invitations ADD CONSTRAINT access_invitations_role_check CHECK (role IN ('trainee','parent','coach'));
CREATE OR REPLACE FUNCTION public.owner_issue_access_invitation(_team_id uuid, _role public.app_role, _hours integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid; code text; reference text; expires timestamptz; result uuid;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF _role IS NULL OR _role NOT IN ('trainee','parent','coach') OR _hours IS NULL OR _hours NOT IN (24,48,72,168) THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
  SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
  IF org IS NULL THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
  expires = now() + make_interval(hours => _hours);
  FOR attempt IN 1..5 LOOP
    code = public.access_invitation_random(12); reference = public.access_invitation_random(6);
    BEGIN
      INSERT INTO public.access_invitations(organization_id, team_id, role, ref, token_hash, expires_at, created_by)
        VALUES (org, _team_id, _role, reference, public.access_invitation_hash(code), expires, auth.uid()) RETURNING id INTO result;
      EXIT;
    EXCEPTION WHEN unique_violation THEN result = NULL; END;
  END LOOP;
  IF result IS NULL THEN RAISE EXCEPTION 'Invitation could not be issued'; END IF;
  INSERT INTO public.account_review_events(actor_id, user_id, action, details)
    VALUES (auth.uid(), auth.uid(), 'issue_access_invitation', jsonb_build_object('invitation_id', result, 'ref', reference, 'team_id', _team_id, 'role', _role, 'expires_at', expires));
  RETURN jsonb_build_object('id', result, 'ref', reference, 'code', substr(code,1,4) || '-' || substr(code,5,4) || '-' || substr(code,9,4), 'expires_at', expires);
END $$;

CREATE OR REPLACE FUNCTION public.owner_issue_family_invitation(_team_id uuid, _role public.app_role, _athlete_id uuid, _hours integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.athletes; issued jsonb;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF _role='coach' THEN
    IF _athlete_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
    RETURN public.owner_issue_access_invitation(_team_id, _role, _hours);
  END IF;
  SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
  IF a.id IS NULL OR a.team_id IS DISTINCT FROM _team_id OR NOT a.active OR (_role='parent' AND a.age_group<>'minor') OR (_role='trainee' AND a.user_id IS NOT NULL) THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
  issued = public.owner_issue_access_invitation(_team_id, _role, _hours);
  UPDATE public.access_invitations SET athlete_id=a.id WHERE id=(issued->>'id')::uuid;
  RETURN issued;
END $$;

CREATE OR REPLACE FUNCTION public.owner_decide_family_invitation(_id uuid, _decision text, _expected_user uuid, _expected_team uuid, _expected_role public.app_role, _expected_scopes text[], _expected_athlete uuid, _verification_note text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid; st public.account_state; inv public.access_invitations; a public.athletes; blockers text[]; ginv uuid;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF _id IS NULL OR _decision IS NULL OR _decision NOT IN ('approve','decline') OR _expected_user IS NULL OR _expected_team IS NULL OR _expected_role IS NULL OR _expected_scopes IS NULL THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  SELECT claimed_by INTO target FROM public.access_invitations WHERE id=_id;
  IF target IS NULL OR target<>_expected_user THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  SELECT state INTO st FROM public.account_access WHERE user_id=target FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=target AND role='owner') THEN RAISE EXCEPTION 'Owner configuration is trusted-only' USING ERRCODE='42501'; END IF;
  SELECT * INTO inv FROM public.access_invitations WHERE id=_id FOR UPDATE;
  IF inv.claimed_by IS DISTINCT FROM target OR inv.revoked_at IS NOT NULL OR inv.resolved_at IS NOT NULL OR inv.team_id<>_expected_team OR inv.role<>_expected_role OR inv.athlete_id IS DISTINCT FROM _expected_athlete THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF _decision='decline' THEN
    UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='declined' WHERE id=inv.id;
    INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), target, 'decline_access_invitation', jsonb_build_object('invitation_id', inv.id, 'ref', inv.ref));
    RETURN;
  END IF;
  IF st<>'pending' OR inv.expires_at<=now() OR public.access_invitation_scopes(target) IS DISTINCT FROM (SELECT COALESCE(array_agg(x ORDER BY x), '{}') FROM unnest(_expected_scopes) x) THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF inv.role='coach' AND cardinality(public.access_invitation_scopes(target))>0 THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  SELECT * INTO a FROM public.athletes WHERE id=inv.athlete_id FOR UPDATE;
  blockers = public.access_prerequisite_blockers(target, inv.role, inv.team_id, inv.athlete_id, inv.role='parent');
  IF cardinality(blockers)>0 OR NOT public.access_invitation_prerequisites_met(target, inv.role) THEN RAISE EXCEPTION 'Prerequisites not met' USING ERRCODE='P0001', DETAIL=array_to_string(blockers, ','); END IF;
  IF inv.role='coach' AND (inv.athlete_id IS NOT NULL OR EXISTS(SELECT 1 FROM public.athletes WHERE user_id=target AND age_group='minor')) THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
  IF inv.role IN ('parent','coach') AND (_verification_note IS NULL OR char_length(trim(_verification_note)) NOT BETWEEN 5 AND 500) THEN RAISE EXCEPTION 'Verification evidence required'; END IF;
  INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES (inv.organization_id, inv.team_id, target, inv.role, auth.uid()) ON CONFLICT (team_id, user_id, role) DO NOTHING;
  UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='approved' WHERE id=inv.id;
  UPDATE public.account_access SET state='approved', reviewed_at=now(), reviewed_by=auth.uid() WHERE user_id=target;
  IF inv.role='parent' THEN
    INSERT INTO public.guardian_invitations(athlete_id, team_id, organization_id, guardian_id, token_hash, expires_at, created_by, verification_note, consumed_at)
      VALUES (a.id, a.team_id, a.organization_id, target, encode(sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())), 'hex'), now(), auth.uid(), trim(_verification_note), now()) RETURNING id INTO ginv;
    INSERT INTO public.guardian_links(athlete_id, team_id, organization_id, guardian_id, verified_by, verification_note, invitation_id) VALUES (a.id, a.team_id, a.organization_id, target, auth.uid(), trim(_verification_note), ginv);
  ELSIF inv.role='trainee' THEN
    UPDATE public.athletes SET user_id=target WHERE id=a.id;
  END IF;
  INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), target, 'review_account', jsonb_build_object('state', 'approved', 'role', inv.role, 'team_id', inv.team_id, 'athlete_id', inv.athlete_id, 'invitation_id', inv.id, 'ref', inv.ref, 'verification_note', CASE WHEN inv.role='coach' THEN trim(_verification_note) END));
END $$;


COMMIT;
-- Rollback only after stopping issuance, closing outstanding invites and verifying backup.
-- BEGIN;
-- Refuse rollback after any coaching invitation: restore from a verified backup instead.
-- DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.access_invitations WHERE role='coach') THEN RAISE EXCEPTION 'Coaching history requires restore'; END IF; END $$;
-- CREATE OR REPLACE FUNCTION public.owner_issue_access_invitation(_team_id uuid, _role public.app_role, _hours integer) RETURNS jsonb
-- LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE org uuid; code text; reference text; expires timestamptz; result uuid;
-- BEGIN
--   PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
--   IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--   IF _role IS NULL OR _role NOT IN ('trainee','parent') OR _hours IS NULL OR _hours NOT IN (24,48,72,168) THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
--   SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
--   IF org IS NULL THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
--   expires = now() + make_interval(hours => _hours);
--   FOR attempt IN 1..5 LOOP
--     code = public.access_invitation_random(12); reference = public.access_invitation_random(6);
--     BEGIN
--       INSERT INTO public.access_invitations(organization_id, team_id, role, ref, token_hash, expires_at, created_by)
--         VALUES (org, _team_id, _role, reference, public.access_invitation_hash(code), expires, auth.uid()) RETURNING id INTO result;
--       EXIT;
--     EXCEPTION WHEN unique_violation THEN result = NULL; END;
--   END LOOP;
--   IF result IS NULL THEN RAISE EXCEPTION 'Invitation could not be issued'; END IF;
--   INSERT INTO public.account_review_events(actor_id, user_id, action, details)
--     VALUES (auth.uid(), auth.uid(), 'issue_access_invitation', jsonb_build_object('invitation_id', result, 'ref', reference, 'team_id', _team_id, 'role', _role, 'expires_at', expires));
--   RETURN jsonb_build_object('id', result, 'ref', reference, 'code', substr(code,1,4) || '-' || substr(code,5,4) || '-' || substr(code,9,4), 'expires_at', expires);
-- END $$;
-- 
-- CREATE OR REPLACE FUNCTION public.owner_issue_family_invitation(_team_id uuid, _role public.app_role, _athlete_id uuid, _hours integer) RETURNS jsonb
-- LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE a public.athletes; issued jsonb;
-- BEGIN
--   PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
--   IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--   SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
--   IF a.id IS NULL OR a.team_id IS DISTINCT FROM _team_id OR NOT a.active OR (_role='parent' AND a.age_group<>'minor') OR (_role='trainee' AND a.user_id IS NOT NULL) THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
--   issued = public.owner_issue_access_invitation(_team_id, _role, _hours);
--   UPDATE public.access_invitations SET athlete_id=a.id WHERE id=(issued->>'id')::uuid;
--   RETURN issued;
-- END $$;
-- 
-- CREATE OR REPLACE FUNCTION public.owner_decide_family_invitation(_id uuid, _decision text, _expected_user uuid, _expected_team uuid, _expected_role public.app_role, _expected_scopes text[], _expected_athlete uuid, _verification_note text DEFAULT NULL) RETURNS void
-- LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
-- DECLARE target uuid; st public.account_state; inv public.access_invitations; a public.athletes; blockers text[]; ginv uuid;
-- BEGIN
--   PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
--   IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
--   IF _id IS NULL OR _decision IS NULL OR _decision NOT IN ('approve','decline') OR _expected_user IS NULL OR _expected_team IS NULL OR _expected_role IS NULL OR _expected_scopes IS NULL THEN RAISE EXCEPTION 'Invalid decision'; END IF;
--   SELECT claimed_by INTO target FROM public.access_invitations WHERE id=_id;
--   IF target IS NULL OR target<>_expected_user THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
--   SELECT state INTO st FROM public.account_access WHERE user_id=target FOR UPDATE;
--   IF NOT FOUND THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
--   IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=target AND role='owner') THEN RAISE EXCEPTION 'Owner configuration is trusted-only' USING ERRCODE='42501'; END IF;
--   SELECT * INTO inv FROM public.access_invitations WHERE id=_id FOR UPDATE;
--   IF inv.claimed_by IS DISTINCT FROM target OR inv.revoked_at IS NOT NULL OR inv.resolved_at IS NOT NULL OR inv.team_id<>_expected_team OR inv.role<>_expected_role OR inv.athlete_id IS DISTINCT FROM _expected_athlete THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
--   IF _decision='decline' THEN
--     UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='declined' WHERE id=inv.id;
--     INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), target, 'decline_access_invitation', jsonb_build_object('invitation_id', inv.id, 'ref', inv.ref));
--     RETURN;
--   END IF;
--   IF st<>'pending' OR inv.expires_at<=now() OR public.access_invitation_scopes(target) IS DISTINCT FROM (SELECT COALESCE(array_agg(x ORDER BY x), '{}') FROM unnest(_expected_scopes) x) THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
--   SELECT * INTO a FROM public.athletes WHERE id=inv.athlete_id FOR UPDATE;
--   blockers = public.access_prerequisite_blockers(target, inv.role, inv.team_id, inv.athlete_id, inv.role='parent');
--   IF cardinality(blockers)>0 OR NOT public.access_invitation_prerequisites_met(target, inv.role) THEN RAISE EXCEPTION 'Prerequisites not met' USING ERRCODE='P0001', DETAIL=array_to_string(blockers, ','); END IF;
--   IF inv.role='parent' AND (_verification_note IS NULL OR char_length(trim(_verification_note)) NOT BETWEEN 5 AND 500) THEN RAISE EXCEPTION 'Verification evidence required'; END IF;
--   INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES (inv.organization_id, inv.team_id, target, inv.role, auth.uid()) ON CONFLICT (team_id, user_id, role) DO NOTHING;
--   UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='approved' WHERE id=inv.id;
--   UPDATE public.account_access SET state='approved', reviewed_at=now(), reviewed_by=auth.uid() WHERE user_id=target;
--   IF inv.role='parent' THEN
--     INSERT INTO public.guardian_invitations(athlete_id, team_id, organization_id, guardian_id, token_hash, expires_at, created_by, verification_note, consumed_at)
--       VALUES (a.id, a.team_id, a.organization_id, target, encode(sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())), 'hex'), now(), auth.uid(), trim(_verification_note), now()) RETURNING id INTO ginv;
--     INSERT INTO public.guardian_links(athlete_id, team_id, organization_id, guardian_id, verified_by, verification_note, invitation_id) VALUES (a.id, a.team_id, a.organization_id, target, auth.uid(), trim(_verification_note), ginv);
--   ELSE
--     UPDATE public.athletes SET user_id=target WHERE id=a.id;
--   END IF;
--   INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), target, 'review_account', jsonb_build_object('state', 'approved', 'role', inv.role, 'team_id', inv.team_id, 'athlete_id', inv.athlete_id, 'invitation_id', inv.id, 'ref', inv.ref));
-- END $$;
-- 
-- 
-- ALTER TABLE public.access_invitations DROP CONSTRAINT access_invitations_role_check;
-- ALTER TABLE public.access_invitations ADD CONSTRAINT access_invitations_role_check CHECK (role IN ('trainee','parent'));

-- DROP TRIGGER nt_personal_approval ON public.account_access;
-- DROP TRIGGER nt_personal_claim ON public.access_invitations;
-- DROP FUNCTION public.owner_personal_entry_ready(),public.owner_bind_recipient(uuid,text,uuid);
-- DROP FUNCTION nt_recipients.guard_claim(),nt_recipients.guard_approval();
-- DROP TABLE nt_recipients.binding;
-- DROP SCHEMA nt_recipients;
-- COMMIT;

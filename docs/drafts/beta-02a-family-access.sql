-- DRAFT — NOT APPLIED ANYWHERE. Review only. Lives outside drizzle/migrations on purpose.
-- The running app does not call these functions: INVITES_BACKEND_READY and LEGAL_STATUS stay false in code.
-- Proven only on a throwaway local PostgreSQL (scripts/verify-family-access-draft.py), never on a connected backend.
--
-- Beta 1.0 / Build 02A — private beta access and parent consent.
-- One rule for every way an account can become active or gain a family scope, enforced inside the database:
--   * every approval needs the account's own current, accepted terms and privacy receipts (sprint 17);
--   * a trainee scope needs a roster athlete of that team bound to the account; when that athlete is a minor it also
--     needs an active verified guardian (approved, parent of that team, current receipts) and the two required
--     permissions, participation and data, granted for the current approved wording;
--   * a parent scope needs a verified, unrevoked link to a minor athlete of that team;
--   * an account bound to a minor athlete never holds the adult-player role;
--   * anything that cannot be established counts as "not eligible".
-- The rule runs in two places: the owner decision on an invitation (explicit locks, expected values, named blockers),
-- and commit-time constraint triggers on account state, memberships, roles and roster bindings, which catch every other
-- path — owner_review_account, a sprint-10 decision, a reactivation, a direct trusted write.
-- A minor's account is also re-checked on every protected request: has_approved_access() is false while the guardian
-- link is revoked or a required permission is withdrawn, even for an existing session.
--
-- INSTALL ORDER (each step proven on the disposable stack first):
--   1. docs/drafts/sprint-17-legal-receipts.sql
--   2. docs/drafts/beta-01-invitations.sql
--   3. this file
--   4. trusted-only, outside the app: approved legal_documents (terms + privacy per language) and approved consent_texts
--   5. trusted-only, last: replace access_invitation_prerequisites_met() — it still returns false after this file,
--      so approval through an invitation stays locked until that separate reviewed change.
-- PREREQUISITES before step 3 on a database that holds accounts:
--   * This query must return no rows, or each row must be resolved by hand. These approved accounts keep working
--     (nothing here re-validates old rows) but can never be re-approved after a suspension:
--       SELECT m.user_id, m.role, m.team_id FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id
--       WHERE a.state='approved' AND m.role IN ('trainee','parent') AND cardinality(public.family_access_blockers(m.user_id))>0;
--   * Once installed, no account can be approved until step 4 exists. Suspending, rejecting and revoking always work.
--   * The existing database suites approve through owner_review_account without receipts; their fixtures must be
--     updated before this draft can sit under the pinned baseline.
-- Not solved here: see docs/next-touch-beta-02a-access.md ("Remaining bypasses").

BEGIN;
DO $$ BEGIN
  IF to_regclass('public.legal_receipts') IS NULL OR to_regclass('public.access_invitations') IS NULL THEN
    RAISE EXCEPTION 'Install sprint-17-legal-receipts.sql and beta-01-invitations.sql first'; END IF;
END $$;

-- The roster athlete an invitation is about: the child a parent is invited for, or the player a trainee code is for.
ALTER TABLE public.access_invitations ADD COLUMN athlete_id uuid,
  ADD CONSTRAINT access_invitations_athlete_fk FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id);
GRANT SELECT (athlete_id) ON public.access_invitations TO authenticated;
CREATE INDEX access_invitations_athlete_idx ON public.access_invitations(athlete_id) WHERE athlete_id IS NOT NULL;
CREATE INDEX athletes_bound_user_idx ON public.athletes(user_id) WHERE user_id IS NOT NULL;

-- Both notices accepted, each for the newest approved document in the language it was accepted in.
CREATE FUNCTION public.legal_receipts_current(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT count(DISTINCT r.kind)=2 FROM public.legal_receipts r
  WHERE r.subject_id=_user_id AND r.decision='accepted' AND NOT EXISTS(SELECT 1 FROM public.legal_receipts s WHERE s.supersedes=r.id)
    AND r.document_id=(SELECT d.id FROM public.legal_documents d WHERE d.approved AND d.kind=r.kind AND d.locale=r.locale ORDER BY d.revision DESC LIMIT 1) $$;

-- The same rule as athlete_has_permission(), without asking who is calling.
CREATE FUNCTION public.athlete_permission_active(_athlete_id uuid, _purpose text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE((SELECT c.granted FROM public.consent_history c JOIN public.guardian_links g ON g.id=c.guardian_link_id JOIN public.consent_texts t ON t.id=c.text_id
      JOIN public.account_access a ON a.user_id=c.signer_id JOIN public.team_memberships m ON m.team_id=c.team_id AND m.user_id=c.signer_id AND m.role='parent'
    WHERE c.athlete_id=_athlete_id AND c.purpose=_purpose AND g.revoked_at IS NULL AND a.state='approved' AND t.approved
      AND NOT EXISTS(SELECT 1 FROM public.consent_texts n WHERE n.organization_id=t.organization_id AND n.purpose=t.purpose AND n.locale=t.locale AND n.approved AND n.version>t.version)
    ORDER BY c.signed_at DESC, c.id DESC LIMIT 1), false) $$;

CREATE FUNCTION public.athlete_guardian_active(_athlete_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.guardian_links g JOIN public.account_access a ON a.user_id=g.guardian_id AND a.state='approved'
    JOIN public.team_memberships m ON m.team_id=g.team_id AND m.user_id=g.guardian_id AND m.role='parent'
    WHERE g.athlete_id=_athlete_id AND g.revoked_at IS NULL) $$;

-- What a minor's own account needs on every request. Optional purposes (filming, publication) are never part of it.
CREATE FUNCTION public.minor_access_active(_athlete_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.athlete_guardian_active(_athlete_id) AND public.athlete_permission_active(_athlete_id,'participation') AND public.athlete_permission_active(_athlete_id,'data') $$;

-- The account gate. Unchanged for everyone except an account bound to a minor athlete.
CREATE OR REPLACE FUNCTION public.has_approved_access() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (SELECT 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved')
   AND NOT EXISTS (SELECT 1 FROM public.athletes a WHERE a.user_id=auth.uid() AND a.age_group='minor' AND NOT public.minor_access_active(a.id));
$$;

-- Why one scope may not be active for one account. Empty means eligible. _linking: the decision itself is about to
-- create the guardian link (a parent invitation); otherwise a verified link must already exist.
CREATE FUNCTION public.access_prerequisite_blockers(_user_id uuid, _role public.app_role, _team_id uuid, _athlete_id uuid, _linking boolean DEFAULT false) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE out text[] = '{}'; a public.athletes;
BEGIN
  IF NOT public.legal_receipts_current(_user_id) THEN out = out || 'terms'::text; END IF;
  IF _role IN ('trainee','parent') THEN
    SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
    IF a.id IS NULL OR a.team_id IS DISTINCT FROM _team_id OR NOT a.active THEN RETURN out || 'athlete_binding'::text; END IF;
  END IF;
  IF _role='trainee' THEN
    IF a.user_id IS NOT NULL AND a.user_id<>_user_id THEN RETURN out || 'athlete_binding'::text; END IF;
    IF a.age_group='minor' THEN
      IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='adult_player') THEN out = out || 'minor_adult_role'::text; END IF;
      IF NOT public.athlete_guardian_active(a.id) THEN out = out || 'guardian_link'::text;
      ELSIF NOT EXISTS(SELECT 1 FROM public.guardian_links g WHERE g.athlete_id=a.id AND g.revoked_at IS NULL AND public.legal_receipts_current(g.guardian_id)) THEN out = out || 'guardian_terms'::text; END IF;
      IF NOT public.athlete_permission_active(a.id,'participation') THEN out = out || 'permission_participation'::text; END IF;
      IF NOT public.athlete_permission_active(a.id,'data') THEN out = out || 'permission_data'::text; END IF;
    END IF;
  ELSIF _role='parent' THEN
    IF a.age_group<>'minor' THEN out = out || 'athlete_binding'::text;
    ELSIF NOT _linking AND NOT EXISTS(SELECT 1 FROM public.guardian_links g WHERE g.athlete_id=a.id AND g.guardian_id=_user_id AND g.revoked_at IS NULL) THEN out = out || 'guardian_link'::text; END IF;
  ELSIF _role='adult_player' THEN
    IF EXISTS(SELECT 1 FROM public.athletes WHERE user_id=_user_id AND age_group='minor') THEN out = out || 'minor_adult_role'::text; END IF;
  END IF;
  RETURN out;
END $$;

-- The same rule over everything an account holds right now. Owner accounts are configured by trusted paths only.
CREATE FUNCTION public.family_access_blockers(_user_id uuid) RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE out text[] = '{}'; m record;
BEGIN
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='owner') THEN RETURN out; END IF;
  IF NOT public.legal_receipts_current(_user_id) THEN out = out || 'terms'::text; END IF;
  FOR m IN SELECT role, team_id FROM public.team_memberships WHERE user_id=_user_id AND role IN ('trainee','parent') LOOP
    IF m.role='trainee' THEN
      out = out || public.access_prerequisite_blockers(_user_id, 'trainee', m.team_id, (SELECT id FROM public.athletes WHERE user_id=_user_id AND team_id=m.team_id ORDER BY id LIMIT 1));
    ELSIF NOT EXISTS(SELECT 1 FROM public.guardian_links g JOIN public.athletes a ON a.id=g.athlete_id WHERE g.guardian_id=_user_id AND g.team_id=m.team_id AND g.revoked_at IS NULL AND a.age_group='minor' AND a.active) THEN
      out = out || 'guardian_link'::text;
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='adult_player') AND EXISTS(SELECT 1 FROM public.athletes WHERE user_id=_user_id AND age_group='minor') THEN out = out || 'minor_adult_role'::text; END IF;
  RETURN ARRAY(SELECT DISTINCT x FROM unnest(out) x ORDER BY x);
END $$;

-- Commit-time backstop for every path. It judges the final state of the transaction, so a decision that writes the
-- membership, the approval and the binding together passes, and anything that leaves an approved account without its
-- prerequisites is rolled back as a whole.
CREATE FUNCTION public.enforce_family_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid = NEW.user_id; blockers text[];
BEGIN
  IF target IS NULL OR NOT EXISTS(SELECT 1 FROM public.account_access WHERE user_id=target AND state='approved') THEN RETURN NULL; END IF;
  blockers = public.family_access_blockers(target);
  IF cardinality(blockers)>0 THEN RAISE EXCEPTION 'Prerequisites not met' USING ERRCODE='P0001', DETAIL=array_to_string(blockers, ','); END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER family_access_on_approval AFTER INSERT OR UPDATE OF state ON public.account_access DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.state='approved') EXECUTE FUNCTION public.enforce_family_access();
CREATE CONSTRAINT TRIGGER family_access_on_membership AFTER INSERT ON public.team_memberships DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.role IN ('trainee','parent')) EXECUTE FUNCTION public.enforce_family_access();
CREATE CONSTRAINT TRIGGER family_access_on_role AFTER INSERT ON public.user_roles DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.role='adult_player') EXECUTE FUNCTION public.enforce_family_access();
CREATE CONSTRAINT TRIGGER family_access_on_binding AFTER INSERT OR UPDATE OF user_id ON public.athletes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.user_id IS NOT NULL) EXECUTE FUNCTION public.enforce_family_access();

-- An invitation for a family role names the roster athlete it is about. A code is still only a request.
CREATE FUNCTION public.owner_issue_family_invitation(_team_id uuid, _role public.app_role, _athlete_id uuid, _hours integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.athletes; issued jsonb;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
  IF a.id IS NULL OR a.team_id IS DISTINCT FROM _team_id OR NOT a.active OR (_role='parent' AND a.age_group<>'minor') OR (_role='trainee' AND a.user_id IS NOT NULL) THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
  issued = public.owner_issue_access_invitation(_team_id, _role, _hours);
  UPDATE public.access_invitations SET athlete_id=a.id WHERE id=(issued->>'id')::uuid;
  RETURN issued;
END $$;

-- What a waiting account may know: that a request waits, the role it asked for, and who acts next. No names, no child.
CREATE FUNCTION public.my_access_request() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE inv public.access_invitations; blockers text[];
BEGIN
  SELECT * INTO inv FROM public.access_invitations WHERE claimed_by=auth.uid() AND resolved_at IS NULL AND revoked_at IS NULL AND expires_at>now();
  IF inv.id IS NULL THEN RETURN jsonb_build_object('status', 'none'); END IF;
  blockers = public.access_prerequisite_blockers(auth.uid(), inv.role, inv.team_id, inv.athlete_id, inv.role='parent');
  RETURN jsonb_build_object('status', 'waiting', 'role', inv.role, 'next',
    CASE WHEN 'terms'=ANY(blockers) THEN 'you' WHEN blockers && ARRAY['guardian_link','guardian_terms','permission_participation','permission_data'] THEN 'guardian' ELSE 'owner' END);
END $$;

-- What the owner sees before deciding: the blockers of each waiting request, by name. Nothing is written.
CREATE FUNCTION public.owner_access_request_blockers() RETURNS TABLE(invitation_id uuid, athlete_id uuid, blockers text[]) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT i.id, i.athlete_id, public.access_prerequisite_blockers(i.claimed_by, i.role, i.team_id, i.athlete_id, i.role='parent')
  FROM public.access_invitations i WHERE public.is_approved_owner() AND i.claimed_by IS NOT NULL AND i.resolved_at IS NULL AND i.revoked_at IS NULL $$;

-- The one decision for a family invitation. Lock order: account, invitation, athlete. Everything the owner was shown is
-- sent back as _expected_* and can only cause a refusal. Approving a parent records the owner's out-of-band verification
-- and creates the guardian link in the same transaction; approving a trainee binds the roster athlete to the account.
CREATE FUNCTION public.owner_decide_family_invitation(_id uuid, _decision text, _expected_user uuid, _expected_team uuid, _expected_role public.app_role, _expected_scopes text[], _expected_athlete uuid, _verification_note text DEFAULT NULL) RETURNS void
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
  SELECT * INTO a FROM public.athletes WHERE id=inv.athlete_id FOR UPDATE;
  blockers = public.access_prerequisite_blockers(target, inv.role, inv.team_id, inv.athlete_id, inv.role='parent');
  IF cardinality(blockers)>0 OR NOT public.access_invitation_prerequisites_met(target, inv.role) THEN RAISE EXCEPTION 'Prerequisites not met' USING ERRCODE='P0001', DETAIL=array_to_string(blockers, ','); END IF;
  IF inv.role='parent' AND (_verification_note IS NULL OR char_length(trim(_verification_note)) NOT BETWEEN 5 AND 500) THEN RAISE EXCEPTION 'Verification evidence required'; END IF;
  INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES (inv.organization_id, inv.team_id, target, inv.role, auth.uid()) ON CONFLICT (team_id, user_id, role) DO NOTHING;
  UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='approved' WHERE id=inv.id;
  UPDATE public.account_access SET state='approved', reviewed_at=now(), reviewed_by=auth.uid() WHERE user_id=target;
  IF inv.role='parent' THEN
    INSERT INTO public.guardian_invitations(athlete_id, team_id, organization_id, guardian_id, token_hash, expires_at, created_by, verification_note, consumed_at)
      VALUES (a.id, a.team_id, a.organization_id, target, encode(sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())), 'hex'), now(), auth.uid(), trim(_verification_note), now()) RETURNING id INTO ginv;
    INSERT INTO public.guardian_links(athlete_id, team_id, organization_id, guardian_id, verified_by, verification_note, invitation_id) VALUES (a.id, a.team_id, a.organization_id, target, auth.uid(), trim(_verification_note), ginv);
  ELSE
    UPDATE public.athletes SET user_id=target WHERE id=a.id;
  END IF;
  INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), target, 'review_account', jsonb_build_object('state', 'approved', 'role', inv.role, 'team_id', inv.team_id, 'athlete_id', inv.athlete_id, 'invitation_id', inv.id, 'ref', inv.ref));
END $$;

-- The build-01 calls carry no athlete, so they cannot satisfy the rule; they are closed rather than left to fail late.
REVOKE EXECUTE ON FUNCTION public.owner_decide_access_invitation(uuid, text, uuid, uuid, public.app_role, text[]), public.owner_issue_access_invitation(uuid, public.app_role, integer) FROM authenticated;
REVOKE ALL ON FUNCTION public.legal_receipts_current(uuid), public.athlete_permission_active(uuid, text), public.athlete_guardian_active(uuid), public.minor_access_active(uuid), public.access_prerequisite_blockers(uuid, public.app_role, uuid, uuid, boolean), public.family_access_blockers(uuid), public.enforce_family_access() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.owner_issue_family_invitation(uuid, public.app_role, uuid, integer), public.my_access_request(), public.owner_access_request_blockers(), public.owner_decide_family_invitation(uuid, text, uuid, uuid, public.app_role, text[], uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_issue_family_invitation(uuid, public.app_role, uuid, integer), public.my_access_request(), public.owner_access_request_blockers(), public.owner_decide_family_invitation(uuid, text, uuid, uuid, public.app_role, text[], uuid, text) TO authenticated, service_role;

COMMIT;

-- ROLLBACK (returns to the state after beta-01-invitations.sql; rows, links, receipts and consent history are untouched,
-- athlete bindings and invitations' athlete references made meanwhile are dropped with the column):
-- BEGIN;
-- GRANT EXECUTE ON FUNCTION public.owner_decide_access_invitation(uuid, text, uuid, uuid, public.app_role, text[]), public.owner_issue_access_invitation(uuid, public.app_role, integer) TO authenticated;
-- DROP FUNCTION public.owner_decide_family_invitation(uuid, text, uuid, uuid, public.app_role, text[], uuid, text);
-- DROP FUNCTION public.owner_access_request_blockers();
-- DROP FUNCTION public.my_access_request();
-- DROP FUNCTION public.owner_issue_family_invitation(uuid, public.app_role, uuid, integer);
-- DROP TRIGGER family_access_on_binding ON public.athletes;
-- DROP TRIGGER family_access_on_role ON public.user_roles;
-- DROP TRIGGER family_access_on_membership ON public.team_memberships;
-- DROP TRIGGER family_access_on_approval ON public.account_access;
-- DROP FUNCTION public.enforce_family_access();
-- DROP FUNCTION public.family_access_blockers(uuid);
-- DROP FUNCTION public.access_prerequisite_blockers(uuid, public.app_role, uuid, uuid, boolean);
-- CREATE OR REPLACE FUNCTION public.has_approved_access() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $fn$
--  SELECT EXISTS (SELECT 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved');
-- $fn$;
-- DROP FUNCTION public.minor_access_active(uuid);
-- DROP FUNCTION public.athlete_guardian_active(uuid);
-- DROP FUNCTION public.athlete_permission_active(uuid, text);
-- DROP FUNCTION public.legal_receipts_current(uuid);
-- DROP INDEX public.athletes_bound_user_idx;
-- DROP INDEX public.access_invitations_athlete_idx;
-- ALTER TABLE public.access_invitations DROP CONSTRAINT access_invitations_athlete_fk, DROP COLUMN athlete_id;
-- COMMIT;

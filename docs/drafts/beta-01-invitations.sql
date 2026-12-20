-- DRAFT — NOT APPLIED ANYWHERE. Review only. Lives outside drizzle/migrations on purpose.
-- The running app does not call these functions: src/lib/next-touch/invite-readiness.ts keeps them switched off in code.
-- Proven only on a throwaway local PostgreSQL (scripts/verify-invitations-draft.py), never on a connected backend.
--
-- Beta 1.0 / Build 01 — invitation-only entry.
-- An approved owner issues a single-use, expiring code for one existing team and one of two roles (trainee, parent).
-- A signed-in PENDING account may submit it. Submitting records a request and nothing else: no approval, no membership,
-- no link to a child. The owner then decides in one transaction that re-checks account state, existing access,
-- invitation, role, team, expiry and prerequisites.
--
-- Separate on purpose from guardian_invitations / guardian_links: those record a verified family relationship.
-- Nothing here creates or implies one. A parent membership alone still reads no child data.
--
-- Codes: 12 characters from a 31-letter alphabet (no I, L, O, 0, 1), about 59 bits, drawn from gen_random_uuid().
-- Only the SHA-256 of the canonical code is stored. The plaintext is returned once by the issuing call and is never
-- written to a table, an audit row or a log. Guessing is limited per account (5 failed tries in 15 minutes).
-- Conflicts use SQLSTATE P0001 'Conflict' (never 40001, which makes the REST layer retry).
--
-- Still open after this draft (not solved here, stated so nobody assumes otherwise):
--  * public.owner_review_account() remains an owner-only path that approves without these checks. This draft does not
--    change it (docs/drafts/sprint-10-owner-decisions.sql does); a trigger below only keeps invitations consistent.
--  * access_invitation_prerequisites_met() returns false: approval through an invitation stays locked until app-terms
--    receipts (sprint 17) and guardian consent for minors are enforceable. Replacing it is a separate, reviewed change.
--  * Sign-up itself is not restricted by this SQL. Email and Google sign-up must be limited at the provider.

BEGIN;

CREATE TABLE public.access_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  team_id uuid NOT NULL,
  role public.app_role NOT NULL CHECK (role IN ('trainee','parent')),
  ref text NOT NULL UNIQUE CHECK (ref ~ '^[A-HJKMNP-Z2-9]{6}$'),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid,
  claimed_by uuid,
  claimed_at timestamptz,
  resolved_at timestamptz,
  resolved_by uuid,
  resolution text CHECK (resolution IN ('approved','declined','superseded')),
  FOREIGN KEY (team_id, organization_id) REFERENCES public.teams(id, organization_id),
  CONSTRAINT access_invitations_claim_pair CHECK ((claimed_by IS NULL) = (claimed_at IS NULL)),
  CONSTRAINT access_invitations_resolution_pair CHECK ((resolved_at IS NULL) = (resolution IS NULL)),
  CONSTRAINT access_invitations_resolved_needs_claim CHECK (resolved_at IS NULL OR claimed_by IS NOT NULL)
);
-- One account holds at most one unresolved request.
CREATE UNIQUE INDEX access_invitations_one_open_claim ON public.access_invitations(claimed_by) WHERE claimed_by IS NOT NULL AND resolved_at IS NULL AND revoked_at IS NULL;
CREATE INDEX access_invitations_team_idx ON public.access_invitations(team_id, organization_id);
CREATE INDEX access_invitations_created_idx ON public.access_invitations(created_at DESC);

CREATE TABLE public.access_invitation_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX access_invitation_attempts_user_idx ON public.access_invitation_attempts(user_id, attempted_at DESC);

REVOKE ALL ON public.access_invitations, public.access_invitation_attempts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.access_invitations, public.access_invitation_attempts TO service_role;
-- The stored hash is never readable through the API, even by an owner.
GRANT SELECT (id, team_id, role, ref, expires_at, created_at, revoked_at, claimed_by, claimed_at, resolved_at, resolution) ON public.access_invitations TO authenticated;
ALTER TABLE public.access_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_invitation_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY access_invitations_owner_read ON public.access_invitations FOR SELECT TO authenticated USING ((SELECT public.is_approved_owner()));

CREATE FUNCTION public.access_invitation_hash(_canonical text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
  SELECT encode(sha256(convert_to(_canonical, 'UTF8')), 'hex') $$;

CREATE FUNCTION public.access_invitation_random(_length integer) RETURNS text LANGUAGE plpgsql VOLATILE SET search_path=public AS $$
DECLARE raw bytea = sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())); alphabet constant text = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; out text = '';
BEGIN
  IF _length NOT BETWEEN 1 AND 32 THEN RAISE EXCEPTION 'Invalid length'; END IF;
  FOR i IN 0.._length-1 LOOP out = out || substr(alphabet, get_byte(raw, i) % 31 + 1, 1); END LOOP;
  RETURN out;
END $$;

-- Locked on purpose. See the header: this must not return true until the prerequisites are enforceable.
CREATE FUNCTION public.access_invitation_prerequisites_met(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT false $$;

CREATE FUNCTION public.owner_issue_access_invitation(_team_id uuid, _role public.app_role, _hours integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid; code text; reference text; expires timestamptz; result uuid;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF _role IS NULL OR _role NOT IN ('trainee','parent') OR _hours IS NULL OR _hours NOT IN (24,48,72,168) THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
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

-- Revoking is repeatable. It also invalidates a request that is still waiting; a resolved invitation cannot be revoked.
CREATE FUNCTION public.owner_revoke_access_invitation(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE inv public.access_invitations;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT * INTO inv FROM public.access_invitations WHERE id=_id FOR UPDATE;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
  IF inv.resolved_at IS NOT NULL THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF inv.revoked_at IS NOT NULL THEN RETURN; END IF;
  UPDATE public.access_invitations SET revoked_at=now(), revoked_by=auth.uid() WHERE id=_id;
  INSERT INTO public.account_review_events(actor_id, user_id, action, details)
    VALUES (auth.uid(), coalesce(inv.claimed_by, auth.uid()), 'revoke_access_invitation', jsonb_build_object('invitation_id', inv.id, 'ref', inv.ref));
END $$;

-- The caller is the only account this can act for. Every refusal that depends on the code has the same answer.
CREATE FUNCTION public.claim_access_invitation(_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid = auth.uid(); st public.account_state; inv public.access_invitations; canonical text; failures integer;
  invalid constant jsonb = jsonb_build_object('ok', false, 'reason', 'invalid');
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  -- Serializes every attempt of one account, so the limit cannot be outrun by parallel requests.
  SELECT state INTO st FROM public.account_access WHERE user_id=me FOR UPDATE;
  IF st IS DISTINCT FROM 'pending' OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=me AND role='owner') THEN RETURN jsonb_build_object('ok', false, 'reason', 'unavailable'); END IF;
  SELECT count(*) INTO failures FROM public.access_invitation_attempts WHERE user_id=me AND attempted_at > now() - interval '15 minutes';
  IF failures >= 5 THEN RETURN jsonb_build_object('ok', false, 'reason', 'too_many'); END IF;
  canonical = upper(regexp_replace(coalesce(_code, ''), '[\s-]', '', 'g'));
  IF canonical !~ '^[A-HJKMNP-Z2-9]{12}$' THEN INSERT INTO public.access_invitation_attempts(user_id) VALUES (me); RETURN invalid; END IF;
  SELECT * INTO inv FROM public.access_invitations WHERE token_hash=public.access_invitation_hash(canonical) FOR UPDATE;
  -- The same account sending the same code again gets the same answer and uses no attempt.
  IF inv.id IS NOT NULL AND inv.claimed_by=me AND inv.resolved_at IS NULL AND inv.revoked_at IS NULL THEN RETURN jsonb_build_object('ok', true, 'status', 'received'); END IF;
  -- A lapsed earlier request of this account no longer blocks a new code.
  UPDATE public.access_invitations SET resolved_at=now(), resolution='superseded' WHERE claimed_by=me AND resolved_at IS NULL AND revoked_at IS NULL AND expires_at <= now();
  IF inv.id IS NULL OR inv.revoked_at IS NOT NULL OR inv.resolved_at IS NOT NULL OR inv.claimed_by IS NOT NULL OR inv.expires_at <= now()
     OR EXISTS(SELECT 1 FROM public.access_invitations WHERE claimed_by=me AND resolved_at IS NULL AND revoked_at IS NULL) THEN
    INSERT INTO public.access_invitation_attempts(user_id) VALUES (me); RETURN invalid;
  END IF;
  UPDATE public.access_invitations SET claimed_by=me, claimed_at=now() WHERE id=inv.id;
  INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (me, me, 'claim_access_invitation', jsonb_build_object('invitation_id', inv.id, 'ref', inv.ref));
  RETURN jsonb_build_object('ok', true, 'status', 'received');
END $$;

-- What the caller may know about their own request: only whether one is waiting.
CREATE FUNCTION public.my_access_invitation() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT jsonb_build_object('status', CASE WHEN EXISTS(SELECT 1 FROM public.access_invitations WHERE claimed_by=auth.uid() AND resolved_at IS NULL AND revoked_at IS NULL AND expires_at > now()) THEN 'waiting' ELSE 'none' END) $$;

CREATE FUNCTION public.access_invitation_scopes(_user_id uuid) RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE(array_agg(k ORDER BY k), '{}') FROM (
    SELECT role::text || ':' || team_id::text AS k FROM public.team_memberships WHERE user_id=_user_id
    UNION SELECT 'adult_player:' FROM public.user_roles WHERE user_id=_user_id AND role='adult_player') s $$;

-- One atomic owner decision. Role and team come from the invitation; the _expected_* values are what the owner was
-- shown and only ever cause a refusal. Lock order everywhere: account row, then invitation row.
CREATE FUNCTION public.owner_decide_access_invitation(_id uuid, _decision text, _expected_user uuid, _expected_team uuid, _expected_role public.app_role, _expected_scopes text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid; st public.account_state; inv public.access_invitations;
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
  IF inv.claimed_by IS DISTINCT FROM target OR inv.revoked_at IS NOT NULL OR inv.resolved_at IS NOT NULL OR inv.team_id<>_expected_team OR inv.role<>_expected_role THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF _decision='decline' THEN
    UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='declined' WHERE id=inv.id;
    INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), target, 'decline_access_invitation', jsonb_build_object('invitation_id', inv.id, 'ref', inv.ref));
    RETURN;
  END IF;
  -- Approval: the account must still be pending (a suspension made meanwhile wins), the code must not have lapsed,
  -- and the access the account already holds must be exactly what the owner saw.
  IF st<>'pending' OR inv.expires_at <= now() OR public.access_invitation_scopes(target) IS DISTINCT FROM (SELECT COALESCE(array_agg(x ORDER BY x), '{}') FROM unnest(_expected_scopes) x) THEN RAISE EXCEPTION 'Conflict' USING ERRCODE='P0001'; END IF;
  IF NOT public.access_invitation_prerequisites_met(target, inv.role) THEN RAISE EXCEPTION 'Prerequisites not met' USING ERRCODE='P0001'; END IF;
  INSERT INTO public.team_memberships(organization_id, team_id, user_id, role, assigned_by) VALUES (inv.organization_id, inv.team_id, target, inv.role, auth.uid()) ON CONFLICT (team_id, user_id, role) DO NOTHING;
  UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='approved' WHERE id=inv.id;
  UPDATE public.account_access SET state='approved', reviewed_at=now(), reviewed_by=auth.uid() WHERE user_id=target;
  INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), target, 'review_account', jsonb_build_object('state', 'approved', 'role', inv.role, 'team_id', inv.team_id, 'invitation_id', inv.id, 'ref', inv.ref));
END $$;

-- Any other path that moves an account out of "pending" (the existing owner review) closes its waiting request,
-- so a request can never be approved a second time or after the account was rejected or suspended.
CREATE FUNCTION public.close_access_invitation_claim() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
  UPDATE public.access_invitations SET resolved_at=now(), resolved_by=auth.uid(), resolution='superseded' WHERE claimed_by=NEW.user_id AND resolved_at IS NULL AND revoked_at IS NULL;
  RETURN NEW; END $$;
CREATE TRIGGER account_access_closes_invitation AFTER UPDATE OF state ON public.account_access FOR EACH ROW WHEN (OLD.state='pending' AND NEW.state<>'pending') EXECUTE FUNCTION public.close_access_invitation_claim();

REVOKE ALL ON FUNCTION public.access_invitation_hash(text), public.access_invitation_random(integer), public.access_invitation_prerequisites_met(uuid, public.app_role), public.access_invitation_scopes(uuid), public.close_access_invitation_claim() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.owner_issue_access_invitation(uuid, public.app_role, integer), public.owner_revoke_access_invitation(uuid), public.claim_access_invitation(text), public.my_access_invitation(), public.owner_decide_access_invitation(uuid, text, uuid, uuid, public.app_role, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_issue_access_invitation(uuid, public.app_role, integer), public.owner_revoke_access_invitation(uuid), public.claim_access_invitation(text), public.my_access_invitation(), public.owner_decide_access_invitation(uuid, text, uuid, uuid, public.app_role, text[]) TO authenticated, service_role;

COMMIT;

-- ROLLBACK (removes everything above; existing tables, functions and accounts are untouched):
-- BEGIN;
-- DROP TRIGGER account_access_closes_invitation ON public.account_access;
-- DROP FUNCTION public.close_access_invitation_claim();
-- DROP FUNCTION public.owner_decide_access_invitation(uuid, text, uuid, uuid, public.app_role, text[]);
-- DROP FUNCTION public.access_invitation_scopes(uuid);
-- DROP FUNCTION public.my_access_invitation();
-- DROP FUNCTION public.claim_access_invitation(text);
-- DROP FUNCTION public.owner_revoke_access_invitation(uuid);
-- DROP FUNCTION public.owner_issue_access_invitation(uuid, public.app_role, integer);
-- DROP FUNCTION public.access_invitation_prerequisites_met(uuid, public.app_role);
-- DROP FUNCTION public.access_invitation_random(integer);
-- DROP FUNCTION public.access_invitation_hash(text);
-- DROP TABLE public.access_invitation_attempts;
-- DROP TABLE public.access_invitations;
-- COMMIT;

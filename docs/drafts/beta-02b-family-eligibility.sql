-- DRAFT — NOT APPLIED ANYWHERE. Review only. Lives outside drizzle/migrations on purpose.
-- The running app does not call these functions: INVITES_BACKEND_READY and LEGAL_STATUS stay false in code.
-- Proven only on a throwaway local PostgreSQL (scripts/verify-beta-02b-03-drafts.py), never on a connected backend.
--
-- Beta 1.0 / Build 02B — the family flow, finished. Changes to the 02A rule:
--   * A minor no longer accepts the adult terms personally. A verified, linked guardian accepts the child documents
--     (terms + privacy) on behalf of that named child, and the child separately acknowledges a short explanation.
--   * Age is never taken from a declaration or from a coach's roster entry: the owner records an eligibility band per
--     roster athlete (minor_10_17, adult, not_eligible). No birth date is stored. Unknown, "not eligible" or a band that
--     disagrees with the roster age group blocks activation.
--   * Two guardians of one child: a revoked or suspended guardian contributes nothing; when two active guardians
--     disagree the permission is "conflict" and access is blocked until the owner reviews; a refusal is never
--     overridden by an older grant — a fresh grant from an active guardian is required.
--   * The account gate has_approved_access() now applies the whole rule on every protected read and write, for every
--     non-owner account, including accounts approved before installation. Owner accounts are exempt, so the owner can
--     always sign in, suspend, revoke and repair.
--   * my_access_status() tells a closed account who acts next, without names; owner_access_remediation() lists
--     approved accounts that the rule now closes (read-only, nothing is edited in bulk); owner_invariant() counts
--     approved owners (expected: exactly one). No owner e-mail or id is written anywhere.
--
-- INSTALL ORDER: sprint-17-legal-receipts.sql, beta-01-invitations.sql, beta-02a-family-access.sql, this file,
--   then (trusted-only) approved legal_documents, child_explanations and consent_texts, then (trusted-only, last)
--   access_invitation_prerequisites_met(). After this file that switch still returns false.
-- BEFORE INSTALLING on a database that holds accounts: every approved non-owner account without current receipts is
--   closed at once by the new gate. Run owner_access_remediation() on a copy first and resolve each row by hand.
-- TRUSTED BOUNDARY (not enforceable from inside): service_role / direct SQL can still write guardian_links,
--   consent_history, legal_receipts, child_document_receipts, athlete_eligibility and athletes.age_group. The app
--   roles have no write grant on any of them (checked in the script). Whoever holds trusted access is the boundary.

BEGIN;
DO $$ BEGIN
  IF to_regprocedure('public.family_access_blockers(uuid)') IS NULL THEN RAISE EXCEPTION 'Install beta-02a-family-access.sql first'; END IF;
END $$;

-- Owner-verified eligibility band. Append-only; the newest row counts. No birth date, no document, no note.
CREATE TABLE public.athlete_eligibility(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete_id uuid NOT NULL, team_id uuid NOT NULL, organization_id uuid NOT NULL,
  band text NOT NULL CHECK (band IN ('minor_10_17','adult','not_eligible')), verified_by uuid NOT NULL, verified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id) ON DELETE CASCADE);
CREATE INDEX athlete_eligibility_latest ON public.athlete_eligibility(athlete_id, verified_at DESC);
-- The short explanation a child acknowledges. Published by appending a revision; approval is trusted-only.
CREATE TABLE public.child_explanations(
  revision bigint GENERATED ALWAYS AS IDENTITY UNIQUE, id uuid PRIMARY KEY DEFAULT gen_random_uuid(), version text NOT NULL,
  locale text NOT NULL CHECK (locale IN ('he','ru','en')), body text NOT NULL, approved boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT approved OR (btrim(version)<>'' AND btrim(body)<>'' AND position('[[' in body)=0)), UNIQUE(version, locale));
-- A guardian's acceptance of the child documents on behalf of one named child. Bound to signer, link, child, team,
-- document, version, language and server time. Append-only.
CREATE TABLE public.child_document_receipts(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid NOT NULL UNIQUE, signer_id uuid NOT NULL,
  guardian_link_id uuid NOT NULL REFERENCES public.guardian_links(id), athlete_id uuid NOT NULL, team_id uuid NOT NULL, organization_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('terms','privacy')), document_id uuid NOT NULL REFERENCES public.legal_documents(id), version text NOT NULL, locale text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('accepted','withdrawn')), recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id) ON DELETE CASCADE);
CREATE INDEX child_document_receipts_athlete ON public.child_document_receipts(athlete_id, kind, recorded_at DESC);
-- The child's own acknowledgement that they read the explanation. Not consent and not acceptance of terms.
CREATE TABLE public.child_acknowledgements(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_id uuid NOT NULL UNIQUE, user_id uuid NOT NULL, athlete_id uuid NOT NULL, team_id uuid NOT NULL, organization_id uuid NOT NULL,
  explanation_id uuid NOT NULL REFERENCES public.child_explanations(id), version text NOT NULL, locale text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id) ON DELETE CASCADE);
CREATE INDEX child_acknowledgements_user ON public.child_acknowledgements(user_id, athlete_id);
ALTER TABLE public.athlete_eligibility ENABLE ROW LEVEL SECURITY; ALTER TABLE public.child_explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_document_receipts ENABLE ROW LEVEL SECURITY; ALTER TABLE public.child_acknowledgements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.athlete_eligibility, public.child_explanations, public.child_document_receipts, public.child_acknowledgements FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.athlete_eligibility, public.child_explanations, public.child_document_receipts, public.child_acknowledgements TO service_role;
GRANT SELECT ON public.athlete_eligibility, public.child_explanations TO authenticated;
CREATE POLICY athlete_eligibility_owner_read ON public.athlete_eligibility FOR SELECT TO authenticated USING ((SELECT public.is_approved_owner()));
CREATE POLICY child_explanations_read ON public.child_explanations FOR SELECT TO authenticated USING (approved);
CREATE TRIGGER child_receipts_keep BEFORE UPDATE OR DELETE ON public.child_document_receipts FOR EACH ROW EXECUTE FUNCTION public.nt_preserve_legal();
CREATE TRIGGER child_ack_keep BEFORE UPDATE OR DELETE ON public.child_acknowledgements FOR EACH ROW EXECUTE FUNCTION public.nt_preserve_legal();
CREATE TRIGGER eligibility_keep BEFORE UPDATE ON public.athlete_eligibility FOR EACH ROW EXECUTE FUNCTION public.nt_preserve_legal();
CREATE TRIGGER child_explanations_keep BEFORE UPDATE OR DELETE ON public.child_explanations FOR EACH ROW WHEN (OLD.approved) EXECUTE FUNCTION public.nt_preserve_legal();

CREATE FUNCTION public.athlete_band_ok(_athlete_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE((SELECT (a.age_group='minor' AND e.band='minor_10_17') OR (a.age_group='adult' AND e.band='adult')
    FROM public.athletes a JOIN public.athlete_eligibility e ON e.athlete_id=a.id WHERE a.id=_athlete_id ORDER BY e.verified_at DESC, e.id DESC LIMIT 1), false) $$;

-- 'granted' | 'conflict' | 'none' for one child and one purpose, over the guardians who are active right now.
CREATE FUNCTION public.athlete_permission_state(_athlete_id uuid, _purpose text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH active AS (SELECT g.id, g.guardian_id FROM public.guardian_links g JOIN public.account_access a ON a.user_id=g.guardian_id AND a.state='approved'
      JOIN public.team_memberships m ON m.team_id=g.team_id AND m.user_id=g.guardian_id AND m.role='parent' WHERE g.athlete_id=_athlete_id AND g.revoked_at IS NULL),
  latest AS (SELECT DISTINCT ON (c.guardian_link_id) c.granted, c.signed_at, c.text_id FROM public.consent_history c JOIN active x ON x.id=c.guardian_link_id AND x.guardian_id=c.signer_id
      WHERE c.athlete_id=_athlete_id AND c.purpose=_purpose ORDER BY c.guardian_link_id, c.signed_at DESC, c.id DESC),
  refusal AS (SELECT max(signed_at) AS at FROM public.consent_history WHERE athlete_id=_athlete_id AND purpose=_purpose AND NOT granted),
  yes AS (SELECT 1 FROM latest l JOIN public.consent_texts t ON t.id=l.text_id, refusal r WHERE l.granted AND t.approved AND (r.at IS NULL OR l.signed_at>r.at)
      AND NOT EXISTS(SELECT 1 FROM public.consent_texts n WHERE n.organization_id=t.organization_id AND n.purpose=t.purpose AND n.locale=t.locale AND n.approved AND n.version>t.version))
  SELECT CASE WHEN EXISTS(SELECT 1 FROM latest WHERE NOT granted) AND EXISTS(SELECT 1 FROM latest WHERE granted) THEN 'conflict'
    WHEN EXISTS(SELECT 1 FROM yes) AND NOT EXISTS(SELECT 1 FROM latest WHERE NOT granted) THEN 'granted' ELSE 'none' END $$;
CREATE OR REPLACE FUNCTION public.athlete_permission_active(_athlete_id uuid, _purpose text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.athlete_permission_state(_athlete_id, _purpose)='granted' $$;
-- The permission check the existing policies use (attendance, media) follows the same rule.
CREATE OR REPLACE FUNCTION public.athlete_has_permission(_athlete_id uuid,_purpose text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.athlete_permission_state(_athlete_id, _purpose)='granted' $$;

-- 'current' | 'conflict' | 'none': one active guardian accepted both current child documents, and no active guardian withdrew.
CREATE FUNCTION public.child_documents_state(_athlete_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  WITH active AS (SELECT g.id, g.guardian_id FROM public.guardian_links g JOIN public.account_access a ON a.user_id=g.guardian_id AND a.state='approved'
      JOIN public.team_memberships m ON m.team_id=g.team_id AND m.user_id=g.guardian_id AND m.role='parent' WHERE g.athlete_id=_athlete_id AND g.revoked_at IS NULL),
  latest AS (SELECT DISTINCT ON (r.guardian_link_id, r.kind) r.guardian_link_id, r.kind, r.decision, r.document_id, r.locale FROM public.child_document_receipts r
      JOIN active x ON x.id=r.guardian_link_id AND x.guardian_id=r.signer_id WHERE r.athlete_id=_athlete_id ORDER BY r.guardian_link_id, r.kind, r.recorded_at DESC, r.id DESC),
  good AS (SELECT l.guardian_link_id FROM latest l WHERE l.decision='accepted'
      AND l.document_id=(SELECT d.id FROM public.legal_documents d WHERE d.approved AND d.kind=l.kind AND d.locale=l.locale ORDER BY d.revision DESC LIMIT 1)
      GROUP BY l.guardian_link_id HAVING count(DISTINCT l.kind)=2)
  SELECT CASE WHEN EXISTS(SELECT 1 FROM latest WHERE decision='withdrawn') AND EXISTS(SELECT 1 FROM good) THEN 'conflict'
    WHEN EXISTS(SELECT 1 FROM good) AND NOT EXISTS(SELECT 1 FROM latest WHERE decision='withdrawn') THEN 'current' ELSE 'none' END $$;
CREATE FUNCTION public.child_ack_current(_user_id uuid, _athlete_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.child_acknowledgements k WHERE k.user_id=_user_id AND k.athlete_id=_athlete_id
    AND k.explanation_id=(SELECT d.id FROM public.child_explanations d WHERE d.approved AND d.locale=k.locale ORDER BY d.revision DESC LIMIT 1)) $$;

-- The rule for one scope (replaces the 02A version). A minor's own account never needs adult receipts.
CREATE OR REPLACE FUNCTION public.access_prerequisite_blockers(_user_id uuid, _role public.app_role, _team_id uuid, _athlete_id uuid, _linking boolean DEFAULT false) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE out text[] = '{}'; a public.athletes; minor boolean = false; st text; p text;
BEGIN
  IF _role IN ('trainee','parent') THEN
    SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
    IF a.id IS NULL OR a.team_id IS DISTINCT FROM _team_id OR NOT a.active THEN
      IF NOT public.legal_receipts_current(_user_id) THEN out = out || 'terms'::text; END IF;
      RETURN out || 'athlete_binding'::text;
    END IF;
    minor = a.age_group='minor';
    IF NOT public.athlete_band_ok(a.id) THEN out = out || 'eligibility'::text; END IF;
  END IF;
  IF NOT (_role='trainee' AND minor) AND NOT public.legal_receipts_current(_user_id) THEN out = out || 'terms'::text; END IF;
  IF _role='trainee' THEN
    IF a.user_id IS NOT NULL AND a.user_id<>_user_id THEN out = out || 'athlete_binding'::text; END IF;
    IF minor THEN
      IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='adult_player') THEN out = out || 'minor_adult_role'::text; END IF;
      IF NOT public.athlete_guardian_active(a.id) THEN out = out || 'guardian_link'::text;
      ELSE
        IF NOT EXISTS(SELECT 1 FROM public.guardian_links g WHERE g.athlete_id=a.id AND g.revoked_at IS NULL AND public.legal_receipts_current(g.guardian_id)) THEN out = out || 'guardian_terms'::text; END IF;
        st = public.child_documents_state(a.id);
        IF st='conflict' THEN out = out || 'guardian_conflict'::text; ELSIF st<>'current' THEN out = out || 'guardian_documents'::text; END IF;
      END IF;
      FOREACH p IN ARRAY ARRAY['participation','data'] LOOP
        st = public.athlete_permission_state(a.id, p);
        IF st='conflict' THEN out = out || 'guardian_conflict'::text; ELSIF st<>'granted' THEN out = out || ('permission_' || p); END IF;
      END LOOP;
      IF NOT public.child_ack_current(_user_id, a.id) THEN out = out || 'child_acknowledgement'::text; END IF;
    END IF;
  ELSIF _role='parent' THEN
    IF NOT minor THEN out = out || 'athlete_binding'::text;
    ELSIF NOT _linking AND NOT EXISTS(SELECT 1 FROM public.guardian_links g WHERE g.athlete_id=a.id AND g.guardian_id=_user_id AND g.revoked_at IS NULL) THEN out = out || 'guardian_link'::text; END IF;
  ELSIF _role='adult_player' THEN
    IF EXISTS(SELECT 1 FROM public.athletes WHERE user_id=_user_id AND age_group='minor') THEN out = out || 'minor_adult_role'::text; END IF;
  END IF;
  RETURN ARRAY(SELECT DISTINCT x FROM unnest(out) x ORDER BY x);
END $$;

CREATE OR REPLACE FUNCTION public.family_access_blockers(_user_id uuid) RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE out text[] = '{}'; m record; minor boolean;
BEGIN
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='owner') THEN RETURN out; END IF;
  minor = EXISTS(SELECT 1 FROM public.athletes WHERE user_id=_user_id AND age_group='minor');
  IF NOT minor AND NOT public.legal_receipts_current(_user_id) THEN out = out || 'terms'::text; END IF;
  FOR m IN SELECT role, team_id FROM public.team_memberships WHERE user_id=_user_id AND role IN ('trainee','parent') LOOP
    IF m.role='trainee' THEN
      out = out || public.access_prerequisite_blockers(_user_id, 'trainee', m.team_id, (SELECT id FROM public.athletes WHERE user_id=_user_id AND team_id=m.team_id ORDER BY id LIMIT 1));
    ELSIF NOT EXISTS(SELECT 1 FROM public.guardian_links g JOIN public.athletes a ON a.id=g.athlete_id WHERE g.guardian_id=_user_id AND g.team_id=m.team_id AND g.revoked_at IS NULL AND a.age_group='minor' AND a.active AND public.athlete_band_ok(a.id)) THEN
      out = out || 'guardian_link'::text;
    END IF;
  END LOOP;
  IF minor AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='adult_player') THEN out = out || 'minor_adult_role'::text; END IF;
  RETURN ARRAY(SELECT DISTINCT x FROM unnest(out) x ORDER BY x);
END $$;

-- The account gate, on every protected read and write: approved, and the rule holds right now. Owners are exempt.
CREATE OR REPLACE FUNCTION public.has_approved_access() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (SELECT 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved')
   AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='owner') OR cardinality(public.family_access_blockers(auth.uid()))=0);
$$;

CREATE FUNCTION public.access_next_actor(_blockers text[]) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
  SELECT CASE WHEN _blockers && ARRAY['terms','child_acknowledgement'] THEN 'you'
    WHEN _blockers && ARRAY['guardian_terms','guardian_documents','permission_participation','permission_data'] AND NOT _blockers && ARRAY['guardian_link','guardian_conflict','eligibility','athlete_binding','minor_adult_role'] THEN 'guardian'
    ELSE 'owner' END $$;

CREATE OR REPLACE FUNCTION public.my_access_request() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE inv public.access_invitations; blockers text[];
BEGIN
  SELECT * INTO inv FROM public.access_invitations WHERE claimed_by=auth.uid() AND resolved_at IS NULL AND revoked_at IS NULL AND expires_at>now();
  IF inv.id IS NULL THEN RETURN jsonb_build_object('status', 'none'); END IF;
  blockers = public.access_prerequisite_blockers(auth.uid(), inv.role, inv.team_id, inv.athlete_id, inv.role='parent');
  RETURN jsonb_build_object('status', 'waiting', 'role', inv.role, 'next', public.access_next_actor(blockers),
    'step', CASE WHEN 'terms'=ANY(blockers) THEN 'terms' WHEN 'child_acknowledgement'=ANY(blockers) THEN 'acknowledge' END);
END $$;

-- What an account whose access is closed may know: that it is closed, who acts next and its own step. No names.
CREATE FUNCTION public.my_access_status() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE st public.account_state; blockers text[]; who text;
BEGIN
  SELECT state INTO st FROM public.account_access WHERE user_id=auth.uid();
  IF st IS DISTINCT FROM 'approved' THEN RETURN jsonb_build_object('open', false, 'state', COALESCE(st::text, 'unknown')); END IF;
  blockers = public.family_access_blockers(auth.uid());
  IF cardinality(blockers)=0 THEN RETURN jsonb_build_object('open', true, 'state', 'approved'); END IF;
  who = public.access_next_actor(blockers);
  RETURN jsonb_build_object('open', false, 'state', 'approved', 'next', who,
    'reason', CASE WHEN 'terms'=ANY(blockers) THEN 'terms' WHEN who='you' THEN 'acknowledge' WHEN who='guardian' THEN 'guardian' ELSE 'review' END);
END $$;

CREATE FUNCTION public.owner_verify_eligibility(_athlete_id uuid, _band text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.athletes;
BEGIN
  PERFORM 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved' FOR SHARE;
  IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
  IF a.id IS NULL OR _band IS NULL OR _band NOT IN ('minor_10_17','adult','not_eligible') THEN RAISE EXCEPTION 'Invalid eligibility'; END IF;
  INSERT INTO public.athlete_eligibility(athlete_id, team_id, organization_id, band, verified_by) VALUES (a.id, a.team_id, a.organization_id, _band, auth.uid());
  INSERT INTO public.account_review_events(actor_id, user_id, action, details) VALUES (auth.uid(), auth.uid(), 'verify_eligibility', jsonb_build_object('athlete_id', a.id, 'band', _band));
END $$;

-- A linked guardian accepts (or withdraws) one child document for one named child. A retry returns the first receipt.
CREATE FUNCTION public.record_child_document(_operation_id uuid, _athlete_id uuid, _kind text, _version text, _locale text, _decision text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid = auth.uid(); g public.guardian_links; a public.athletes; prev public.child_document_receipts; doc uuid; result uuid;
BEGIN
  IF uid IS NULL OR _operation_id IS NULL OR _kind IS NULL OR _kind NOT IN ('terms','privacy') OR _version IS NULL OR _locale IS NULL OR _decision IS NULL OR _decision NOT IN ('accepted','withdrawn') THEN RAISE EXCEPTION 'invalid_request'; END IF;
  IF NOT public.is_linked_guardian(_athlete_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(703, hashtext(_operation_id::text));
  SELECT * INTO prev FROM public.child_document_receipts WHERE operation_id=_operation_id;
  IF FOUND THEN
    IF (prev.signer_id, prev.athlete_id, prev.kind, prev.version, prev.locale, prev.decision) IS DISTINCT FROM (uid, _athlete_id, _kind, _version, _locale, _decision) THEN RAISE EXCEPTION 'conflict'; END IF;
    RETURN prev.id;
  END IF;
  SELECT * INTO g FROM public.guardian_links WHERE athlete_id=_athlete_id AND guardian_id=uid AND revoked_at IS NULL FOR SHARE;
  SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
  IF g.id IS NULL OR a.age_group<>'minor' THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF _decision='accepted' THEN
    SELECT d.id INTO doc FROM public.legal_documents d WHERE d.approved AND d.kind=_kind AND d.locale=_locale AND d.version=_version
      AND d.revision=(SELECT max(m.revision) FROM public.legal_documents m WHERE m.approved AND m.kind=_kind AND m.locale=_locale);
    IF doc IS NULL THEN RAISE EXCEPTION 'unavailable_version'; END IF;
  ELSE
    SELECT r.document_id INTO doc FROM public.child_document_receipts r WHERE r.guardian_link_id=g.id AND r.kind=_kind ORDER BY r.recorded_at DESC, r.id DESC LIMIT 1;
    IF doc IS NULL THEN RAISE EXCEPTION 'nothing_to_withdraw'; END IF;
  END IF;
  INSERT INTO public.child_document_receipts(operation_id, signer_id, guardian_link_id, athlete_id, team_id, organization_id, kind, document_id, version, locale, decision)
    VALUES (_operation_id, uid, g.id, a.id, a.team_id, a.organization_id, _kind, doc, _version, _locale, _decision) RETURNING id INTO result;
  RETURN result;
END $$;
-- What a linked guardian (or team staff) may know about the child documents of one child.
CREATE FUNCTION public.child_documents_status(_athlete_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT (public.is_linked_guardian(_athlete_id) OR EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete_id AND public.is_team_staff(a.team_id))) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('state', public.child_documents_state(_athlete_id),
    'acknowledged', EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=_athlete_id AND a.user_id IS NOT NULL AND public.child_ack_current(a.user_id, a.id)));
END $$;

-- The child's own step: for the roster row bound to them, or the one their waiting trainee request names.
CREATE FUNCTION public.acknowledge_child_explanation(_operation_id uuid, _version text, _locale text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid = auth.uid(); a public.athletes; prev public.child_acknowledgements; doc uuid; result uuid;
BEGIN
  IF uid IS NULL OR _operation_id IS NULL OR _version IS NULL OR _locale IS NULL THEN RAISE EXCEPTION 'invalid_request'; END IF;
  PERFORM pg_advisory_xact_lock(704, hashtext(_operation_id::text));
  SELECT * INTO prev FROM public.child_acknowledgements WHERE operation_id=_operation_id;
  IF FOUND THEN IF (prev.user_id, prev.version, prev.locale) IS DISTINCT FROM (uid, _version, _locale) THEN RAISE EXCEPTION 'conflict'; END IF; RETURN prev.id; END IF;
  SELECT x.* INTO a FROM public.athletes x WHERE x.user_id=uid AND x.age_group='minor' AND x.active ORDER BY x.id LIMIT 1;
  IF a.id IS NULL THEN
    SELECT x.* INTO a FROM public.access_invitations i JOIN public.athletes x ON x.id=i.athlete_id
      WHERE i.claimed_by=uid AND i.role='trainee' AND i.resolved_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now() AND x.age_group='minor' AND x.active;
  END IF;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  SELECT d.id INTO doc FROM public.child_explanations d WHERE d.approved AND d.locale=_locale AND d.version=_version
    AND d.revision=(SELECT max(m.revision) FROM public.child_explanations m WHERE m.approved AND m.locale=_locale);
  IF doc IS NULL THEN RAISE EXCEPTION 'unavailable_version'; END IF;
  INSERT INTO public.child_acknowledgements(operation_id, user_id, athlete_id, team_id, organization_id, explanation_id, version, locale)
    VALUES (_operation_id, uid, a.id, a.team_id, a.organization_id, doc, _version, _locale) RETURNING id INTO result;
  RETURN result;
END $$;

-- Read-only inventory for the owner: approved accounts the rule closes today, and why. Nothing is changed.
CREATE FUNCTION public.owner_access_remediation() RETURNS TABLE(user_id uuid, blockers text[]) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT a.user_id, public.family_access_blockers(a.user_id) FROM public.account_access a
  WHERE public.is_approved_owner() AND a.state='approved' AND cardinality(public.family_access_blockers(a.user_id))>0 ORDER BY a.user_id $$;
-- Sole-owner check without naming anyone: how many approved owner accounts exist.
CREATE FUNCTION public.owner_invariant() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT CASE WHEN public.is_approved_owner() THEN (SELECT jsonb_build_object('approved_owners', count(*), 'sole', count(*)=1)
    FROM public.user_roles r JOIN public.account_access a ON a.user_id=r.user_id AND a.state='approved' WHERE r.role='owner') END $$;

REVOKE ALL ON FUNCTION public.athlete_band_ok(uuid), public.athlete_permission_state(uuid, text), public.child_documents_state(uuid), public.child_ack_current(uuid, uuid), public.access_next_actor(text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.my_access_status(), public.owner_verify_eligibility(uuid, text), public.record_child_document(uuid, uuid, text, text, text, text), public.child_documents_status(uuid), public.acknowledge_child_explanation(uuid, text, text), public.owner_access_remediation(), public.owner_invariant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_access_status(), public.owner_verify_eligibility(uuid, text), public.record_child_document(uuid, uuid, text, text, text, text), public.child_documents_status(uuid), public.acknowledge_child_explanation(uuid, text, text), public.owner_access_remediation(), public.owner_invariant() TO authenticated, service_role;

COMMIT;

-- ROLLBACK (returns to the state after beta-02a-family-access.sql; eligibility rows, child-document receipts and
-- acknowledgements are dropped with their tables; links, consent history and adult receipts are untouched):
-- BEGIN;
-- DROP FUNCTION public.owner_invariant();
-- DROP FUNCTION public.owner_access_remediation();
-- DROP FUNCTION public.acknowledge_child_explanation(uuid, text, text);
-- DROP FUNCTION public.child_documents_status(uuid);
-- DROP FUNCTION public.record_child_document(uuid, uuid, text, text, text, text);
-- DROP FUNCTION public.owner_verify_eligibility(uuid, text);
-- DROP FUNCTION public.my_access_status();
-- CREATE OR REPLACE FUNCTION public.has_approved_access() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
--  SELECT EXISTS (SELECT 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved')
--    AND NOT EXISTS (SELECT 1 FROM public.athletes a WHERE a.user_id=auth.uid() AND a.age_group='minor' AND NOT public.minor_access_active(a.id));
-- $$;
-- CREATE OR REPLACE FUNCTION public.access_prerequisite_blockers(_user_id uuid, _role public.app_role, _team_id uuid, _athlete_id uuid, _linking boolean DEFAULT false) RETURNS text[]
-- LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
-- DECLARE out text[] = '{}'; a public.athletes;
-- BEGIN
--   IF NOT public.legal_receipts_current(_user_id) THEN out = out || 'terms'::text; END IF;
--   IF _role IN ('trainee','parent') THEN
--     SELECT * INTO a FROM public.athletes WHERE id=_athlete_id;
--     IF a.id IS NULL OR a.team_id IS DISTINCT FROM _team_id OR NOT a.active THEN RETURN out || 'athlete_binding'::text; END IF;
--   END IF;
--   IF _role='trainee' THEN
--     IF a.user_id IS NOT NULL AND a.user_id<>_user_id THEN RETURN out || 'athlete_binding'::text; END IF;
--     IF a.age_group='minor' THEN
--       IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='adult_player') THEN out = out || 'minor_adult_role'::text; END IF;
--       IF NOT public.athlete_guardian_active(a.id) THEN out = out || 'guardian_link'::text;
--       ELSIF NOT EXISTS(SELECT 1 FROM public.guardian_links g WHERE g.athlete_id=a.id AND g.revoked_at IS NULL AND public.legal_receipts_current(g.guardian_id)) THEN out = out || 'guardian_terms'::text; END IF;
--       IF NOT public.athlete_permission_active(a.id,'participation') THEN out = out || 'permission_participation'::text; END IF;
--       IF NOT public.athlete_permission_active(a.id,'data') THEN out = out || 'permission_data'::text; END IF;
--     END IF;
--   ELSIF _role='parent' THEN
--     IF a.age_group<>'minor' THEN out = out || 'athlete_binding'::text;
--     ELSIF NOT _linking AND NOT EXISTS(SELECT 1 FROM public.guardian_links g WHERE g.athlete_id=a.id AND g.guardian_id=_user_id AND g.revoked_at IS NULL) THEN out = out || 'guardian_link'::text; END IF;
--   ELSIF _role='adult_player' THEN
--     IF EXISTS(SELECT 1 FROM public.athletes WHERE user_id=_user_id AND age_group='minor') THEN out = out || 'minor_adult_role'::text; END IF;
--   END IF;
--   RETURN out;
-- END $$;
-- CREATE OR REPLACE FUNCTION public.family_access_blockers(_user_id uuid) RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
-- DECLARE out text[] = '{}'; m record;
-- BEGIN
--   IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='owner') THEN RETURN out; END IF;
--   IF NOT public.legal_receipts_current(_user_id) THEN out = out || 'terms'::text; END IF;
--   FOR m IN SELECT role, team_id FROM public.team_memberships WHERE user_id=_user_id AND role IN ('trainee','parent') LOOP
--     IF m.role='trainee' THEN
--       out = out || public.access_prerequisite_blockers(_user_id, 'trainee', m.team_id, (SELECT id FROM public.athletes WHERE user_id=_user_id AND team_id=m.team_id ORDER BY id LIMIT 1));
--     ELSIF NOT EXISTS(SELECT 1 FROM public.guardian_links g JOIN public.athletes a ON a.id=g.athlete_id WHERE g.guardian_id=_user_id AND g.team_id=m.team_id AND g.revoked_at IS NULL AND a.age_group='minor' AND a.active) THEN
--       out = out || 'guardian_link'::text;
--     END IF;
--   END LOOP;
--   IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='adult_player') AND EXISTS(SELECT 1 FROM public.athletes WHERE user_id=_user_id AND age_group='minor') THEN out = out || 'minor_adult_role'::text; END IF;
--   RETURN ARRAY(SELECT DISTINCT x FROM unnest(out) x ORDER BY x);
-- END $$;
-- CREATE OR REPLACE FUNCTION public.my_access_request() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
-- DECLARE inv public.access_invitations; blockers text[];
-- BEGIN
--   SELECT * INTO inv FROM public.access_invitations WHERE claimed_by=auth.uid() AND resolved_at IS NULL AND revoked_at IS NULL AND expires_at>now();
--   IF inv.id IS NULL THEN RETURN jsonb_build_object('status', 'none'); END IF;
--   blockers = public.access_prerequisite_blockers(auth.uid(), inv.role, inv.team_id, inv.athlete_id, inv.role='parent');
--   RETURN jsonb_build_object('status', 'waiting', 'role', inv.role, 'next',
--     CASE WHEN 'terms'=ANY(blockers) THEN 'you' WHEN blockers && ARRAY['guardian_link','guardian_terms','permission_participation','permission_data'] THEN 'guardian' ELSE 'owner' END);
-- END $$;
-- CREATE OR REPLACE FUNCTION public.athlete_permission_active(_athlete_id uuid, _purpose text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
--   SELECT COALESCE((SELECT c.granted FROM public.consent_history c JOIN public.guardian_links g ON g.id=c.guardian_link_id JOIN public.consent_texts t ON t.id=c.text_id
--       JOIN public.account_access a ON a.user_id=c.signer_id JOIN public.team_memberships m ON m.team_id=c.team_id AND m.user_id=c.signer_id AND m.role='parent'
--     WHERE c.athlete_id=_athlete_id AND c.purpose=_purpose AND g.revoked_at IS NULL AND a.state='approved' AND t.approved
--       AND NOT EXISTS(SELECT 1 FROM public.consent_texts n WHERE n.organization_id=t.organization_id AND n.purpose=t.purpose AND n.locale=t.locale AND n.approved AND n.version>t.version)
--     ORDER BY c.signed_at DESC, c.id DESC LIMIT 1), false) $$;
-- CREATE OR REPLACE FUNCTION public.athlete_has_permission(_athlete_id uuid,_purpose text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.can_read_athlete(_athlete_id) AND COALESCE((SELECT c.granted FROM public.consent_history c JOIN public.guardian_links g ON g.id=c.guardian_link_id JOIN public.consent_texts t ON t.id=c.text_id JOIN public.account_access a ON a.user_id=c.signer_id JOIN public.team_memberships m ON m.team_id=c.team_id AND m.user_id=c.signer_id AND m.role='parent' WHERE c.athlete_id=_athlete_id AND c.purpose=_purpose AND g.revoked_at IS NULL AND a.state='approved' AND t.approved AND NOT EXISTS(SELECT 1 FROM public.consent_texts n WHERE n.organization_id=t.organization_id AND n.purpose=t.purpose AND n.locale=t.locale AND n.approved AND n.version>t.version) ORDER BY c.signed_at DESC,c.id DESC LIMIT 1),false) $$;
-- DROP FUNCTION public.access_next_actor(text[]);
-- DROP FUNCTION public.child_ack_current(uuid, uuid);
-- DROP FUNCTION public.child_documents_state(uuid);
-- DROP FUNCTION public.athlete_permission_state(uuid, text);
-- DROP FUNCTION public.athlete_band_ok(uuid);
-- DROP TABLE public.child_acknowledgements, public.child_document_receipts, public.child_explanations, public.athlete_eligibility;
-- COMMIT;

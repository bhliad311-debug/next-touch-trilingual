-- DRAFT ONLY. Not a migration, not applied anywhere, not used by the app. Prove on the disposable stack before anything else.
-- Sprint 17: server-authorized, versioned receipts for app terms and the privacy notice.
-- Guardian purposes (participation, data, internal_filming, publication) already have consent_texts + consent_history
-- written by sign_athlete_consent / withdraw_athlete_consent and are NOT duplicated here.
-- Reference behaviour and tests: src/lib/next-touch/legal-receipts.ts, src/test/next-touch-batch-b.test.tsx.

BEGIN;
CREATE TABLE public.legal_documents(
  revision bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('terms','privacy')),
  version text NOT NULL, locale text NOT NULL CHECK (locale IN ('he','ru','en')),
  body text NOT NULL, approved boolean NOT NULL DEFAULT false,   -- approval is a trusted-only action, never from the app
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT approved OR (btrim(version) <> '' AND btrim(body) <> '' AND position('[[' in body) = 0)), UNIQUE (kind, version, locale));
CREATE TABLE public.legal_receipts(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL UNIQUE,                 -- a retry returns the first receipt instead of writing again
  actor_id uuid NOT NULL,                            -- always auth.uid() of the caller; terms/privacy: actor = subject
  subject_id uuid NOT NULL CHECK (actor_id = subject_id),
  kind text NOT NULL CHECK (kind IN ('terms','privacy')),
  document_id uuid NOT NULL REFERENCES public.legal_documents(id),
  version text NOT NULL, locale text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('accepted','declined','withdrawn')),
  supersedes uuid UNIQUE REFERENCES public.legal_receipts(id),
  recorded_at timestamptz NOT NULL DEFAULT now());   -- server time only; no signature image, no device identifier
CREATE INDEX legal_receipts_subject ON public.legal_receipts(subject_id, kind, recorded_at DESC);

ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY; ALTER TABLE public.legal_receipts ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.legal_documents TO anon, authenticated;          -- approved text must be readable before sign-up
GRANT SELECT ON public.legal_receipts TO authenticated;                 -- no direct INSERT/UPDATE/DELETE for anyone
CREATE POLICY legal_documents_read ON public.legal_documents FOR SELECT TO anon, authenticated USING (approved);
CREATE POLICY legal_receipts_own ON public.legal_receipts FOR SELECT TO authenticated USING (subject_id = auth.uid());
-- Publish by appending a new revision. A retry can reuse an existing decision via a separate replay key.
CREATE TABLE public.legal_operations(
  operation_id uuid PRIMARY KEY, receipt_id uuid NOT NULL REFERENCES public.legal_receipts(id));
ALTER TABLE public.legal_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.legal_operations FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.legal_documents, public.legal_receipts FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.nt_preserve_legal() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'append_only';
END $$;
CREATE TRIGGER legal_keep BEFORE UPDATE OR DELETE ON public.legal_receipts
 FOR EACH ROW EXECUTE FUNCTION public.nt_preserve_legal();
CREATE TRIGGER legal_keep BEFORE UPDATE OR DELETE ON public.legal_documents
 FOR EACH ROW WHEN (OLD.approved) EXECUTE FUNCTION public.nt_preserve_legal();
CREATE FUNCTION public.record_legal_receipt(_operation_id uuid, _kind text, _version text, _locale text, _decision text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := auth.uid();
  prev public.legal_receipts%ROWTYPE;
  doc_id uuid;
  result uuid;
BEGIN
  IF uid IS NULL OR _operation_id IS NULL OR _kind IS NULL OR _version IS NULL OR _locale IS NULL
     OR _decision IS NULL OR _decision NOT IN ('accepted','declined','withdrawn')
     OR _kind NOT IN ('terms','privacy') THEN RAISE EXCEPTION 'invalid_request'; END IF;
  PERFORM pg_advisory_xact_lock(701,hashtext(_operation_id::text));
  PERFORM pg_advisory_xact_lock(702,hashtext(uid::text));
  SELECT r.* INTO prev FROM public.legal_operations o JOIN public.legal_receipts r ON r.id=o.receipt_id
    WHERE o.operation_id=_operation_id;
  IF FOUND THEN
    IF (prev.actor_id,prev.kind,prev.version,prev.locale,prev.decision)
        IS DISTINCT FROM (uid,_kind,_version,_locale,_decision) THEN RAISE EXCEPTION 'conflict'; END IF;
    RETURN prev.id;
  END IF;
  SELECT r.* INTO prev FROM public.legal_receipts r WHERE r.subject_id=uid AND r.kind=_kind
    AND NOT EXISTS (SELECT 1 FROM public.legal_receipts s WHERE s.supersedes=r.id);
  IF _decision='withdrawn' THEN
    IF prev.decision IS DISTINCT FROM 'accepted' OR prev.version<>_version OR prev.locale<>_locale THEN
      RAISE EXCEPTION 'nothing_to_withdraw'; END IF;
    doc_id := prev.document_id;
  ELSE
    SELECT d.id INTO doc_id FROM public.legal_documents d WHERE d.approved AND d.kind=_kind AND d.locale=_locale
      AND d.version=_version AND d.revision=(SELECT max(m.revision) FROM public.legal_documents m
        WHERE m.approved AND m.kind=_kind AND m.locale=_locale);
    IF doc_id IS NULL THEN RAISE EXCEPTION 'unavailable_version'; END IF;
  END IF;
  IF prev.document_id=doc_id AND prev.decision=_decision THEN result:=prev.id;
  ELSE
    INSERT INTO public.legal_receipts(operation_id,actor_id,subject_id,kind,document_id,version,locale,decision,supersedes)
    VALUES (_operation_id,uid,uid,_kind,doc_id,_version,_locale,_decision,prev.id) RETURNING id INTO result;
  END IF;
  INSERT INTO public.legal_operations VALUES (_operation_id,result);
  RETURN result;
END $$;
CREATE FUNCTION public.current_legal_state() RETURNS TABLE(kind text,version text,locale text,decision text,is_current boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.kind,r.version,r.locale,r.decision,r.document_id=(
    SELECT d.id FROM public.legal_documents d WHERE d.approved AND d.kind=r.kind AND d.locale=r.locale
    ORDER BY d.revision DESC LIMIT 1)
  FROM public.legal_receipts r WHERE r.subject_id=auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.legal_receipts s WHERE s.supersedes=r.id)
$$;
REVOKE ALL ON FUNCTION public.nt_preserve_legal(), public.record_legal_receipt(uuid,text,text,text,text),
 public.current_legal_state() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_legal_receipt(uuid,text,text,text,text),
 public.current_legal_state() TO authenticated;
COMMIT;

-- Test only via scripts/verify-legal-draft.mjs. Never run against live data.
-- Before rollout: review retention and version publication across locales, enforce current receipts
-- on server activation and ongoing access, independently verify guardian permissions and owner approval.
-- Rollback for an empty disposable stack only, never discard real records.
-- DROP FUNCTION public.current_legal_state(), public.record_legal_receipt(uuid,text,text,text,text);
-- DROP TABLE public.legal_operations, public.legal_receipts, public.legal_documents;
-- DROP FUNCTION public.nt_preserve_legal();

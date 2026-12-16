-- DRAFT ONLY. Not a migration, not applied anywhere, not used by the app. Prove on the disposable stack before anything else.
-- Sprint 17: server-authorized, versioned receipts for app terms and the privacy notice.
-- Guardian purposes (participation, data, internal_filming, publication) already have consent_texts + consent_history
-- written by sign_athlete_consent / withdraw_athlete_consent and are NOT duplicated here.
-- Reference behaviour and tests: src/lib/next-touch/legal-receipts.ts, src/test/next-touch-batch-b.test.tsx.

CREATE TABLE public.legal_documents(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('terms','privacy')),
  version text NOT NULL, locale text NOT NULL CHECK (locale IN ('he','ru','en')),
  body text NOT NULL, approved boolean NOT NULL DEFAULT false,   -- approval is a trusted-only action, never from the app
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, version, locale));
CREATE TABLE public.legal_receipts(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL UNIQUE,                 -- a retry returns the first receipt instead of writing again
  actor_id uuid NOT NULL,                            -- always auth.uid() of the caller; terms/privacy: actor = subject
  subject_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('terms','privacy')),
  document_id uuid NOT NULL REFERENCES public.legal_documents(id),
  version text NOT NULL, locale text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('accepted','declined','withdrawn')),
  supersedes uuid REFERENCES public.legal_receipts(id),
  recorded_at timestamptz NOT NULL DEFAULT now());   -- server time only; no signature image, no device identifier
CREATE INDEX legal_receipts_subject ON public.legal_receipts(subject_id, kind, recorded_at DESC);

ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY; ALTER TABLE public.legal_receipts ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.legal_documents TO anon, authenticated;          -- approved text must be readable before sign-up
GRANT SELECT ON public.legal_receipts TO authenticated;                 -- no direct INSERT/UPDATE/DELETE for anyone
CREATE POLICY legal_documents_read ON public.legal_documents FOR SELECT TO anon, authenticated USING (approved);
CREATE POLICY legal_receipts_own ON public.legal_receipts FOR SELECT TO authenticated USING (subject_id = auth.uid());
-- Receipts are append-only: add a trigger that raises on UPDATE and DELETE (same pattern as forbid_catalog_update).

-- One SECURITY DEFINER function, one transaction:
--   record_legal_receipt(_operation_id uuid, _kind text, _version text, _locale text, _decision text) RETURNS uuid
--     actor = subject = auth.uid(); reject when not signed in.
--     same _operation_id + same payload -> return the existing id; same id + different payload -> RAISE 'conflict' (P0001, never 40001).
--     'accepted'/'declined': the (kind, version, locale) row must exist AND be approved AND be the newest approved version -> else RAISE.
--     'withdrawn': the caller's current receipt for that kind must be 'accepted' -> else RAISE.
--     same decision as the current receipt for the same version -> return the existing id (no second row).
--     otherwise INSERT with supersedes = current receipt id.
--   current_legal_state() RETURNS TABLE(kind text, version text, decision text) for the caller only.
-- Activation must read these receipts on the server. It must never read a client flag, URL value or auth user metadata.

-- Must be verified on the disposable stack before enabling (new database cases, counted apart from the pinned 13 / 87):
--   anon can read only approved documents; nobody can INSERT, UPDATE or DELETE receipts directly; a user cannot read
--   another user's receipts; an unapproved or older version is refused; duplicate operation id writes once; a conflicting
--   replay is refused and writes nothing; withdrawal without an acceptance is refused; owner status gives no read access.
-- Still open and NOT solved by this draft: the sign-in provider creates the auth user and the signup trigger creates a
-- pending account before any receipt exists. Until a server-side check gates activation on current_legal_state(),
-- direct API use can bypass the screen. This is a release blocker.

-- ROLLBACK
-- DROP TABLE public.legal_receipts; DROP TABLE public.legal_documents;

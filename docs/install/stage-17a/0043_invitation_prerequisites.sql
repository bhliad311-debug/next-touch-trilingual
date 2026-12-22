-- NEXT TOUCH · Stage 17A · PREPARED, NOT APPLIED. Replaces the invitation approval switch installed by 0033 (which
-- returns false) with a rule that opens only once approved wording is actually published. Apply it with the managed
-- migration tool by source path, in an explicitly approved activation step, after reading the preflight.
--
-- The switch is true for an invitation role only when the trusted publication exists in ALL THREE languages:
--   * an approved terms document and an approved privacy document in he, ru and en; and
--   * for parent and trainee invitations, an approved child explanation in he, ru and en.
-- With nothing published (today) it is false for everyone, exactly like the installed version, so applying it changes
-- no behaviour until documents are published. It publishes nothing, approves nothing and edits no account.
-- Every other requirement (own receipts, verified eligibility, guardian link, the two required permissions, child
-- acknowledgement) is still enforced separately by the installed blockers. Execute rights are unchanged: no app role
-- may call it. To close invitation approvals again without deleting data, re-apply the 0033 body (SELECT false).
CREATE OR REPLACE FUNCTION public.access_invitation_prerequisites_met(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT _user_id IS NOT NULL AND _role IN ('coach','parent','trainee')
    AND (SELECT count(*) FROM (SELECT DISTINCT d.kind, d.locale FROM public.legal_documents d WHERE d.approved) x) = 6
    AND (_role = 'coach' OR (SELECT count(DISTINCT e.locale) FROM public.child_explanations e WHERE e.approved) = 3)
$$;

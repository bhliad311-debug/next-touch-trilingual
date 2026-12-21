-- SUPERSEDED for installation by docs/install/stage-16b/preflight-readonly.sql (32 originals + 11 files). Kept for the 06A tooling.
-- NEXT TOUCH · 06A · READ-ONLY PREFLIGHT for a later, trusted review. NOT executed on any connected backend by 06A.
-- Proven only on a throwaway local PostgreSQL (scripts/next-touch-integration/impact.py).
--
-- What it is: one read-only transaction that answers, in aggregate counts only, "what would installing the five drafts
-- (sprint-17 legal receipts, beta-01, beta-02a, beta-02b, beta-03) do to the accounts that exist right now?".
-- It prints no e-mail, no account or athlete id, no name, no token and no row of child data. It creates nothing: it
-- never writes, and the transaction is declared READ ONLY and ends with ROLLBACK.
--
-- How to read it: rows are (section, item, value). The last section is `verdict`. Any row whose item starts with
-- `STOP` means: do not install; resolve that first. `verdict | decision` is either `STOP` or `REVIEW COUNTS, THEN DECIDE`.
-- It never says "safe to install": that decision belongs to a person, after the remediation order below.
--
-- Remediation order BEFORE installation (each step by a trusted person, outside the app):
--   1. Take a backup that has been restored once on a copy. The drafts' rollbacks drop tables (see docs/next-touch-beta-06a.md).
--   2. Resolve every STOP row. Exactly one approved owner must exist.
--   3. Decide who is told what: every approved non-owner account in section `impact` is closed the moment 02B installs
--      and stays closed until that account itself accepts the published notices (and, for family scopes, until the
--      owner, the guardian and the child finish their steps). Nothing is edited in bulk and nobody is approved for them.
--   4. Publish the approved notices, the child explanation and the consent wording only after real legal approval.
--      Until then every non-owner account stays closed; only the owner can sign in.
--   5. Install in order: sprint-17, beta-01, beta-02a, beta-02b, beta-03. Re-run this file: section `after_install`.
--   6. The invitation switch stays locked until a separate reviewed change.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '30s';
WITH
q(sql_text) AS (VALUES (NULL::text)),
has AS (SELECT
  to_regclass('public.account_access') IS NOT NULL AND to_regclass('public.user_roles') IS NOT NULL AND to_regclass('public.team_memberships') IS NOT NULL
    AND to_regclass('public.athletes') IS NOT NULL AND to_regclass('public.guardian_links') IS NOT NULL AND to_regclass('public.consent_history') IS NOT NULL
    AND to_regclass('public.consent_texts') IS NOT NULL AND to_regclass('public.matches') IS NOT NULL
    AND to_regprocedure('public.has_approved_access()') IS NOT NULL AND to_regprocedure('public.is_approved_owner()') IS NOT NULL
    AND to_regprocedure('public.owner_review_account(uuid,public.account_state,public.app_role,uuid)') IS NOT NULL AS chain,
  (to_regclass('public.legal_receipts') IS NOT NULL)::int AS d17, (to_regclass('public.access_invitations') IS NOT NULL)::int AS d01,
  (to_regprocedure('public.family_access_blockers(uuid)') IS NOT NULL)::int AS d02a, (to_regclass('public.athlete_eligibility') IS NOT NULL)::int AS d02b,
  (to_regclass('public.workout_assignments') IS NOT NULL)::int AS d03,
  COALESCE(to_regclass('supabase_migrations.schema_migrations'), to_regclass('drizzle.__drizzle_migrations')) AS ledger),
n AS (SELECT h.*, d17 + d01 + d02a + d02b + d03 AS drafts,
  CASE WHEN h.ledger IS NOT NULL THEN (xpath('/row/c/text()', query_to_xml('SELECT count(*) AS c FROM ' || h.ledger::text, false, true, '')))[1]::text::int END AS ledger_rows,
  CASE WHEN h.chain THEN (xpath('/row/c/text()', query_to_xml($$SELECT count(*) AS c FROM public.user_roles r JOIN public.account_access a ON a.user_id=r.user_id WHERE r.role='owner' AND a.state='approved'$$, false, true, '')))[1]::text::int END AS owners
  FROM has h),
one(k, c) AS (SELECT k, CASE WHEN (SELECT chain FROM n) THEN (xpath('/row/c/text()', query_to_xml(s, false, true, '')))[1]::text::bigint END FROM (VALUES
  ('accounts: approved, non-owner', $$SELECT count(*) AS c FROM public.account_access a WHERE a.state='approved' AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=a.user_id AND r.role='owner')$$),
  ('accounts: pending', $$SELECT count(*) AS c FROM public.account_access WHERE state='pending'$$),
  ('accounts: suspended', $$SELECT count(*) AS c FROM public.account_access WHERE state='suspended'$$),
  ('accounts: rejected', $$SELECT count(*) AS c FROM public.account_access WHERE state='rejected'$$),
  ('closed at install (no own receipts can exist yet): approved coaches', $$SELECT count(DISTINCT m.user_id) AS c FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id AND a.state='approved' WHERE m.role='coach' AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=m.user_id AND r.role='owner')$$),
  ('closed at install: approved guardians (parent scope)', $$SELECT count(DISTINCT m.user_id) AS c FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id AND a.state='approved' WHERE m.role='parent'$$),
  ('closed at install: approved athletes (trainee scope)', $$SELECT count(DISTINCT m.user_id) AS c FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id AND a.state='approved' WHERE m.role='trainee'$$),
  ('closed at install: approved private adults (adult_player role)', $$SELECT count(DISTINCT r.user_id) AS c FROM public.user_roles r JOIN public.account_access a ON a.user_id=r.user_id AND a.state='approved' WHERE r.role='adult_player'$$),
  ('closed at install: approved accounts with no scope at all', $$SELECT count(*) AS c FROM public.account_access a WHERE a.state='approved' AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=a.user_id) AND NOT EXISTS(SELECT 1 FROM public.team_memberships m WHERE m.user_id=a.user_id)$$),
  ('needs more than own receipts: approved trainee scope with no roster athlete bound in that team', $$SELECT count(*) AS c FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id AND a.state='approved' WHERE m.role='trainee' AND NOT EXISTS(SELECT 1 FROM public.athletes t WHERE t.user_id=m.user_id AND t.team_id=m.team_id AND t.active)$$),
  ('needs more than own receipts: approved parent scope with no unrevoked link to an active minor of that team', $$SELECT count(*) AS c FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id AND a.state='approved' WHERE m.role='parent' AND NOT EXISTS(SELECT 1 FROM public.guardian_links g JOIN public.athletes t ON t.id=g.athlete_id WHERE g.guardian_id=m.user_id AND g.team_id=m.team_id AND g.revoked_at IS NULL AND t.age_group='minor' AND t.active)$$),
  ('needs more than own receipts: bound minor athletes with no unrevoked guardian link', $$SELECT count(*) AS c FROM public.athletes t WHERE t.user_id IS NOT NULL AND t.age_group='minor' AND NOT EXISTS(SELECT 1 FROM public.guardian_links g WHERE g.athlete_id=t.id AND g.revoked_at IS NULL)$$),
  ('needs more than own receipts: bound minor athletes whose latest participation or data decision is not a grant', $$SELECT count(*) AS c FROM public.athletes t WHERE t.user_id IS NOT NULL AND t.age_group='minor' AND EXISTS(SELECT 1 FROM unnest(ARRAY['participation','data']) p WHERE COALESCE((SELECT h.granted FROM public.consent_history h WHERE h.athlete_id=t.id AND h.purpose=p ORDER BY h.signed_at DESC, h.id DESC LIMIT 1), false) IS NOT TRUE)$$),
  ('needs the owner: bound athletes (every one needs a recorded eligibility band)', $$SELECT count(*) AS c FROM public.athletes WHERE user_id IS NOT NULL$$),
  ('needs review: accounts holding the adult_player role while bound to a minor athlete', $$SELECT count(*) AS c FROM public.user_roles r JOIN public.athletes t ON t.user_id=r.user_id WHERE r.role='adult_player' AND t.age_group='minor'$$),
  ('wording: purposes (of 4) with approved consent wording', $$SELECT count(DISTINCT purpose) AS c FROM public.consent_texts WHERE approved$$)) v(k, s)),
after(k, c) AS (SELECT k, CASE WHEN (SELECT drafts FROM n) = 5 THEN (xpath('/row/c/text()', query_to_xml(s, false, true, '')))[1]::text::bigint END FROM (VALUES
  ('approved notices published (kind x language rows)', $$SELECT count(*) AS c FROM public.legal_documents WHERE approved$$),
  ('child explanations published', $$SELECT count(*) AS c FROM public.child_explanations WHERE approved$$),
  ('accounts with at least one own receipt', $$SELECT count(DISTINCT subject_id) AS c FROM public.legal_receipts$$),
  ('roster athletes with a recorded eligibility band', $$SELECT count(DISTINCT athlete_id) AS c FROM public.athlete_eligibility$$),
  ('approved non-owner accounts the rule closes now', $$SELECT count(*) AS c FROM public.account_access a WHERE a.state='approved' AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=a.user_id AND r.role='owner') AND cardinality(public.family_access_blockers(a.user_id))>0$$),
  ('open invitations waiting for a decision', $$SELECT count(*) AS c FROM public.access_invitations WHERE claimed_by IS NOT NULL AND resolved_at IS NULL AND revoked_at IS NULL$$),
  ('workout assignments', $$SELECT count(*) AS c FROM public.workout_assignments$$)) v(k, s)),
stops(reason) AS (
  SELECT 'STOP: the tracked schema this preflight expects is not fully present' FROM n WHERE NOT chain
  UNION ALL SELECT 'STOP: no migration ledger is readable here, so the installed schema version is unknown' FROM n WHERE ledger IS NULL
  UNION ALL SELECT 'STOP: the five drafts are partly installed (' || drafts || ' of 5 markers present)' FROM n WHERE drafts NOT IN (0, 5)
  UNION ALL SELECT 'STOP: approved owners = ' || COALESCE(owners::text, 'unknown') || ' (exactly 1 is required)' FROM n WHERE owners IS DISTINCT FROM 1)
SELECT section, item, value FROM (
  SELECT 1 AS o, 'schema' AS section, 'tracked objects this preflight relies on are present' AS item, chain::text AS value FROM n
  UNION ALL SELECT 2, 'schema', 'migration ledger rows (compare by hand with the 31 tracked migrations)', COALESCE(ledger_rows::text, 'unknown') FROM n
  UNION ALL SELECT 3, 'schema', 'draft markers present (sprint-17, beta-01, beta-02a, beta-02b, beta-03)', d17 || ',' || d01 || ',' || d02a || ',' || d02b || ',' || d03 FROM n
  UNION ALL SELECT 4, 'owner', 'approved owners', COALESCE(owners::text, 'unknown') FROM n
  UNION ALL SELECT 10, 'impact', k, COALESCE(c::text, 'unknown') FROM one
  UNION ALL SELECT 20, 'after_install', k, COALESCE(c::text, 'not installed') FROM after
  UNION ALL SELECT 30, 'verdict', reason, '' FROM stops
  UNION ALL SELECT 31, 'verdict', 'decision', CASE WHEN EXISTS(SELECT 1 FROM stops) THEN 'STOP' ELSE 'REVIEW COUNTS, THEN DECIDE' END) r
ORDER BY o, item;
ROLLBACK;

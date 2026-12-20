-- SYNTHETIC TRUSTED FIXTURE — scratch target only. Never run on a connected backend and never part of a draft.
-- Stands in for what only a trusted, reviewed step may publish: approved notices and the child explanation.
-- The wording is a placeholder; no real approval exists (LEGAL_STATUS stays false in code).
INSERT INTO public.legal_documents(kind, version, locale, body, approved)
  SELECT k, 'synthetic-1', l, 'synthetic placeholder wording', true FROM unnest(ARRAY['terms','privacy']) k, unnest(ARRAY['he','ru','en']) l;
INSERT INTO public.child_explanations(version, locale, body, approved)
  SELECT 'synthetic-1', l, 'synthetic placeholder explanation', true FROM unnest(ARRAY['he','ru','en']) l;

-- DRAFT ONLY. Not a migration, not applied anywhere, not used by the app. Review, then prove on the disposable stack first.
-- Sprint 11B: the smallest storage contract for coach-entered standing reach + approach touch (cm).
-- Why it is needed: public.assessments stores success/attempt counts per (skill, difficulty) protocol. It has no value,
-- no unit and no same-session pairing, so a reach/touch pair cannot be represented there without overloading `conditions`.
-- Mirrors the pure rules in src/lib/next-touch/measure-model.ts (series = athlete + protocol + method + footwear).

CREATE TABLE public.scalar_measurements(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id uuid NOT NULL, team_id uuid NOT NULL, organization_id uuid NOT NULL,
  session_id uuid NOT NULL,                       -- the team session both values of a pair were taken in
  metric text NOT NULL CHECK (metric IN ('standing_reach','approach_touch')),
  protocol_version integer NOT NULL DEFAULT 1 CHECK (protocol_version >= 1),
  unit text NOT NULL DEFAULT 'cm' CHECK (unit = 'cm'),
  attempts integer[] NOT NULL CHECK (cardinality(attempts) BETWEEN 1 AND 5 AND 1 <= ALL(attempts) AND 400 >= ALL(attempts)),
  shoes text NOT NULL CHECK (shoes IN ('shoes','barefoot')),
  method text NOT NULL CHECK (method IN ('wall','vane','tape','other')),
  observed_on date NOT NULL,
  recorder_id uuid NOT NULL DEFAULT auth.uid(),
  published boolean NOT NULL DEFAULT false,       -- athlete / linked guardian read only published rows
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id),
  FOREIGN KEY (session_id, team_id, organization_id) REFERENCES public.team_sessions(id, team_id, organization_id),
  UNIQUE (athlete_id, session_id, metric, protocol_version, method, shoes)  -- a correction replaces its own entry, never adds a second
);
CREATE TABLE public.scalar_measurement_corrections(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), measurement_id uuid NOT NULL REFERENCES public.scalar_measurements(id),
  before integer[] NOT NULL, after integer[] NOT NULL, reason text NOT NULL CHECK (length(btrim(reason)) >= 3),
  actor_id uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now());

ALTER TABLE public.scalar_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scalar_measurement_corrections ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.scalar_measurements, public.scalar_measurement_corrections TO authenticated;   -- no direct writes
CREATE POLICY scalar_read ON public.scalar_measurements FOR SELECT TO authenticated
  USING (public.is_team_staff(team_id) OR (published AND public.can_view_published_progress(athlete_id)));
CREATE POLICY scalar_corrections_read ON public.scalar_measurement_corrections FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.scalar_measurements m WHERE m.id = measurement_id AND public.is_team_staff(m.team_id)));

-- Writes only through two SECURITY DEFINER functions, each one transaction, so a failed save changes nothing:
--   record_scalar_measurement(_athlete_id, _session_id, _metric, _attempts, _shoes, _method, _observed_on, _published) -> uuid
--     checks is_team_staff(athlete's team), the session belongs to the same team, session not cancelled.
--   correct_scalar_measurement(_id, _revision, _attempts, _published, _reason) -> void
--     checks staff, _revision = current revision (else raise P0001 'conflict', never 40001), writes the correction row,
--     bumps revision.
-- The derived jump (touch - reach) is never stored: it is computed from two rows with the same athlete_id and session_id.
-- RPE and jump counts are out of scope for this contract.

-- Tests required before this may become a migration (disposable stack only): staff of another team cannot read or write;
-- athlete and linked guardian read only published rows; unlinked parent reads nothing; a second insert for the same
-- athlete/session/metric is refused; a stale revision is refused and leaves the row unchanged; values outside 1..400 are refused.

-- ROLLBACK
-- DROP TABLE public.scalar_measurement_corrections; DROP TABLE public.scalar_measurements;

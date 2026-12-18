-- Match center: persistent roster fields, matches, roster snapshots, sets, lineups, one ordered event log,
-- corrections/undo history and staff statistics. Additive only; every write goes through the functions below.

-- 1. Roster: optional team-scoped jersey number and positions on the existing athlete identity.
ALTER TABLE public.athletes
  ADD COLUMN jersey_number smallint,
  ADD COLUMN primary_position text,
  ADD COLUMN secondary_position text,
  ADD CONSTRAINT athletes_jersey_number_check CHECK (jersey_number BETWEEN 1 AND 99),
  ADD CONSTRAINT athletes_primary_position_check CHECK (primary_position IN ('S','OH','MB','OPP','L')),
  ADD CONSTRAINT athletes_secondary_position_check CHECK (secondary_position IS NULL OR (secondary_position IN ('S','OH','MB','OPP','L') AND primary_position IS NOT NULL AND secondary_position<>primary_position)),
  ADD CONSTRAINT athletes_match_profile_adult_only CHECK (age_group='adult' OR (jersey_number IS NULL AND primary_position IS NULL AND secondary_position IS NULL));
CREATE UNIQUE INDEX athletes_active_jersey_key ON public.athletes(team_id, jersey_number) WHERE active AND jersey_number IS NOT NULL;

-- Restoring an archived athlete whose number was taken meanwhile keeps the restore working and drops the number.
CREATE FUNCTION public.release_taken_jersey() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.active AND NOT OLD.active AND NEW.jersey_number IS NOT NULL AND EXISTS(SELECT 1 FROM public.athletes o WHERE o.team_id=NEW.team_id AND o.active AND o.jersey_number=NEW.jersey_number AND o.id<>NEW.id) THEN NEW.jersey_number=NULL; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER athlete_free_jersey BEFORE UPDATE ON public.athletes FOR EACH ROW EXECUTE FUNCTION public.release_taken_jersey();

CREATE FUNCTION public.set_athlete_match_profile(_athlete_id uuid,_jersey_number integer,_primary_position text,_secondary_position text,_reason text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.athletes; BEGIN
 SELECT * INTO a FROM public.athletes WHERE id=_athlete_id FOR UPDATE;
 IF a.id IS NULL OR NOT public.is_team_staff(a.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF a.age_group<>'adult' THEN RAISE EXCEPTION 'Match profile is limited to adult athletes'; END IF;
 IF _jersey_number IS NOT NULL AND a.active AND EXISTS(SELECT 1 FROM public.athletes o WHERE o.team_id=a.team_id AND o.active AND o.jersey_number=_jersey_number AND o.id<>a.id) THEN RAISE EXCEPTION 'Jersey number already in use' USING ERRCODE='23505'; END IF;
 PERFORM set_config('next_touch.reason',left(coalesce(_reason,''),500),true);
 UPDATE public.athletes SET jersey_number=_jersey_number,primary_position=_primary_position,secondary_position=_secondary_position WHERE id=a.id;
 PERFORM set_config('next_touch.reason','',true);
END $$;

-- Matches are managed only by an approved account with an explicit coach assignment to that team.
CREATE FUNCTION public.can_manage_matches(_team_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_approved_access() AND EXISTS(SELECT 1 FROM public.team_memberships WHERE team_id=_team_id AND user_id=auth.uid() AND role='coach') $$;

-- 2. Match data.
CREATE TABLE public.matches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL,
 team_id uuid NOT NULL,
 kind text NOT NULL CHECK (kind IN ('external','internal')),
 home_label text NOT NULL DEFAULT '' CHECK (char_length(home_label)<=80),
 away_label text NOT NULL DEFAULT '' CHECK (char_length(away_label)<=80),
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','live','completed','cancelled')),
 scheduled_at timestamptz,
 started_at timestamptz,
 finished_at timestamptz,
 cancel_reason text NOT NULL DEFAULT '',
 revision integer NOT NULL DEFAULT 1,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (team_id, organization_id) REFERENCES public.teams(id, organization_id),
 UNIQUE (id, team_id),
 CONSTRAINT matches_external_opponent_named CHECK (kind='internal' OR char_length(trim(away_label))>=1)
);
CREATE INDEX matches_team_started_idx ON public.matches(team_id, started_at DESC);

-- Side 0 is the home side (the own team in an external match), side 1 the other side.
-- name/jersey/positions are a snapshot frozen when the match starts; athlete_id is the identity.
CREATE TABLE public.match_participants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 match_id uuid NOT NULL,
 team_id uuid NOT NULL,
 organization_id uuid NOT NULL,
 athlete_id uuid NOT NULL,
 side smallint NOT NULL CHECK (side IN (0,1)),
 name text NOT NULL,
 jersey_number smallint CHECK (jersey_number BETWEEN 1 AND 99),
 primary_position text,
 secondary_position text,
 added_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (match_id, team_id) REFERENCES public.matches(id, team_id) ON DELETE CASCADE,
 FOREIGN KEY (athlete_id, team_id, organization_id) REFERENCES public.athletes(id, team_id, organization_id),
 UNIQUE (match_id, athlete_id),
 UNIQUE (id, match_id, side)
);
CREATE INDEX match_participants_athlete_idx ON public.match_participants(athlete_id);

CREATE FUNCTION public.validate_match_participant() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=NEW.athlete_id AND a.team_id=NEW.team_id AND a.age_group='adult' AND a.active) THEN RAISE EXCEPTION 'Match data is limited to active adult athletes'; END IF;
 IF NEW.side<>0 AND EXISTS(SELECT 1 FROM public.matches m WHERE m.id=NEW.match_id AND m.kind='external') THEN RAISE EXCEPTION 'External opponents have no roster'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER match_participant_scope BEFORE INSERT ON public.match_participants FOR EACH ROW EXECUTE FUNCTION public.validate_match_participant();

CREATE TABLE public.match_sets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 match_id uuid NOT NULL,
 team_id uuid NOT NULL,
 number smallint NOT NULL CHECK (number BETWEEN 1 AND 5),
 status text NOT NULL DEFAULT 'live' CHECK (status IN ('live','completed')),
 first_serving_side smallint NOT NULL CHECK (first_serving_side IN (0,1)),
 serving_side smallint NOT NULL CHECK (serving_side IN (0,1)),
 home_points integer NOT NULL DEFAULT 0,
 away_points integer NOT NULL DEFAULT 0,
 state jsonb NOT NULL DEFAULT '{}'::jsonb,
 next_sequence integer NOT NULL DEFAULT 1,
 revision integer NOT NULL DEFAULT 1,
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 FOREIGN KEY (match_id, team_id) REFERENCES public.matches(id, team_id) ON DELETE CASCADE,
 UNIQUE (match_id, number),
 UNIQUE (id, match_id)
);
CREATE UNIQUE INDEX match_sets_one_live_key ON public.match_sets(match_id) WHERE status='live';

-- Starting lineup of a set: slots 1-6 are the starting court positions (and the serving order), slot 0 is the libero.
CREATE TABLE public.match_lineup_slots (
 set_id uuid NOT NULL,
 match_id uuid NOT NULL,
 team_id uuid NOT NULL,
 side smallint NOT NULL CHECK (side IN (0,1)),
 slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 6),
 participant_id uuid NOT NULL,
 PRIMARY KEY (set_id, side, slot),
 UNIQUE (set_id, participant_id),
 FOREIGN KEY (set_id, match_id) REFERENCES public.match_sets(id, match_id) ON DELETE CASCADE,
 FOREIGN KEY (participant_id, match_id, side) REFERENCES public.match_participants(id, match_id, side)
);
CREATE INDEX match_lineup_slots_participant_idx ON public.match_lineup_slots(participant_id, match_id, side);

-- One ordered log per set: rallies, substitutions, libero replacements and time-outs.
-- acting_side: the side that made the play or the error (rally), or the side concerned (other kinds).
-- participant_id: the acting player (rally) or the player coming on; participant_out_id: the player leaving.
CREATE TABLE public.match_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 match_id uuid NOT NULL,
 set_id uuid NOT NULL,
 team_id uuid NOT NULL,
 sequence integer NOT NULL CHECK (sequence>=1),
 kind text NOT NULL CHECK (kind IN ('rally','substitution','libero_in','libero_out','timeout')),
 acting_side smallint CHECK (acting_side IN (0,1)),
 winner_side smallint CHECK (winner_side IN (0,1)),
 action text CHECK (action IN ('point','attack_kill','block','ace','tip','serve_error','other_error')),
 participant_id uuid,
 participant_out_id uuid,
 contact_area text CHECK (contact_area IN ('zone','service','unknown')),
 contact_zone smallint CHECK (contact_zone BETWEEN 1 AND 6),
 serving_side smallint NOT NULL CHECK (serving_side IN (0,1)),
 home_rotation smallint NOT NULL CHECK (home_rotation BETWEEN 1 AND 6),
 away_rotation smallint NOT NULL CHECK (away_rotation BETWEEN 1 AND 6),
 server_participant_id uuid,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 recorded_by uuid NOT NULL,
 operation_id uuid NOT NULL UNIQUE,
 revision integer NOT NULL DEFAULT 1,
 voided_at timestamptz,
 voided_by uuid,
 void_reason text,
 UNIQUE (set_id, sequence),
 FOREIGN KEY (match_id, team_id) REFERENCES public.matches(id, team_id) ON DELETE CASCADE,
 FOREIGN KEY (set_id, match_id) REFERENCES public.match_sets(id, match_id) ON DELETE CASCADE,
 FOREIGN KEY (participant_id, match_id, acting_side) REFERENCES public.match_participants(id, match_id, side),
 FOREIGN KEY (participant_out_id, match_id, acting_side) REFERENCES public.match_participants(id, match_id, side),
 FOREIGN KEY (server_participant_id, match_id, serving_side) REFERENCES public.match_participants(id, match_id, side),
 CONSTRAINT match_events_zone_check CHECK ((contact_zone IS NULL OR contact_area='zone') AND (contact_area IS DISTINCT FROM 'zone' OR contact_zone IS NOT NULL)),
 CONSTRAINT match_events_shape_check CHECK (CASE kind
  WHEN 'rally' THEN winner_side IS NOT NULL AND action IS NOT NULL AND contact_area IS NOT NULL AND participant_out_id IS NULL
   AND (action<>'point' OR (acting_side IS NULL AND participant_id IS NULL AND contact_area='unknown'))
   AND (action='point' OR acting_side IS NOT NULL)
   AND (action NOT IN ('attack_kill','block','ace','tip') OR acting_side=winner_side)
   AND (action NOT IN ('serve_error','other_error') OR acting_side=1-winner_side)
   AND (action NOT IN ('ace','serve_error') OR (acting_side=serving_side AND contact_area IN ('service','unknown')))
   AND (action IN ('ace','serve_error') OR contact_area<>'service')
  WHEN 'timeout' THEN acting_side IS NOT NULL AND winner_side IS NULL AND action IS NULL AND participant_id IS NULL AND participant_out_id IS NULL AND contact_area IS NULL
  ELSE acting_side IS NOT NULL AND winner_side IS NULL AND action IS NULL AND contact_area IS NULL AND participant_id IS NOT NULL AND participant_out_id IS NOT NULL AND participant_id<>participant_out_id END)
);
CREATE INDEX match_events_match_idx ON public.match_events(match_id);
CREATE INDEX match_events_participant_idx ON public.match_events(participant_id, match_id, acting_side);
CREATE INDEX match_events_participant_out_idx ON public.match_events(participant_out_id, match_id, acting_side);
CREATE INDEX match_events_server_idx ON public.match_events(server_participant_id, match_id, serving_side);

CREATE TABLE public.match_event_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 event_id uuid NOT NULL REFERENCES public.match_events(id) ON DELETE CASCADE,
 match_id uuid NOT NULL,
 team_id uuid NOT NULL,
 change text NOT NULL CHECK (change IN ('undo','correction')),
 before jsonb NOT NULL,
 after jsonb NOT NULL,
 reason text NOT NULL DEFAULT '',
 actor_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (match_id, team_id) REFERENCES public.matches(id, team_id) ON DELETE CASCADE
);
CREATE INDEX match_event_history_event_idx ON public.match_event_history(event_id);
CREATE INDEX match_event_history_match_idx ON public.match_event_history(match_id);

CREATE TABLE public.match_operations (
 operation_id uuid PRIMARY KEY,
 actor_id uuid NOT NULL,
 match_id uuid NOT NULL,
 team_id uuid NOT NULL,
 payload jsonb NOT NULL,
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (match_id, team_id) REFERENCES public.matches(id, team_id) ON DELETE CASCADE
);
CREATE INDEX match_operations_match_idx ON public.match_operations(match_id);

GRANT SELECT ON public.matches, public.match_participants, public.match_sets, public.match_lineup_slots, public.match_events, public.match_event_history, public.match_operations TO authenticated;
GRANT ALL ON public.matches, public.match_participants, public.match_sets, public.match_lineup_slots, public.match_events, public.match_event_history, public.match_operations TO service_role;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_lineup_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_event_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY matches_coach_read ON public.matches FOR SELECT TO authenticated USING (public.can_manage_matches(team_id));
CREATE POLICY match_participants_coach_read ON public.match_participants FOR SELECT TO authenticated USING (public.can_manage_matches(team_id));
CREATE POLICY match_sets_coach_read ON public.match_sets FOR SELECT TO authenticated USING (public.can_manage_matches(team_id));
CREATE POLICY match_lineup_slots_coach_read ON public.match_lineup_slots FOR SELECT TO authenticated USING (public.can_manage_matches(team_id));
CREATE POLICY match_events_coach_read ON public.match_events FOR SELECT TO authenticated USING (public.can_manage_matches(team_id));
CREATE POLICY match_event_history_coach_read ON public.match_event_history FOR SELECT TO authenticated USING (public.can_manage_matches(team_id));
CREATE POLICY match_operations_own_read ON public.match_operations FOR SELECT TO authenticated USING (actor_id=(SELECT auth.uid()) AND public.can_manage_matches(team_id));

-- 3. Derived state. Always rebuilt from the starting lineup and the non-voided log, so an undo restores it exactly.
CREATE FUNCTION public.match_set_state(_set_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.match_sets; e record; pts int[]=ARRAY[0,0]; rot int[]=ARRAY[0,0]; tos int[]=ARRAY[0,0]; subs int[]=ARRAY[0,0];
 court uuid[]=array_fill(NULL::uuid,ARRAY[2,6]); lib uuid[]=ARRAY[NULL,NULL]::uuid[]; lfor uuid[]=ARRAY[NULL,NULL]::uuid[];
 serving int; i int; j int; sides jsonb='[]'::jsonb; cells jsonb; liberos jsonb='[]'::jsonb;
BEGIN
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id; IF s.id IS NULL THEN RETURN NULL; END IF;
 serving=s.first_serving_side;
 FOR e IN SELECT l.side,l.slot,l.participant_id FROM public.match_lineup_slots l WHERE l.set_id=_set_id LOOP
  IF e.slot=0 THEN lib[e.side+1]=e.participant_id; ELSE court[e.side+1][e.slot]=e.participant_id; END IF;
 END LOOP;
 FOR e IN SELECT * FROM public.match_events x WHERE x.set_id=_set_id AND x.voided_at IS NULL ORDER BY x.sequence LOOP
  IF e.kind='rally' THEN
   pts[e.winner_side+1]=pts[e.winner_side+1]+1;
   IF e.winner_side<>serving THEN serving=e.winner_side; rot[serving+1]=(rot[serving+1]+1)%6; END IF;
  ELSE
   i=e.acting_side+1;
   IF e.kind='timeout' THEN tos[i]=tos[i]+1;
   ELSE
    FOR j IN 1..6 LOOP IF court[i][j]=e.participant_out_id THEN court[i][j]=e.participant_id; END IF; END LOOP;
    IF e.kind='substitution' THEN subs[i]=subs[i]+1; ELSIF e.kind='libero_in' THEN lfor[i]=e.participant_out_id; ELSE lfor[i]=NULL; END IF;
   END IF;
  END IF;
 END LOOP;
 FOR i IN 1..2 LOOP
  cells='[]'::jsonb;
  FOR j IN 1..6 LOOP IF court[i][j] IS NOT NULL THEN cells=cells||jsonb_build_object('position',((j-1-rot[i])%6+6)%6+1,'participant_id',court[i][j]); END IF; END LOOP;
  sides=sides||jsonb_build_array(cells);
  liberos=liberos||jsonb_build_array(CASE WHEN lib[i] IS NULL THEN NULL ELSE jsonb_build_object('participant_id',lib[i],'replaced',lfor[i]) END);
 END LOOP;
 RETURN jsonb_build_object('points',to_jsonb(pts),'serving_side',serving,'rotations',jsonb_build_array(rot[1]+1,rot[2]+1),'server',court[serving+1][rot[serving+1]+1],'court',sides,'libero',liberos,'timeouts',to_jsonb(tos),'substitutions',to_jsonb(subs));
END $$;

CREATE FUNCTION public.match_refresh_set(_set_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE st jsonb; BEGIN
 st=public.match_set_state(_set_id);
 UPDATE public.match_sets SET state=st,home_points=(st->'points'->>0)::integer,away_points=(st->'points'->>1)::integer,serving_side=(st->>'serving_side')::smallint,revision=revision+1 WHERE id=_set_id;
 RETURN st; END $$;

-- 4. Commands. Each takes a client operation id (replayed safely) and the revision the client last saw.
CREATE FUNCTION public.save_match(_id uuid,_team_id uuid,_operation_id uuid,_revision integer,_match jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.matches; old public.match_operations; payload jsonb; result jsonb; org uuid; knd text; home text; away text; sched timestamptz; people jsonb; n integer;
BEGIN
 IF _team_id IS NULL OR NOT public.can_manage_matches(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _id IS NULL OR _operation_id IS NULL OR _match IS NULL OR jsonb_typeof(_match)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_match) x WHERE x NOT IN ('kind','home_label','away_label','scheduled_at','participants')) THEN RAISE EXCEPTION 'Invalid match'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text,0));
 payload=jsonb_build_object('kind','match','id',_id,'team',_team_id,'revision',_revision,'match',_match);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 knd=_match->>'kind'; home=trim(coalesce(_match->>'home_label','')); away=trim(coalesce(_match->>'away_label','')); sched=(_match->>'scheduled_at')::timestamptz; people=coalesce(_match->'participants','[]'::jsonb);
 IF knd IS NULL OR knd NOT IN ('external','internal') OR char_length(home)>80 OR char_length(away)>80 OR (knd='external' AND away='') OR jsonb_typeof(people)<>'array' OR jsonb_array_length(people)>40 THEN RAISE EXCEPTION 'Invalid match'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE jsonb_typeof(x)<>'object' OR x->>'athlete_id' IS NULL OR x->>'side' IS NULL OR x->>'side' NOT IN ('0','1') OR (knd='external' AND x->>'side'<>'0'))
  OR (SELECT count(*)<>count(DISTINCT x->>'athlete_id') FROM jsonb_array_elements(people) x) THEN RAISE EXCEPTION 'Invalid match'; END IF;
 SELECT * INTO m FROM public.matches WHERE id=_id FOR UPDATE;
 IF m.id IS NULL THEN
  IF _revision IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Conflict'; END IF;
  SELECT organization_id INTO org FROM public.teams WHERE id=_team_id;
  INSERT INTO public.matches(id,organization_id,team_id,kind,home_label,away_label,scheduled_at,created_by) VALUES(_id,org,_team_id,knd,home,away,sched,auth.uid()) RETURNING * INTO m;
 ELSE
  IF m.team_id<>_team_id THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  IF m.revision IS DISTINCT FROM _revision OR m.status NOT IN ('draft','live') OR (m.status='live' AND m.kind<>knd) THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF m.status='live' AND EXISTS(SELECT 1 FROM public.match_participants p WHERE p.match_id=_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE (x->>'athlete_id')::uuid=p.athlete_id AND (x->>'side')::smallint=p.side)) THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF m.status='draft' THEN DELETE FROM public.match_participants p WHERE p.match_id=_id AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(people) x WHERE (x->>'athlete_id')::uuid=p.athlete_id AND (x->>'side')::smallint=p.side); END IF;
  UPDATE public.matches SET kind=knd,home_label=home,away_label=away,scheduled_at=sched,revision=revision+1 WHERE id=_id RETURNING * INTO m;
 END IF;
 INSERT INTO public.match_participants(match_id,team_id,organization_id,athlete_id,side,name,jersey_number,primary_position,secondary_position,added_by)
  SELECT m.id,m.team_id,m.organization_id,a.id,(x->>'side')::smallint,a.name,a.jersey_number,a.primary_position,a.secondary_position,auth.uid()
  FROM jsonb_array_elements(people) x JOIN public.athletes a ON a.id=(x->>'athlete_id')::uuid AND a.team_id=m.team_id
  WHERE NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.match_id=m.id AND p.athlete_id=a.id);
 SELECT count(*) INTO n FROM public.match_participants p WHERE p.match_id=m.id;
 IF n<>jsonb_array_length(people) THEN RAISE EXCEPTION 'Unknown athlete'; END IF;
 result=jsonb_build_object('id',m.id,'status',m.status,'revision',m.revision);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),m.id,m.team_id,payload,result);
 RETURN result;
END $$;

CREATE FUNCTION public.command_match(_match_id uuid,_operation_id uuid,_revision integer,_action text,_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.matches; old public.match_operations; payload jsonb; result jsonb; body jsonb=coalesce(_payload,'{}'::jsonb); setid uuid; n integer; first smallint; sd integer; picks jsonb; lbr uuid; why text; stamp timestamptz=clock_timestamp();
BEGIN
 SELECT * INTO m FROM public.matches WHERE id=_match_id;
 IF m.id IS NULL OR NOT public.can_manage_matches(m.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL OR jsonb_typeof(body)<>'object' THEN RAISE EXCEPTION 'Invalid command'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_match_id::text,0));
 payload=jsonb_build_object('kind','command','match',_match_id,'revision',_revision,'action',_action,'payload',body);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO m FROM public.matches WHERE id=_match_id FOR UPDATE;
 IF m.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF _action='start' THEN
  IF m.status<>'draft' THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF EXISTS(SELECT 1 FROM public.match_participants p JOIN public.athletes a ON a.id=p.athlete_id WHERE p.match_id=m.id AND (a.age_group<>'adult' OR NOT a.active)) THEN RAISE EXCEPTION 'Match data is limited to active adult athletes'; END IF;
  UPDATE public.match_participants p SET name=a.name,jersey_number=a.jersey_number,primary_position=a.primary_position,secondary_position=a.secondary_position FROM public.athletes a WHERE p.match_id=m.id AND a.id=p.athlete_id;
  UPDATE public.matches SET status='live',started_at=stamp,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='open_set' THEN
  SELECT count(*)+1 INTO n FROM public.match_sets x WHERE x.match_id=m.id;
  IF m.status<>'live' OR n>5 OR EXISTS(SELECT 1 FROM public.match_sets x WHERE x.match_id=m.id AND x.status='live') THEN RAISE EXCEPTION 'Conflict'; END IF;
  first=(body->>'first_serving_side')::smallint;
  IF first IS NULL OR first NOT IN (0,1) THEN RAISE EXCEPTION 'Invalid command'; END IF;
  INSERT INTO public.match_sets(match_id,team_id,number,first_serving_side,serving_side,started_at) VALUES(m.id,m.team_id,n,first,first,stamp) RETURNING id INTO setid;
  FOR sd IN 0..1 LOOP
   picks=body->'lineups'->sd::text->'slots'; lbr=(body->'lineups'->sd::text->>'libero')::uuid;
   IF picks IS NULL OR jsonb_typeof(picks)='null' THEN IF lbr IS NOT NULL THEN RAISE EXCEPTION 'Invalid command'; END IF; CONTINUE; END IF;
   IF jsonb_typeof(picks)<>'array' OR jsonb_array_length(picks)<>6 THEN RAISE EXCEPTION 'Invalid command'; END IF;
   INSERT INTO public.match_lineup_slots(set_id,match_id,team_id,side,slot,participant_id) SELECT setid,m.id,m.team_id,sd,t.o::smallint,(t.v#>>'{}')::uuid FROM jsonb_array_elements(picks) WITH ORDINALITY t(v,o);
   IF lbr IS NOT NULL THEN INSERT INTO public.match_lineup_slots(set_id,match_id,team_id,side,slot,participant_id) VALUES(setid,m.id,m.team_id,sd,0,lbr); END IF;
  END LOOP;
  PERFORM public.match_refresh_set(setid);
  UPDATE public.matches SET revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='finish_set' THEN
  UPDATE public.match_sets x SET status='completed',finished_at=stamp,revision=x.revision+1 WHERE x.match_id=m.id AND x.status='live' RETURNING x.id INTO setid;
  IF m.status<>'live' OR setid IS NULL THEN RAISE EXCEPTION 'Conflict'; END IF;
  UPDATE public.matches SET revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='complete' THEN
  IF m.status<>'live' OR EXISTS(SELECT 1 FROM public.match_sets x WHERE x.match_id=m.id AND x.status='live') THEN RAISE EXCEPTION 'Conflict'; END IF;
  UPDATE public.matches SET status='completed',finished_at=stamp,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSIF _action='cancel' THEN
  why=trim(coalesce(body->>'reason',''));
  IF m.status NOT IN ('draft','live') THEN RAISE EXCEPTION 'Conflict'; END IF;
  IF char_length(why) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required'; END IF;
  UPDATE public.match_sets x SET status='completed',finished_at=stamp,revision=x.revision+1 WHERE x.match_id=m.id AND x.status='live';
  UPDATE public.matches SET status='cancelled',finished_at=stamp,cancel_reason=why,revision=revision+1 WHERE id=m.id RETURNING * INTO m;
 ELSE RAISE EXCEPTION 'Invalid command'; END IF;
 result=jsonb_build_object('id',m.id,'status',m.status,'revision',m.revision,'set_id',setid);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),m.id,m.team_id,payload,result);
 RETURN result;
END $$;

CREATE FUNCTION public.record_match_event(_set_id uuid,_operation_id uuid,_revision integer,_event jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.match_sets; m public.matches; old public.match_operations; payload jsonb; result jsonb; st jsonb; lb jsonb; k text; act text; win smallint; aside smallint; pin uuid; pout uuid; area text; zone smallint; srv uuid; eid uuid;
BEGIN
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id;
 IF s.id IS NULL OR NOT public.can_manage_matches(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL OR _event IS NULL OR jsonb_typeof(_event)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_event) x WHERE x NOT IN ('kind','winner_side','action','acting_side','participant_id','participant_out_id','contact_area','contact_zone')) THEN RAISE EXCEPTION 'Invalid event'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
 payload=jsonb_build_object('kind','event','set',_set_id,'revision',_revision,'event',_event);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=s.match_id;
 IF m.status<>'live' OR s.status<>'live' OR s.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 st=s.state; srv=(st->>'server')::uuid; k=_event->>'kind'; pin=(_event->>'participant_id')::uuid; pout=(_event->>'participant_out_id')::uuid;
 IF k='rally' THEN
  win=(_event->>'winner_side')::smallint; act=_event->>'action'; area=coalesce(_event->>'contact_area','unknown'); zone=(_event->>'contact_zone')::smallint;
  IF win IS NULL OR win NOT IN (0,1) OR act IS NULL OR pout IS NOT NULL THEN RAISE EXCEPTION 'Invalid event'; END IF;
  aside=CASE WHEN act IN ('attack_kill','block','ace','tip') THEN win WHEN act IN ('serve_error','other_error') THEN 1-win END;
  IF _event ? 'acting_side' AND (_event->>'acting_side')::smallint IS DISTINCT FROM aside THEN RAISE EXCEPTION 'Invalid event'; END IF;
  IF act IN ('ace','serve_error') AND pin IS NOT NULL AND srv IS NOT NULL AND pin<>srv THEN RAISE EXCEPTION 'Invalid event'; END IF;
 ELSIF k IN ('timeout','substitution','libero_in','libero_out') THEN
  aside=(_event->>'acting_side')::smallint;
  IF aside IS NULL OR aside NOT IN (0,1) OR _event ?| ARRAY['winner_side','action','contact_area','contact_zone'] THEN RAISE EXCEPTION 'Invalid event'; END IF;
  IF k='timeout' THEN
   IF pin IS NOT NULL OR pout IS NOT NULL THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF (st->'timeouts'->>aside::integer)::integer>=2 THEN RAISE EXCEPTION 'Conflict'; END IF;
  ELSE
   lb=st->'libero'->aside::integer;
   IF pin IS NULL OR pout IS NULL
    OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(st->'court'->aside::integer) c WHERE c->>'participant_id'=pout::text)
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(st->'court'->aside::integer) c WHERE c->>'participant_id'=pin::text) THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF k='substitution' AND (pin::text=lb->>'participant_id' OR pin::text=lb->>'replaced' OR pout::text=lb->>'participant_id') THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF k='libero_in' AND (lb->>'participant_id' IS DISTINCT FROM pin::text OR lb->>'replaced' IS NOT NULL) THEN RAISE EXCEPTION 'Invalid event'; END IF;
   IF k='libero_out' AND (lb->>'participant_id' IS DISTINCT FROM pout::text OR lb->>'replaced' IS DISTINCT FROM pin::text) THEN RAISE EXCEPTION 'Invalid event'; END IF;
  END IF;
 ELSE RAISE EXCEPTION 'Invalid event'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY[pin,pout]) x(id) WHERE x.id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=x.id AND p.match_id=s.match_id AND p.side=aside)) THEN RAISE EXCEPTION 'Invalid event'; END IF;
 INSERT INTO public.match_events(match_id,set_id,team_id,sequence,kind,acting_side,winner_side,action,participant_id,participant_out_id,contact_area,contact_zone,serving_side,home_rotation,away_rotation,server_participant_id,recorded_at,recorded_by,operation_id)
  VALUES(s.match_id,s.id,s.team_id,s.next_sequence,k,aside,win,act,pin,pout,area,zone,(st->>'serving_side')::smallint,(st->'rotations'->>0)::smallint,(st->'rotations'->>1)::smallint,srv,clock_timestamp(),auth.uid(),_operation_id) RETURNING id INTO eid;
 UPDATE public.match_sets SET next_sequence=next_sequence+1 WHERE id=s.id;
 st=public.match_refresh_set(s.id);
 result=jsonb_build_object('event_id',eid,'sequence',s.next_sequence,'revision',s.revision+1,'state',st);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),s.match_id,s.team_id,payload,result);
 RETURN result;
END $$;

-- Undo voids the latest live event of the set; the row and a history entry stay as the audit trail.
CREATE FUNCTION public.undo_match_event(_set_id uuid,_operation_id uuid,_revision integer,_reason text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.match_sets; m public.matches; old public.match_operations; payload jsonb; result jsonb; st jsonb; ev public.match_events; nev public.match_events; why text=left(trim(coalesce(_reason,'')),500);
BEGIN
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id;
 IF s.id IS NULL OR NOT public.can_manage_matches(s.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL THEN RAISE EXCEPTION 'Invalid command'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.match_id::text,0));
 payload=jsonb_build_object('kind','undo','set',_set_id,'revision',_revision,'reason',why);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO s FROM public.match_sets WHERE id=_set_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=s.match_id;
 IF m.status<>'live' OR s.status<>'live' OR s.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 SELECT * INTO ev FROM public.match_events x WHERE x.set_id=_set_id AND x.voided_at IS NULL ORDER BY x.sequence DESC LIMIT 1;
 IF ev.id IS NULL THEN RAISE EXCEPTION 'Nothing to undo'; END IF;
 UPDATE public.match_events SET voided_at=clock_timestamp(),voided_by=auth.uid(),void_reason=why WHERE id=ev.id RETURNING * INTO nev;
 INSERT INTO public.match_event_history(event_id,match_id,team_id,change,before,after,reason,actor_id) VALUES(ev.id,ev.match_id,ev.team_id,'undo',to_jsonb(ev),to_jsonb(nev),why,auth.uid());
 st=public.match_refresh_set(s.id);
 result=jsonb_build_object('event_id',ev.id,'sequence',ev.sequence,'revision',s.revision+1,'state',st);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),s.match_id,s.team_id,payload,result);
 RETURN result;
END $$;

-- A correction changes who did what and where, never who won the rally; the score and rotation stay as recorded.
CREATE FUNCTION public.correct_match_event(_event_id uuid,_operation_id uuid,_revision integer,_patch jsonb,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ev public.match_events; nev public.match_events; m public.matches; old public.match_operations; payload jsonb; result jsonb; act text; aside smallint; pin uuid; area text; zone smallint; why text=trim(coalesce(_reason,''));
BEGIN
 SELECT * INTO ev FROM public.match_events WHERE id=_event_id;
 IF ev.id IS NULL OR NOT public.can_manage_matches(ev.team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation_id IS NULL OR _patch IS NULL OR jsonb_typeof(_patch)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_patch) x WHERE x NOT IN ('action','participant_id','contact_area','contact_zone')) THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(ev.match_id::text,0));
 payload=jsonb_build_object('kind','correction','event',_event_id,'revision',_revision,'patch',_patch,'reason',why);
 SELECT * INTO old FROM public.match_operations WHERE operation_id=_operation_id;
 IF FOUND THEN IF old.actor_id<>auth.uid() OR old.payload<>payload THEN RAISE EXCEPTION 'Operation mismatch'; END IF; RETURN old.result; END IF;
 SELECT * INTO ev FROM public.match_events WHERE id=_event_id FOR UPDATE; SELECT * INTO m FROM public.matches WHERE id=ev.match_id;
 IF m.status NOT IN ('live','completed') OR ev.kind<>'rally' OR ev.voided_at IS NOT NULL OR ev.revision IS DISTINCT FROM _revision THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF char_length(why) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason required'; END IF;
 act=_patch->>'action'; pin=(_patch->>'participant_id')::uuid; area=coalesce(_patch->>'contact_area','unknown'); zone=(_patch->>'contact_zone')::smallint;
 IF act IS NULL THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 aside=CASE WHEN act IN ('attack_kill','block','ace','tip') THEN ev.winner_side WHEN act IN ('serve_error','other_error') THEN 1-ev.winner_side END;
 IF act IN ('ace','serve_error') AND pin IS NOT NULL AND ev.server_participant_id IS NOT NULL AND pin<>ev.server_participant_id THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 IF pin IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.match_participants p WHERE p.id=pin AND p.match_id=ev.match_id AND p.side=aside) THEN RAISE EXCEPTION 'Invalid correction'; END IF;
 UPDATE public.match_events SET action=act,acting_side=aside,participant_id=pin,contact_area=area,contact_zone=zone,revision=revision+1 WHERE id=ev.id RETURNING * INTO nev;
 INSERT INTO public.match_event_history(event_id,match_id,team_id,change,before,after,reason,actor_id) VALUES(ev.id,ev.match_id,ev.team_id,'correction',to_jsonb(ev),to_jsonb(nev),why,auth.uid());
 result=jsonb_build_object('event_id',ev.id,'revision',nev.revision);
 INSERT INTO public.match_operations(operation_id,actor_id,match_id,team_id,payload,result) VALUES(_operation_id,auth.uid(),ev.match_id,ev.team_id,payload,result);
 RETURN result;
END $$;

-- 5. Statistics: counts only. No efficiency percentage, because attempts are not recorded.
-- Players are keyed by athlete id, so a later rename or number change keeps their history together.
CREATE FUNCTION public.match_statistics(_team_id uuid,_from timestamptz DEFAULT NULL,_to timestamptz DEFAULT NULL,_match_id uuid DEFAULT NULL,_set_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; BEGIN
 IF _team_id IS NULL OR NOT public.can_manage_matches(_team_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 WITH scope AS (SELECT m.id,m.kind FROM public.matches m WHERE m.team_id=_team_id AND m.status IN ('live','completed') AND (_match_id IS NULL OR m.id=_match_id) AND (_from IS NULL OR m.started_at>=_from) AND (_to IS NULL OR m.started_at<_to)),
 ev AS (SELECT sc.kind AS mk,e.set_id,e.winner_side AS win_side,e.acting_side AS act_side,e.action,e.participant_id,CASE e.contact_area WHEN 'zone' THEN e.contact_zone::text ELSE e.contact_area END AS z
  FROM public.match_events e JOIN scope sc ON sc.id=e.match_id WHERE e.kind='rally' AND e.voided_at IS NULL AND (_set_id IS NULL OR e.set_id=_set_id)),
 sides AS (SELECT ev.mk AS match_kind,v.sd AS side,
   count(*) FILTER (WHERE ev.win_side=v.sd) AS points,
   count(*) FILTER (WHERE ev.win_side=v.sd AND ev.action='point') AS unattributed_points,
   count(*) FILTER (WHERE ev.win_side=v.sd AND ev.action IN ('serve_error','other_error')) AS opponent_error_points,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='attack_kill') AS attack_kills,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='block') AS blocks,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='ace') AS aces,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='tip') AS tips,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='serve_error') AS serve_errors,
   count(*) FILTER (WHERE ev.act_side=v.sd AND ev.action='other_error') AS other_errors,
   (SELECT coalesce(jsonb_object_agg(q.z,q.c),'{}'::jsonb) FROM (SELECT e2.z,count(*) AS c FROM ev e2 WHERE e2.mk=ev.mk AND e2.act_side=v.sd GROUP BY e2.z) q) AS zones
  FROM ev CROSS JOIN (VALUES (0),(1)) v(sd) GROUP BY ev.mk,v.sd),
 players AS (SELECT a.id AS athlete_id,a.name,a.jersey_number,
   count(*) FILTER (WHERE ev.action IN ('attack_kill','block','ace','tip')) AS points,
   count(*) FILTER (WHERE ev.action='attack_kill') AS attack_kills,
   count(*) FILTER (WHERE ev.action='block') AS blocks,
   count(*) FILTER (WHERE ev.action='ace') AS aces,
   count(*) FILTER (WHERE ev.action='tip') AS tips,
   count(*) FILTER (WHERE ev.action='serve_error') AS serve_errors,
   count(*) FILTER (WHERE ev.action='other_error') AS other_errors,
   (SELECT coalesce(jsonb_object_agg(q.z,q.c),'{}'::jsonb) FROM (SELECT e2.z,count(*) AS c FROM ev e2 JOIN public.match_participants p2 ON p2.id=e2.participant_id WHERE p2.athlete_id=a.id GROUP BY e2.z) q) AS zones
  FROM ev JOIN public.match_participants p ON p.id=ev.participant_id JOIN public.athletes a ON a.id=p.athlete_id GROUP BY a.id,a.name,a.jersey_number)
 SELECT jsonb_build_object('matches',(SELECT count(*) FROM scope),'sets',(SELECT count(DISTINCT ev.set_id) FROM ev),
  'sides',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.match_kind,x.side) FROM sides x),'[]'::jsonb),
  'players',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.points DESC,x.name,x.athlete_id) FROM players x),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;

REVOKE EXECUTE ON FUNCTION public.release_taken_jersey(), public.validate_match_participant(), public.match_set_state(uuid), public.match_refresh_set(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.can_manage_matches(uuid), public.set_athlete_match_profile(uuid,integer,text,text,text), public.save_match(uuid,uuid,uuid,integer,jsonb), public.command_match(uuid,uuid,integer,text,jsonb), public.record_match_event(uuid,uuid,integer,jsonb), public.undo_match_event(uuid,uuid,integer,text), public.correct_match_event(uuid,uuid,integer,jsonb,text), public.match_statistics(uuid,timestamptz,timestamptz,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_matches(uuid), public.set_athlete_match_profile(uuid,integer,text,text,text), public.save_match(uuid,uuid,uuid,integer,jsonb), public.command_match(uuid,uuid,integer,text,jsonb), public.record_match_event(uuid,uuid,integer,jsonb), public.undo_match_event(uuid,uuid,integer,text), public.correct_match_event(uuid,uuid,integer,jsonb,text), public.match_statistics(uuid,timestamptz,timestamptz,uuid,uuid) TO authenticated, service_role;

CREATE TABLE public.exercises(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 domain text NOT NULL CHECK (domain IN ('court','strength')),
 created_by uuid,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.exercise_versions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 exercise_id uuid NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
 version integer NOT NULL CHECK (version>0),
 attributes jsonb NOT NULL,
 diagram jsonb,
 texts jsonb NOT NULL,
 sources text NOT NULL DEFAULT '',
 rights text NOT NULL DEFAULT '',
 created_by uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(exercise_id,version));
CREATE TABLE public.content_reviewer_scopes(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id),
 domain text NOT NULL CHECK (domain IN ('court','strength')),
 locale text NOT NULL CHECK (locale IN ('he','ru','en')),
 basis text NOT NULL CHECK (char_length(trim(basis)) BETWEEN 3 AND 500),
 granted_by uuid NOT NULL,
 granted_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 revoked_by uuid);
CREATE UNIQUE INDEX content_reviewer_scopes_active ON public.content_reviewer_scopes(user_id,domain,locale) WHERE revoked_at IS NULL;
CREATE TABLE public.exercise_reviews(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 version_id uuid NOT NULL REFERENCES public.exercise_versions(id) ON DELETE CASCADE,
 locale text NOT NULL CHECK (locale IN ('he','ru','en')),
 reviewer_id uuid NOT NULL,
 scope_id uuid NOT NULL REFERENCES public.content_reviewer_scopes(id) ON DELETE CASCADE,
 decision text NOT NULL CHECK (decision IN ('approved','changes_requested','rejected')),
 note text NOT NULL DEFAULT '' CHECK (char_length(note)<=2000),
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.exercise_favorites(
 user_id uuid NOT NULL,
 exercise_id uuid NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,exercise_id));

GRANT SELECT ON public.exercises, public.exercise_versions, public.exercise_reviews, public.content_reviewer_scopes TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.exercise_favorites TO authenticated;
GRANT ALL ON public.exercises, public.exercise_versions, public.exercise_reviews, public.content_reviewer_scopes, public.exercise_favorites TO service_role;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reviewer_scopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_favorites ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.is_catalog_author() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_approved_access() AND (public.is_approved_owner() OR EXISTS(SELECT 1 FROM public.team_memberships WHERE user_id=auth.uid() AND role='coach')) $$;
CREATE FUNCTION public.can_use_catalog() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_catalog_author() OR (public.has_approved_access() AND EXISTS(SELECT 1 FROM public.content_reviewer_scopes WHERE user_id=auth.uid() AND revoked_at IS NULL)) $$;
REVOKE EXECUTE ON FUNCTION public.is_catalog_author(), public.can_use_catalog() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_catalog_author(), public.can_use_catalog() TO authenticated;

CREATE POLICY "catalog staff read exercises" ON public.exercises FOR SELECT TO authenticated USING (public.can_use_catalog());
CREATE POLICY "catalog staff read versions" ON public.exercise_versions FOR SELECT TO authenticated USING (public.can_use_catalog());
CREATE POLICY "catalog staff read reviews" ON public.exercise_reviews FOR SELECT TO authenticated USING (public.can_use_catalog());
CREATE POLICY "own or owner read reviewer scopes" ON public.content_reviewer_scopes FOR SELECT TO authenticated USING (public.has_approved_access() AND (user_id=auth.uid() OR public.is_approved_owner()));
CREATE POLICY "own favorites read" ON public.exercise_favorites FOR SELECT TO authenticated USING (user_id=auth.uid() AND public.can_use_catalog());
CREATE POLICY "own favorites add" ON public.exercise_favorites FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND public.can_use_catalog());
CREATE POLICY "own favorites remove" ON public.exercise_favorites FOR DELETE TO authenticated USING (user_id=auth.uid());

CREATE FUNCTION public.forbid_catalog_update() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'Immutable record'; END $$;
CREATE TRIGGER exercise_versions_immutable BEFORE UPDATE ON public.exercise_versions FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
CREATE TRIGGER exercise_reviews_immutable BEFORE UPDATE ON public.exercise_reviews FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
REVOKE EXECUTE ON FUNCTION public.forbid_catalog_update() FROM anon, authenticated, public;

CREATE FUNCTION public.valid_exercise_diagram(_d jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE i jsonb; a jsonb;
BEGIN
 IF _d IS NULL THEN RETURN true; END IF;
 IF jsonb_typeof(_d)<>'object' OR coalesce(_d->>'court','') NOT IN ('full','half') OR jsonb_typeof(_d->'items') IS DISTINCT FROM 'array' OR jsonb_typeof(_d->'arrows') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF jsonb_array_length(_d->'items')>24 OR jsonb_array_length(_d->'arrows')>24 THEN RETURN false; END IF;
 FOR i IN SELECT value FROM jsonb_array_elements(_d->'items') LOOP
  IF coalesce(i->>'role','') NOT IN ('player','coach','ball','target','cone') OR coalesce(i->>'label','') !~ '^[A-Z0-9]{0,3}$' OR jsonb_typeof(i->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(i->'y') IS DISTINCT FROM 'number' OR (i->>'x')::numeric NOT BETWEEN 0 AND 100 OR (i->>'y')::numeric NOT BETWEEN 0 AND 100 THEN RETURN false; END IF;
 END LOOP;
 FOR a IN SELECT value FROM jsonb_array_elements(_d->'arrows') LOOP
  IF coalesce(a->>'kind','') NOT IN ('toss','pass','move') OR jsonb_typeof(a->'step') IS DISTINCT FROM 'number' OR (a->>'step')::numeric NOT BETWEEN 1 AND 20 OR jsonb_typeof(a->'from') IS DISTINCT FROM 'array' OR jsonb_typeof(a->'to') IS DISTINCT FROM 'array' OR jsonb_array_length(a->'from')<>2 OR jsonb_array_length(a->'to')<>2 THEN RETURN false; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements((a->'from')||(a->'to')) v WHERE jsonb_typeof(v.value)<>'number' OR (v.value::text)::numeric NOT BETWEEN 0 AND 100) THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END $$;
ALTER TABLE public.exercise_versions ADD CONSTRAINT exercise_versions_diagram_valid CHECK (public.valid_exercise_diagram(diagram));
ALTER TABLE public.exercise_versions ADD CONSTRAINT exercise_versions_texts_object CHECK (jsonb_typeof(texts)='object' AND jsonb_typeof(attributes)='object' AND octet_length(texts::text)<200000);

CREATE FUNCTION public.create_exercise_version(_exercise_id uuid, _domain text, _expected_version integer, _attributes jsonb, _diagram jsonb, _texts jsonb, _sources text, _rights text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ex public.exercises; cur integer; vid uuid; org uuid; k text;
BEGIN
 IF NOT public.is_catalog_author() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_texts) IS DISTINCT FROM 'object' OR NOT EXISTS(SELECT 1 FROM jsonb_object_keys(_texts)) THEN RAISE EXCEPTION 'Texts required'; END IF;
 FOR k IN SELECT jsonb_object_keys(_texts) LOOP IF k NOT IN ('he','ru','en') OR jsonb_typeof(_texts->k)<>'object' OR char_length(trim(coalesce(_texts->k->>'title','')))=0 THEN RAISE EXCEPTION 'Invalid locale text'; END IF; END LOOP;
 IF char_length(coalesce(_sources,''))>2000 OR char_length(coalesce(_rights,''))>500 THEN RAISE EXCEPTION 'Too long'; END IF;
 IF _exercise_id IS NULL THEN
  IF coalesce(_domain,'') NOT IN ('court','strength') OR _expected_version<>0 THEN RAISE EXCEPTION 'Invalid'; END IF;
  SELECT id INTO org FROM public.organizations WHERE singleton LIMIT 1;
  INSERT INTO public.exercises(organization_id,domain,created_by) VALUES(org,_domain,auth.uid()) RETURNING * INTO ex;
 ELSE
  SELECT * INTO ex FROM public.exercises WHERE id=_exercise_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not found'; END IF;
 END IF;
 SELECT coalesce(max(version),0) INTO cur FROM public.exercise_versions WHERE exercise_id=ex.id;
 IF cur<>_expected_version THEN RAISE EXCEPTION 'Conflict'; END IF;
 IF ex.domain='strength' AND _diagram IS NOT NULL AND _diagram<>'null'::jsonb THEN RAISE EXCEPTION 'Strength cards have no court diagram'; END IF;
 INSERT INTO public.exercise_versions(exercise_id,version,attributes,diagram,texts,sources,rights,created_by) VALUES(ex.id,cur+1,_attributes,CASE WHEN _diagram='null'::jsonb THEN NULL ELSE _diagram END,_texts,coalesce(_sources,''),coalesce(_rights,''),auth.uid()) RETURNING id INTO vid;
 RETURN vid;
END $$;

CREATE FUNCTION public.grant_reviewer_scope(_user_id uuid, _domain text, _locale text, _basis text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid;
BEGIN
 IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.account_access WHERE user_id=_user_id AND state='approved') THEN RAISE EXCEPTION 'Account not approved'; END IF;
 INSERT INTO public.content_reviewer_scopes(user_id,domain,locale,basis,granted_by) VALUES(_user_id,_domain,_locale,trim(_basis),auth.uid()) RETURNING id INTO sid;
 INSERT INTO public.account_review_events(actor_id,user_id,action,details) VALUES(auth.uid(),_user_id,'grant_reviewer_scope',jsonb_build_object('domain',_domain,'locale',_locale,'scope_id',sid));
 RETURN sid;
END $$;
CREATE FUNCTION public.revoke_reviewer_scope(_scope_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.content_reviewer_scopes;
BEGIN
 IF NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 UPDATE public.content_reviewer_scopes SET revoked_at=now(), revoked_by=auth.uid() WHERE id=_scope_id AND revoked_at IS NULL RETURNING * INTO s;
 IF s.id IS NULL THEN RAISE EXCEPTION 'Not found'; END IF;
 INSERT INTO public.account_review_events(actor_id,user_id,action,details) VALUES(auth.uid(),s.user_id,'revoke_reviewer_scope',jsonb_build_object('scope_id',s.id));
END $$;
CREATE FUNCTION public.review_exercise_version(_version_id uuid, _locale text, _decision text, _note text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.exercise_versions; d text; sid uuid; rid uuid;
BEGIN
 IF NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO v FROM public.exercise_versions WHERE id=_version_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Not found'; END IF;
 SELECT domain INTO d FROM public.exercises WHERE id=v.exercise_id;
 SELECT id INTO sid FROM public.content_reviewer_scopes WHERE user_id=auth.uid() AND domain=d AND locale=_locale AND revoked_at IS NULL;
 IF sid IS NULL THEN RAISE EXCEPTION 'No reviewer scope' USING ERRCODE='42501'; END IF;
 IF v.created_by=auth.uid() THEN RAISE EXCEPTION 'Authors cannot review own version' USING ERRCODE='42501'; END IF;
 IF NOT (v.texts ? _locale) THEN RAISE EXCEPTION 'Locale missing'; END IF;
 IF coalesce(_decision,'') NOT IN ('approved','changes_requested','rejected') OR (_decision<>'approved' AND char_length(trim(coalesce(_note,'')))=0) THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 INSERT INTO public.exercise_reviews(version_id,locale,reviewer_id,scope_id,decision,note) VALUES(_version_id,_locale,auth.uid(),sid,_decision,coalesce(_note,'')) RETURNING id INTO rid;
 RETURN rid;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_exercise_version(uuid,text,integer,jsonb,jsonb,jsonb,text,text), public.grant_reviewer_scope(uuid,text,text,text), public.revoke_reviewer_scope(uuid), public.review_exercise_version(uuid,text,text,text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_exercise_version(uuid,text,integer,jsonb,jsonb,jsonb,text,text), public.grant_reviewer_scope(uuid,text,text,text), public.revoke_reviewer_scope(uuid), public.review_exercise_version(uuid,text,text,text) TO authenticated;
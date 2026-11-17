CREATE TABLE public.media_clips(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL,
 request_id uuid NOT NULL,
 context text NOT NULL CHECK(context IN('adult_private','team')),
 team_id uuid REFERENCES public.teams(id),
 object_key text NOT NULL UNIQUE,
 status text NOT NULL DEFAULT 'pending_upload' CHECK(status IN('pending_upload','available','rejected','duplicate','abandoned','deleted')),
 title text NOT NULL DEFAULT '' CHECK(char_length(title)<=120),
 mime text, size_bytes bigint, duration_ms integer, sha256 text,
 rejection_reason text NOT NULL DEFAULT '',
 duplicate_of uuid REFERENCES public.media_clips(id),
 shared_with_subjects boolean NOT NULL DEFAULT false,
 object_removed boolean NOT NULL DEFAULT false,
 retention_until date,
 created_at timestamptz NOT NULL DEFAULT now(),
 validated_at timestamptz, deleted_at timestamptz, deleted_by uuid,
 UNIQUE(owner_id,request_id),
 CHECK((context='team')=(team_id IS NOT NULL)));
CREATE TABLE public.media_clip_subjects(clip_id uuid NOT NULL REFERENCES public.media_clips(id),athlete_id uuid NOT NULL REFERENCES public.athletes(id),PRIMARY KEY(clip_id,athlete_id));
CREATE TABLE public.media_viewers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),clip_id uuid NOT NULL REFERENCES public.media_clips(id),grantee_id uuid NOT NULL,granted_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),revoked_at timestamptz);
CREATE UNIQUE INDEX media_viewers_active ON public.media_viewers(clip_id,grantee_id) WHERE revoked_at IS NULL;
CREATE TABLE public.media_annotations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),clip_id uuid NOT NULL REFERENCES public.media_clips(id),at_ms integer NOT NULL CHECK(at_ms>=0),body text NOT NULL CHECK(char_length(trim(body)) BETWEEN 1 AND 1000),visibility text NOT NULL CHECK(visibility IN('staff','learner')),link_kind text CHECK(link_kind IN('exercise_version','learn_version','goal','plan_version')),link_id uuid,author_id uuid NOT NULL,revision integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),CHECK((link_kind IS NULL)=(link_id IS NULL)));
CREATE TABLE public.media_annotation_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),annotation_id uuid NOT NULL REFERENCES public.media_annotations(id),clip_id uuid NOT NULL,actor_id uuid NOT NULL,before jsonb NOT NULL,after jsonb NOT NULL,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.media_clips,public.media_clip_subjects,public.media_viewers,public.media_annotations,public.media_annotation_history TO authenticated;
GRANT ALL ON public.media_clips,public.media_clip_subjects,public.media_viewers,public.media_annotations,public.media_annotation_history TO service_role;
ALTER TABLE public.media_clips ENABLE ROW LEVEL SECURITY;ALTER TABLE public.media_clip_subjects ENABLE ROW LEVEL SECURITY;ALTER TABLE public.media_viewers ENABLE ROW LEVEL SECURITY;ALTER TABLE public.media_annotations ENABLE ROW LEVEL SECURITY;ALTER TABLE public.media_annotation_history ENABLE ROW LEVEL SECURITY;

-- every identified minor needs current internal-filming permission; adult team subjects have no configured permission and are refused
CREATE FUNCTION public.media_subjects_permitted(_clip uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT NOT EXISTS(SELECT 1 FROM public.media_clip_subjects s JOIN public.athletes a ON a.id=s.athlete_id WHERE s.clip_id=_clip AND (a.age_group='adult' OR NOT a.active OR NOT public.athlete_has_permission(a.id,'internal_filming'))) $$;
CREATE FUNCTION public.can_manage_media_clip(_clip uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.media_clips c WHERE c.id=_clip AND public.has_approved_access() AND ((c.context='adult_private' AND c.owner_id=auth.uid()) OR (c.context='team' AND public.is_team_staff(c.team_id)))) $$;
CREATE FUNCTION public.can_play_media_clip(_clip uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.media_clips c WHERE c.id=_clip AND c.status='available' AND c.deleted_at IS NULL AND public.has_approved_access() AND (
  (c.context='adult_private' AND (c.owner_id=auth.uid() OR EXISTS(SELECT 1 FROM public.media_viewers v WHERE v.clip_id=c.id AND v.grantee_id=auth.uid() AND v.revoked_at IS NULL)))
  OR (c.context='team' AND public.media_subjects_permitted(c.id) AND (public.is_team_staff(c.team_id) OR (c.shared_with_subjects AND EXISTS(SELECT 1 FROM public.media_clip_subjects s WHERE s.clip_id=c.id AND (public.is_athlete_self(s.athlete_id) OR public.is_linked_guardian(s.athlete_id)))))))) $$;
CREATE POLICY media_clips_read ON public.media_clips FOR SELECT TO authenticated USING(public.can_manage_media_clip(id) OR public.can_play_media_clip(id));
CREATE POLICY media_subjects_read ON public.media_clip_subjects FOR SELECT TO authenticated USING(public.can_manage_media_clip(clip_id) OR public.can_play_media_clip(clip_id));
CREATE POLICY media_viewers_read ON public.media_viewers FOR SELECT TO authenticated USING(public.can_manage_media_clip(clip_id) OR grantee_id=auth.uid());
CREATE POLICY media_annotations_read ON public.media_annotations FOR SELECT TO authenticated USING(public.can_manage_media_clip(clip_id) OR (visibility='learner' AND public.can_play_media_clip(clip_id)));
CREATE POLICY media_annotation_history_read ON public.media_annotation_history FOR SELECT TO authenticated USING(public.can_manage_media_clip(clip_id));

CREATE FUNCTION public.create_media_clip(_request_id uuid,_context text,_team_id uuid,_subjects uuid[],_unknown_subjects boolean,_title text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.media_clips; nid uuid:=gen_random_uuid(); s uuid; BEGIN
 IF NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.media_clips WHERE owner_id=auth.uid() AND request_id=_request_id;
 IF c.id IS NOT NULL THEN IF c.status<>'pending_upload' THEN RAISE EXCEPTION 'Request already finished' USING ERRCODE='P0001'; END IF; RETURN jsonb_build_object('id',c.id,'object_key',c.object_key,'reused',true); END IF;
 IF coalesce(_unknown_subjects,true) THEN RAISE EXCEPTION 'All participants must be identified' USING ERRCODE='42501'; END IF;
 IF (SELECT count(*) FROM public.media_clips WHERE owner_id=auth.uid() AND status='pending_upload')>=5 OR (SELECT count(*) FROM public.media_clips WHERE owner_id=auth.uid() AND created_at>now()-interval '1 day')>=30 THEN RAISE EXCEPTION 'Upload quota reached' USING ERRCODE='P0001'; END IF;
 IF _context='adult_private' THEN
  IF _team_id IS NOT NULL OR coalesce(array_length(_subjects,1),0)>0 OR NOT public.can_keep_private_strength() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 ELSIF _context='team' THEN
  IF NOT public.is_team_staff(_team_id) OR coalesce(array_length(_subjects,1),0)=0 OR array_length(_subjects,1)>12 THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
  FOREACH s IN ARRAY _subjects LOOP
   IF NOT EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=s AND a.team_id=_team_id AND a.active) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
   IF EXISTS(SELECT 1 FROM public.athletes a WHERE a.id=s AND a.age_group='adult') OR NOT public.athlete_has_permission(s,'internal_filming') THEN RAISE EXCEPTION 'Filming permission required' USING ERRCODE='42501'; END IF;
  END LOOP;
 ELSE RAISE EXCEPTION 'Invalid context'; END IF;
 INSERT INTO public.media_clips(id,owner_id,request_id,context,team_id,object_key,title) VALUES(nid,auth.uid(),_request_id,_context,_team_id,(CASE WHEN _context='team' THEN 'team/' ELSE 'adult/' END)||gen_random_uuid()::text||'/'||nid::text,left(coalesce(_title,''),120)) RETURNING * INTO c;
 IF _context='team' THEN INSERT INTO public.media_clip_subjects SELECT c.id,x FROM unnest(_subjects) x GROUP BY x; END IF;
 RETURN jsonb_build_object('id',c.id,'object_key',c.object_key,'reused',false); END $$;

-- returns the key of a caller-owned clip that is still awaiting validation
CREATE FUNCTION public.media_clip_pending_key(_clip uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT object_key FROM public.media_clips WHERE id=_clip AND owner_id=auth.uid() AND status='pending_upload' AND public.has_approved_access() $$;
-- trusted server-only validation outcome
CREATE FUNCTION public.finish_media_validation(_clip uuid,_ok boolean,_mime text,_size bigint,_duration_ms integer,_sha256 text,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.media_clips; d uuid; BEGIN
 SELECT * INTO c FROM public.media_clips WHERE id=_clip FOR UPDATE; IF c.id IS NULL OR c.status<>'pending_upload' THEN RAISE EXCEPTION 'Not pending'; END IF;
 IF NOT _ok THEN UPDATE public.media_clips SET status='rejected',rejection_reason=left(_reason,200),validated_at=now(),size_bytes=_size WHERE id=_clip; RETURN jsonb_build_object('status','rejected'); END IF;
 SELECT id INTO d FROM public.media_clips WHERE owner_id=c.owner_id AND sha256=_sha256 AND status='available' AND id<>c.id AND context=c.context AND team_id IS NOT DISTINCT FROM c.team_id LIMIT 1;
 IF d IS NOT NULL THEN UPDATE public.media_clips SET status='duplicate',duplicate_of=d,sha256=_sha256,validated_at=now() WHERE id=_clip; RETURN jsonb_build_object('status','duplicate','duplicate_of',d); END IF;
 UPDATE public.media_clips SET status='available',mime=_mime,size_bytes=_size,duration_ms=_duration_ms,sha256=_sha256,validated_at=now() WHERE id=_clip; RETURN jsonb_build_object('status','available'); END $$;
CREATE FUNCTION public.mark_media_object_removed(_clip uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ UPDATE public.media_clips SET object_removed=true WHERE id=_clip AND status IN('rejected','duplicate','abandoned','deleted') $$;
-- abandoned uploads of one owner (older than signed upload validity); never touches available clips
CREATE FUNCTION public.claim_stale_media_uploads(_owner uuid) RETURNS TABLE(id uuid,object_key text) LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 UPDATE public.media_clips SET status='abandoned' WHERE owner_id=_owner AND status='pending_upload' AND created_at<now()-interval '3 hours' RETURNING id,object_key $$;
-- retention/deletion hook for lifecycle work (task 15): clips past retention or soft-deleted whose object still exists
CREATE FUNCTION public.media_retention_candidates() RETURNS TABLE(id uuid,object_key text,status text,retention_until date) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT id,object_key,status,retention_until FROM public.media_clips WHERE NOT object_removed AND (status IN('rejected','duplicate','abandoned','deleted') OR (retention_until IS NOT NULL AND retention_until<current_date)) $$;

CREATE FUNCTION public.remove_media_clip(_clip uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; BEGIN IF NOT public.can_manage_media_clip(_clip) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 UPDATE public.media_clips SET status='deleted',deleted_at=now(),deleted_by=auth.uid() WHERE id=_clip AND status<>'deleted' RETURNING object_key INTO k;
 UPDATE public.media_viewers SET revoked_at=now() WHERE clip_id=_clip AND revoked_at IS NULL; RETURN k; END $$;
CREATE FUNCTION public.set_media_sharing(_clip uuid,_shared boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT EXISTS(SELECT 1 FROM public.media_clips WHERE id=_clip AND context='team' AND status='available') OR NOT public.can_manage_media_clip(_clip) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 UPDATE public.media_clips SET shared_with_subjects=_shared WHERE id=_clip; END $$;
CREATE FUNCTION public.grant_media_viewer(_clip uuid,_grantee uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r uuid; BEGIN IF NOT EXISTS(SELECT 1 FROM public.media_clips WHERE id=_clip AND context='adult_private' AND owner_id=auth.uid() AND status='available') OR NOT public.has_approved_access() OR _grantee=auth.uid() OR NOT EXISTS(SELECT 1 FROM public.account_access WHERE user_id=_grantee AND state='approved') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 INSERT INTO public.media_viewers(clip_id,grantee_id,granted_by) VALUES(_clip,_grantee,auth.uid()) ON CONFLICT DO NOTHING RETURNING id INTO r; RETURN r; END $$;
CREATE FUNCTION public.revoke_media_viewer(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN UPDATE public.media_viewers v SET revoked_at=now() FROM public.media_clips c WHERE v.id=_id AND c.id=v.clip_id AND c.owner_id=auth.uid() AND v.revoked_at IS NULL; IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF; END $$;

CREATE FUNCTION public.add_media_annotation(_clip uuid,_at_ms integer,_body text,_visibility text,_link_kind text,_link_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.media_clips; r uuid; BEGIN SELECT * INTO c FROM public.media_clips WHERE id=_clip;
 IF c.id IS NULL OR c.status<>'available' OR NOT (public.can_manage_media_clip(_clip) OR (c.context='adult_private' AND public.can_play_media_clip(_clip))) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF c.context='team' AND NOT public.media_subjects_permitted(_clip) THEN RAISE EXCEPTION 'Filming permission required' USING ERRCODE='42501'; END IF;
 IF _at_ms<0 OR _at_ms>coalesce(c.duration_ms,0) THEN RAISE EXCEPTION 'Timestamp outside clip'; END IF;
 IF _link_kind='exercise_version' AND NOT EXISTS(SELECT 1 FROM public.exercise_versions WHERE id=_link_id) OR _link_kind='learn_version' AND NOT EXISTS(SELECT 1 FROM public.learn_versions WHERE id=_link_id)
  OR _link_kind='goal' AND NOT EXISTS(SELECT 1 FROM public.progress_goals g JOIN public.media_clip_subjects s ON s.athlete_id=g.athlete_id AND s.clip_id=_clip WHERE g.id=_link_id)
  OR _link_kind='plan_version' AND NOT EXISTS(SELECT 1 FROM public.dev_plan_versions v JOIN public.dev_plans p ON p.id=v.plan_id JOIN public.media_clip_subjects s ON s.athlete_id=p.athlete_id AND s.clip_id=_clip WHERE v.id=_link_id) THEN RAISE EXCEPTION 'Invalid link'; END IF;
 INSERT INTO public.media_annotations(clip_id,at_ms,body,visibility,link_kind,link_id,author_id) VALUES(_clip,_at_ms,trim(_body),_visibility,_link_kind,_link_id,auth.uid()) RETURNING id INTO r; RETURN r; END $$;
CREATE FUNCTION public.correct_media_annotation(_id uuid,_revision integer,_body text,_visibility text,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.media_annotations; BEGIN SELECT * INTO a FROM public.media_annotations WHERE id=_id FOR UPDATE;
 IF a.id IS NULL OR a.author_id<>auth.uid() OR NOT (public.can_manage_media_clip(a.clip_id) OR public.can_play_media_clip(a.clip_id)) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF a.revision<>_revision THEN RAISE EXCEPTION 'Revision conflict' USING ERRCODE='P0001'; END IF;
 IF char_length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Reason required'; END IF;
 INSERT INTO public.media_annotation_history(annotation_id,clip_id,actor_id,before,after,reason) VALUES(a.id,a.clip_id,auth.uid(),jsonb_build_object('body',a.body,'visibility',a.visibility),jsonb_build_object('body',trim(_body),'visibility',_visibility),trim(_reason));
 UPDATE public.media_annotations SET body=trim(_body),visibility=_visibility,revision=revision+1,updated_at=now() WHERE id=_id; END $$;

REVOKE EXECUTE ON FUNCTION public.media_subjects_permitted(uuid),public.can_manage_media_clip(uuid),public.can_play_media_clip(uuid),public.create_media_clip(uuid,text,uuid,uuid[],boolean,text),public.media_clip_pending_key(uuid),public.finish_media_validation(uuid,boolean,text,bigint,integer,text,text),public.mark_media_object_removed(uuid),public.claim_stale_media_uploads(uuid),public.media_retention_candidates(),public.remove_media_clip(uuid),public.set_media_sharing(uuid,boolean),public.grant_media_viewer(uuid,uuid),public.revoke_media_viewer(uuid),public.add_media_annotation(uuid,integer,text,text,text,uuid),public.correct_media_annotation(uuid,integer,text,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.media_subjects_permitted(uuid),public.can_manage_media_clip(uuid),public.can_play_media_clip(uuid),public.create_media_clip(uuid,text,uuid,uuid[],boolean,text),public.media_clip_pending_key(uuid),public.remove_media_clip(uuid),public.set_media_sharing(uuid,boolean),public.grant_media_viewer(uuid,uuid),public.revoke_media_viewer(uuid),public.add_media_annotation(uuid,integer,text,text,text,uuid),public.correct_media_annotation(uuid,integer,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finish_media_validation(uuid,boolean,text,bigint,integer,text,text),public.mark_media_object_removed(uuid),public.claim_stale_media_uploads(uuid),public.media_retention_candidates(),public.can_play_media_clip(uuid),public.media_subjects_permitted(uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.finish_media_validation(uuid,boolean,text,bigint,integer,text,text),public.mark_media_object_removed(uuid),public.claim_stale_media_uploads(uuid),public.media_retention_candidates() FROM authenticated;
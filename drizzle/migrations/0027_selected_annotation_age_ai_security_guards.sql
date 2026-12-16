-- Selected findings only. No row changes; preserve historical annotations and accounts.
CREATE OR REPLACE FUNCTION public.add_media_annotation(_clip uuid,_at_ms integer,_body text,_visibility text,_link_kind text,_link_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.media_clips; r uuid; BEGIN SELECT * INTO c FROM public.media_clips WHERE id=_clip;
 IF c.id IS NULL OR c.status<>'available' OR NOT public.can_manage_media_clip(_clip) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF c.context='team' AND NOT public.media_subjects_permitted(_clip) THEN RAISE EXCEPTION 'Filming permission required' USING ERRCODE='42501'; END IF;
 IF _at_ms<0 OR _at_ms>coalesce(c.duration_ms,0) THEN RAISE EXCEPTION 'Timestamp outside clip'; END IF;
 IF _link_kind='exercise_version' AND NOT EXISTS(SELECT 1 FROM public.exercise_versions WHERE id=_link_id) OR _link_kind='learn_version' AND NOT EXISTS(SELECT 1 FROM public.learn_versions WHERE id=_link_id)
  OR _link_kind='goal' AND NOT EXISTS(SELECT 1 FROM public.progress_goals g JOIN public.media_clip_subjects s ON s.athlete_id=g.athlete_id AND s.clip_id=_clip WHERE g.id=_link_id)
  OR _link_kind='plan_version' AND NOT EXISTS(SELECT 1 FROM public.dev_plan_versions v JOIN public.dev_plans p ON p.id=v.plan_id JOIN public.media_clip_subjects s ON s.athlete_id=p.athlete_id AND s.clip_id=_clip WHERE v.id=_link_id) THEN RAISE EXCEPTION 'Invalid link'; END IF;
 INSERT INTO public.media_annotations(clip_id,at_ms,body,visibility,link_kind,link_id,author_id) VALUES(_clip,_at_ms,trim(_body),_visibility,_link_kind,_link_id,auth.uid()) RETURNING id INTO r; RETURN r; END $$;

CREATE OR REPLACE FUNCTION public.correct_media_annotation(_id uuid,_revision integer,_body text,_visibility text,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.media_annotations; BEGIN SELECT * INTO a FROM public.media_annotations WHERE id=_id FOR UPDATE;
 IF a.id IS NULL OR a.author_id<>auth.uid() OR NOT public.can_manage_media_clip(a.clip_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF a.revision<>_revision THEN RAISE EXCEPTION 'Revision conflict' USING ERRCODE='P0001'; END IF;
 IF char_length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Reason required'; END IF;
 INSERT INTO public.media_annotation_history(annotation_id,clip_id,actor_id,before,after,reason) VALUES(a.id,a.clip_id,auth.uid(),jsonb_build_object('body',a.body,'visibility',a.visibility),jsonb_build_object('body',trim(_body),'visibility',_visibility),trim(_reason));
 UPDATE public.media_annotations SET body=trim(_body),visibility=_visibility,revision=revision+1,updated_at=now() WHERE id=_id; END $$;

CREATE OR REPLACE FUNCTION public.validate_athlete_account() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='UPDATE' AND NEW.age_group IS DISTINCT FROM OLD.age_group AND coalesce(auth.role(),'')<>'service_role' AND (auth.uid() IS NOT NULL OR auth.role() IN ('authenticated','anon')) THEN RAISE EXCEPTION 'Athlete age classification requires trusted verification' USING ERRCODE='42501'; END IF; IF NEW.user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.team_memberships m JOIN public.account_access a ON a.user_id=m.user_id WHERE m.user_id=NEW.user_id AND m.team_id=NEW.team_id AND m.role='trainee' AND a.state='approved') THEN RAISE EXCEPTION 'Athlete account requires approved team trainee scope'; END IF; RETURN NEW; END $$;

create or replace function public.ai_finish(_id uuid,_status text,_validation jsonb,_input_tokens int,_output_tokens int,_latency_ms int,_error_code text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'ai_forbidden' using errcode='42501'; end if;
 if _input_tokens<0 or _output_tokens<0 or _latency_ms<0 then raise exception 'ai_bad_usage'; end if;
 if _status is null or _status not in ('ok','rejected','failed','timeout') then raise exception 'ai_bad_status'; end if;
 update public.ai_requests set status=_status,validation=coalesce(_validation,'[]'::jsonb),input_tokens=_input_tokens,output_tokens=_output_tokens,latency_ms=_latency_ms,error_code=left(_error_code,60),finished_at=now()
  where id=_id and status='reserved';
 if not found then raise exception 'ai_not_found'; end if;
end $$;

revoke execute on function public.ai_finish(uuid,text,jsonb,int,int,int,text) from public, anon, authenticated;
grant execute on function public.ai_finish(uuid,text,jsonb,int,int,int,text) to service_role;

create or replace function public.ai_reserve(_team_id uuid,_action text,_model text,_prompt_version text) returns uuid
language plpgsql security definer set search_path=public as $$
declare s public.ai_settings; u uuid:=auth.uid(); n int; t bigint; rid uuid;
begin
 if u is null then raise exception 'ai_unauthenticated'; end if;
 if not public.is_team_staff(_team_id) then raise exception 'ai_forbidden'; end if;
 select * into s from public.ai_settings where id;
 if not s.enabled then raise exception 'ai_disabled'; end if;
 perform pg_advisory_xact_lock(hashtext('ai_quota'));
 select count(*) into n from public.ai_requests where user_id=u and created_at>now()-interval '1 day';
 if n>=s.per_user_daily then raise exception 'ai_quota_user'; end if;
 select count(*) into n from public.ai_requests where team_id=_team_id and created_at>now()-interval '1 day';
 if n>=s.per_team_daily then raise exception 'ai_quota_team'; end if;
 select count(*), coalesce(sum(greatest(coalesce(input_tokens,0),0)::bigint+greatest(coalesce(output_tokens,0),0)::bigint),0) into n,t from public.ai_requests where created_at>=date_trunc('month',now());
 if n>=s.monthly_request_ceiling or t>=s.monthly_token_ceiling then raise exception 'ai_ceiling'; end if;
 insert into public.ai_requests(user_id,team_id,action,model,prompt_version) values(u,_team_id,_action,left(_model,80),left(_prompt_version,40)) returning id into rid;
 return rid;
end $$;

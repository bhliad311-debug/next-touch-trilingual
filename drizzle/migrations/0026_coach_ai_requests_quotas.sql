create table public.ai_settings(
 id boolean primary key default true check (id),
 enabled boolean not null default true,
 per_user_daily int not null default 30 check (per_user_daily between 0 and 1000),
 per_team_daily int not null default 100 check (per_team_daily between 0 and 5000),
 monthly_request_ceiling int not null default 1000 check (monthly_request_ceiling between 0 and 100000),
 monthly_token_ceiling bigint not null default 2000000 check (monthly_token_ceiling between 0 and 1000000000),
 updated_at timestamptz not null default now(), updated_by uuid);
insert into public.ai_settings(id) values (true);
create table public.ai_requests(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null, team_id uuid not null references public.teams(id),
 action text not null check (action in ('draft_session','week_plan','explain_technique','variant','summarize_session','explain_history','next_focus','new_drill')),
 model text not null, prompt_version text not null,
 status text not null default 'reserved' check (status in ('reserved','ok','rejected','failed','timeout')),
 validation jsonb not null default '[]'::jsonb,
 input_tokens int, output_tokens int, latency_ms int, error_code text,
 created_at timestamptz not null default now(), finished_at timestamptz);
create index ai_requests_user_day on public.ai_requests(user_id, created_at);
create index ai_requests_team_day on public.ai_requests(team_id, created_at);
alter table public.ai_settings enable row level security;
alter table public.ai_requests enable row level security;
create policy ai_settings_owner_read on public.ai_settings for select to authenticated using (public.is_approved_owner());
create policy ai_settings_owner_update on public.ai_settings for update to authenticated using (public.is_approved_owner()) with check (public.is_approved_owner());
create policy ai_requests_read on public.ai_requests for select to authenticated using (user_id = auth.uid() or public.is_approved_owner());
grant select, update(enabled,per_user_daily,per_team_daily,monthly_request_ceiling,monthly_token_ceiling,updated_at,updated_by) on public.ai_settings to authenticated;
grant select on public.ai_requests to authenticated;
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
 select count(*), coalesce(sum(coalesce(input_tokens,0)+coalesce(output_tokens,0)),0) into n,t from public.ai_requests where created_at>=date_trunc('month',now());
 if n>=s.monthly_request_ceiling or t>=s.monthly_token_ceiling then raise exception 'ai_ceiling'; end if;
 insert into public.ai_requests(user_id,team_id,action,model,prompt_version) values(u,_team_id,_action,left(_model,80),left(_prompt_version,40)) returning id into rid;
 return rid;
end $$;
create or replace function public.ai_finish(_id uuid,_status text,_validation jsonb,_input_tokens int,_output_tokens int,_latency_ms int,_error_code text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if _status not in ('ok','rejected','failed','timeout') then raise exception 'ai_bad_status'; end if;
 update public.ai_requests set status=_status,validation=coalesce(_validation,'[]'::jsonb),input_tokens=_input_tokens,output_tokens=_output_tokens,latency_ms=_latency_ms,error_code=left(_error_code,60),finished_at=now()
  where id=_id and user_id=auth.uid() and status='reserved';
 if not found then raise exception 'ai_not_found'; end if;
end $$;
revoke all on function public.ai_reserve(uuid,text,text,text) from public, anon;
revoke all on function public.ai_finish(uuid,text,jsonb,int,int,int,text) from public, anon;
grant execute on function public.ai_reserve(uuid,text,text,text) to authenticated;
grant execute on function public.ai_finish(uuid,text,jsonb,int,int,int,text) to authenticated;
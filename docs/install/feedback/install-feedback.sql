-- NEXT TOUCH: one-time private feedback installation in Lovable Cloud SQL Editor.
-- Additive transaction. No existing accounts, roles, gates or migration ledger are modified.
-- Intentionally outside Lovable-managed migrations; register through Lovable tooling on the next schema update.
BEGIN;
DO $$ BEGIN
 IF to_regclass('public.nt_feedback_reports') IS NOT NULL THEN RAISE EXCEPTION 'Feedback already installed: stop'; END IF;
 IF to_regprocedure('public.has_approved_access()') IS NULL OR to_regprocedure('public.is_approved_owner()') IS NULL THEN RAISE EXCEPTION 'Access foundation missing'; END IF;
END $$;
CREATE TABLE public.nt_feedback_reports(
 id uuid PRIMARY KEY,reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 reporter_name text NOT NULL CHECK(char_length(reporter_name) BETWEEN 2 AND 100),
 category text NOT NULL CHECK(category IN ('bug','account','training','match','statistics','suggestion','other')),
 title text NOT NULL CHECK(char_length(title) BETWEEN 3 AND 120),description text NOT NULL CHECK(char_length(description) BETWEEN 10 AND 4000),
 page_path text NOT NULL CHECK(char_length(page_path)<=160 AND page_path ~ '^/[a-zA-Z0-9/_-]*$'),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','in_progress','on_hold','resolved','closed')),
 priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
 revision integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),last_reply_at timestamptz,reporter_seen_at timestamptz
);
CREATE TABLE public.nt_feedback_replies(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),report_id uuid NOT NULL REFERENCES public.nt_feedback_reports(id) ON DELETE CASCADE,body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 2000),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.nt_feedback_actions(operation uuid PRIMARY KEY,report_id uuid NOT NULL REFERENCES public.nt_feedback_reports(id) ON DELETE CASCADE,actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,payload jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX nt_feedback_own_created ON public.nt_feedback_reports(reporter_id,created_at DESC,id);
CREATE INDEX nt_feedback_queue ON public.nt_feedback_reports(status,created_at DESC,id);
CREATE INDEX nt_feedback_reply_report ON public.nt_feedback_replies(report_id,created_at,id);
ALTER TABLE public.nt_feedback_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nt_feedback_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nt_feedback_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nt_feedback_reports,public.nt_feedback_replies,public.nt_feedback_actions FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.nt_feedback_reports,public.nt_feedback_replies,public.nt_feedback_actions TO service_role;
-- RPC-only: authenticated browsers, including owners, have no direct table access.
CREATE FUNCTION public.nt_feedback_json(_r public.nt_feedback_reports) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT (to_jsonb(_r)-'reporter_id'-'last_reply_at'-'reporter_seen_at')||jsonb_build_object('unread',coalesce(_r.last_reply_at>coalesce(_r.reporter_seen_at,'-infinity'::timestamptz),false))
$$;
REVOKE ALL ON FUNCTION public.nt_feedback_json(public.nt_feedback_reports) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.nt_feedback_submit(_id uuid,_name text,_category text,_title text,_description text,_path text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old public.nt_feedback_reports;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('nt-feedback:'||auth.uid()::text,0));
 SELECT * INTO old FROM public.nt_feedback_reports WHERE id=_id;
 IF FOUND THEN
  IF old.reporter_id=auth.uid() AND old.reporter_name=trim(_name) AND old.category=_category AND old.title=trim(_title) AND old.description=trim(_description) AND old.page_path=_path THEN RETURN old.id; END IF;
  RAISE EXCEPTION 'Operation differs' USING ERRCODE='22023';
 END IF;
 IF (SELECT count(*) FROM public.nt_feedback_reports WHERE reporter_id=auth.uid() AND created_at>now()-interval '1 hour')>=5 OR (SELECT count(*) FROM public.nt_feedback_reports WHERE reporter_id=auth.uid() AND created_at>now()-interval '1 day')>=25 THEN RAISE EXCEPTION 'Report limit reached' USING ERRCODE='22023'; END IF;
 INSERT INTO public.nt_feedback_reports(id,reporter_id,reporter_name,category,title,description,page_path) VALUES(_id,auth.uid(),trim(_name),_category,trim(_title),trim(_description),_path);
 RETURN _id;
END $$;
CREATE FUNCTION public.nt_feedback_list(_owner boolean DEFAULT false,_offset integer DEFAULT 0,_status text DEFAULT NULL,_category text DEFAULT NULL,_priority text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE items jsonb;total integer;unread integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_approved_access() OR (_owner IS TRUE AND NOT public.is_approved_owner()) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _offset IS NULL OR _offset<0 OR _offset>100000 THEN RAISE EXCEPTION 'Invalid page'; END IF;
 SELECT count(*) INTO total FROM public.nt_feedback_reports r WHERE (_owner IS TRUE OR r.reporter_id=auth.uid()) AND (_status IS NULL OR r.status=_status) AND (_category IS NULL OR r.category=_category) AND (_priority IS NULL OR r.priority=_priority);
 SELECT count(*) INTO unread FROM public.nt_feedback_reports r WHERE r.reporter_id=auth.uid() AND r.last_reply_at>coalesce(r.reporter_seen_at,'-infinity'::timestamptz);
 SELECT coalesce(jsonb_agg(public.nt_feedback_json(x) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) INTO items FROM (SELECT r.* FROM public.nt_feedback_reports r WHERE (_owner IS TRUE OR r.reporter_id=auth.uid()) AND (_status IS NULL OR r.status=_status) AND (_category IS NULL OR r.category=_category) AND (_priority IS NULL OR r.priority=_priority) ORDER BY r.created_at DESC,r.id LIMIT 30 OFFSET _offset) x;
 RETURN jsonb_build_object('items',items,'total',total,'unread',unread);
END $$;
CREATE FUNCTION public.nt_feedback_read(_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.nt_feedback_reports;replies jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_approved_access() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.nt_feedback_reports WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR NOT(r.reporter_id=auth.uid() OR public.is_approved_owner()) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF r.reporter_id=auth.uid() THEN UPDATE public.nt_feedback_reports SET reporter_seen_at=now() WHERE id=_id RETURNING * INTO r; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'body',a.body,'created_at',a.created_at) ORDER BY a.created_at,a.id),'[]'::jsonb) INTO replies FROM public.nt_feedback_replies a WHERE a.report_id=_id;
 RETURN jsonb_build_object('report',public.nt_feedback_json(r),'replies',replies);
END $$;
CREATE FUNCTION public.nt_feedback_review(_id uuid,_operation uuid,_revision integer,_status text,_priority text,_reply text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.nt_feedback_reports;prior public.nt_feedback_actions;payload jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_approved_owner() THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _operation IS NULL OR _revision IS NULL OR _revision<1 OR _status IS NULL OR _priority IS NULL OR _reply IS NULL OR char_length(trim(_reply))>2000 THEN RAISE EXCEPTION 'Invalid update'; END IF;
 payload=jsonb_build_object('id',_id,'revision',_revision,'status',_status,'priority',_priority,'reply',trim(_reply));
 PERFORM pg_advisory_xact_lock(hashtextextended('nt-feedback-action:'||_operation::text,0));
 SELECT * INTO prior FROM public.nt_feedback_actions WHERE operation=_operation;
 IF FOUND THEN
  IF prior.actor_id=auth.uid() AND prior.payload=payload THEN RETURN; END IF;
  RAISE EXCEPTION 'Operation differs';
 END IF;
 SELECT * INTO r FROM public.nt_feedback_reports WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.revision<>_revision THEN RAISE EXCEPTION 'Stale report' USING ERRCODE='22023'; END IF;
 IF trim(_reply)<>'' AND (SELECT count(*) FROM public.nt_feedback_replies WHERE report_id=_id)>=100 THEN RAISE EXCEPTION 'Reply limit reached'; END IF;
 IF trim(_reply)<>'' THEN INSERT INTO public.nt_feedback_replies(report_id,body) VALUES(_id,trim(_reply)); END IF;
 UPDATE public.nt_feedback_reports SET status=_status,priority=_priority,revision=revision+1,updated_at=now(),last_reply_at=CASE WHEN trim(_reply)<>'' THEN now() ELSE last_reply_at END WHERE id=_id;
 INSERT INTO public.nt_feedback_actions(operation,report_id,actor_id,payload) VALUES(_operation,_id,auth.uid(),payload);
END $$;
REVOKE ALL ON FUNCTION public.nt_feedback_submit(uuid,text,text,text,text,text),public.nt_feedback_list(boolean,integer,text,text,text),public.nt_feedback_read(uuid),public.nt_feedback_review(uuid,uuid,integer,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.nt_feedback_submit(uuid,text,text,text,text,text),public.nt_feedback_list(boolean,integer,text,text,text),public.nt_feedback_read(uuid),public.nt_feedback_review(uuid,uuid,integer,text,text,text) TO authenticated,service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'FEEDBACK_INSTALLED' AS status;

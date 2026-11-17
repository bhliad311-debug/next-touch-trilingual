CREATE TYPE public.account_state AS ENUM ('pending','approved','rejected','suspended');
CREATE TYPE public.app_role AS ENUM ('owner','coach','adult_player','trainee','parent');
CREATE TABLE public.profiles (
 id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 locale text NOT NULL DEFAULT 'he' CHECK (locale IN ('he','ru','en')),
 theme text NOT NULL DEFAULT 'dark' CHECK (theme IN ('light','dark')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (locale,theme) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_own_preferences ON public.profiles FOR SELECT TO authenticated USING (id=auth.uid());
CREATE POLICY update_own_preferences ON public.profiles FOR UPDATE TO authenticated USING (id=auth.uid()) WITH CHECK (id=auth.uid());
CREATE TABLE public.account_access (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 state public.account_state NOT NULL DEFAULT 'pending',
 reviewed_at timestamptz,
 reviewed_by uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.account_access TO authenticated;
GRANT ALL ON public.account_access TO service_role;
ALTER TABLE public.account_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_own_account_status ON public.account_access FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE TABLE public.user_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 role public.app_role NOT NULL,
 UNIQUE(user_id,role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_own_roles ON public.user_roles FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE FUNCTION public.has_approved_access() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS (SELECT 1 FROM public.account_access WHERE user_id=auth.uid() AND state='approved');
$$;
REVOKE ALL ON FUNCTION public.has_approved_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_approved_access() TO authenticated;
COMMENT ON FUNCTION public.has_approved_access() IS 'Account gate only; team/child/private context permissions must be checked independently. No account approval grants scope.';
CREATE FUNCTION public.initialize_next_touch_account() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO public.profiles(id,locale,theme) VALUES (NEW.id, CASE WHEN NEW.raw_user_meta_data->>'locale' IN ('he','ru','en') THEN NEW.raw_user_meta_data->>'locale' ELSE 'he' END, CASE WHEN NEW.raw_user_meta_data->>'theme' IN ('light','dark') THEN NEW.raw_user_meta_data->>'theme' ELSE 'dark' END);
 INSERT INTO public.account_access(user_id,state) VALUES(NEW.id,'pending');
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_next_touch_account() FROM PUBLIC;
CREATE TRIGGER next_touch_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.initialize_next_touch_account();
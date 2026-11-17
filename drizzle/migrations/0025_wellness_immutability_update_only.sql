DROP TRIGGER wellness_versions_immutable ON public.wellness_versions;
DROP TRIGGER wellness_reviews_immutable ON public.wellness_reviews;
CREATE TRIGGER wellness_versions_immutable BEFORE UPDATE ON public.wellness_versions FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
CREATE TRIGGER wellness_reviews_immutable BEFORE UPDATE ON public.wellness_reviews FOR EACH ROW EXECUTE FUNCTION public.forbid_catalog_update();
-- Admin file uploads (course images, videos, resources, cohort materials) and the bootcamp's real length.
BEGIN;

INSERT INTO storage.buckets (id, name, public) VALUES
  ('site-media','site-media',true), ('course-resources','course-resources',true), ('cohort-materials','cohort-materials',false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "sec admin upload" ON storage.objects;
DROP POLICY IF EXISTS "sec admin update" ON storage.objects;
DROP POLICY IF EXISTS "sec admin delete" ON storage.objects;
DROP POLICY IF EXISTS "sec admin read" ON storage.objects;
DROP POLICY IF EXISTS "sec public media read" ON storage.objects;

CREATE POLICY "sec admin upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('site-media','course-resources','cohort-materials') AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "sec admin update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('site-media','course-resources','cohort-materials') AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "sec admin delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('site-media','course-resources','cohort-materials') AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "sec admin read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('site-media','course-resources','cohort-materials') AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "sec public media read" ON storage.objects FOR SELECT
  USING (bucket_id IN ('site-media','course-resources'));

UPDATE public.courses SET duration_weeks = 4, duration_hours = 40
WHERE id = '3b1f29ec-8fd4-4ff0-9357-1987b90e6c91';

COMMIT;

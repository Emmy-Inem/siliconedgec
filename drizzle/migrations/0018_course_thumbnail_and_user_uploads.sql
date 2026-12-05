-- Course cover images, instructor photos and avatars use the course-thumbnails bucket;
-- learners also upload assignments and CVs into folders named after their own user id.
BEGIN;

INSERT INTO storage.buckets (id, name, public) VALUES
  ('course-thumbnails','course-thumbnails',true),
  ('assignment-submissions','assignment-submissions',false),
  ('job-resumes','job-resumes',false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "sec thumbnails admin all" ON storage.objects;
DROP POLICY IF EXISTS "sec thumbnails public read" ON storage.objects;
DROP POLICY IF EXISTS "sec own folder upload" ON storage.objects;
DROP POLICY IF EXISTS "sec own folder update" ON storage.objects;
DROP POLICY IF EXISTS "sec own folder read" ON storage.objects;
DROP POLICY IF EXISTS "sec private uploads admin read" ON storage.objects;

-- Admins: full control of course images (upload, replace, delete).
CREATE POLICY "sec thumbnails admin all" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'course-thumbnails' AND public.has_role(auth.uid(),'admin'))
  WITH CHECK (bucket_id = 'course-thumbnails' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "sec thumbnails public read" ON storage.objects FOR SELECT
  USING (bucket_id = 'course-thumbnails');

-- Signed-in users: only inside their own folder (avatars, assignments, CVs).
CREATE POLICY "sec own folder upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('course-thumbnails','assignment-submissions','job-resumes')
    AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "sec own folder update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('course-thumbnails','assignment-submissions','job-resumes')
    AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "sec own folder read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('assignment-submissions','job-resumes')
    AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "sec private uploads admin read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('assignment-submissions','job-resumes') AND public.has_role(auth.uid(),'admin'));

COMMIT;

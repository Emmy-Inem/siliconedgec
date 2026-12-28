-- Offload the 13 high-egress public marketing, instructor, testimonial, and
-- course images from Supabase Storage (12.8 MB raw JPEGs/PNGs with 1-hour
-- cache) to compressed local WebP assets under /media/ in the web app.
-- Idempotent: only updates rows still pointing at the legacy Storage object key.

UPDATE public.instructors
SET avatar_url = '/media/instructors/inem-emmanuel.webp'
WHERE avatar_url LIKE '%course-thumbnails/instructors/c6f3601f-7b62-4a8a-9b1d-9a0d99b1a897.jpg%';

UPDATE public.instructors
SET avatar_url = '/media/instructors/tayo.webp'
WHERE avatar_url LIKE '%course-thumbnails/instructors/97dd5e99-913e-46ba-a8cc-75bee1483be0.jpg%';

UPDATE public.instructors
SET avatar_url = '/media/instructors/daniel-hoffmann.webp'
WHERE avatar_url LIKE '%course-thumbnails/instructors/7bb192c2-ce27-45da-bd17-7e5ac1a14881.jpg%';

UPDATE public.instructors
SET avatar_url = '/media/instructors/sophie-bennett.webp'
WHERE avatar_url LIKE '%course-thumbnails/instructors/1368dae3-936b-4213-8dac-909a8c2a1639.jpg%';

UPDATE public.instructors
SET avatar_url = '/media/instructors/fauziyah-zakariyah.webp'
WHERE avatar_url LIKE '%fauziyah-zakariyah-stock.jpg%';

UPDATE public.testimonials
SET avatar_url = '/media/testimonials/jekan-maurya.webp'
WHERE avatar_url LIKE '%site-media/testimonials/1777905701455-khhk1c.jpg%';

UPDATE public.testimonials
SET avatar_url = '/media/testimonials/jean-adebayo.webp'
WHERE avatar_url LIKE '%site-media/testimonials/1777905739307-o4rcip.jpg%';

UPDATE public.testimonials
SET avatar_url = '/media/testimonials/moses-kanjejo.webp'
WHERE avatar_url LIKE '%site-media/testimonials/1777905884635-zoihwo.jpg%';

UPDATE public.testimonials
SET avatar_url = '/media/testimonials/rubik-nanda.webp'
WHERE avatar_url LIKE '%site-media/testimonials/1777905772196-a738pp.jpg%';

UPDATE public.testimonials
SET avatar_url = '/media/testimonials/linda-shenoy.webp'
WHERE avatar_url LIKE '%site-media/testimonials/1777905754697-xqhuhr.jpg%';

UPDATE public.courses
SET thumbnail_url = '/media/courses/cloud-engineering-accelerator.webp'
WHERE thumbnail_url LIKE '%course-thumbnails/cloud-engineering-accelerator.png%';

UPDATE public.courses
SET thumbnail_url = '/media/courses/cloud-engineering-microsoft-azure.webp'
WHERE thumbnail_url LIKE '%course-thumbnails/8f0361cf-167c-4e08-8a2c-39b62c0633a9.jpeg%';

UPDATE public.site_content
SET value = '/media/pages/business-hero.webp'
WHERE key = 'page_image_business_hero'
  AND value LIKE '%site-media/pages/1777905132745-frrkll.jpg%';

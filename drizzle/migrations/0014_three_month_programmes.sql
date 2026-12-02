-- Programmes now run for three months (12 weeks). Slugs are unchanged so existing links and ads keep working.
UPDATE public.courses SET duration_weeks = 12 WHERE is_published AND duration_weeks = 4;

UPDATE public.courses SET title = replace(title, 'One-Month', 'Three-Month') WHERE title LIKE '%One-Month%';

UPDATE public.courses
SET description = replace(replace(replace(description, 'in 4 weeks', 'in 3 months'), '4-week', '3-month'), '4 weeks', '3 months')
WHERE description ~* '4[ -]weeks?';

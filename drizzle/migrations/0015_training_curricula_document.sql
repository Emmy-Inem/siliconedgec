-- Courses from the "SiliconEdge Consulting Training Curricula" document (generated from src/data/flagship-programmes.json).
-- * Creates a NEW "Cloud Engineering - Microsoft Azure" course. The closed bootcamp (3b1f29ec-8fd4-4ff0-9357-1987b90e6c91) is not modified,
--   so its students keep their progress and certificates.
-- * Fully replaces the curricula of Cybersecurity, AI as an Accelerator and Data Engineering.
--   Their old modules, lessons and lesson progress are first copied into private backup tables.
-- Runs as one transaction (all or nothing) and is safe to run more than once.
BEGIN;

-- 1. Private backups of everything that will be replaced (not readable through the website API).
CREATE TABLE IF NOT EXISTS public.backup_20261204_modules (LIKE public.modules);
CREATE TABLE IF NOT EXISTS public.backup_20261204_lessons (LIKE public.lessons);
CREATE TABLE IF NOT EXISTS public.backup_20261204_lesson_progress (LIKE public.lesson_progress);
ALTER TABLE public.backup_20261204_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_20261204_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_20261204_lesson_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.backup_20261204_modules, public.backup_20261204_lessons, public.backup_20261204_lesson_progress FROM anon, authenticated;

CREATE TEMP TABLE _keep_modules (id uuid PRIMARY KEY) ON COMMIT DROP;
CREATE TEMP TABLE _keep_lessons (id uuid PRIMARY KEY) ON COMMIT DROP;
INSERT INTO _keep_modules VALUES ('a4aa588d-a827-5cfe-876a-d45110590070'), ('80b0d58d-2662-5c12-a91d-3dd716fb6b20'), ('d56029af-522b-590d-b5b0-655cacc76961'), ('49d3a844-9773-54b7-866b-08e10bf47461'), ('a235e9b7-3cfa-531a-ae7d-56aa797b6ce3'), ('e31d26b3-0e29-5d2a-bb3e-ae79842ac7df'), ('4d1b8ed1-4974-55c0-a762-4e3bd3644000'), ('0ead248e-bf83-5492-b4e5-02f0f13e34ff'), ('f6edf681-b382-5005-855d-82bc3e36ccea'), ('927e5eba-6e6e-5c07-9b22-08ff4243c45f'), ('9dd640bf-babc-5964-8535-c6aaf5a2fce8'), ('59815e2d-47f9-595e-8ca5-7e2d58447f5c'), ('678f6d19-06db-5901-8dd0-3273312567a4'), ('dd7814b6-e92a-5f5a-bf96-cbd84af4b6f3'), ('2eab2fe9-0a36-5956-9217-ddb44f356e75'), ('704fd930-d624-59cb-aa3a-7388b5132b74'), ('ee7e7df4-ff2b-52ef-a585-6da952758f43'), ('bd6fe7d7-15f2-5255-a566-af5cd067cb3a'), ('744cc280-593c-53de-a308-887780803abf'), ('f572b666-9efe-5f3c-9b43-e2bebd62a836'), ('465a80b7-79d0-5696-b48a-6640fe06a9d1'), ('2801cdb3-95f8-5c95-8dc5-32c62c1d22c7'), ('f25a29ad-1c97-5c20-a6d9-f566d14adddc'), ('ecbf46e8-d132-56d1-8a90-78b969101012'), ('162115b6-ed44-50d9-bcb1-661682df8a2a'), ('e7259c82-fe00-5056-aee0-d8856a67f72e'), ('27ea2e36-aefa-5ad0-86d0-245d16e036b5'), ('39730469-6f12-507b-a548-85704ccbe4dc'), ('c9f90f33-39f5-5979-8348-895cbb8fe6a6'), ('32ca408e-20be-51bc-9bc8-e36c1b41d24e'), ('d55e6744-a7e6-5cfb-ab1b-7e54c796b9c5'), ('b7f808fb-af96-5e6f-a6c1-6f25078b9f80'), ('2431393e-5934-5b21-b996-f35643113101'), ('685d6b1a-8d82-5453-a476-cf56dda4286b'), ('9fb7b49c-b580-583f-9505-66fdf10d9d87'), ('e734e2a7-7c9e-5760-94f1-e2d62aed346b'), ('e3a40006-a819-50e1-b743-869d3ebcf95a'), ('c30cba66-eeee-5c35-b1b8-013a7e617394'), ('01d9ba9f-4ebf-5501-9f3e-d4c9a4d4502a'), ('6c93f508-e3ba-5e46-b5b4-6c140397be54'), ('7d2c0b8a-7116-514f-ae03-96ef6132a199'), ('12c9514d-7178-512e-998c-39ab9fcc9236'), ('5a4348cc-d89b-545b-908e-35952fc36f00'), ('b5b4a36b-a3d8-5cfd-bf72-49d14ee18d3d');
INSERT INTO _keep_lessons VALUES ('08f91677-b24c-5ced-b130-ac6ab24197ac'), ('348f0bc0-f98b-5578-9c4c-e4f40ffe3e9e'), ('77e23f5f-fb00-5181-aeda-7423d77a33a4'), ('fb1e0e7a-f032-5810-87d2-3547cf092a10'), ('79bcef7f-d61f-50e6-adcd-2d50c1decc11'), ('0a8beb0d-bed9-5d15-ad57-15e7a150b7df'), ('53f33ef8-ebd2-50d6-b264-924313194894'), ('14c1c132-d1cb-50d1-8869-46cb6c6d3fca'), ('1f63d75f-a753-5e6f-9f21-939277a4504e'), ('3267b6ec-0efb-574c-8f98-624b7fb4ae49'), ('41fb93d6-0749-59cc-9a27-64a2f063ecd5'), ('0dd8a78d-b115-51ab-9c0e-575bfb76c8ea'), ('ac24ab5c-4021-545a-9963-ed6fc4b3489c'), ('48589689-099e-5ea6-9f25-66777d8bde19'), ('f4943727-9d8f-566e-9eaa-5d5b98b0ace0'), ('66851deb-fac4-5087-af4f-74a55ef431bb'), ('68345cfe-dc8f-59bd-bc4c-76b6d12347da'), ('85bdefd4-53da-5332-ae96-e30329007d5c'), ('3e611c19-291f-5671-9e89-d45cb3873cc6'), ('841ef436-097b-5ca8-86be-6070c1fa356a'), ('6047af40-1391-5b8d-ae95-28feaca53188'), ('f96b7e10-576f-54d0-b21e-8fbe45ecb39c'), ('3bc1815a-9193-5558-9069-f4bb14b5aaf8'), ('a1d7269e-dfd3-5b00-9239-db7ffe940622'), ('06a46f15-e2c9-550b-918a-4eda505be7b6'), ('2b19b2c5-67cd-5623-a636-20675375a038'), ('81062edd-4688-55dd-a883-ae701e5a1de6'), ('d8fd45df-a603-50a2-8c62-22d97d7b3c99'), ('a82273bd-a242-5b01-818c-d86b71d75710'), ('92de46fc-d728-5940-8cf5-78d9765b564d'), ('0c3b366e-53b9-521b-be8a-d2b8b08541b3'), ('0a43c169-9187-568c-998c-86a3794850a1'), ('326ed81f-f6c2-5d5d-9b56-6de23f239731'), ('590cc844-cfba-5fe0-b5b9-32c4c331cc34'), ('1155269b-bf0e-5feb-9de0-79a9c2a11f8d'), ('c985ebc1-161b-53e0-af10-ffa86265d52c'), ('3593c91a-e06c-59c2-b41a-2b63d5836100'), ('14238a97-54d3-5ebf-9fd7-248af99fd1ec'), ('4b0ab8be-3e23-59a4-97a5-c443f6e22dfe'), ('3c1b76aa-98ff-5e92-a40b-9e04e96401ee'), ('cb4c125e-dc48-5cc7-a30c-fdca8deb0425'), ('6b9265cf-b7fc-55ec-836c-22002d7dd5b5'), ('6193006f-8c5f-5b73-986b-928217f5b143'), ('f0199b55-a0f3-5116-b5f9-03450d0940d2'), ('c4d72b12-4c05-57e3-bfda-3124e0f7f77d'), ('aa34b57f-1356-5420-98a3-db6d6f715a25'), ('da07dde0-ff32-53ac-a97b-89a9b88d51bb'), ('b749671c-a657-5781-93ab-73bc2b19dea7'), ('6f5088f8-fd87-55fe-a240-c427b89a6e9c'), ('7c6b26cd-c79c-53e4-9731-a8fc6b714b09'), ('83cebc04-86a8-5b6d-8dd8-ee26a78bc846'), ('fc87b8e2-ecb4-5adf-bba7-2b97d3d18589'), ('f82c5402-f32c-50b6-b54c-64989b9abea7'), ('46f94eb8-ee50-55e2-b90a-06d21119c925'), ('a7a6fefc-cfa2-5003-b87c-d08096fc7010'), ('68456477-5615-5c87-89bc-3139b4e1efa4'), ('421bb853-b324-50fc-9539-aa7a6a48bd8b'), ('a8531a92-fe56-5625-bc3c-efda1a8201f6'), ('eb1e9089-d539-5976-abc6-7ae716b55245'), ('06ed7572-0547-59a2-8911-0045a1053126'), ('00bbd2a7-cc83-5756-aa20-b454e98347d6'), ('f0fc481a-5183-513d-9239-b6d885796439'), ('77bbe9a7-9bf4-51bd-a3fe-dd2722b456bb'), ('270610cb-52aa-5c8d-89a2-491a387e33eb'), ('011d9215-35c2-50d8-b51b-d3d2bd4a86bd'), ('7f843a45-230f-5d6b-bc15-cd86e8b42c80'), ('423cc3d2-ed78-521f-8fe6-3be9d49296e6'), ('3fa1de8c-60e2-587a-b37d-aea5384e235f'), ('1f3ca456-59ca-58c1-ba0e-7f829c90489e'), ('d4be8f9d-5603-52af-be76-4a4985b258c9'), ('f5f773c5-69ed-5621-b430-6f3775d97cc8'), ('3b77f945-8c10-5df1-b408-fe17944688a8'), ('9495872e-797b-5832-a345-c302417f3086'), ('e5c57859-e9c2-5949-aac8-614659c3ae0a'), ('7d32264f-875d-570c-8a3b-2314f7b0b295'), ('55b69f84-b723-52b0-8ca0-5f7135d234d4'), ('4c0498e3-af89-5a81-94cc-51aeff5b6e04'), ('a83320e0-8a88-51f1-9a9b-fd9fe6fcbf90'), ('5fd89785-21b7-5c16-9859-079842fcbce4'), ('590747af-769c-5f39-b921-96dd578ca19d'), ('7269d779-1396-562d-8a63-ce2b88dffdd6'), ('43913ed0-bf0d-57f2-a01c-dd86bbe1cd09'), ('d6e13ab1-a778-58fb-aa4b-ce427871b6a7'), ('1b2834fc-46e2-5dd8-be7f-f7b74971028a'), ('b3e82755-ea1a-5c2b-9a19-57640b50c31c'), ('da1a383c-c7f2-5f7b-a6f3-5381506dbd6e'), ('7347dd12-db00-5baa-8388-b6687f6a513b'), ('70d9b13a-6270-5907-b8ae-f84badc0e260'), ('9a1c1eea-55c9-5403-8378-6c7758a3c9af'), ('cc52f2cf-c31b-5dca-999c-7cd8bf28dbc9'), ('d5ff7598-29fe-59fe-bb46-5ea364138d5c'), ('cd0cd731-952c-5c5f-a7fa-0e59f131f9ca'), ('e2699542-b862-5d61-abfb-f21b0af6bcfc'), ('6887b420-1bb7-5689-9d5d-826a03af52c4'), ('c10353cc-0d77-5e96-ae71-ec63447c95a0'), ('da0b9ecf-f0ae-53f6-ad87-f8011603c9a4'), ('1c7ecbcd-bdec-5b17-8a5d-581c3d9b7e06'), ('9bbc9716-43a7-5c7d-8099-2b453a7eb772'), ('223c769f-28d7-512f-bdea-79da5ca0e739'), ('f2add569-6624-52b5-a195-2459165651ee'), ('8b3328c6-9327-5d9e-a06b-08c747e913ef'), ('57d302ef-d624-51ea-90fe-e212d88b87ac'), ('063c6e84-c0af-51ac-b79a-53bbf48b0eb3'), ('1ba91b0e-e6e1-5ea3-9fe0-e2ffe1be0f83'), ('e97038a6-710f-5927-a80d-0eb535d2be9d'), ('69af0120-dade-51a6-9893-cbd773ef0e83'), ('9597242a-5600-51f1-a7f5-7101d7d734d1'), ('e4c25d76-2b34-50db-ac23-088d5d36c408'), ('ea92cb63-8633-5321-b38b-297e1d005285'), ('8d2c5982-721e-5bba-9d16-872a3c0c401a'), ('264d53ee-4893-5d1d-9617-d7a8f33110fa'), ('7bb55db6-2dd6-54a5-907a-4b7649c6fd2f'), ('65f273bf-d6e0-50cd-8ddd-3c584ebeaf9f'), ('26c23759-241b-50bc-98b8-656e976c8835'), ('5b25de85-64a2-519e-8b2d-88aa02784882'), ('7cbcbc20-a959-5e67-83eb-d6bd3526d50b'), ('f9d280e6-b263-5eec-85fb-6e14e9cc98e2'), ('ca2e7614-2cd5-510e-9a83-bc5e04985005'), ('e784eedf-0f45-5068-860f-58e72524ec8c'), ('0686015c-d2ff-5372-9bda-79ac0926f888'), ('1497c540-825b-52b9-a1cd-17cd3cef3747'), ('98cf14b2-50e7-590f-ad7e-c1b772ef1c8c'), ('29594bc4-24a2-557f-bf7a-d8aacf66a1f7'), ('ae5176af-46b5-51d7-bb04-647f3980584e'), ('9f709150-bae0-5b34-9198-a287657dfd01'), ('fa679cbd-ac10-519e-bd31-42bafa928097'), ('3b4ca366-8492-5cdf-9ce8-50caef007e86'), ('a39ad4de-148f-5f25-af49-8baf615aad01'), ('f80b395b-9033-5a04-b1c0-706a568a10c4'), ('d433bf9e-a534-5ed1-b58e-117f805b8fe2'), ('5cb4f4af-3e74-5441-9ba5-733ba2380abc'), ('203278fa-7f4c-5039-9bba-c4bbeaf5a9d0'), ('0a6db666-e7c8-57e4-ada6-cb64e9076688'), ('cc3d019b-4afa-59ac-b08c-49e37e299e18'), ('9afff481-0542-5ade-9eab-9a42e3ea763f'), ('cfaf3556-65a3-5012-9364-caba38fc4a31');

INSERT INTO public.backup_20261204_modules SELECT m.* FROM public.modules m
  WHERE m.course_id IN ('130b215d-8f37-41d4-8dc2-837a92e1b58c', 'a11b0001-1111-4000-8000-000000000001', '20360c5a-2279-4a64-a373-3514f81cb600') AND m.id NOT IN (SELECT id FROM _keep_modules)
  AND NOT EXISTS (SELECT 1 FROM public.backup_20261204_modules b WHERE b.id = m.id);
INSERT INTO public.backup_20261204_lessons SELECT l.* FROM public.lessons l JOIN public.modules m ON m.id = l.module_id
  WHERE m.course_id IN ('130b215d-8f37-41d4-8dc2-837a92e1b58c', 'a11b0001-1111-4000-8000-000000000001', '20360c5a-2279-4a64-a373-3514f81cb600') AND l.id NOT IN (SELECT id FROM _keep_lessons)
  AND NOT EXISTS (SELECT 1 FROM public.backup_20261204_lessons b WHERE b.id = l.id);
INSERT INTO public.backup_20261204_lesson_progress SELECT lp.* FROM public.lesson_progress lp
  JOIN public.lessons l ON l.id = lp.lesson_id JOIN public.modules m ON m.id = l.module_id
  WHERE m.course_id IN ('130b215d-8f37-41d4-8dc2-837a92e1b58c', 'a11b0001-1111-4000-8000-000000000001', '20360c5a-2279-4a64-a373-3514f81cb600') AND l.id NOT IN (SELECT id FROM _keep_lessons)
  AND NOT EXISTS (SELECT 1 FROM public.backup_20261204_lesson_progress b WHERE b.id = lp.id);

-- 2. Remove the old curricula of the three replaced courses (lesson progress, comments and quizzes on them cascade).
DELETE FROM public.lessons WHERE id NOT IN (SELECT id FROM _keep_lessons)
  AND module_id IN (SELECT id FROM public.modules WHERE course_id IN ('130b215d-8f37-41d4-8dc2-837a92e1b58c', 'a11b0001-1111-4000-8000-000000000001', '20360c5a-2279-4a64-a373-3514f81cb600'));
DELETE FROM public.modules WHERE course_id IN ('130b215d-8f37-41d4-8dc2-837a92e1b58c', 'a11b0001-1111-4000-8000-000000000001', '20360c5a-2279-4a64-a373-3514f81cb600') AND id NOT IN (SELECT id FROM _keep_modules);

-- 3. New Cloud Engineering course: commercial settings copied from the closed bootcamp; no instructor assigned yet.
INSERT INTO public.courses (id, slug, title, description, category, category_id, price, discount_price, currency, difficulty,
  duration_weeks, duration_hours, thumbnail_url, learning_outcomes, whats_included, is_published, status, course_type, product_type, enable_reviews)
SELECT '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'cloud-engineering-microsoft-azure', 'Cloud Engineering - Microsoft Azure', 'Deploy, secure, monitor and troubleshoot Azure infrastructure at junior administrator level. A 12-week, 120-hour programme for beginners and IT support professionals with basic computer literacy, aligned to AZ-900 and AZ-104 study. Each week combines 3 hours of instruction with 7 hours of guided practice, independent work and assessment, finishing with a capstone that designs and deploys a secure Azure environment for a simulated fintech.', category, category_id, price, discount_price, currency, difficulty,
  12, 120, thumbnail_url, ARRAY['Deploy, secure, monitor and troubleshoot Azure infrastructure at junior administrator level', 'Manage identity, access, governance and cost controls in Azure', 'Build compute, storage and network infrastructure, then automate it with infrastructure as code', 'Monitor workloads, investigate faults, and back up and restore services', 'Design and deploy a secure Azure environment for a simulated fintech as your capstone', 'Study alignment with AZ-900 and AZ-104 (a study pathway, not a guarantee of certification)']::text[], ARRAY['12 weeks | 120 hours: 3 hours of instruction and 7 hours of guided practice each week', 'A short knowledge check and a practical submission in every module', 'Hands-on labs with the tools and templates used at work', 'Final capstone project demonstrated independently', 'Certificate of completion after meeting course assessment requirements']::text[], true, 'published', course_type, product_type, enable_reviews
FROM public.courses WHERE id = '3b1f29ec-8fd4-4ff0-9357-1987b90e6c91'
ON CONFLICT (id) DO NOTHING;

-- 4. Names, descriptions, durations, outcomes and inclusions for the four document programmes.
UPDATE public.courses SET title = 'Cloud Engineering - Microsoft Azure', description = 'Deploy, secure, monitor and troubleshoot Azure infrastructure at junior administrator level. A 12-week, 120-hour programme for beginners and IT support professionals with basic computer literacy, aligned to AZ-900 and AZ-104 study. Each week combines 3 hours of instruction with 7 hours of guided practice, independent work and assessment, finishing with a capstone that designs and deploys a secure Azure environment for a simulated fintech.', duration_weeks = 12, duration_hours = 120,
  learning_outcomes = ARRAY['Deploy, secure, monitor and troubleshoot Azure infrastructure at junior administrator level', 'Manage identity, access, governance and cost controls in Azure', 'Build compute, storage and network infrastructure, then automate it with infrastructure as code', 'Monitor workloads, investigate faults, and back up and restore services', 'Design and deploy a secure Azure environment for a simulated fintech as your capstone', 'Study alignment with AZ-900 and AZ-104 (a study pathway, not a guarantee of certification)']::text[], whats_included = ARRAY['12 weeks | 120 hours: 3 hours of instruction and 7 hours of guided practice each week', 'A short knowledge check and a practical submission in every module', 'Hands-on labs with the tools and templates used at work', 'Final capstone project demonstrated independently', 'Certificate of completion after meeting course assessment requirements']::text[] WHERE id = '1c6b8aa4-a2b0-4990-8241-1f317217ea1f';
UPDATE public.courses SET title = 'Cybersecurity', description = 'Investigate alerts, analyze logs, identify vulnerabilities and respond to common security incidents. A 12-week, 120-hour programme for beginners and IT professionals with basic computer literacy, with optional Security+ and SC-200 study pathways. Each week combines 3 hours of instruction with 7 hours of guided practice, independent work and assessment, finishing with a capstone investigation of a simulated phishing and endpoint compromise in an isolated lab.', duration_weeks = 12, duration_hours = 120,
  learning_outcomes = ARRAY['Investigate alerts, analyze logs, identify vulnerabilities and respond to common security incidents', 'Secure networks, operating systems and identities using least privilege', 'Scan authorized lab assets, prioritize vulnerabilities and verify fixes', 'Triage alerts, query logs in a SIEM and build detection rules', 'Investigate a simulated phishing and endpoint compromise as your capstone', 'Optional Security+ and SC-200 study pathways (not a guarantee of certification)']::text[], whats_included = ARRAY['12 weeks | 120 hours: 3 hours of instruction and 7 hours of guided practice each week', 'A short knowledge check and a practical submission in every module', 'Hands-on labs with the tools and templates used at work', 'Final capstone project demonstrated independently', 'Certificate of completion after meeting course assessment requirements']::text[] WHERE id = '130b215d-8f37-41d4-8dc2-837a92e1b58c';
UPDATE public.courses SET title = 'AI as an Accelerator', description = 'Use AI to improve research, writing, analysis, presentations and routine workflows while protecting sensitive information. An 8-week, 80-hour programme for professionals and beginners across industries; no coding experience required. Each week combines 3 hours of instruction with 7 hours of guided practice, independent work and assessment, finishing with a capstone that builds a practical AI-assisted workflow for a chosen profession. A professional productivity and AI literacy programme, not an AI engineering or MLOps qualification.', duration_weeks = 8, duration_hours = 80,
  learning_outcomes = ARRAY['Use AI to improve research, writing, analysis, presentations and routine workflows', 'Write, test and refine prompts, and verify AI-generated answers', 'Produce reports, presentations and spreadsheet analysis with AI assistance', 'Design simple AI-assisted workflows with human review', 'Protect privacy and confidential data, and manage bias, copyright and accuracy risks', 'Build and demonstrate a safe AI workflow for your profession as your capstone']::text[], whats_included = ARRAY['8 weeks | 80 hours: 3 hours of instruction and 7 hours of guided practice each week', 'A short knowledge check and a practical submission in every module', 'Hands-on labs with the tools and templates used at work', 'Final capstone project demonstrated independently', 'Certificate of completion after meeting course assessment requirements']::text[] WHERE id = 'a11b0001-1111-4000-8000-000000000001';
UPDATE public.courses SET title = 'Data Engineering', description = 'Build, automate, monitor and document reliable data pipelines using Python, SQL and cloud services. A 12-week, 120-hour programme for beginners with basic computer literacy; introductory programming is helpful. Each week combines 3 hours of instruction with 7 hours of guided practice, independent work and assessment, finishing with a capstone pipeline built on synthetic transaction data. Optional Microsoft Fabric DP-700 study pathway after further preparation.', duration_weeks = 12, duration_hours = 120,
  learning_outcomes = ARRAY['Build, automate, monitor and document reliable data pipelines using Python, SQL and cloud services', 'Write Python and SQL to ingest, validate, model and query data', 'Build repeatable ETL and ELT pipelines with validation and error handling', 'Process data with PySpark and deploy cloud ingestion workflows on Azure', 'Schedule, monitor and test pipelines with orchestration and data quality checks', 'Build an end-to-end pipeline on synthetic transaction data as your capstone']::text[], whats_included = ARRAY['12 weeks | 120 hours: 3 hours of instruction and 7 hours of guided practice each week', 'A short knowledge check and a practical submission in every module', 'Hands-on labs with the tools and templates used at work', 'Final capstone project demonstrated independently', 'Certificate of completion after meeting course assessment requirements']::text[] WHERE id = '20360c5a-2279-4a64-a373-3514f81cb600';

-- 5. Weekly modules and lessons (upserted by fixed id).
-- Cloud Engineering - Microsoft Azure
INSERT INTO public.modules (id, course_id, title, order_index, roadmap_month) VALUES
  ('a4aa588d-a827-5cfe-876a-d45110590070', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 1 - Week 1: Cloud foundations', 0, 1),
  ('80b0d58d-2662-5c12-a91d-3dd716fb6b20', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 1 - Week 2: Identity and access', 1, 1),
  ('d56029af-522b-590d-b5b0-655cacc76961', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 1 - Week 3: Governance and cost', 2, 1),
  ('49d3a844-9773-54b7-866b-08e10bf47461', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 1 - Week 4: Operating systems and CLI', 3, 1),
  ('a235e9b7-3cfa-531a-ae7d-56aa797b6ce3', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 2 - Week 5: Compute and hosting', 4, 2),
  ('e31d26b3-0e29-5d2a-bb3e-ae79842ac7df', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 2 - Week 6: Storage and data', 5, 2),
  ('4d1b8ed1-4974-55c0-a762-4e3bd3644000', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 2 - Week 7: Networking fundamentals', 6, 2),
  ('0ead248e-bf83-5492-b4e5-02f0f13e34ff', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 2 - Week 8: Connectivity and security', 7, 2),
  ('f6edf681-b382-5005-855d-82bc3e36ccea', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 3 - Week 9: Monitoring and troubleshooting', 8, 3),
  ('927e5eba-6e6e-5c07-9b22-08ff4243c45f', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 3 - Week 10: Infrastructure as code', 9, 3),
  ('9dd640bf-babc-5964-8535-c6aaf5a2fce8', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 3 - Week 11: Security and recovery', 10, 3),
  ('59815e2d-47f9-595e-8ca5-7e2d58447f5c', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f', 'Month 3 - Week 12: Capstone and career', 11, 3)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, order_index = EXCLUDED.order_index, roadmap_month = EXCLUDED.roadmap_month;
INSERT INTO public.lessons (id, module_id, title, duration, content_type, order_index) VALUES
  ('08f91677-b24c-5ced-b130-ac6ab24197ac', 'a4aa588d-a827-5cfe-876a-d45110590070', 'Cloud models, shared responsibility, Azure regions, tenants, subscriptions, resource groups', '3 hours', 'text', 0),
  ('348f0bc0-f98b-5578-9c4c-e4f40ffe3e9e', 'a4aa588d-a827-5cfe-876a-d45110590070', 'Lab: Explore portal and Cloud Shell; create, tag and remove a resource', '7 hours practice', 'text', 1),
  ('77e23f5f-fb00-5181-aeda-7423d77a33a4', 'a4aa588d-a827-5cfe-876a-d45110590070', 'Tools and templates: Azure portal; resource inventory', 'Reference', 'text', 2),
  ('fb1e0e7a-f032-5810-87d2-3547cf092a10', '80b0d58d-2662-5c12-a91d-3dd716fb6b20', 'Entra ID users/groups, roles vs RBAC, MFA, SSO, service principals, managed identities', '3 hours', 'text', 0),
  ('79bcef7f-d61f-50e6-adcd-2d50c1decc11', '80b0d58d-2662-5c12-a91d-3dd716fb6b20', 'Lab: Create users/groups; assign scoped RBAC; test managed identity and MFA in a lab tenant', '7 hours practice', 'text', 1),
  ('0a8beb0d-bed9-5d15-ad57-15e7a150b7df', '80b0d58d-2662-5c12-a91d-3dd716fb6b20', 'Tools and templates: Entra ID; access matrix', 'Reference', 'text', 2),
  ('53f33ef8-ebd2-50d6-b264-924313194894', 'd56029af-522b-590d-b5b0-655cacc76961', 'Management groups, naming, tags, Azure Policy, locks, budgets, Advisor', '3 hours', 'text', 0),
  ('14c1c132-d1cb-50d1-8869-46cb6c6d3fca', 'd56029af-522b-590d-b5b0-655cacc76961', 'Lab: Apply policy and tags; set budget alerts and test resource locks', '7 hours practice', 'text', 1),
  ('1f63d75f-a753-5e6f-9f21-939277a4504e', 'd56029af-522b-590d-b5b0-655cacc76961', 'Tools and templates: Azure Policy; cost tracker', 'Reference', 'text', 2),
  ('3267b6ec-0efb-574c-8f98-624b7fb4ae49', '49d3a844-9773-54b7-866b-08e10bf47461', 'Linux and Windows basics, permissions, services, SSH/RDP, Bash, PowerShell, Azure CLI', '3 hours', 'text', 0),
  ('41fb93d6-0749-59cc-9a27-64a2f063ecd5', '49d3a844-9773-54b7-866b-08e10bf47461', 'Lab: Administer lab VMs; inspect logs and automate resource creation', '7 hours practice', 'text', 1),
  ('0dd8a78d-b115-51ab-9c0e-575bfb76c8ea', '49d3a844-9773-54b7-866b-08e10bf47461', 'Tools and templates: CLI; server checklist', 'Reference', 'text', 2),
  ('ac24ab5c-4021-545a-9963-ed6fc4b3489c', 'a235e9b7-3cfa-531a-ae7d-56aa797b6ce3', 'VM sizing, disks, images, availability zones, scale sets, App Service, containers', '3 hours', 'text', 0),
  ('48589689-099e-5ea6-9f25-66777d8bde19', 'a235e9b7-3cfa-531a-ae7d-56aa797b6ce3', 'Lab: Deploy VMs and a web app; test scaling and availability', '7 hours practice', 'text', 1),
  ('f4943727-9d8f-566e-9eaa-5d5b98b0ace0', 'a235e9b7-3cfa-531a-ae7d-56aa797b6ce3', 'Tools and templates: Azure VM/App Service; build sheet', 'Reference', 'text', 2),
  ('66851deb-fac4-5087-af4f-74a55ef431bb', 'e31d26b3-0e29-5d2a-bb3e-ae79842ac7df', 'Blob, Files, disks, queues, tiers, redundancy, SAS, encryption, lifecycle', '3 hours', 'text', 0),
  ('68345cfe-dc8f-59bd-bc4c-76b6d12347da', 'e31d26b3-0e29-5d2a-bb3e-ae79842ac7df', 'Lab: Configure storage access, lifecycle and file transfer; validate permissions', '7 hours practice', 'text', 1),
  ('85bdefd4-53da-5332-ae96-e30329007d5c', 'e31d26b3-0e29-5d2a-bb3e-ae79842ac7df', 'Tools and templates: Azure Storage/AzCopy; access checklist', 'Reference', 'text', 2),
  ('3e611c19-291f-5671-9e89-d45cb3873cc6', '4d1b8ed1-4974-55c0-a762-4e3bd3644000', 'CIDR, VNets, subnets, NICs, NSGs, DNS, routing and connectivity', '3 hours', 'text', 0),
  ('841ef436-097b-5ca8-86be-6070c1fa356a', '4d1b8ed1-4974-55c0-a762-4e3bd3644000', 'Lab: Design subnets; deploy network and test allowed/blocked traffic', '7 hours practice', 'text', 1),
  ('6047af40-1391-5b8d-ae95-28feaca53188', '4d1b8ed1-4974-55c0-a762-4e3bd3644000', 'Tools and templates: Azure VNet; IP plan', 'Reference', 'text', 2),
  ('f96b7e10-576f-54d0-b21e-8fbe45ecb39c', '0ead248e-bf83-5492-b4e5-02f0f13e34ff', 'Peering, load balancing, App Gateway/WAF, VPN, Bastion, firewall, private endpoints', '3 hours', 'text', 0),
  ('3bc1815a-9193-5558-9069-f4bb14b5aaf8', '0ead248e-bf83-5492-b4e5-02f0f13e34ff', 'Lab: Peer networks; configure load balancing and private storage access', '7 hours practice', 'text', 1),
  ('a1d7269e-dfd3-5b00-9239-db7ffe940622', '0ead248e-bf83-5492-b4e5-02f0f13e34ff', 'Tools and templates: Azure networking; topology diagram', 'Reference', 'text', 2),
  ('06a46f15-e2c9-550b-918a-4eda505be7b6', 'f6edf681-b382-5005-855d-82bc3e36ccea', 'Metrics, logs, diagnostics, KQL, alerts, action groups, incident handling', '3 hours', 'text', 0),
  ('2b19b2c5-67cd-5623-a636-20675375a038', 'f6edf681-b382-5005-855d-82bc3e36ccea', 'Lab: Enable diagnostics; query logs; trigger an alert and investigate a fault', '7 hours practice', 'text', 1),
  ('81062edd-4688-55dd-a883-ae701e5a1de6', 'f6edf681-b382-5005-855d-82bc3e36ccea', 'Tools and templates: Azure Monitor; incident report', 'Reference', 'text', 2),
  ('d8fd45df-a603-50a2-8c62-22d97d7b3c99', '927e5eba-6e6e-5c07-9b22-08ff4243c45f', 'Git, Bicep, Terraform, variables, modules, state and CI/CD basics', '3 hours', 'text', 0),
  ('a82273bd-a242-5b01-818c-d86b71d75710', '927e5eba-6e6e-5c07-9b22-08ff4243c45f', 'Lab: Deploy a repeatable environment using Terraform or Bicep; review changes', '7 hours practice', 'text', 1),
  ('92de46fc-d728-5940-8cf5-78d9765b564d', '927e5eba-6e6e-5c07-9b22-08ff4243c45f', 'Tools and templates: Git/Terraform/Bicep; deployment README', 'Reference', 'text', 2),
  ('0c3b366e-53b9-521b-be8a-d2b8b08541b3', '9dd640bf-babc-5964-8535-c6aaf5a2fce8', 'Defender for Cloud, Key Vault, hardening, backup, Site Recovery, RPO/RTO', '3 hours', 'text', 0),
  ('0a43c169-9187-568c-998c-86a3794850a1', '9dd640bf-babc-5964-8535-c6aaf5a2fce8', 'Lab: Review security recommendations; store a secret; back up and restore a VM', '7 hours practice', 'text', 1),
  ('326ed81f-f6c2-5d5d-9b56-6de23f239731', '9dd640bf-babc-5964-8535-c6aaf5a2fce8', 'Tools and templates: Key Vault/Azure Backup; recovery plan', 'Reference', 'text', 2),
  ('590cc844-cfba-5fe0-b5b9-32c4c331cc34', '59815e2d-47f9-595e-8ca5-7e2d58447f5c', 'Architecture review, validation, documentation, certification and interview preparation', '3 hours', 'text', 0),
  ('1155269b-bf0e-5feb-9de0-79a9c2a11f8d', '59815e2d-47f9-595e-8ca5-7e2d58447f5c', 'Lab: Complete and defend the capstone; perform a troubleshooting exercise', '7 hours practice', 'text', 1),
  ('c985ebc1-161b-53e0-af10-ffa86265d52c', '59815e2d-47f9-595e-8ca5-7e2d58447f5c', 'Tools and templates: Azure; handover and validation checklist', 'Reference', 'text', 2),
  ('3593c91a-e06c-59c2-b41a-2b63d5836100', '59815e2d-47f9-595e-8ca5-7e2d58447f5c', 'Final capstone project: Design and deploy a secure Azure environment for a simulated fintech: network, compute, storage, RBAC, Key Vault, monitoring, backup, budget and infrastructure as code. Submit architecture, deployment evidence, runbook and cost estimate.', 'Assessment', 'text', 3)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, duration = EXCLUDED.duration, order_index = EXCLUDED.order_index;
-- Cybersecurity
INSERT INTO public.modules (id, course_id, title, order_index, roadmap_month) VALUES
  ('678f6d19-06db-5901-8dd0-3273312567a4', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 1 - Week 1: Security foundations', 0, 1),
  ('dd7814b6-e92a-5f5a-bf96-cbd84af4b6f3', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 1 - Week 2: Networking and security', 1, 1),
  ('2eab2fe9-0a36-5956-9217-ddb44f356e75', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 1 - Week 3: Operating system security', 2, 1),
  ('704fd930-d624-59cb-aa3a-7388b5132b74', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 1 - Week 4: Identity and access', 3, 1),
  ('ee7e7df4-ff2b-52ef-a585-6da952758f43', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 2 - Week 5: Threats and attack techniques', 4, 2),
  ('bd6fe7d7-15f2-5255-a566-af5cd067cb3a', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 2 - Week 6: Vulnerability management', 5, 2),
  ('744cc280-593c-53de-a308-887780803abf', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 2 - Week 7: SOC fundamentals', 6, 2),
  ('f572b666-9efe-5f3c-9b43-e2bebd62a836', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 2 - Week 8: SIEM and log analysis', 7, 2),
  ('465a80b7-79d0-5696-b48a-6640fe06a9d1', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 3 - Week 9: Incident response', 8, 3),
  ('2801cdb3-95f8-5c95-8dc5-32c62c1d22c7', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 3 - Week 10: Threat intelligence and hunting', 9, 3),
  ('f25a29ad-1c97-5c20-a6d9-f566d14adddc', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 3 - Week 11: Cloud security and GRC', 10, 3),
  ('ecbf46e8-d132-56d1-8a90-78b969101012', '130b215d-8f37-41d4-8dc2-837a92e1b58c', 'Month 3 - Week 12: Capstone and career', 11, 3)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, order_index = EXCLUDED.order_index, roadmap_month = EXCLUDED.roadmap_month;
INSERT INTO public.lessons (id, module_id, title, duration, content_type, order_index) VALUES
  ('14238a97-54d3-5ebf-9fd7-248af99fd1ec', '678f6d19-06db-5901-8dd0-3273312567a4', 'CIA triad, risk, threats, controls, ethics and security roles', '3 hours', 'text', 0),
  ('4b0ab8be-3e23-59a4-97a5-c443f6e22dfe', '678f6d19-06db-5901-8dd0-3273312567a4', 'Lab: Classify assets and risks; map controls to a scenario', '7 hours practice', 'text', 1),
  ('3c1b76aa-98ff-5e92-a40b-9e04e96401ee', '678f6d19-06db-5901-8dd0-3273312567a4', 'Tools and templates: Risk register; control checklist', 'Reference', 'text', 2),
  ('cb4c125e-dc48-5cc7-a30c-fdca8deb0425', 'dd7814b6-e92a-5f5a-bf96-cbd84af4b6f3', 'TCP/IP, DNS, HTTP/TLS, ports, firewalls, segmentation', '3 hours', 'text', 0),
  ('6b9265cf-b7fc-55ec-836c-22002d7dd5b5', 'dd7814b6-e92a-5f5a-bf96-cbd84af4b6f3', 'Lab: Capture and interpret lab network traffic; test firewall rules', '7 hours practice', 'text', 1),
  ('6193006f-8c5f-5b73-986b-928217f5b143', 'dd7814b6-e92a-5f5a-bf96-cbd84af4b6f3', 'Tools and templates: Wireshark; network diagram', 'Reference', 'text', 2),
  ('f0199b55-a0f3-5116-b5f9-03450d0940d2', '2eab2fe9-0a36-5956-9217-ddb44f356e75', 'Linux/Windows permissions, processes, services, logs, hardening', '3 hours', 'text', 0),
  ('c4d72b12-4c05-57e3-bfda-3124e0f7f77d', '2eab2fe9-0a36-5956-9217-ddb44f356e75', 'Lab: Harden lab hosts and inspect authentication events', '7 hours practice', 'text', 1),
  ('aa34b57f-1356-5420-98a3-db6d6f715a25', '2eab2fe9-0a36-5956-9217-ddb44f356e75', 'Tools and templates: Linux/Windows; hardening checklist', 'Reference', 'text', 2),
  ('da07dde0-ff32-53ac-a97b-89a9b88d51bb', '704fd930-d624-59cb-aa3a-7388b5132b74', 'Authentication, MFA, RBAC, least privilege, account lifecycle', '3 hours', 'text', 0),
  ('b749671c-a657-5781-93ab-73bc2b19dea7', '704fd930-d624-59cb-aa3a-7388b5132b74', 'Lab: Configure lab access roles and review excessive privileges', '7 hours practice', 'text', 1),
  ('6f5088f8-fd87-55fe-a240-c427b89a6e9c', '704fd930-d624-59cb-aa3a-7388b5132b74', 'Tools and templates: Entra ID or lab directory; access matrix', 'Reference', 'text', 2),
  ('7c6b26cd-c79c-53e4-9731-a8fc6b714b09', 'ee7e7df4-ff2b-52ef-a585-6da952758f43', 'Phishing, malware, credential abuse, web risks, MITRE ATT&CK', '3 hours', 'text', 0),
  ('83cebc04-86a8-5b6d-8dd8-ee26a78bc846', 'ee7e7df4-ff2b-52ef-a585-6da952758f43', 'Lab: Analyze safe phishing samples and map simulated activity to ATT&CK', '7 hours practice', 'text', 1),
  ('fc87b8e2-ecb4-5adf-bba7-2b97d3d18589', 'ee7e7df4-ff2b-52ef-a585-6da952758f43', 'Tools and templates: MITRE ATT&CK; threat worksheet', 'Reference', 'text', 2),
  ('f82c5402-f32c-50b6-b54c-64989b9abea7', 'bd6fe7d7-15f2-5255-a566-af5cd067cb3a', 'Asset discovery, CVEs, CVSS, prioritization, remediation and retesting', '3 hours', 'text', 0),
  ('46f94eb8-ee50-55e2-b90a-06d21119c925', 'bd6fe7d7-15f2-5255-a566-af5cd067cb3a', 'Lab: Scan authorized lab assets; prioritize and verify fixes', '7 hours practice', 'text', 1),
  ('a7a6fefc-cfa2-5003-b87c-d08096fc7010', 'bd6fe7d7-15f2-5255-a566-af5cd067cb3a', 'Tools and templates: Greenbone or Nessus Essentials; remediation tracker', 'Reference', 'text', 2),
  ('68456477-5615-5c87-89bc-3139b4e1efa4', '744cc280-593c-53de-a308-887780803abf', 'SOC roles, alert triage, severity, escalation, ticketing and playbooks', '3 hours', 'text', 0),
  ('421bb853-b324-50fc-9539-aa7a6a48bd8b', '744cc280-593c-53de-a308-887780803abf', 'Lab: Triage simulated alerts and document escalation decisions', '7 hours practice', 'text', 1),
  ('a8531a92-fe56-5625-bc3c-efda1a8201f6', '744cc280-593c-53de-a308-887780803abf', 'Tools and templates: SOC ticket template; triage checklist', 'Reference', 'text', 2),
  ('eb1e9089-d539-5976-abc6-7ae716b55245', 'f572b666-9efe-5f3c-9b43-e2bebd62a836', 'Log sources, normalization, correlation, queries and detection rules', '3 hours', 'text', 0),
  ('06ed7572-0547-59a2-8911-0045a1053126', 'f572b666-9efe-5f3c-9b43-e2bebd62a836', 'Lab: Ingest sample logs; query events and build a detection rule', '7 hours practice', 'text', 1),
  ('00bbd2a7-cc83-5756-aa20-b454e98347d6', 'f572b666-9efe-5f3c-9b43-e2bebd62a836', 'Tools and templates: Wazuh or Microsoft Sentinel; query workbook', 'Reference', 'text', 2),
  ('f0fc481a-5183-513d-9239-b6d885796439', '465a80b7-79d0-5696-b48a-6640fe06a9d1', 'Preparation, identification, containment, eradication, recovery, evidence handling', '3 hours', 'text', 0),
  ('77bbe9a7-9bf4-51bd-a3fe-dd2722b456bb', '465a80b7-79d0-5696-b48a-6640fe06a9d1', 'Lab: Investigate a simulated incident and prepare containment steps', '7 hours practice', 'text', 1),
  ('270610cb-52aa-5c8d-89a2-491a387e33eb', '465a80b7-79d0-5696-b48a-6640fe06a9d1', 'Tools and templates: Incident playbook; evidence log', 'Reference', 'text', 2),
  ('011d9215-35c2-50d8-b51b-d3d2bd4a86bd', '2801cdb3-95f8-5c95-8dc5-32c62c1d22c7', 'Indicators, intelligence sources, hypotheses, false positives', '3 hours', 'text', 0),
  ('7f843a45-230f-5d6b-bc15-cd86e8b42c80', '2801cdb3-95f8-5c95-8dc5-32c62c1d22c7', 'Lab: Enrich sample indicators and hunt suspicious events in lab logs', '7 hours practice', 'text', 1),
  ('423cc3d2-ed78-521f-8fe6-3be9d49296e6', '2801cdb3-95f8-5c95-8dc5-32c62c1d22c7', 'Tools and templates: VirusTotal public samples; hunt worksheet', 'Reference', 'text', 2),
  ('3fa1de8c-60e2-587a-b37d-aea5384e235f', 'f25a29ad-1c97-5c20-a6d9-f566d14adddc', 'Shared responsibility, cloud misconfiguration, security policies, risk and compliance', '3 hours', 'text', 0),
  ('1f3ca456-59ca-58c1-ba0e-7f829c90489e', 'f25a29ad-1c97-5c20-a6d9-f566d14adddc', 'Lab: Review a sandbox cloud configuration and document control gaps', '7 hours practice', 'text', 1),
  ('d4be8f9d-5603-52af-be76-4a4985b258c9', 'f25a29ad-1c97-5c20-a6d9-f566d14adddc', 'Tools and templates: Azure/Defender; risk and findings register', 'Reference', 'text', 2),
  ('f5f773c5-69ed-5621-b430-6f3775d97cc8', 'ecbf46e8-d132-56d1-8a90-78b969101012', 'Investigation, reporting, communication and interview preparation', '3 hours', 'text', 0),
  ('3b77f945-8c10-5df1-b408-fe17944688a8', 'ecbf46e8-d132-56d1-8a90-78b969101012', 'Lab: Complete a SOC investigation and present findings', '7 hours practice', 'text', 1),
  ('9495872e-797b-5832-a345-c302417f3086', 'ecbf46e8-d132-56d1-8a90-78b969101012', 'Tools and templates: SIEM; incident report and portfolio checklist', 'Reference', 'text', 2),
  ('e5c57859-e9c2-5949-aac8-614659c3ae0a', 'ecbf46e8-d132-56d1-8a90-78b969101012', 'Final capstone project: Investigate a simulated phishing and endpoint compromise in an isolated lab. Submit timeline, evidence, severity assessment, containment recommendations and incident report.', 'Assessment', 'text', 3)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, duration = EXCLUDED.duration, order_index = EXCLUDED.order_index;
-- AI as an Accelerator
INSERT INTO public.modules (id, course_id, title, order_index, roadmap_month) VALUES
  ('162115b6-ed44-50d9-bcb1-661682df8a2a', 'a11b0001-1111-4000-8000-000000000001', 'Month 1 - Week 1: AI and LLM foundations', 0, 1),
  ('e7259c82-fe00-5056-aee0-d8856a67f72e', 'a11b0001-1111-4000-8000-000000000001', 'Month 1 - Week 2: Prompt engineering', 1, 1),
  ('27ea2e36-aefa-5ad0-86d0-245d16e036b5', 'a11b0001-1111-4000-8000-000000000001', 'Month 1 - Week 3: Everyday AI assistants', 2, 1),
  ('39730469-6f12-507b-a548-85704ccbe4dc', 'a11b0001-1111-4000-8000-000000000001', 'Month 1 - Week 4: Research and writing', 3, 1),
  ('c9f90f33-39f5-5979-8348-895cbb8fe6a6', 'a11b0001-1111-4000-8000-000000000001', 'Month 2 - Week 5: Presentations and content', 4, 2),
  ('32ca408e-20be-51bc-9bc8-e36c1b41d24e', 'a11b0001-1111-4000-8000-000000000001', 'Month 2 - Week 6: Excel and data analysis', 5, 2),
  ('d55e6744-a7e6-5cfb-ab1b-7e54c796b9c5', 'a11b0001-1111-4000-8000-000000000001', 'Month 2 - Week 7: Specialist tools and automation', 6, 2),
  ('b7f808fb-af96-5e6f-a6c1-6f25078b9f80', 'a11b0001-1111-4000-8000-000000000001', 'Month 2 - Week 8: Responsible AI and capstone', 7, 2)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, order_index = EXCLUDED.order_index, roadmap_month = EXCLUDED.roadmap_month;
INSERT INTO public.lessons (id, module_id, title, duration, content_type, order_index) VALUES
  ('7d32264f-875d-570c-8a3b-2314f7b0b295', '162115b6-ed44-50d9-bcb1-661682df8a2a', 'AI concepts, generative AI, LLMs, capabilities, limitations and hallucinations', '3 hours', 'text', 0),
  ('55b69f84-b723-52b0-8ca0-5f7135d234d4', '162115b6-ed44-50d9-bcb1-661682df8a2a', 'Lab: Compare outputs from multiple tools on the same task', '7 hours practice', 'text', 1),
  ('4c0498e3-af89-5a81-94cc-51aeff5b6e04', '162115b6-ed44-50d9-bcb1-661682df8a2a', 'Tools and templates: ChatGPT/Claude/Gemini; tool comparison sheet', 'Reference', 'text', 2),
  ('a83320e0-8a88-51f1-9a9b-fd9fe6fcbf90', 'e7259c82-fe00-5056-aee0-d8856a67f72e', 'Context, instructions, examples, constraints, iterative feedback and verification', '3 hours', 'text', 0),
  ('5fd89785-21b7-5c16-9859-079842fcbce4', 'e7259c82-fe00-5056-aee0-d8856a67f72e', 'Lab: Improve weak prompts; challenge and validate generated answers', '7 hours practice', 'text', 1),
  ('590747af-769c-5f39-b921-96dd578ca19d', 'e7259c82-fe00-5056-aee0-d8856a67f72e', 'Tools and templates: ChatGPT/Claude; prompt library', 'Reference', 'text', 2),
  ('7269d779-1396-562d-8a63-ce2b88dffdd6', '27ea2e36-aefa-5ad0-86d0-245d16e036b5', 'ChatGPT, Claude, Gemini, Copilot; document upload and probing', '3 hours', 'text', 0),
  ('43913ed0-bf0d-57f2-a01c-dd86bbe1cd09', '27ea2e36-aefa-5ad0-86d0-245d16e036b5', 'Lab: Summarize and question synthetic documents; compare results', '7 hours practice', 'text', 1),
  ('d6e13ab1-a778-58fb-aa4b-ce427871b6a7', '27ea2e36-aefa-5ad0-86d0-245d16e036b5', 'Tools and templates: AI assistants; document review checklist', 'Reference', 'text', 2),
  ('1b2834fc-46e2-5dd8-be7f-f7b74971028a', '39730469-6f12-507b-a548-85704ccbe4dc', 'Research planning, source checking, reports, emails, policies and summaries', '3 hours', 'text', 0),
  ('b3e82755-ea1a-5c2b-9a19-57640b50c31c', '39730469-6f12-507b-a548-85704ccbe4dc', 'Lab: Produce a professional report with verified sources and revisions', '7 hours practice', 'text', 1),
  ('da1a383c-c7f2-5f7b-a6f3-5381506dbd6e', '39730469-6f12-507b-a548-85704ccbe4dc', 'Tools and templates: ChatGPT/Claude; report template', 'Reference', 'text', 2),
  ('7347dd12-db00-5baa-8388-b6687f6a513b', 'c9f90f33-39f5-5979-8348-895cbb8fe6a6', 'Storytelling, slide structure, graphics, brand consistency and editing', '3 hours', 'text', 0),
  ('70d9b13a-6270-5907-b8ae-f84badc0e260', 'c9f90f33-39f5-5979-8348-895cbb8fe6a6', 'Lab: Create and refine a presentation and branded visual content', '7 hours practice', 'text', 1),
  ('9a1c1eea-55c9-5403-8378-6c7758a3c9af', 'c9f90f33-39f5-5979-8348-895cbb8fe6a6', 'Tools and templates: Gamma/Muse; slide brief', 'Reference', 'text', 2),
  ('cc52f2cf-c31b-5dca-999c-7cd8bf28dbc9', '32ca408e-20be-51bc-9bc8-e36c1b41d24e', 'Spreadsheet formulas, cleaning, charts, interpretation and validation', '3 hours', 'text', 0),
  ('d5ff7598-29fe-59fe-bb46-5ea364138d5c', '32ca408e-20be-51bc-9bc8-e36c1b41d24e', 'Lab: Analyze a sample dataset and reconcile AI-generated calculations', '7 hours practice', 'text', 1),
  ('cd0cd731-952c-5c5f-a7fa-0e59f131f9ca', '32ca408e-20be-51bc-9bc8-e36c1b41d24e', 'Tools and templates: Excel/Copilot; analysis workbook', 'Reference', 'text', 2),
  ('e2699542-b862-5d61-abfb-f21b0af6bcfc', 'd55e6744-a7e6-5cfb-ab1b-7e54c796b9c5', 'Industry use cases, workflow design, coding assistants and human review', '3 hours', 'text', 0),
  ('6887b420-1bb7-5689-9d5d-826a03af52c4', 'd55e6744-a7e6-5cfb-ab1b-7e54c796b9c5', 'Lab: Build a simple workflow or prototype using non-sensitive sample data', '7 hours practice', 'text', 1),
  ('c10353cc-0d77-5e96-ae71-ec63447c95a0', 'd55e6744-a7e6-5cfb-ab1b-7e54c796b9c5', 'Tools and templates: Codex/Claude Code; workflow map', 'Reference', 'text', 2),
  ('da0b9ecf-f0ae-53f6-ad87-f8011603c9a4', 'b7f808fb-af96-5e6f-a6c1-6f25078b9f80', 'Privacy, confidential data, bias, copyright, accuracy and approval controls', '3 hours', 'text', 0),
  ('1c7ecbcd-bdec-5b17-8a5d-581c3d9b7e06', 'b7f808fb-af96-5e6f-a6c1-6f25078b9f80', 'Lab: Complete and demonstrate a safe AI workflow with validation evidence', '7 hours practice', 'text', 1),
  ('9bbc9716-43a7-5c7d-8099-2b453a7eb772', 'b7f808fb-af96-5e6f-a6c1-6f25078b9f80', 'Tools and templates: AI tools; responsible-use checklist', 'Reference', 'text', 2),
  ('223c769f-28d7-512f-bdea-79da5ca0e739', 'b7f808fb-af96-5e6f-a6c1-6f25078b9f80', 'Final capstone project: Build a practical AI-assisted workflow for a chosen profession. Submit prompts, outputs, validation checks, privacy safeguards and a comparison of time or quality against the manual process.', 'Assessment', 'text', 3)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, duration = EXCLUDED.duration, order_index = EXCLUDED.order_index;
-- Data Engineering
INSERT INTO public.modules (id, course_id, title, order_index, roadmap_month) VALUES
  ('2431393e-5934-5b21-b996-f35643113101', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 1 - Week 1: Data engineering foundations', 0, 1),
  ('685d6b1a-8d82-5453-a476-cf56dda4286b', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 1 - Week 2: Python for data', 1, 1),
  ('9fb7b49c-b580-583f-9505-66fdf10d9d87', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 1 - Week 3: SQL and databases', 2, 1),
  ('e734e2a7-7c9e-5760-94f1-e2d62aed346b', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 1 - Week 4: Advanced SQL and modelling', 3, 1),
  ('e3a40006-a819-50e1-b743-869d3ebcf95a', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 2 - Week 5: Data ingestion', 4, 2),
  ('c30cba66-eeee-5c35-b1b8-013a7e617394', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 2 - Week 6: ETL and ELT', 5, 2),
  ('01d9ba9f-4ebf-5501-9f3e-d4c9a4d4502a', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 2 - Week 7: Warehouses and lakes', 6, 2),
  ('6c93f508-e3ba-5e46-b5b4-6c140397be54', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 2 - Week 8: Cloud data engineering', 7, 2),
  ('7d2c0b8a-7116-514f-ae03-96ef6132a199', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 3 - Week 9: Big data processing', 8, 3),
  ('12c9514d-7178-512e-998c-39ab9fcc9236', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 3 - Week 10: Orchestration and automation', 9, 3),
  ('5a4348cc-d89b-545b-908e-35952fc36f00', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 3 - Week 11: Quality, governance and security', 10, 3),
  ('b5b4a36b-a3d8-5cfd-bf72-49d14ee18d3d', '20360c5a-2279-4a64-a373-3514f81cb600', 'Month 3 - Week 12: Capstone and career', 11, 3)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, order_index = EXCLUDED.order_index, roadmap_month = EXCLUDED.roadmap_month;
INSERT INTO public.lessons (id, module_id, title, duration, content_type, order_index) VALUES
  ('f2add569-6624-52b5-a195-2459165651ee', '2431393e-5934-5b21-b996-f35643113101', 'Data lifecycle, batch vs streaming, structured data, architecture and roles', '3 hours', 'text', 0),
  ('8b3328c6-9327-5d9e-a06b-08c747e913ef', '2431393e-5934-5b21-b996-f35643113101', 'Lab: Map a business data flow and inspect sample datasets', '7 hours practice', 'text', 1),
  ('57d302ef-d624-51ea-90fe-e212d88b87ac', '2431393e-5934-5b21-b996-f35643113101', 'Tools and templates: Architecture diagram; data inventory', 'Reference', 'text', 2),
  ('063c6e84-c0af-51ac-b79a-53bbf48b0eb3', '685d6b1a-8d82-5453-a476-cf56dda4286b', 'Types, functions, files, JSON, exceptions, virtual environments and Git', '3 hours', 'text', 0),
  ('1ba91b0e-e6e1-5ea3-9fe0-e2ffe1be0f83', '685d6b1a-8d82-5453-a476-cf56dda4286b', 'Lab: Write a script to ingest and validate CSV/JSON data', '7 hours practice', 'text', 1),
  ('e97038a6-710f-5927-a80d-0eb535d2be9d', '685d6b1a-8d82-5453-a476-cf56dda4286b', 'Tools and templates: Python/Git; starter repository', 'Reference', 'text', 2),
  ('69af0120-dade-51a6-9893-cbd773ef0e83', '9fb7b49c-b580-583f-9505-66fdf10d9d87', 'Tables, keys, joins, filters, aggregation and transactions', '3 hours', 'text', 0),
  ('9597242a-5600-51f1-a7f5-7101d7d734d1', '9fb7b49c-b580-583f-9505-66fdf10d9d87', 'Lab: Create a database and query sample business records', '7 hours practice', 'text', 1),
  ('e4c25d76-2b34-50db-ac23-088d5d36c408', '9fb7b49c-b580-583f-9505-66fdf10d9d87', 'Tools and templates: PostgreSQL; SQL workbook', 'Reference', 'text', 2),
  ('ea92cb63-8633-5321-b38b-297e1d005285', 'e734e2a7-7c9e-5760-94f1-e2d62aed346b', 'CTEs, window functions, indexes, normalization, star schemas', '3 hours', 'text', 0),
  ('8d2c5982-721e-5bba-9d16-872a3c0c401a', 'e734e2a7-7c9e-5760-94f1-e2d62aed346b', 'Lab: Design a dimensional model and write analytical queries', '7 hours practice', 'text', 1),
  ('264d53ee-4893-5d1d-9617-d7a8f33110fa', 'e734e2a7-7c9e-5760-94f1-e2d62aed346b', 'Tools and templates: PostgreSQL; data model template', 'Reference', 'text', 2),
  ('7bb55db6-2dd6-54a5-907a-4b7649c6fd2f', 'e3a40006-a819-50e1-b743-869d3ebcf95a', 'APIs, files, pagination, incremental loads, retries and schema checks', '3 hours', 'text', 0),
  ('65f273bf-d6e0-50cd-8ddd-3c584ebeaf9f', 'e3a40006-a819-50e1-b743-869d3ebcf95a', 'Lab: Ingest a public or simulated API into a staging area', '7 hours practice', 'text', 1),
  ('26c23759-241b-50bc-98b8-656e976c8835', 'e3a40006-a819-50e1-b743-869d3ebcf95a', 'Tools and templates: Python/requests; ingestion checklist', 'Reference', 'text', 2),
  ('5b25de85-64a2-519e-8b2d-88aa02784882', 'c30cba66-eeee-5c35-b1b8-013a7e617394', 'Transformations, deduplication, incremental processing, idempotency', '3 hours', 'text', 0),
  ('7cbcbc20-a959-5e67-83eb-d6bd3526d50b', 'c30cba66-eeee-5c35-b1b8-013a7e617394', 'Lab: Build a repeatable pipeline with validation and error handling', '7 hours practice', 'text', 1),
  ('f9d280e6-b263-5eec-85fb-6e14e9cc98e2', 'c30cba66-eeee-5c35-b1b8-013a7e617394', 'Tools and templates: Python/dbt; transformation specification', 'Reference', 'text', 2),
  ('ca2e7614-2cd5-510e-9a83-bc5e04985005', '01d9ba9f-4ebf-5501-9f3e-d4c9a4d4502a', 'Lake, warehouse, lakehouse, Parquet, partitioning and storage layers', '3 hours', 'text', 0),
  ('e784eedf-0f45-5068-860f-58e72524ec8c', '01d9ba9f-4ebf-5501-9f3e-d4c9a4d4502a', 'Lab: Organize raw and curated data; load a reporting model', '7 hours practice', 'text', 1),
  ('0686015c-d2ff-5372-9bda-79ac0926f888', '01d9ba9f-4ebf-5501-9f3e-d4c9a4d4502a', 'Tools and templates: Azure Data Lake/DuckDB; storage design', 'Reference', 'text', 2),
  ('1497c540-825b-52b9-a1cd-17cd3cef3747', '6c93f508-e3ba-5e46-b5b4-6c140397be54', 'Azure storage, Data Factory or Fabric pipelines, access and cost controls', '3 hours', 'text', 0),
  ('98cf14b2-50e7-590f-ad7e-c1b772ef1c8c', '6c93f508-e3ba-5e46-b5b4-6c140397be54', 'Lab: Deploy a cloud ingestion and transformation workflow', '7 hours practice', 'text', 1),
  ('29594bc4-24a2-557f-bf7a-d8aacf66a1f7', '6c93f508-e3ba-5e46-b5b4-6c140397be54', 'Tools and templates: Azure Data Factory or Fabric; deployment checklist', 'Reference', 'text', 2),
  ('ae5176af-46b5-51d7-bb04-647f3980584e', '7d2c0b8a-7116-514f-ae03-96ef6132a199', 'Spark DataFrames, transformations, partitions and distributed processing basics', '3 hours', 'text', 0),
  ('9f709150-bae0-5b34-9198-a287657dfd01', '7d2c0b8a-7116-514f-ae03-96ef6132a199', 'Lab: Transform a sample dataset using PySpark and write Parquet', '7 hours practice', 'text', 1),
  ('fa679cbd-ac10-519e-bd31-42bafa928097', '7d2c0b8a-7116-514f-ae03-96ef6132a199', 'Tools and templates: PySpark; notebook template', 'Reference', 'text', 2),
  ('3b4ca366-8492-5cdf-9ce8-50caef007e86', '12c9514d-7178-512e-998c-39ab9fcc9236', 'DAGs, schedules, dependencies, retries, backfills and logging', '3 hours', 'text', 0),
  ('a39ad4de-148f-5f25-af49-8baf615aad01', '12c9514d-7178-512e-998c-39ab9fcc9236', 'Lab: Schedule a pipeline and test failure recovery', '7 hours practice', 'text', 1),
  ('f80b395b-9033-5a04-b1c0-706a568a10c4', '12c9514d-7178-512e-998c-39ab9fcc9236', 'Tools and templates: Airflow or Fabric; orchestration runbook', 'Reference', 'text', 2),
  ('d433bf9e-a534-5ed1-b58e-117f805b8fe2', '5a4348cc-d89b-545b-908e-35952fc36f00', 'Data tests, lineage, access, masking, monitoring and alerts', '3 hours', 'text', 0),
  ('5cb4f4af-3e74-5441-9ba5-733ba2380abc', '5a4348cc-d89b-545b-908e-35952fc36f00', 'Lab: Add quality checks and simulate a pipeline failure', '7 hours practice', 'text', 1),
  ('203278fa-7f4c-5039-9bba-c4bbeaf5a9d0', '5a4348cc-d89b-545b-908e-35952fc36f00', 'Tools and templates: dbt/tests; data quality register', 'Reference', 'text', 2),
  ('0a6db666-e7c8-57e4-ada6-cb64e9076688', 'b5b4a36b-a3d8-5cfd-bf72-49d14ee18d3d', 'End-to-end design, deployment, documentation and interview preparation', '3 hours', 'text', 0),
  ('cc3d019b-4afa-59ac-b08c-49e37e299e18', 'b5b4a36b-a3d8-5cfd-bf72-49d14ee18d3d', 'Lab: Demonstrate a scheduled pipeline and explain design decisions', '7 hours practice', 'text', 1),
  ('9afff481-0542-5ade-9eab-9a42e3ea763f', 'b5b4a36b-a3d8-5cfd-bf72-49d14ee18d3d', 'Tools and templates: Git; project README and handover', 'Reference', 'text', 2),
  ('cfaf3556-65a3-5012-9364-caba38fc4a31', 'b5b4a36b-a3d8-5cfd-bf72-49d14ee18d3d', 'Final capstone project: Build a pipeline using synthetic transaction data: ingest files/API data, validate, transform, load into a warehouse, schedule execution and monitor failures. Submit code, data model, tests and runbook.', 'Assessment', 'text', 3)
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, duration = EXCLUDED.duration, order_index = EXCLUDED.order_index;

-- 6. Feature the new Cloud course wherever the promoted-courses banner featured the closed bootcamp.
UPDATE public.site_content SET value = replace(value, '3b1f29ec-8fd4-4ff0-9357-1987b90e6c91', '1c6b8aa4-a2b0-4990-8241-1f317217ea1f')
WHERE key = 'promoted_courses_banner' AND value LIKE '%3b1f29ec-8fd4-4ff0-9357-1987b90e6c91%';

COMMIT;

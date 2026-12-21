CREATE OR REPLACE FUNCTION public.admin_audience_analytics(p_from timestamp with time zone, p_to timestamp with time zone, p_tz text DEFAULT 'UTC'::text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE result jsonb; tz text := coalesce(nullif(p_tz,''),'UTC');
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to <= p_from THEN RAISE EXCEPTION 'Invalid date range'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = tz) THEN tz := 'UTC'; END IF;
  WITH raw_visits AS (
    SELECT l.created_at,
      regexp_replace(split_part(split_part(coalesce(nullif(l.form_data->>'path',''), l.landing_page,'/'), '?',1),'#',1), '^https?://[^/]+', '') AS page,
      coalesce(nullif(l.form_data->>'visitor_id',''), l.user_id::text) AS visitor,
      upper(nullif(l.form_data->>'country','')) AS country,
      l.form_data->>'user_agent' AS ua, l.form_data->>'screen_w' AS screen_w,
      l.utm_source, l.referrer,
      (l.created_at AT TIME ZONE tz)::date AS day,
      (nullif(l.utm_source,'') IS NULL AND (nullif(l.referrer,'') IS NULL OR l.referrer ~* '^https?://((www\.)?siliconedgec\.com|siliconedgec\.lovable\.app|oauth\.lovable\.app)(/|$)')) AS direct
    FROM public.lead_sources l
    WHERE l.created_at >= p_from AND l.created_at < p_to
      AND l.form_type IN ('pageview','page_visit','auth_signin_view','auth_signup_view','auth_forgot_password_view','auth_reset_password_view')
      AND coalesce(l.form_data->>'is_test','') <> 'true'
      AND coalesce(l.landing_page,'/') !~* '(^/admin(/|$)|localhost|127\.0\.0\.1|preview|lovableproject\.com)'
      AND coalesce(l.form_data->>'tracking_host','') !~* '(localhost|127\.0\.0\.1|preview|lovableproject\.com)'
      AND coalesce(l.form_data->>'user_agent','') !~* '(bot|crawler|spider|crawling|headless|lighthouse|slurp|preview)'
  ), visitor_activity AS (
    SELECT visitor, count(*) AS views FROM raw_visits WHERE visitor IS NOT NULL GROUP BY visitor
  ), burst_groups AS (
    SELECT r.day, coalesce(r.country,'') AS country, coalesce(r.ua,'') AS ua
    FROM raw_visits r
    JOIN visitor_activity va ON va.visitor = r.visitor AND va.views = 1
    WHERE r.direct
    GROUP BY r.day, coalesce(r.country,''), coalesce(r.ua,'')
    HAVING count(*) >= 8 AND count(DISTINCT r.visitor) >= 8
  ), visits AS (
    SELECT r.* FROM raw_visits r
    WHERE NOT EXISTS (
      SELECT 1 FROM burst_groups b
      WHERE b.day = r.day AND b.country = coalesce(r.country,'') AND b.ua = coalesce(r.ua,'') AND r.direct
    )
  ), automated AS (
    SELECT r.* FROM raw_visits r
    WHERE EXISTS (
      SELECT 1 FROM burst_groups b
      WHERE b.day = r.day AND b.country = coalesce(r.country,'') AND b.ua = coalesce(r.ua,'') AND r.direct
    )
  ), signups AS (
    SELECT id, created_at FROM auth.users WHERE created_at >= p_from AND created_at < p_to
  ), logins AS (
    SELECT u.id AS user_id, a.created_at FROM public.login_attempts a JOIN auth.users u ON lower(u.email)=lower(a.email)
    WHERE a.success AND a.created_at >= p_from AND a.created_at < p_to
    UNION SELECT user_id, created_at FROM auth.sessions WHERE created_at >= p_from AND created_at < p_to
    UNION SELECT user_id, created_at FROM public.user_activity_log WHERE action='login_session' AND created_at >= p_from AND created_at < p_to
  ), pages AS (
    SELECT page, count(*) AS views, count(DISTINCT visitor) AS visitors FROM visits GROUP BY page ORDER BY views DESC, page LIMIT 15
  ), course_views AS (
    SELECT coalesce(c.title, v.slug) AS name, count(*) AS views, count(DISTINCT v.visitor) AS visitors
    FROM (SELECT split_part(substring(page from '^/courses/([^/]+)'),'/',1) AS slug, visitor FROM visits WHERE page ~ '^/courses/[^/]+') v
    LEFT JOIN public.courses c ON c.slug = v.slug OR c.id::text = v.slug
    GROUP BY 1 ORDER BY views DESC LIMIT 15
  ), countries AS (
    SELECT CASE WHEN country ~ '^[A-Z]{2}$' THEN country ELSE 'Unknown' END AS name,
      count(*) AS views, count(DISTINCT visitor) AS visitors FROM visits GROUP BY 1 ORDER BY views DESC
  ), devices AS (
    SELECT CASE WHEN ua ~* '(ipad|tablet)' THEN 'Tablet' WHEN ua ~* '(mobi|android|iphone)' THEN 'Mobile'
      WHEN nullif(ua,'') IS NOT NULL THEN 'Desktop'
      WHEN screen_w ~ '^[0-9]+$' THEN CASE WHEN screen_w::numeric < 768 THEN 'Mobile' WHEN screen_w::numeric < 1024 THEN 'Tablet' ELSE 'Desktop' END
      ELSE 'Unknown' END AS name, count(*) AS views FROM visits GROUP BY 1 ORDER BY views DESC
  ), sources AS (
    SELECT coalesce(nullif(utm_source,''), nullif(regexp_replace(referrer,'^https?://([^/]+).*$', '\1'),''), 'Direct') AS name,
      count(*) AS views FROM visits GROUP BY 1 ORDER BY views DESC LIMIT 8
  ), days AS (
    SELECT d::date AS day, (d::timestamp AT TIME ZONE tz) AS s, ((d + interval '1 day')::timestamp AT TIME ZONE tz) AS e
    FROM generate_series((p_from AT TIME ZONE tz)::date, ((p_to - interval '1 microsecond') AT TIME ZONE tz)::date, interval '1 day') d
  ), daily AS (
    SELECT day,
      (SELECT count(*) FROM signups x WHERE x.created_at >= s AND x.created_at < e) AS signups,
      (SELECT count(*) FROM visits v WHERE v.created_at >= s AND v.created_at < e) AS views,
      (SELECT count(DISTINCT visitor) FROM visits v WHERE v.created_at >= s AND v.created_at < e) AS visitors,
      (SELECT count(DISTINCT user_id) FROM logins l WHERE l.created_at >= s AND l.created_at < e) AS logins
    FROM days
  )
  SELECT jsonb_build_object(
    'qualityVersion',1,
    'signups',(SELECT count(*) FROM signups),
    'visitors',(SELECT count(DISTINCT visitor) FROM visits),
    'pageviews',(SELECT count(*) FROM visits),
    'unidentifiedViews',(SELECT count(*) FROM visits WHERE visitor IS NULL),
    'automatedViews',(SELECT count(*) FROM automated),
    'automatedVisitors',(SELECT count(DISTINCT visitor) FROM automated),
    'recordedPageviews',(SELECT count(*) FROM raw_visits),
    'lastRecordedAt',(SELECT max(created_at) FROM raw_visits),
    'loggedInPeople',(SELECT count(DISTINCT user_id) FROM logins),
    'countries',coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM countries c),'[]'::jsonb),
    'pages',coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM pages p),'[]'::jsonb),
    'courses',coalesce((SELECT jsonb_agg(to_jsonb(cv)) FROM course_views cv),'[]'::jsonb),
    'devices',coalesce((SELECT jsonb_agg(to_jsonb(d)) FROM devices d),'[]'::jsonb),
    'sources',coalesce((SELECT jsonb_agg(to_jsonb(s)) FROM sources s),'[]'::jsonb),
    'daily',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY day) FROM daily d),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END; $function$;

REVOKE EXECUTE ON FUNCTION public.admin_audience_analytics(timestamp with time zone, timestamp with time zone, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_audience_analytics(timestamp with time zone, timestamp with time zone, text) TO authenticated, service_role;
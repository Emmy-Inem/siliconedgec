DO $migration$
DECLARE
  definition text;
  original text;
BEGIN
  SELECT pg_get_functiondef('public.admin_audience_analytics(timestamptz,timestamptz,text)'::regprocedure) INTO definition;
  original := definition;
  IF position('JOIN visitor_activity va ON va.visitor = r.visitor AND va.views = 1' IN definition) = 0
     OR position('HAVING count(*) >= 8 AND count(DISTINCT r.visitor) >= 8' IN definition) = 0 THEN
    RAISE EXCEPTION 'Audience function does not match the expected version; no changes applied';
  END IF;
  definition := replace(definition,
    'JOIN visitor_activity va ON va.visitor = r.visitor AND va.views = 1',
    'LEFT JOIN visitor_activity va ON va.visitor = r.visitor');
  definition := replace(definition,
    'HAVING count(*) >= 8 AND count(DISTINCT r.visitor) >= 8',
    'HAVING count(*) >= 8 AND count(DISTINCT r.visitor) >= 8 AND bool_and(coalesce(va.views = 1, false))');
  definition := replace(definition,
    'AND coalesce(l.form_data->>''is_test'','''') <> ''true''',
    'AND coalesce(l.form_data->>''is_test'','''') <> ''true'' AND regexp_replace(split_part(split_part(coalesce(nullif(l.form_data->>''path'',''''), l.landing_page,''/''), ''?'',1),''#'',1), ''^https?://[^/]+'', '''') !~* ''^/admin(/|$)''');
  IF definition = original THEN RAISE EXCEPTION 'Audience function was not updated'; END IF;
  EXECUTE definition;
END;
$migration$;
REVOKE EXECUTE ON FUNCTION public.admin_audience_analytics(timestamptz,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_audience_analytics(timestamptz,timestamptz,text) TO authenticated, service_role;
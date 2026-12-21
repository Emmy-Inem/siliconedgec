import { supabase } from "@/integrations/supabase/client";
import type { AudienceAnalytics } from "./audience-analytics";
import { AUDIENCE_PAGE_FORM_TYPES, summarizeAudienceVisits, type AudienceVisitRow } from "./audience-visits";

interface AnalyticsRange { p_from: string; p_to: string; p_tz: string }

async function fetchVisitRows(range: AnalyticsRange) {
  const rows: AudienceVisitRow[] = [];
  const pageSize = 1000;
  const max = 10000;
  while (rows.length < max) {
    const { data, error } = await supabase
      .from("lead_sources")
      .select("id, created_at, landing_page, referrer, utm_source, utm_medium, form_type, user_id, form_data")
      .gte("created_at", range.p_from)
      .lt("created_at", range.p_to)
      .in("form_type", [...AUDIENCE_PAGE_FORM_TYPES])
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(rows.length, rows.length + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as unknown as AudienceVisitRow[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
  // Never show a partial dataset as a complete, accurate report.
  const { count, error } = await supabase.from("lead_sources")
    .select("id", { count: "exact", head: true })
    .gte("created_at", range.p_from).lt("created_at", range.p_to)
    .in("form_type", [...AUDIENCE_PAGE_FORM_TYPES]);
  if (error) throw error;
  if (count === null || count > rows.length) {
    throw new Error("The compatible visitor report exceeds its safe limit. The server audience report must be updated before displaying totals.");
  }
  return rows;
}

/**
 * New server reports already exclude likely automated bursts. The raw-row
 * fallback keeps the same rule working on an existing separate live database
 * before its optional server migration is applied.
 */
export async function loadAudienceAnalytics(range: AnalyticsRange): Promise<AudienceAnalytics> {
  const { data, error } = await supabase.rpc("admin_audience_analytics", range);
  if (error) throw error;
  const base = data as unknown as AudienceAnalytics;
  if (base.qualityVersion === 1) return base;

  const rows = await fetchVisitRows(range);
  const { data: courses, error: courseError } = await supabase.from("courses").select("id, slug, title");
  if (courseError) throw courseError;
  return summarizeAudienceVisits(rows, base, range.p_tz, courses ?? []);
}

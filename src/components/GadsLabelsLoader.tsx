import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { applyGadsLabelOverrides, GADS_LABELS_KEY, type GoogleAdsEventKey } from "@/lib/analytics";
import { readPublicContent, writePublicContent } from "@/lib/public-content-cache";

/**
 * Hydrates Google Ads conversion-label overrides from `site_content` into
 * `window.__gadsLabelOverrides`, where `googleAdsConversion()` reads them
 * synchronously on every fire. Reuses the 30-minute public settings cache so
 * repeat page loads do not query Supabase on every refresh.
 */
export function GadsLabelsLoader() {
  useEffect(() => {
    // 1. Apply cached value immediately (no network race)
    const fresh = readPublicContent<Partial<Record<GoogleAdsEventKey, string>>>("gads_labels");
    if (fresh?.data) {
      applyGadsLabelOverrides(fresh.data);
      return;
    }
    try {
      const cached = localStorage.getItem(GADS_LABELS_KEY);
      if (cached) applyGadsLabelOverrides(JSON.parse(cached));
    } catch { /* ignore */ }

    // 2. Refresh from server when cache is absent or expired
    (async () => {
      try {
        const { data } = await supabase
          .from("site_content")
          .select("value")
          .eq("key", GADS_LABELS_KEY)
          .maybeSingle();
        const parsed = data?.value
          ? (JSON.parse(data.value) as Partial<Record<GoogleAdsEventKey, string>>)
          : {};
        applyGadsLabelOverrides(parsed);
        writePublicContent("gads_labels", parsed);
        if (data?.value) {
          try { localStorage.setItem(GADS_LABELS_KEY, JSON.stringify(parsed)); } catch { /* ignore */ }
        }
      } catch { /* tolerate offline / RLS */ }
    })();
  }, []);
  return null;
}
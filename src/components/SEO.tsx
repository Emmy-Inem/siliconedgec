import { Helmet } from "react-helmet-async";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { canonicalPageUrl, isPrivateSearchPage } from "@/lib/search-policy";
import { resolveMediaUrl } from "@/lib/media-url";

interface PageSeoOverride {
  title?: string | null;
  description?: string | null;
  keywords?: string | null;
  canonical_url?: string | null;
  og_image_url?: string | null;
  no_index?: boolean | null;
}

const PAGE_SEO_TTL_MS = 30 * 60 * 1000;
const pageSeoCache = new Map<string, { data: PageSeoOverride | null; at: number }>();

interface SEOProps {
  title: string;
  description?: string;
  image?: string;
  type?: "website" | "article";
  canonical?: string;
  jsonLd?: Record<string, unknown>;
  noIndex?: boolean;
  locale?: string;
}

const DEFAULT_IMAGE = "https://siliconedgec.com/og-image.png";
const DEFAULT_DESCRIPTION = "Master AI, Cloud, DevOps and more with live, instructor-led training programs. Job-ready skills from industry veterans.";
export function SEO({ title, description = DEFAULT_DESCRIPTION, image, type = "website", canonical, jsonLd, noIndex, locale = "en_NG" }: SEOProps) {
  const location = useLocation();
  const isPrivateRoute = isPrivateSearchPage(location.pathname);
  const [override, setOverride] = useState<PageSeoOverride | null>(() => {
    if (isPrivateRoute) return null;
    const cached = pageSeoCache.get(location.pathname);
    return cached && Date.now() - cached.at < PAGE_SEO_TTL_MS ? cached.data : null;
  });

  useEffect(() => {
    if (isPrivateRoute) {
      setOverride(null);
      return;
    }
    const cached = pageSeoCache.get(location.pathname);
    if (cached && Date.now() - cached.at < PAGE_SEO_TTL_MS) {
      setOverride(cached.data);
      return;
    }
    let active = true;
    setOverride(null);
    (async () => {
      const { data } = await supabase
        .from("page_seo")
        .select("title, description, keywords, canonical_url, og_image_url, no_index")
        .eq("path", location.pathname)
        .maybeSingle();
      const next = (data ?? null) as PageSeoOverride | null;
      pageSeoCache.set(location.pathname, { data: next, at: Date.now() });
      if (active) setOverride(next);
    })();
    return () => { active = false; };
  }, [location.pathname, isPrivateRoute]);

  const finalTitle = override?.title || title;
  const finalDescription = override?.description || description;
  const finalImage = resolveMediaUrl(override?.og_image_url) || resolveMediaUrl(image) || DEFAULT_IMAGE;
  const fullTitle = finalTitle.includes("Silicon Edge") ? finalTitle : `${finalTitle} | Silicon Edge Consulting`;
  const rawCanonical = override?.canonical_url || canonical;
  const url = canonicalPageUrl(location.pathname, rawCanonical);
  const hiddenFromSearch = isPrivateRoute || override?.no_index || noIndex;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={finalDescription} />
      {override?.keywords && <meta name="keywords" content={override.keywords} />}
      <meta name="robots" content={hiddenFromSearch ? "noindex, nofollow" : "index, follow, max-image-preview:large"} />
      {url && <link rel="canonical" href={url} />}
      {url && <link rel="alternate" hrefLang="en" href={url} />}
      {url && <link rel="alternate" hrefLang="x-default" href={url} />}

      <meta property="og:type" content={type} />
      <meta property="og:site_name" content="Silicon Edge Consulting" />
      <meta property="og:locale" content={locale} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={finalDescription} />
      {finalImage && <meta property="og:image" content={finalImage} />}
      {url && <meta property="og:url" content={url} />}

      <meta name="twitter:card" content={finalImage ? "summary_large_image" : "summary"} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={finalDescription} />
      {finalImage && <meta name="twitter:image" content={finalImage} />}

      {jsonLd && (
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      )}
    </Helmet>
  );
}

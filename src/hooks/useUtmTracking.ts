import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const STORAGE_KEY = "sec_utm_params";
const LEGACY_KEY = "utm_attribution"; // Older key written by RedirectInfluencer
const COOKIE_DAYS = 30;

export interface UtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

function setWithExpiry(key: string, value: UtmParams) {
  const item = {
    value,
    expiry: Date.now() + COOKIE_DAYS * 24 * 60 * 60 * 1000,
  };
  localStorage.setItem(key, JSON.stringify(item));
}

function getWithExpiry(key: string): UtmParams | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    const item = JSON.parse(raw);
    if (Date.now() > item.expiry) {
      localStorage.removeItem(key);
      return null;
    }
    return item.value;
  } catch {
    return null;
  }
}

/**
 * Read UTM params with legacy-key fallback. Older flows (RedirectInfluencer)
 * wrote into "utm_attribution" with a different shape - merge those in too so
 * influencer attribution survives across the app.
 */
export function getStoredUtmParams(): UtmParams {
  const fromNew = getWithExpiry(STORAGE_KEY) ?? {};
  if (Object.keys(fromNew).length > 0) return fromNew;

  // Legacy flat shape: { utm_source, utm_medium, ... captured_at }
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const out: UtmParams = {};
    UTM_KEYS.forEach((k) => {
      if (parsed?.[k]) out[k] = String(parsed[k]);
    });
    return out;
  } catch {
    return {};
  }
}

/** Ad platforms add their own click marker even when a link has no campaign
 * tags. Use it to name the platform, so those visits are not filed as Direct. */
const CLICK_ID_SOURCES: Array<[string[], UtmParams]> = [
  [["gclid", "gbraid", "wbraid"], { utm_source: "google", utm_medium: "cpc" }],
  [["fbclid"], { utm_source: "facebook", utm_medium: "social" }],
  [["ttclid"], { utm_source: "tiktok", utm_medium: "paid_social" }],
  [["msclkid"], { utm_source: "bing", utm_medium: "cpc" }],
  [["li_fat_id"], { utm_source: "linkedin", utm_medium: "social" }],
];

/** The campaign a URL names: its own tags first, else the ad platform's click marker. */
export function campaignFromParams(params: URLSearchParams): UtmParams | null {
  const tagged: UtmParams = {};
  UTM_KEYS.forEach((key) => {
    const val = params.get(key)?.trim();
    if (val) tagged[key] = val;
  });
  if (Object.keys(tagged).length > 0) return tagged;
  for (const [keys, source] of CLICK_ID_SOURCES) {
    if (keys.some((k) => params.get(k))) return { ...source };
  }
  return null;
}

export function useUtmTracking() {
  const location = useLocation();

  useEffect(() => {
    // Mobile in-app browsers (FB, IG, some PWAs) occasionally rewrite links so
    // the marketing query string lands in the hash instead of `?…`. Read both
    // so attribution survives those rewrites.
    const queryParams = new URLSearchParams(location.search);
    const hash = (location.hash || "").replace(/^#/, "");
    const hashQueryStart = hash.indexOf("?");
    const hashSearch = hashQueryStart >= 0 ? hash.slice(hashQueryStart + 1) : hash;
    const hashParams = new URLSearchParams(hashSearch);
    const params = new URLSearchParams();
    // Hash first, then real query overrides - query is the canonical source.
    hashParams.forEach((v, k) => params.set(k, v));
    queryParams.forEach((v, k) => params.set(k, v));

    const campaign = campaignFromParams(params);
    // A new campaign click replaces the stored one as a whole, so a visitor
    // is never reported under a mix of two different campaigns.
    if (campaign) setWithExpiry(STORAGE_KEY, campaign);
  }, [location.search, location.hash]);

  return getStoredUtmParams();
}

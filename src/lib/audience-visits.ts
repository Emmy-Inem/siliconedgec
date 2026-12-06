import type { AudienceAnalytics } from "./audience-analytics";
import { classifyChannel } from "./channel-attribution";

export const AUDIENCE_PAGE_FORM_TYPES = [
  "pageview",
  "page_visit",
  "auth_signin_view",
  "auth_signup_view",
  "auth_forgot_password_view",
  "auth_reset_password_view",
] as const;

export interface AudienceVisitRow {
  id: string;
  created_at: string;
  landing_page: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium?: string | null;
  form_type: string;
  user_id: string | null;
  form_data: Record<string, unknown> | null;
}

const BOT_UA_RE = /bot|crawler|spider|crawling|headless|lighthouse|slurp|preview/i;
const PRIVATE_HOST_RE = /localhost|127\.0\.0\.1|preview|lovableproject\.com/i;
const AUTOMATION_BURST_MIN_VISITORS = 8;

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function audiencePage(row: Pick<AudienceVisitRow, "landing_page" | "form_data">) {
  const raw = text(row.form_data?.path) || row.landing_page || "/";
  const withoutOrigin = raw.replace(/^https?:\/\/[^/]+/i, "");
  const path = withoutOrigin.split(/[?#]/)[0] || "/";
  return path.startsWith("/") ? path : `/${path}`;
}

function localDay(iso: string, timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(iso));
    const get = (type: string) => parts.find(part => part.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return iso.slice(0, 10);
  }
}

function isOwnReferrer(referrer: string) {
  if (!referrer) return true;
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    return host === "siliconedgec.com" || host === "www.siliconedgec.com" || host === "siliconedgec.lovable.app" || host === "oauth.lovable.app";
  } catch {
    return false;
  }
}

function isDirect(row: AudienceVisitRow) {
  return !text(row.utm_source).trim() && isOwnReferrer(text(row.referrer).trim());
}

function eligibleRows(rows: AudienceVisitRow[]) {
  return rows.filter(row => {
    if (!AUDIENCE_PAGE_FORM_TYPES.includes(row.form_type as typeof AUDIENCE_PAGE_FORM_TYPES[number])) return false;
    if (row.form_data?.is_test === true || row.form_data?.is_test === "true") return false;
    const page = audiencePage(row);
    if (/^\/admin(\/|$)/.test(page)) return false;
    if (PRIVATE_HOST_RE.test(text(row.form_data?.tracking_host))) return false;
    if (BOT_UA_RE.test(text(row.form_data?.user_agent))) return false;
    return Number.isFinite(+new Date(row.created_at));
  });
}

/**
 * Hide only strong automation bursts: at least eight different browser IDs,
 * each seen once, all direct, sharing a day, country and browser signature.
 * Ordinary one-page visits, search referrals and multi-page visits remain.
 */
export function partitionAudienceVisits(rows: AudienceVisitRow[], timezone = "UTC") {
  const recorded = eligibleRows(rows);
  const viewsByVisitor = new Map<string, number>();
  recorded.forEach(row => {
    const visitor = text(row.form_data?.visitor_id) || row.user_id || "";
    if (visitor) viewsByVisitor.set(visitor, (viewsByVisitor.get(visitor) ?? 0) + 1);
  });

  const groups = new Map<string, AudienceVisitRow[]>();
  recorded.forEach(row => {
    if (!isDirect(row)) return;
    const fd = row.form_data ?? {};
    const key = [
      localDay(row.created_at, timezone),
      text(fd.country).toUpperCase(),
      text(fd.user_agent),
    ].join("|");
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  });

  const automatedIds = new Set<string>();
  groups.forEach(group => {
    const visitors = new Set(group.map(row => text(row.form_data?.visitor_id) || row.user_id || ""));
    const everyVisitorSeenOnce = group.every(row => {
      const visitor = text(row.form_data?.visitor_id) || row.user_id || "";
      return visitor && viewsByVisitor.get(visitor) === 1;
    });
    if (group.length >= AUTOMATION_BURST_MIN_VISITORS && visitors.size >= AUTOMATION_BURST_MIN_VISITORS && !visitors.has("") && everyVisitorSeenOnce) {
      group.forEach(row => automatedIds.add(row.id));
    }
  });

  return {
    recorded,
    kept: recorded.filter(row => !automatedIds.has(row.id)),
    excluded: recorded.filter(row => automatedIds.has(row.id)),
  };
}

function sortedCounts(counts: Map<string, number>) {
  return [...counts].map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views || a.name.localeCompare(b.name));
}

export function summarizeAudienceVisits(
  rows: AudienceVisitRow[],
  base: AudienceAnalytics,
  timezone = "UTC",
  courses: { id: string; slug: string; title: string }[] = [],
): AudienceAnalytics {
  const quality = partitionAudienceVisits(rows, timezone);
  const visits = quality.kept;
  const visitors = new Set<string>();
  const unidentified = { views: 0 };
  const pageViews = new Map<string, number>();
  const pageVisitors = new Map<string, Set<string>>();
  const countryViews = new Map<string, number>();
  const countryVisitors = new Map<string, Set<string>>();
  const deviceViews = new Map<string, number>();
  const sourceViews = new Map<string, number>();
  const courseViews = new Map<string, number>();
  const courseVisitors = new Map<string, Set<string>>();
  const dailyViews = new Map<string, number>();
  const dailyVisitors = new Map<string, Set<string>>();
  const courseNames = new Map<string, string>();
  courses.forEach(course => { courseNames.set(course.id, course.title); courseNames.set(course.slug, course.title); });

  visits.forEach(row => {
    const fd = row.form_data ?? {};
    const visitor = text(fd.visitor_id) || row.user_id || "";
    if (visitor) visitors.add(visitor); else unidentified.views++;
    const page = audiencePage(row);
    pageViews.set(page, (pageViews.get(page) ?? 0) + 1);
    if (visitor) {
      const set = pageVisitors.get(page) ?? new Set<string>(); set.add(visitor); pageVisitors.set(page, set);
    }

    const country = /^[A-Z]{2}$/.test(text(fd.country).toUpperCase()) ? text(fd.country).toUpperCase() : "Unknown";
    countryViews.set(country, (countryViews.get(country) ?? 0) + 1);
    if (visitor) {
      const set = countryVisitors.get(country) ?? new Set<string>(); set.add(visitor); countryVisitors.set(country, set);
    }

    const ua = text(fd.user_agent);
    const width = Number(fd.screen_w);
    const device = /iPad|Tablet/i.test(ua) ? "Tablet" : /Mobi|Android|iPhone/i.test(ua) ? "Mobile" : ua ? "Desktop" : Number.isFinite(width) && width > 0 ? width < 768 ? "Mobile" : width < 1024 ? "Tablet" : "Desktop" : "Unknown";
    deviceViews.set(device, (deviceViews.get(device) ?? 0) + 1);

    const source = isDirect(row) ? "Direct" : classifyChannel({ utm_source: row.utm_source, utm_medium: row.utm_medium, referrer: row.referrer });
    sourceViews.set(source, (sourceViews.get(source) ?? 0) + 1);

    const slug = page.match(/^\/courses\/([^/]+)/)?.[1];
    if (slug) {
      const name = courseNames.get(slug) ?? slug;
      courseViews.set(name, (courseViews.get(name) ?? 0) + 1);
      if (visitor) {
        const set = courseVisitors.get(name) ?? new Set<string>(); set.add(visitor); courseVisitors.set(name, set);
      }
    }

    const day = localDay(row.created_at, timezone);
    dailyViews.set(day, (dailyViews.get(day) ?? 0) + 1);
    if (visitor) {
      const set = dailyVisitors.get(day) ?? new Set<string>(); set.add(visitor); dailyVisitors.set(day, set);
    }
  });

  const automatedVisitors = new Set(quality.excluded.map(row => text(row.form_data?.visitor_id) || row.user_id || "").filter(Boolean));
  const baseDays = new Map(base.daily.map(day => [day.day, day]));
  const days = new Set([...baseDays.keys(), ...dailyViews.keys()]);
  return {
    ...base,
    qualityVersion: 1,
    visitors: visitors.size,
    pageviews: visits.length,
    unidentifiedViews: unidentified.views,
    automatedViews: quality.excluded.length,
    automatedVisitors: automatedVisitors.size,
    recordedPageviews: quality.recorded.length,
    lastRecordedAt: quality.recorded.reduce<string | null>((latest, row) => !latest || row.created_at > latest ? row.created_at : latest, null),
    pages: [...pageViews].map(([page, views]) => ({ page, views, visitors: pageVisitors.get(page)?.size ?? 0 })).sort((a, b) => b.views - a.views || a.page.localeCompare(b.page)).slice(0, 15),
    courses: [...courseViews].map(([name, views]) => ({ name, views, visitors: courseVisitors.get(name)?.size ?? 0 })).sort((a, b) => b.views - a.views || a.name.localeCompare(b.name)).slice(0, 15),
    countries: sortedCounts(countryViews).map(row => ({ ...row, visitors: countryVisitors.get(row.name)?.size ?? 0 })),
    devices: sortedCounts(deviceViews),
    sources: sortedCounts(sourceViews).slice(0, 8),
    daily: [...days].sort().map(day => ({
      day,
      signups: baseDays.get(day)?.signups ?? 0,
      logins: baseDays.get(day)?.logins ?? 0,
      views: dailyViews.get(day) ?? 0,
      visitors: dailyVisitors.get(day)?.size ?? 0,
    })),
  };
}

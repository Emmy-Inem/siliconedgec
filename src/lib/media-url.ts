/**
 * Central public media URL resolver.
 *
 * 1. Maps the 13 offloaded marketing, instructor, testimonial, and course
 *    assets from Supabase Storage to compressed WebP files under `public/media/`
 *    so public pages incur 0 bytes of Supabase Storage Cached Egress.
 * 2. Supports an optional `VITE_MEDIA_BASE_URL` (e.g. a Cloudflare R2 public
 *    domain) so moving hosted assets to an external CDN is a single env change.
 * 3. Preserves null/empty inputs strictly so unassigned instructors or courses
 *    never receive fabricated fallback portraits.
 */

const MEDIA_BASE_URL = (import.meta.env.VITE_MEDIA_BASE_URL || "").replace(/\/+$/, "");

/**
 * Known public Supabase Storage object keys (bucket/object path, decoded) that
 * have been compressed to WebP and offloaded to `public/media/`.
 */
const OFFLOADED_STORAGE_ASSETS: Record<string, string> = {
  "course-thumbnails/instructors/c6f3601f-7b62-4a8a-9b1d-9a0d99b1a897.jpg":
    "/media/instructors/inem-emmanuel.webp",
  "course-thumbnails/instructors/97dd5e99-913e-46ba-a8cc-75bee1483be0.jpg":
    "/media/instructors/tayo.webp",
  "course-thumbnails/instructors/7bb192c2-ce27-45da-bd17-7e5ac1a14881.jpg":
    "/media/instructors/daniel-hoffmann.webp",
  "course-thumbnails/instructors/1368dae3-936b-4213-8dac-909a8c2a1639.jpg":
    "/media/instructors/sophie-bennett.webp",
  "course-thumbnails/instructors/fauziyah-zakariyah-stock.jpg":
    "/media/instructors/fauziyah-zakariyah.webp",
  "site-media/testimonials/1777905701455-khhk1c.jpg":
    "/media/testimonials/jekan-maurya.webp",
  "site-media/testimonials/1777905739307-o4rcip.jpg":
    "/media/testimonials/jean-adebayo.webp",
  "site-media/testimonials/1777905884635-zoihwo.jpg":
    "/media/testimonials/moses-kanjejo.webp",
  "site-media/testimonials/1777905772196-a738pp.jpg":
    "/media/testimonials/rubik-nanda.webp",
  "site-media/testimonials/1777905754697-xqhuhr.jpg":
    "/media/testimonials/linda-shenoy.webp",
  "course-thumbnails/cloud-engineering-accelerator.png":
    "/media/courses/cloud-engineering-accelerator.webp",
  "course-thumbnails/8f0361cf-167c-4e08-8a2c-39b62c0633a9.jpeg":
    "/media/courses/cloud-engineering-microsoft-azure.webp",
  "site-media/pages/1777905132745-frrkll.jpg":
    "/media/pages/business-hero.webp",
  "site-media/email/logo-light.png":
    "/media/email-logo-light.png",
};

const SUPABASE_PUBLIC_STORAGE_RE =
  /^https?:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/(.+?)(?:[?#].*)?$/i;

export function mediaAssetUrl(localPath: string): string {
  const normalized = localPath.startsWith("/") ? localPath : `/${localPath}`;
  return MEDIA_BASE_URL ? `${MEDIA_BASE_URL}${normalized}` : normalized;
}

/**
 * Resolves a stored image/media URL:
 * - Returns null/undefined unchanged when empty.
 * - Redirects known offloaded Supabase Storage objects to local compressed WebP
 *   files under `/media/` (or `VITE_MEDIA_BASE_URL` when configured).
 * - Strips accidental cache-busting query params (`?t=`, `?v=`) on immutable
 *   Supabase public storage URLs.
 */
export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/media/")) {
    return mediaAssetUrl(trimmed);
  }

  const match = SUPABASE_PUBLIC_STORAGE_RE.exec(trimmed);
  if (match) {
    let decodedKey = match[1];
    try {
      decodedKey = decodeURIComponent(match[1]);
    } catch {
      /* keep raw key if malformed percent-encoding */
    }
    const local = OFFLOADED_STORAGE_ASSETS[decodedKey];
    if (local) return mediaAssetUrl(local);

    // Strip redundant cache-busting query params on public Supabase Storage URLs
    // so browser and CDN caches reuse immutable objects.
    const cleanUrl = trimmed.split(/[?#]/)[0];
    if (MEDIA_BASE_URL && !cleanUrl.includes("/storage/v1/object/sign/")) {
      return `${MEDIA_BASE_URL}/storage/${decodedKey}`;
    }
    return cleanUrl;
  }

  return trimmed;
}

import { describe, expect, it } from "vitest";
import { resolveMediaUrl } from "./media-url";
import {
  IMMUTABLE_CACHE_CONTROL,
  formatBytes,
  uniqueStoragePath,
  validateFileUpload,
} from "./image-upload";

describe("media-url egress offloading", () => {
  it("remaps all heavy public Supabase Storage assets to compressed local /media/ WebP paths", () => {
    expect(
      resolveMediaUrl(
        "https://jhrytvbpxftwpasqdybk.supabase.co/storage/v1/object/public/site-media/testimonials/1777905701455-khhk1c.jpg",
      ),
    ).toBe("/media/testimonials/jekan-maurya.webp");

    expect(
      resolveMediaUrl(
        "https://jhrytvbpxftwpasqdybk.supabase.co/storage/v1/object/public/course-thumbnails/instructors/c6f3601f-7b62-4a8a-9b1d-9a0d99b1a897.jpg",
      ),
    ).toBe("/media/instructors/inem-emmanuel.webp");

    expect(
      resolveMediaUrl(
        "https://jhrytvbpxftwpasqdybk.supabase.co/storage/v1/object/public/course-thumbnails/instructors%2Ffauziyah-zakariyah-stock.jpg",
      ),
    ).toBe("/media/instructors/fauziyah-zakariyah.webp");

    expect(
      resolveMediaUrl(
        "https://jhrytvbpxftwpasqdybk.supabase.co/storage/v1/object/public/site-media/pages/1777905132745-frrkll.jpg",
      ),
    ).toBe("/media/pages/business-hero.webp");

    expect(
      resolveMediaUrl(
        "https://jhrytvbpxftwpasqdybk.supabase.co/storage/v1/object/public/course-thumbnails/cloud-engineering-accelerator.png?t=12345",
      ),
    ).toBe("/media/courses/cloud-engineering-accelerator.webp");
  });

  it("strips cache-busting query params on other public Supabase Storage URLs", () => {
    expect(
      resolveMediaUrl(
        "https://jhrytvbpxftwpasqdybk.supabase.co/storage/v1/object/public/course-thumbnails/courses/17700000-abc.webp?t=999",
      ),
    ).toBe(
      "https://jhrytvbpxftwpasqdybk.supabase.co/storage/v1/object/public/course-thumbnails/courses/17700000-abc.webp",
    );
  });

  it("preserves null and empty URLs without fabricating fallback images", () => {
    expect(resolveMediaUrl(null)).toBeNull();
    expect(resolveMediaUrl(undefined)).toBeNull();
    expect(resolveMediaUrl("   ")).toBeNull();
  });
});

describe("image-upload guardrails", () => {
  it("uses 1-year immutable cache control and unique non-overwriting paths", () => {
    expect(IMMUTABLE_CACHE_CONTROL).toBe("31536000");
    const a = uniqueStoragePath("instructors", "webp");
    const b = uniqueStoragePath("instructors", "webp");
    expect(a).toMatch(/^instructors\/\d+-[a-z0-9-]+\.webp$/);
    expect(a).not.toBe(b);
  });

  it("rejects oversized or empty uploads with readable limits", () => {
    const empty = new File([], "empty.pdf", { type: "application/pdf" });
    expect(validateFileUpload(empty, { maxBytes: 1024 })).toMatch(/empty/i);

    const big = new File([new Uint8Array(2048)], "huge.pdf", { type: "application/pdf" });
    expect(validateFileUpload(big, { maxBytes: 1024, label: "Resume" })).toContain("Resume is too large");
    expect(formatBytes(2048)).toBe("2.0 KB");
  });
});

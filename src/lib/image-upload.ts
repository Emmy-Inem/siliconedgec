/**
 * Shared client-side upload compression, size guardrails, and immutable
 * cache-control defaults for Supabase Storage uploads.
 */

export const IMMUTABLE_CACHE_CONTROL = "31536000";

export type ImageUploadPreset = "avatar" | "portrait" | "thumbnail" | "banner";

interface PresetConfig {
  maxDimension: number;
  maxInputBytes: number;
  maxOutputBytes: number;
  quality: number;
}

const IMAGE_PRESETS: Record<ImageUploadPreset, PresetConfig> = {
  avatar: {
    maxDimension: 400,
    maxInputBytes: 5 * 1024 * 1024,
    maxOutputBytes: 200 * 1024,
    quality: 0.82,
  },
  portrait: {
    maxDimension: 640,
    maxInputBytes: 5 * 1024 * 1024,
    maxOutputBytes: 250 * 1024,
    quality: 0.82,
  },
  thumbnail: {
    maxDimension: 1200,
    maxInputBytes: 5 * 1024 * 1024,
    maxOutputBytes: 350 * 1024,
    quality: 0.82,
  },
  banner: {
    maxDimension: 1440,
    maxInputBytes: 8 * 1024 * 1024,
    maxOutputBytes: 450 * 1024,
    quality: 0.8,
  },
};

export interface PreparedImageUpload {
  file: File;
  ext: string;
  contentType: string;
  originalBytes: number;
  compressedBytes: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function uniqueStoragePath(prefix: string, ext: string): string {
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, "");
  const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "bin";
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 10);
  const stamp = `${Date.now()}-${rand}`;
  return cleanPrefix ? `${cleanPrefix}/${stamp}.${cleanExt}` : `${stamp}.${cleanExt}`;
}

export function validateFileUpload(
  file: File,
  options: { maxBytes: number; label?: string },
): string | null {
  if (!file) return "Please choose a file.";
  if (file.size <= 0) return "The selected file is empty.";
  if (file.size > options.maxBytes) {
    const what = options.label ?? "File";
    return `${what} is too large (${formatBytes(file.size)}). Maximum allowed size is ${formatBytes(options.maxBytes)}.`;
  }
  return null;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode the selected image."));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Validates, resizes, and compresses a browser image file to WebP (with JPEG
 * fallback) before uploading to Storage so multi-megabyte raw images never
 * enter a public bucket.
 */
export async function prepareImageForUpload(
  file: File,
  preset: ImageUploadPreset = "thumbnail",
): Promise<PreparedImageUpload> {
  const cfg = IMAGE_PRESETS[preset];

  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPG, PNG, or WebP).");
  }
  const sizeErr = validateFileUpload(file, { maxBytes: cfg.maxInputBytes, label: "Image" });
  if (sizeErr) throw new Error(sizeErr);

  // Preserve vector SVGs and animated GIFs without rasterizing, under strict size caps.
  if (file.type === "image/svg+xml") {
    if (file.size > 500 * 1024) throw new Error("SVG files must be 500 KB or smaller.");
    return {
      file,
      ext: "svg",
      contentType: "image/svg+xml",
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }
  if (file.type === "image/gif") {
    if (file.size > 2 * 1024 * 1024) throw new Error("GIF files must be 2 MB or smaller.");
    return {
      file,
      ext: "gif",
      contentType: "image/gif",
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }

  // Non-DOM / test environments fall back cleanly to the validated original file.
  if (typeof document === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    return {
      file,
      ext,
      contentType: file.type || "image/jpeg",
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }

  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, cfg.maxDimension / Math.max(srcW, srcH, 1));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to optimize image in this browser.");
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let mimeType = "image/webp";
  let ext = "webp";
  let quality = cfg.quality;
  let blob = await canvasToBlob(canvas, mimeType, quality);

  // Fallback to JPEG if the browser does not support canvas WebP encoding.
  if (!blob || blob.type !== "image/webp") {
    mimeType = "image/jpeg";
    ext = "jpg";
    blob = await canvasToBlob(canvas, mimeType, quality);
  }

  // Step down quality once or twice if the compressed output still exceeds the cap.
  while (blob && blob.size > cfg.maxOutputBytes && quality > 0.52) {
    quality = Math.max(0.5, quality - 0.12);
    const smaller = await canvasToBlob(canvas, mimeType, quality);
    if (!smaller || smaller.size >= blob.size) break;
    blob = smaller;
  }

  if (!blob) {
    throw new Error("Could not compress the selected image.");
  }

  // If the original was already smaller WebP/JPEG within bounds, keep the smaller payload.
  const keepOriginal =
    scale === 1 &&
    (file.type === "image/webp" || file.type === "image/jpeg") &&
    file.size <= blob.size &&
    file.size <= cfg.maxOutputBytes;

  if (keepOriginal) {
    const origExt = file.type === "image/webp" ? "webp" : "jpg";
    return {
      file,
      ext: origExt,
      contentType: file.type,
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }

  if (blob.size > cfg.maxOutputBytes * 1.5) {
    throw new Error(
      `Compressed image is still ${formatBytes(blob.size)}. Please choose a smaller image.`,
    );
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  const compressedFile = new File([blob], `${baseName}.${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    ext,
    contentType: mimeType,
    originalBytes: file.size,
    compressedBytes: compressedFile.size,
  };
}

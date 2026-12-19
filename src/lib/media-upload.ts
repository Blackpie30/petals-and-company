import type { MediaAssetRole, UploadedMediaAssetDTO } from "@/contracts";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

const ALLOWED_RASTER_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export interface ImageUploadOptions {
  role: MediaAssetRole;
  allowSvg?: boolean;
  maxDimension?: number;
  quality?: number;
  altText?: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read SVG file."));
    reader.readAsText(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid or corrupted image file."));
    img.src = src;
  });
}

export function validateImageFileMetadata(
  file: Pick<File, "name" | "type" | "size">,
  allowSvg = false
): { valid: true } | { valid: false; error: string } {
  if (file.size <= 0) {
    return { valid: false, error: "Selected file is empty." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: "File exceeds the 8 MB upload limit. Please choose a smaller image.",
    };
  }
  if (file.type === "image/svg+xml") {
    if (!allowSvg) {
      return {
        valid: false,
        error:
          "SVG files are only allowed for brand logos. Please upload JPEG, PNG, WebP, or AVIF.",
      };
    }
    return { valid: true };
  }
  if (!ALLOWED_RASTER_MIMES.has(file.type)) {
    return {
      valid: false,
      error:
        "Unsupported file type. Allowed formats: JPEG, PNG, WebP, and AVIF.",
    };
  }
  return { valid: true };
}

/**
 * Validates and compresses uploaded images in browser Canvas (WebP) so mock
 * `localStorage` stays safely under quota while preserving sharp high-DPI previews.
 * In Stage B, this adapter swaps cleanly to an S3 Presigned POST upload.
 */
export async function processAndValidateImageUpload(
  file: File,
  options: ImageUploadOptions
): Promise<UploadedMediaAssetDTO> {
  const check = validateImageFileMetadata(file, Boolean(options.allowSvg));
  if (!check.valid) {
    throw new Error(check.error);
  }

  const nowIso = new Date().toISOString();
  const id = `media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  if (file.type === "image/svg+xml") {
    const svgText = await readFileAsText(file);
    if (
      /<script\b/i.test(svgText) ||
      /\son[a-z]+\s*=/i.test(svgText) ||
      /javascript:/i.test(svgText)
    ) {
      throw new Error(
        "SVG contains unsafe script or event-handler attributes and was rejected."
      );
    }
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    return {
      id,
      file_name: file.name,
      mime_type: "image/svg+xml",
      size_bytes: file.size,
      data_url: encoded,
      alt_text: options.altText ?? file.name.replace(/\.[^.]+$/, ""),
      role: options.role,
      created_at: nowIso,
    };
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (typeof document === "undefined") {
    return {
      id,
      file_name: file.name,
      mime_type: file.type as UploadedMediaAssetDTO["mime_type"],
      size_bytes: file.size,
      data_url: rawDataUrl,
      alt_text: options.altText ?? file.name.replace(/\.[^.]+$/, ""),
      role: options.role,
      created_at: nowIso,
    };
  }

  const img = await loadImageElement(rawDataUrl);
  const maxDim =
    options.maxDimension ??
    (options.role === "HERO_DESKTOP" || options.role === "HERO_MOBILE"
      ? 1600
      : 960);

  let targetWidth = img.naturalWidth || 800;
  let targetHeight = img.naturalHeight || 1000;

  if (targetWidth > maxDim || targetHeight > maxDim) {
    const scale = Math.min(maxDim / targetWidth, maxDim / targetHeight);
    targetWidth = Math.max(1, Math.round(targetWidth * scale));
    targetHeight = Math.max(1, Math.round(targetHeight * scale));
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize browser image canvas.");
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const quality = options.quality ?? 0.82;
  let compressedDataUrl = canvas.toDataURL("image/webp", quality);
  let outputMime: UploadedMediaAssetDTO["mime_type"] = "image/webp";

  if (!compressedDataUrl.startsWith("data:image/webp")) {
    compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
    outputMime = "image/jpeg";
  }

  return {
    id,
    file_name: file.name,
    mime_type: outputMime,
    size_bytes: Math.round((compressedDataUrl.length * 3) / 4),
    data_url: compressedDataUrl,
    width: targetWidth,
    height: targetHeight,
    alt_text: options.altText ?? file.name.replace(/\.[^.]+$/, ""),
    role: options.role,
    created_at: nowIso,
  };
}

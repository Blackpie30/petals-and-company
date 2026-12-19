"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { MediaAssetRole, ProductDetailDTO } from "@/contracts";
import { processAndValidateImageUpload } from "@/lib/media-upload";

const LazyImageAdjustModal = dynamic(
  () =>
    import("@/components/admin/ImageAdjustModal").then(
      (mod) => mod.ImageAdjustModal
    ),
  { ssr: false }
);

export function MediaDropzoneUploader({
  label,
  helperText,
  role,
  allowSvg = false,
  multiple = false,
  onUploaded,
  testId,
}: {
  label: string;
  helperText?: string;
  role: MediaAssetRole;
  allowSvg?: boolean;
  multiple?: boolean;
  onUploaded: (urls: Array<{ url: string; alt: string; fileName: string }>) => void;
  testId?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setProcessing(true);
    try {
      const files = Array.from(fileList);
      const results: Array<{ url: string; alt: string; fileName: string }> = [];
      for (const file of files) {
        const asset = await processAndValidateImageUpload(file, {
          role,
          allowSvg,
        });
        results.push({
          url: asset.data_url,
          alt: asset.alt_text,
          fileName: asset.file_name,
        });
      }
      onUploaded(results);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to process selected image."
      );
    } finally {
      setProcessing(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-center transition-colors duration-150 ${
          dragging
            ? "border-brand-anchor bg-brand-blush/20"
            : "border-border-input/50 bg-canvas hover:border-brand-mauve"
        }`}
      >
        <p className="text-xs font-semibold text-ink-heading">{label}</p>
        {helperText && (
          <p className="text-xs text-ink-muted">{helperText}</p>
        )}
        <input
          ref={inputRef}
          type="file"
          data-testid={testId}
          accept={
            allowSvg
              ? "image/jpeg,image/png,image/webp,image/avif,image/svg+xml"
              : "image/jpeg,image/png,image/webp,image/avif"
          }
          multiple={multiple}
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
        />
        <button
          type="button"
          disabled={processing}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-10 items-center justify-center rounded-full border border-brand-anchor bg-surface-elevated px-4 text-xs font-semibold text-brand-anchor transition-colors duration-150 hover:bg-surface-card disabled:opacity-50"
        >
          {processing ? "Compressing & Checking…" : "Choose Image File"}
        </button>
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="rounded-xl border border-semantic-error/30 bg-semantic-error-bg px-3 py-2 text-xs font-semibold text-semantic-error"
        >
          {errorMsg}
        </p>
      )}
    </div>
  );
}

type ProductMediaItem = ProductDetailDTO["media"][number];

export function ProductGalleryManager({
  media,
  onChange,
}: {
  media: ProductMediaItem[];
  onChange: (nextMedia: ProductMediaItem[]) => void;
}) {
  const [adjustState, setAdjustState] = useState<{
    sourceUrl: string;
    fileName: string;
    altText: string;
    replaceIndex: number | null;
  } | null>(null);

  function normalizeOrder(items: ProductMediaItem[]): ProductMediaItem[] {
    return items.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
      shot_role:
        idx === 0
          ? "HERO_FRONT"
          : item.shot_role === "HERO_FRONT"
            ? "THREE_QUARTER"
            : item.shot_role,
    }));
  }

  function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= media.length) return;
    const copy = [...media];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed!);
    onChange(normalizeOrder(copy));
  }

  function makeCover(index: number) {
    if (index === 0) return;
    const copy = [...media];
    const [selected] = copy.splice(index, 1);
    copy.unshift(selected!);
    onChange(normalizeOrder(copy));
  }

  function removeItem(index: number) {
    const next = media.filter((_, idx) => idx !== index);
    onChange(normalizeOrder(next));
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wider uppercase text-ink-heading">
          Inventory Product Gallery ({media.length})
        </p>
        <span className="text-xs text-ink-muted">First photo = Cover</span>
      </div>

      <MediaDropzoneUploader
        label="Drag & drop or upload product photos"
        helperText="JPEG, PNG, WebP, or AVIF (max 8 MB, auto-optimized to WebP)"
        role="GALLERY"
        multiple
        testId="product-media-upload-input"
        onUploaded={(uploaded) => {
          const first = uploaded[0];
          if (uploaded.length === 1 && first) {
            // Automatically open the 4:5 Studio Picture Adjuster for single product uploads
            setAdjustState({
              sourceUrl: first.url,
              fileName: first.fileName,
              altText: first.alt || "Petals and Company Garment",
              replaceIndex: null,
            });
            return;
          }
          const appended: ProductMediaItem[] = uploaded.map((item, i) => ({
            id: `upload-${Date.now()}-${i}`,
            color_display_name: media[0]?.color_display_name ?? "Studio Default",
            media_type: "IMAGE",
            url: item.url,
            s3_object_key: `uploads/${item.fileName}`,
            alt_text: item.alt || "Petals and Company Garment",
            shot_role:
              media.length === 0 && i === 0 ? "HERO_FRONT" : "THREE_QUARTER",
            aspect_ratio: "4:5",
            sort_order: media.length + i + 1,
          }));
          onChange(normalizeOrder([...media, ...appended]));
        }}
      />

      {media.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {media.map((item, idx) => (
            <div
              key={`${item.id}-${idx}`}
              className="flex flex-col gap-2 rounded-xl border border-border-hairline bg-surface-elevated p-2"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-surface-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.alt_text}
                  className="h-full w-full object-cover"
                />
                {idx === 0 && (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-brand-anchor px-2 py-0.5 text-xs font-semibold text-ink-inverse">
                    Cover
                  </span>
                )}
              </div>

              <input
                type="text"
                value={item.alt_text}
                aria-label="Image alt text"
                onChange={(e) => {
                  const next = [...media];
                  next[idx] = { ...item, alt_text: e.target.value };
                  onChange(next);
                }}
                placeholder="Alt description"
                className="min-h-8 rounded-lg border border-border-input/50 bg-canvas px-2 text-xs text-ink-body"
              />

              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label="Move image left"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border-hairline text-xs font-semibold text-ink-heading disabled:opacity-40"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={idx === media.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label="Move image right"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border-hairline text-xs font-semibold text-ink-heading disabled:opacity-40"
                  >
                    →
                  </button>
                </div>

                {idx !== 0 && (
                  <button
                    type="button"
                    onClick={() => makeCover(idx)}
                    className="rounded-full bg-brand-blush/45 px-2 py-0.5 text-xs font-semibold text-brand-anchor hover:bg-brand-blush"
                  >
                    Set Cover
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setAdjustState({
                      sourceUrl: item.url,
                      fileName: item.s3_object_key.split("/").pop() || "image.webp",
                      altText: item.alt_text,
                      replaceIndex: idx,
                    })
                  }
                  data-testid={`product-media-adjust-${idx}`}
                  className="rounded-full border border-border-hairline bg-canvas px-2 py-0.5 text-xs font-semibold text-ink-heading hover:bg-brand-blush/30"
                >
                  Adjust
                </button>

                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  aria-label="Delete image"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-semantic-error-bg text-xs font-semibold text-semantic-error"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {adjustState && (
        <LazyImageAdjustModal
          open
          sourceUrl={adjustState.sourceUrl}
          fileName={adjustState.fileName}
          initialAlt={adjustState.altText}
          onCancel={() => setAdjustState(null)}
          onApply={(res) => {
            if (adjustState.replaceIndex !== null) {
              const copy = [...media];
              const target = copy[adjustState.replaceIndex];
              if (target) {
                copy[adjustState.replaceIndex] = {
                  ...target,
                  url: res.url,
                  alt_text: res.alt,
                };
                onChange(normalizeOrder(copy));
              }
            } else {
              const added: ProductMediaItem = {
                id: `upload-${Date.now()}`,
                color_display_name:
                  media[0]?.color_display_name ?? "Studio Default",
                media_type: "IMAGE",
                url: res.url,
                s3_object_key: `uploads/${res.fileName}`,
                alt_text: res.alt,
                shot_role: media.length === 0 ? "HERO_FRONT" : "THREE_QUARTER",
                aspect_ratio: "4:5",
                sort_order: media.length + 1,
              };
              onChange(normalizeOrder([...media, added]));
            }
            setAdjustState(null);
          }}
        />
      )}
    </div>
  );
}

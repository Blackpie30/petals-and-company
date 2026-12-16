"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  FilmIcon,
  ImagesIcon,
  MessageCircleIcon,
  PauseIcon,
  PlayIcon,
  ShareIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "./PdpIcons";
import type { ProductMediaDTO } from "@/contracts";

export interface MediaGalleryLabels {
  photosTab: string;
  drapeReelTab: string;
  zoomTrigger: string;
  zoomModalTitle: string;
  zoomOut: string;
  zoomIn: string;
  shareLabel: string;
  shareWhatsApp: string;
  shareCopyLink: string;
  shareCopiedToast: string;
  drapeReelPlay: string;
  drapeReelPlaying: string;
  close: string;
}

interface MediaGalleryViewProps {
  productTitle: string;
  productSlug: string;
  media: ReadonlyArray<ProductMediaDTO>;
  labels: MediaGalleryLabels;
  previewMode?: boolean;
  onZoomOpen?: () => void;
  onVideoPlay?: () => void;
  onShare?: (channel: "WHATSAPP" | "COPY_LINK" | "NATIVE_SHARE") => void;
}

export function MediaGalleryView({
  productTitle,
  productSlug,
  media,
  labels,
  previewMode = false,
  onZoomOpen,
  onVideoPlay,
  onShare,
}: MediaGalleryViewProps) {
  const photos = useMemo(
    () =>
      media
        .filter((item) => item.media_type === "IMAGE")
        .sort((a, b) => a.sort_order - b.sort_order),
    [media]
  );
  const drapeReels = useMemo(
    () =>
      media
        .filter((item) => item.media_type === "VIDEO_HLS")
        .sort((a, b) => a.sort_order - b.sort_order),
    [media]
  );

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<"photos" | "video">("photos");
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState<1 | 2 | 3>(2);
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const [reelProgressPct, setReelProgressPct] = useState(0);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);

  const activePhoto = photos[selectedIndex] ?? photos[0] ?? media[0];
  const activeReel = drapeReels[0];
  const hasDrapeReel = Boolean(activeReel);

  useEffect(() => {
    if (!isPlayingReel) return;
    const timer = window.setInterval(() => {
      setReelProgressPct((prev) => (prev >= 100 ? 0 : prev + 12.5));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlayingReel]);

  useEffect(() => {
    if (!isZoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsZoomOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isZoomOpen]);

  const handleOpenZoom = () => {
    setZoomScale(2);
    setIsZoomOpen(true);
    if (!previewMode) {
      onZoomOpen?.();
    }
  };

  const handleTogglePlayReel = () => {
    const next = !isPlayingReel;
    setIsPlayingReel(next);
    if (next && !previewMode) {
      onVideoPlay?.();
    }
  };

  const buildShareUrl = () => {
    if (typeof window === "undefined") {
      return `https://petalsandcompany.in/en/p/${productSlug}?utm_source=pdp_share`;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("utm_source", "pdp_share");
    return url.toString();
  };

  const handleShareButtonClick = async () => {
    if (previewMode) return;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: productTitle,
          url: buildShareUrl(),
        });
        onShare?.("NATIVE_SHARE");
        return;
      } catch {
        // User cancelled native share or desktop browser fallback -> open quick share menu
      }
    }
    setShareMenuOpen((prev) => !prev);
  };

  const handleCopyLink = async () => {
    if (previewMode) return;
    const shareUrl = buildShareUrl();
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // Clipboard fallback silently handled
    }
    onShare?.("COPY_LINK");
    setShareMenuOpen(false);
    setCopiedToast(true);
    window.setTimeout(() => setCopiedToast(false), 2600);
  };

  const handleWhatsAppShare = () => {
    if (previewMode) return;
    onShare?.("WHATSAPP");
    setShareMenuOpen(false);
    const shareUrl = buildShareUrl();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${productTitle} — ${shareUrl}`)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const zoomWidthClass =
    zoomScale === 3
      ? "scale-150 cursor-zoom-out"
      : zoomScale === 2
        ? "scale-125 cursor-zoom-in"
        : "scale-100 cursor-zoom-in";

  return (
    <div className="space-y-3" data-testid="pdp-media-gallery">
      {hasDrapeReel && (
        <div
          role="tablist"
          aria-label={productTitle}
          className="inline-flex rounded-sm border border-border-hairline bg-surface-card p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "photos"}
            onClick={() => {
              setActiveTab("photos");
              setIsPlayingReel(false);
            }}
            data-testid="pdp-tab-photos"
            className={`inline-flex min-h-11 items-center gap-2 rounded-sm px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === "photos"
                ? "bg-brand-anchor text-ink-inverse"
                : "text-ink-body hover:bg-surface-elevated"
            }`}
          >
            <ImagesIcon className="h-4 w-4" />
            <span>{labels.photosTab}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "video"}
            onClick={() => setActiveTab("video")}
            data-testid="pdp-tab-drape-reel"
            className={`inline-flex min-h-11 items-center gap-2 rounded-sm px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === "video"
                ? "bg-brand-anchor text-ink-inverse"
                : "text-ink-body hover:bg-surface-elevated"
            }`}
          >
            <FilmIcon className="h-4 w-4" />
            <span>{labels.drapeReelTab}</span>
          </button>
        </div>
      )}

      <div className="relative overflow-hidden rounded-sm border border-border-hairline bg-surface-elevated">
        <button
          type="button"
          onClick={handleShareButtonClick}
          aria-label={labels.shareLabel}
          data-testid="pdp-share-button"
          className="absolute top-3 right-3 z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-hairline bg-surface-elevated text-ink-heading shadow-card-hover transition-colors hover:bg-brand-teal-tint"
        >
          <ShareIcon className="h-4 w-4" />
        </button>

        {shareMenuOpen && !previewMode && (
          <div
            role="menu"
            data-testid="pdp-share-menu"
            className="absolute top-16 right-3 z-20 flex w-56 flex-col gap-1 rounded-md border border-border-hairline bg-surface-elevated p-2 shadow-modal"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleWhatsAppShare}
              data-testid="pdp-share-whatsapp"
              className="flex min-h-11 items-center gap-2.5 rounded-sm px-3 py-2 text-left text-xs font-medium text-ink-body transition-colors hover:bg-brand-teal-tint"
            >
              <MessageCircleIcon className="h-4 w-4 text-semantic-success" />
              <span>{labels.shareWhatsApp}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleCopyLink}
              data-testid="pdp-share-copy"
              className="flex min-h-11 items-center gap-2.5 rounded-sm px-3 py-2 text-left text-xs font-medium text-ink-body transition-colors hover:bg-brand-teal-tint"
            >
              <CopyIcon className="h-4 w-4 text-brand-teal-link" />
              <span>{labels.shareCopyLink}</span>
            </button>
          </div>
        )}

        {activeTab === "photos" && activePhoto ? (
          <div className="group relative aspect-4/5 w-full overflow-hidden bg-surface-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePhoto.url}
              alt={activePhoto.alt_text}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <button
              type="button"
              onClick={handleOpenZoom}
              data-testid="pdp-zoom-trigger"
              className="absolute right-3 bottom-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-border-hairline bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-ink-heading shadow-card-hover transition-colors hover:bg-brand-teal-tint"
            >
              <ZoomInIcon className="h-4 w-4 text-brand-teal-link" />
              <span>{labels.zoomTrigger}</span>
            </button>
          </div>
        ) : activeReel ? (
          <div
            data-testid="pdp-drape-reel-stage"
            className="relative flex aspect-4/5 w-full flex-col justify-between overflow-hidden bg-brand-anchor text-ink-inverse"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/catalog/SKD26AW0142-drape.svg"
              alt={activeReel.alt_text}
              className={`h-full w-full object-cover transition-transform duration-1000 ${
                isPlayingReel ? "scale-105" : "scale-100"
              }`}
            />
            <div className="absolute inset-x-0 bottom-0 space-y-2 bg-brand-anchor/90 p-4">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleTogglePlayReel}
                  data-testid="pdp-drape-play-btn"
                  className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-cta-primary px-4 py-2 text-xs font-semibold text-ink-inverse transition-colors hover:bg-cta-hover"
                >
                  {isPlayingReel ? (
                    <PauseIcon className="h-4 w-4" />
                  ) : (
                    <PlayIcon className="h-4 w-4" />
                  )}
                  <span>
                    {isPlayingReel ? labels.drapeReelPlaying : labels.drapeReelPlay}
                  </span>
                </button>
                <span className="price-tabular text-xs text-brand-cobalt">
                  0:08 HLS
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas/20">
                <div
                  className="h-full bg-brand-cobalt transition-all duration-300"
                  style={{ width: `${reelProgressPct}%` }}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((photo, idx) => {
            const isSelected = activeTab === "photos" && idx === selectedIndex;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => {
                  setActiveTab("photos");
                  setIsPlayingReel(false);
                  setSelectedIndex(idx);
                }}
                aria-label={photo.alt_text}
                aria-pressed={isSelected}
                className={`relative aspect-4/5 min-h-11 w-16 shrink-0 overflow-hidden rounded-sm border transition-colors ${
                  isSelected
                    ? "border-2 border-brand-anchor"
                    : "border-border-hairline opacity-75 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.alt_text}
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}

      {isZoomOpen && activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-zoom-modal-title"
          data-testid="pdp-zoom-modal"
          className="fixed inset-0 z-70 flex items-center justify-center bg-brand-anchor/75 p-4"
        >
          <div className="relative flex max-h-screen w-full max-w-3xl flex-col overflow-hidden rounded-md bg-surface-elevated shadow-modal">
            <div className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
              <h2
                id="pdp-zoom-modal-title"
                className="font-display text-base font-semibold text-ink-heading"
              >
                {labels.zoomModalTitle}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setZoomScale((prev) => (prev === 3 ? 2 : 1))
                  }
                  disabled={zoomScale === 1}
                  aria-label={labels.zoomOut}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline text-ink-body hover:bg-brand-teal-tint disabled:opacity-40"
                >
                  <ZoomOutIcon className="h-4 w-4" />
                </button>
                <span className="price-tabular min-w-11 text-center text-xs font-semibold text-ink-heading">
                  {zoomScale}x
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setZoomScale((prev) => (prev === 1 ? 2 : 3))
                  }
                  disabled={zoomScale === 3}
                  aria-label={labels.zoomIn}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline text-ink-body hover:bg-brand-teal-tint disabled:opacity-40"
                >
                  <ZoomInIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(false)}
                  aria-label={labels.close}
                  data-testid="pdp-zoom-close"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline text-ink-body hover:bg-brand-teal-tint"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-center overflow-auto bg-surface-card p-6">
              <button
                type="button"
                onClick={() =>
                  setZoomScale((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1))
                }
                aria-label={labels.zoomIn}
                className="overflow-hidden rounded-sm border border-border-hairline bg-surface-elevated"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePhoto.url}
                  alt={activePhoto.alt_text}
                  className={`aspect-4/5 w-full max-w-md object-cover transition-transform duration-300 ${zoomWidthClass}`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {copiedToast && (
        <div
          role="status"
          data-testid="pdp-share-toast"
          className="fixed right-4 bottom-20 z-80 inline-flex items-center gap-2 rounded-sm bg-brand-anchor px-4 py-3 text-xs font-semibold text-ink-inverse shadow-modal md:bottom-6"
        >
          <CheckIcon className="h-4 w-4 text-brand-cobalt" />
          <span>{labels.shareCopiedToast}</span>
        </div>
      )}
    </div>
  );
}

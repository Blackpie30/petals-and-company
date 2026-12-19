"use client";

import { useEffect, useRef } from "react";
import type { BannerDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";

export interface HeroBannerViewProps {
  banner: BannerDTO;
  previewMode?: boolean;
  swipeHintLabel?: string;
}

function getHeadroomMarginClass(cropPct: number | undefined): string {
  const pct = cropPct ?? 18;
  if (pct >= 22) return "-mt-14 md:-mt-24";
  if (pct >= 12) return "-mt-10 md:-mt-16";
  if (pct > 0) return "-mt-5 md:-mt-8";
  return "mt-0";
}

function getFocalObjectClass(
  focalPoint: BannerDTO["focal_point"]
): string {
  if (focalPoint === "BOTTOM") return "object-bottom";
  if (focalPoint === "CENTER") return "object-center";
  return "object-top";
}

export function HeroBannerView({
  banner,
  previewMode = false,
  swipeHintLabel = "Swipe to explore all 8 looks",
}: HeroBannerViewProps) {
  const primaryHref = banner.cta_href || "/c/all";
  const desktopMediaUrl = banner.media_url || "/images/hero-lineup.jpg";
  const mobileMediaUrl = banner.mobile_media_url || null;
  const edgeBlend = banner.edge_blend !== false;
  const headroomClass = getHeadroomMarginClass(banner.headroom_crop_pct);
  const focalClass = getFocalObjectClass(banner.focal_point);

  const mobileStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mobileStripRef.current;
    if (!el || mobileMediaUrl) return;
    // Center the panoramic 8-model strip initially on mobile screens
    const centerOffset = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
    el.scrollLeft = centerOffset;
  }, [mobileMediaUrl, desktopMediaUrl]);

  const titleLines = (banner.title ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <section
      aria-label={banner.title || "Petals and Company Hero"}
      className="relative w-full overflow-x-clip bg-canvas pt-8 md:pt-12"
    >
      {/* Centered Editorial Copy Stack (Sable Composition) */}
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 text-center md:px-8">
        {banner.overline && banner.overline.trim().length > 0 && (
          <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
            {banner.overline}
          </p>
        )}

        {titleLines.length > 0 && (
          <h1 className="mt-3 font-display text-4xl leading-none font-semibold tracking-tight text-ink-heading sm:text-5xl md:text-6xl lg:text-7xl">
            {titleLines.map((line, index) => (
              <span key={`${line}-${index}`} className="block">
                {line}
              </span>
            ))}
          </h1>
        )}

        {banner.body && banner.body.trim().length > 0 && (
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-muted md:text-base">
            {banner.body}
          </p>
        )}

        {banner.cta_label && banner.cta_label.trim().length > 0 && (
          <div className="mt-6">
            {previewMode ? (
              <span
                aria-disabled="true"
                className="inline-flex min-h-12 cursor-default items-center justify-center rounded-full bg-cta-primary px-8 text-xs font-semibold tracking-widest uppercase text-ink-inverse shadow-card-hover"
              >
                {banner.cta_label}
              </span>
            ) : (
              <Link
                href={primaryHref}
                className="inline-flex min-h-12 items-center justify-center rounded-full bg-cta-primary px-8 text-xs font-semibold tracking-widest uppercase text-ink-inverse shadow-card-hover transition-colors duration-150 hover:bg-cta-hover active:bg-cta-active"
              >
                {banner.cta_label}
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Desktop & Tablet: Borderless Seamless Studio Lineup */}
      <div
        className={`relative hidden w-full overflow-hidden bg-canvas md:block ${headroomClass}`}
      >
        <div className="relative mx-auto w-full max-w-screen-2xl px-4 lg:px-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={desktopMediaUrl}
            alt={banner.title || "Petals and Company Studio Lineup"}
            width={1024}
            height={640}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            className={`block w-full object-cover ${focalClass} ${
              edgeBlend ? "hero-seamless-mask" : ""
            }`}
          />
        </div>
      </div>

      {/* Mobile: Dedicated Mobile Upload OR Touch-Swipeable Panoramic Strip */}
      <div className={`relative mt-2 w-full md:hidden ${headroomClass}`}>
        {mobileMediaUrl ? (
          <div className="relative w-full overflow-hidden bg-canvas">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mobileMediaUrl}
              alt={banner.title || "Petals and Company Studio Lineup"}
              width={720}
              height={960}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className={`aspect-3/4 w-full object-cover ${focalClass} ${
                edgeBlend ? "hero-seamless-mask" : ""
              }`}
            />
          </div>
        ) : (
          <div className="relative w-full bg-canvas">
            <div
              ref={mobileStripRef}
              aria-label={swipeHintLabel}
              className="scrollbar-none flex w-full snap-x snap-mandatory overflow-x-auto scroll-smooth px-4"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={desktopMediaUrl}
                alt={banner.title || "Petals and Company Studio Lineup"}
                width={1024}
                height={640}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className={`block h-96 w-auto max-w-none shrink-0 snap-center object-contain ${
                  edgeBlend ? "hero-seamless-mask" : ""
                }`}
              />
            </div>
            <div className="pointer-events-none flex justify-center pb-2">
              <span className="rounded-full border border-border-hairline bg-surface-elevated/90 px-3 py-1 text-xs font-medium text-ink-muted shadow-card-hover">
                ← {swipeHintLabel} →
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

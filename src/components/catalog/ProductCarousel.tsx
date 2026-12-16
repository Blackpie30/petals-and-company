"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import type { ProductCardDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";
import { ProductCard } from "./ProductCard";

interface ProductCarouselProps {
  title: string;
  subtitle?: string;
  viewAllHref?: string;
  items: ProductCardDTO[];
}

export function ProductCarousel({
  title,
  subtitle,
  viewAllHref,
  items,
}: ProductCarouselProps) {
  const tCatalog = useTranslations("catalog");
  const trackRef = useRef<HTMLDivElement>(null);

  function scrollByDirection(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const distance = Math.max(280, Math.floor(track.clientWidth * 0.75));
    track.scrollBy({ left: direction * distance, behavior: "smooth" });
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink-heading md:text-3xl">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand-teal-link underline-offset-4 hover:underline"
            >
              {tCatalog("viewAll")}
            </Link>
          )}
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            aria-label={tCatalog("prevSlide")}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-border-hairline bg-surface-elevated text-brand-anchor transition-colors duration-150 hover:bg-surface-card"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => scrollByDirection(1)}
            aria-label={tCatalog("nextSlide")}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-border-hairline bg-surface-elevated text-brand-anchor transition-colors duration-150 hover:bg-surface-card"
          >
            →
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:gap-6"
      >
        {items.map((item) => (
          <div key={item.id} className="w-64 shrink-0 snap-start sm:w-72">
            <ProductCard item={item} />
          </div>
        ))}
      </div>
    </section>
  );
}

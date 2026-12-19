"use client";

import { useRef } from "react";
import type { HomepageSectionDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";
import { ProductCard } from "./ProductCard";
import { ProductCardView, type ProductCardLabels } from "./ProductCardView";

export interface HomepageSectionViewProps {
  section: HomepageSectionDTO;
  labels: {
    viewAll: string;
    prevSlide: string;
    nextSlide: string;
    cardLabels: ProductCardLabels;
  };
  previewMode?: boolean;
}

export function HomepageSectionView({
  section,
  labels,
  previewMode = false,
}: HomepageSectionViewProps) {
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
            {section.title}
          </h2>
          {section.subtitle && (
            <p className="mt-1 text-sm text-ink-muted">{section.subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {section.view_all_href &&
            (previewMode ? (
              <span
                aria-disabled="true"
                className="inline-flex min-h-11 cursor-default items-center px-2 text-sm font-semibold text-brand-teal-link"
              >
                {labels.viewAll}
              </span>
            ) : (
              <Link
                href={section.view_all_href}
                className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand-teal-link underline-offset-4 hover:underline"
              >
                {labels.viewAll}
              </Link>
            ))}

          {section.layout_mode === "CAROUSEL" && (
            <>
              <button
                type="button"
                onClick={() => scrollByDirection(-1)}
                aria-label={labels.prevSlide}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-border-hairline bg-surface-elevated text-brand-anchor transition-colors duration-150 hover:bg-surface-card"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => scrollByDirection(1)}
                aria-label={labels.nextSlide}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-border-hairline bg-surface-elevated text-brand-anchor transition-colors duration-150 hover:bg-surface-card"
              >
                →
              </button>
            </>
          )}
        </div>
      </div>

      {section.layout_mode === "GRID" ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
          {section.items.map((entry) => {
            const cardItem = {
              ...entry.product,
              is_featured: entry.is_featured_badge || entry.product.is_featured,
            };
            return previewMode ? (
              <ProductCardView
                key={entry.id}
                item={cardItem}
                labels={labels.cardLabels}
                previewMode
              />
            ) : (
              <ProductCard key={entry.id} item={cardItem} />
            );
          })}
        </div>
      ) : (
        <div
          ref={trackRef}
          className="scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:gap-6"
        >
          {section.items.map((entry) => {
            const cardItem = {
              ...entry.product,
              is_featured: entry.is_featured_badge || entry.product.is_featured,
            };
            return (
              <div key={entry.id} className="w-64 shrink-0 snap-start sm:w-72">
                {previewMode ? (
                  <ProductCardView
                    item={cardItem}
                    labels={labels.cardLabels}
                    previewMode
                  />
                ) : (
                  <ProductCard item={cardItem} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

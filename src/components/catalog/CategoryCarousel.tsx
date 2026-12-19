"use client";

import { useRef } from "react";
import type { CategoryDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";

interface CategoryCarouselProps {
  categories: CategoryDTO[];
  overline: string;
  title: string;
  subtitle: string;
  prevLabel: string;
  nextLabel: string;
  exploreLabel: string;
}

export function CategoryCarousel({
  categories,
  overline,
  title,
  subtitle,
  prevLabel,
  nextLabel,
  exploreLabel,
}: CategoryCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.floor(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: "smooth" });
  };

  return (
    <section
      aria-labelledby="category-carousel-heading"
      className="flex flex-col gap-5"
      data-testid="storefront-category-carousel"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
            {overline}
          </p>
          <h2
            id="category-carousel-heading"
            className="mt-1 font-display text-2xl font-semibold text-ink-heading md:text-3xl"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollTrack(-1)}
            aria-label={prevLabel}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-hairline bg-surface-elevated text-brand-anchor transition-colors duration-200 hover:bg-brand-teal-tint"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => scrollTrack(1)}
            aria-label={nextLabel}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-hairline bg-surface-elevated text-brand-anchor transition-colors duration-200 hover:bg-brand-teal-tint"
          >
            →
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 scroll-smooth"
      >
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/c/${cat.slug}`}
            data-testid={`category-carousel-card-${cat.slug}`}
            className="group flex w-44 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border-hairline bg-surface-elevated transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover sm:w-52 md:w-56"
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-t-2xl bg-surface-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cat.image_url ?? "/images/catalog/SKD26AW0142-hero.svg"}
                alt={cat.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-350 group-hover:scale-105"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between gap-1 p-3.5">
              {cat.piece_badge && (
                <span className="w-fit rounded-full bg-brand-teal-tint px-2.5 py-0.5 text-xs font-semibold text-brand-teal-link">
                  {cat.piece_badge}
                </span>
              )}
              <h3 className="font-display text-lg leading-snug font-semibold text-ink-heading">
                {cat.name}
              </h3>
              <span className="text-xs font-semibold text-brand-teal-link group-hover:underline">
                {exploreLabel} →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

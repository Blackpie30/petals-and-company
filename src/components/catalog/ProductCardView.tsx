"use client";

import { useState } from "react";
import type { ProductCardDTO, SetType } from "@/contracts";
import { Link } from "@/i18n/navigation";
import { formatMinorCurrency } from "@/lib/currency";
import { getShortSizeLabel } from "@/lib/sizes";

export interface ProductCardLabels {
  featuredBadge: string;
  unstitchedBadge: string;
  priorLowestLabel: string;
  discountOff: string;
  addToBag: string;
  addedToBag: string;
  addWishlist: string;
  removeWishlist: string;
}

export interface ProductCardViewProps {
  item: ProductCardDTO;
  labels: ProductCardLabels;
  wishlisted?: boolean;
  adding?: boolean;
  justAdded?: boolean;
  previewMode?: boolean;
  onToggleWishlist?: () => void;
  onQuickAdd?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const SET_CLARITY_LABELS: Record<SetType, string> = {
  THREE_PIECE_SUIT_SET: "3-Pc Set • Kurta + Bottom + Dupatta",
  TWO_PIECE_SET: "2-Pc Set • Kurta + Tailored Pant",
  SINGLE_KURTA: "1-Pc Daily Kurta • Mulmul Lined",
  INDO_WESTERN: "Indo-Western • Jacket + Draped Set",
  CO_ORD_SET: "2-Pc Co-ord Set • Top + Trouser",
  KAFTAN: "Fluid Kaftan • Relaxed Drape",
  CASUAL_WEAR: "Casual Wear • Everyday Comfort",
  GOWN_DRESS: "Gown / Dress • Statement Flow",
  ANARKALI_DRESS: "Festive Anarkali • 16-Kali Set",
  BOTTOMWEAR: "Bottomwear Separate",
  DUPATTA_SHAWL: "Handwoven Dupatta • Single Piece",
  SAREE: "Artisanal Saree + Blouse",
  ACCESSORY: "Atelier Accessory",
};

export function ProductCardView({
  item,
  labels,
  wishlisted = false,
  adding = false,
  justAdded = false,
  previewMode = false,
  onToggleWishlist,
  onQuickAdd,
}: ProductCardViewProps) {
  const [heartAnimating, setHeartAnimating] = useState(false);

  const isDiscounted = item.selling_price_paise < item.mrp_paise;
  const isOutOfStock = item.in_stock_sizes.length === 0;
  const setClarity =
    item.construction_type === "UNSTITCHED"
      ? "Unstitched 3-Pc • 2.5m Top + Bottom"
      : SET_CLARITY_LABELS[item.set_type];

  const handleHeartClick = () => {
    if (previewMode || !onToggleWishlist) return;
    if (!wishlisted) {
      setHeartAnimating(true);
      window.setTimeout(() => setHeartAnimating(false), 450);
    }
    onToggleWishlist();
  };

  const mediaContent = (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={item.hero_image.url}
      alt={item.hero_image.alt_text}
      loading="lazy"
      className="h-full w-full object-cover transition-transform duration-350 group-hover:scale-105"
    />
  );

  const detailsBody = (
    <>
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <p className="text-xs font-semibold text-brand-teal-link">
            {item.craft_tags[0] ?? item.kurta_fabric}
          </p>
        </div>
        <h3 className="line-clamp-2 font-display text-base leading-snug font-semibold text-ink-heading md:text-lg">
          {item.title}
        </h3>
        <p className="text-xs font-medium text-ink-muted">{setClarity}</p>
      </div>

      {/* Biba-inspired quick size availability strip */}
      {item.in_stock_sizes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 pt-1">
          {item.in_stock_sizes.slice(0, 4).map((sz) => (
            <span
              key={sz}
              className="rounded-full border border-border-hairline bg-surface-card px-2 py-0.5 text-xs font-medium text-ink-heading"
            >
              {getShortSizeLabel(sz)}
            </span>
          ))}
          {item.in_stock_sizes.length > 4 && (
            <span className="text-xs font-medium text-ink-muted">
              +{item.in_stock_sizes.length - 4}
            </span>
          )}
        </div>
      )}

      <div className="pt-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="price-tabular text-base font-semibold text-ink-heading">
            {formatMinorCurrency(item.selling_price_paise, "INR")}
          </span>
          {isDiscounted && (
            <>
              <span className="price-tabular text-xs text-ink-muted line-through">
                {formatMinorCurrency(item.mrp_paise, "INR")}
              </span>
              {item.discount_pct > 0 && (
                <span className="rounded-full bg-cta-tint px-2 py-0.5 text-xs font-semibold text-ink-heading">
                  {item.discount_pct}% {labels.discountOff}
                </span>
              )}
            </>
          )}
        </div>

        {isDiscounted && (
          <p className="price-tabular mt-1 text-xs text-ink-muted">
            {labels.priorLowestLabel}:{" "}
            {formatMinorCurrency(item.prior_30d_lowest_price_paise, "INR")}
          </p>
        )}
      </div>
    </>
  );

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border-hairline bg-surface-elevated transition-all duration-250 hover:-translate-y-0.5 hover:shadow-card-hover">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-t-xl bg-surface-card">
        {previewMode ? (
          <div className="block h-full w-full">{mediaContent}</div>
        ) : (
          <Link href={`/p/${item.slug}`} className="block h-full w-full">
            {mediaContent}
          </Link>
        )}

        {/* Top-left merchandising & statutory badges */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex max-w-44 flex-col items-start gap-1.5">
          {item.is_featured && (
            <span className="rounded-full bg-brand-teal-tint px-2.5 py-1 text-xs font-semibold text-brand-teal-link">
              {labels.featuredBadge}
            </span>
          )}
          {item.construction_type === "UNSTITCHED" && (
            <span className="rounded-full bg-brand-anchor px-2.5 py-1 text-xs font-semibold text-ink-inverse">
              {labels.unstitchedBadge}
            </span>
          )}
          {item.low_stock_label && (
            <span className="rounded-full bg-semantic-warning-bg px-2.5 py-1 text-xs font-semibold text-ink-heading">
              {item.low_stock_label}
            </span>
          )}
        </div>

        {/* Circular 44x44px Wish-List Toggle with Pop + Pulse */}
        <button
          type="button"
          disabled={previewMode}
          onClick={handleHeartClick}
          aria-pressed={wishlisted}
          aria-label={wishlisted ? labels.removeWishlist : labels.addWishlist}
          className={`absolute top-2.5 right-2.5 z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border transition-colors duration-150 ${
            wishlisted
              ? "border-brand-mauve bg-cta-tint text-brand-teal-link"
              : "border-border-hairline bg-surface-elevated/95 text-brand-anchor hover:bg-surface-elevated"
          } disabled:cursor-default`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill={wishlisted ? "currentColor" : "none"}
            aria-hidden="true"
            className={heartAnimating ? "animate-heart-pop" : undefined}
          >
            <path
              d="M10 16.75L8.75 15.6C4.4 11.65 2 9.45 2 6.65C2 4.4 3.75 2.75 5.95 2.75C7.25 2.75 8.5 3.35 9.3 4.35L10 5.2L10.7 4.35C11.5 3.35 12.75 2.75 14.05 2.75C16.25 2.75 18 4.4 18 6.65C18 9.45 15.6 11.65 11.25 15.6L10 16.75Z"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {/* Quick-Add Pill Bar */}
        <div className="absolute inset-x-2.5 bottom-2.5 z-10 opacity-100 transition-opacity duration-200 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <button
            type="button"
            disabled={previewMode || adding || isOutOfStock}
            onClick={previewMode ? undefined : onQuickAdd}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-cta-primary px-4 text-xs font-semibold text-ink-inverse shadow-sm transition-colors duration-150 hover:bg-cta-hover active:bg-cta-active disabled:bg-disabled-bg disabled:text-disabled-ink"
          >
            {justAdded ? labels.addedToBag : labels.addToBag}
          </button>
        </div>
      </div>

      {previewMode ? (
        <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
          {detailsBody}
        </div>
      ) : (
        <Link
          href={`/p/${item.slug}`}
          className="flex flex-1 flex-col justify-between gap-2 p-3.5"
        >
          {detailsBody}
        </Link>
      )}
    </article>
  );
}

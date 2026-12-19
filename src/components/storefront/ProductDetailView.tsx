"use client";

import { useState } from "react";
import {
  BellIcon,
  HeartIcon,
  ShoppingBagIcon,
  SparklesIcon,
  ZapIcon,
} from "./pdp/PdpIcons";
import type {
  Locale,
  ProductCardDTO,
  ProductDetailDTO,
  ServiceabilityDTO,
} from "@/contracts";
import type { LiveStockByVariantMap } from "@/hooks/useInventoryStream";
import { Link } from "@/i18n/navigation";
import { computeDiscountPct, formatMinorCurrency } from "@/lib/currency";
import {
  ProductCardView,
  type ProductCardLabels,
} from "@/components/catalog/ProductCardView";
import {
  MediaGalleryView,
  type MediaGalleryLabels,
} from "./pdp/MediaGalleryView";
import {
  IndianSizeSelector,
  type IndianSizeLabels,
} from "./pdp/IndianSizeSelector";
import { DualFitModal, type DualFitLabels } from "./pdp/DualFitModal";
import {
  ComponentTextileCard,
  LegalMetrologyBlock,
  type ComponentTextileLabels,
  type LegalMetrologyLabels,
} from "./pdp/ComponentTextileCard";
import {
  PincodeDeliveryWidget,
  type PincodeLabels,
} from "./pdp/PincodeDeliveryWidget";

export interface ProductDetailLabels
  extends MediaGalleryLabels,
    IndianSizeLabels,
    DualFitLabels,
    ComponentTextileLabels,
    LegalMetrologyLabels,
    PincodeLabels {
  homeBreadcrumb: string;
  styleCodeLabel: string;
  inclusiveTaxes: string;
  prior30dLowest: string;
  addToBag: string;
  addedToBag: string;
  notifyMe: string;
  notifySaved: string;
  washCareTitle: string;
  completeLookTitle: string;
  similarStylesTitle: string;
  simulateSseLabel: string;
  simulateSseBtn: string;
  addWishlist: string;
  removeWishlist: string;
  cardLabels: ProductCardLabels;
}

export interface ProductDetailViewProps {
  product: ProductDetailDTO;
  liveStockByVariant: LiveStockByVariantMap;
  locale: Locale;
  previewMode?: boolean;
  selectedVariantId: string;
  onSelectVariant: (variantId: string) => void;
  wishlisted?: boolean;
  onToggleWishlist?: () => void;
  addedConfirmation?: boolean;
  notifySaved?: boolean;
  onAddToBag?: () => void;
  onNotifyRestock?: () => void;
  pincode: string;
  onPincodeChange: (val: string) => void;
  onCheckPincode: (pin: string) => void;
  serviceability: ServiceabilityDTO | null;
  pincodeLoading?: boolean;
  pincodeError?: string | null;
  onZoomOpen?: () => void;
  onVideoPlay?: () => void;
  onSizeGuideOpen?: () => void;
  onShare?: (channel: "WHATSAPP" | "COPY_LINK" | "NATIVE_SHARE") => void;
  onSimulateSseDecrease?: () => void;
  completeTheLookItems?: ReadonlyArray<ProductCardDTO>;
  similarItems?: ReadonlyArray<ProductCardDTO>;
  labels: ProductDetailLabels;
}

/**
 * Pure prop-driven Product Detail Page view.
 * Accepts product data, live stock map, locale, and previewMode with zero internal fetching or beacons
 * so Step 8's /admin/studio can render it side-by-side at 360px/1280px in EN/HI.
 */
export function ProductDetailView({
  product,
  liveStockByVariant,
  locale,
  previewMode = false,
  selectedVariantId,
  onSelectVariant,
  wishlisted = false,
  onToggleWishlist,
  addedConfirmation = false,
  notifySaved = false,
  onAddToBag,
  onNotifyRestock,
  pincode,
  onPincodeChange,
  onCheckPincode,
  serviceability,
  pincodeLoading = false,
  pincodeError = null,
  onZoomOpen,
  onVideoPlay,
  onSizeGuideOpen,
  onShare,
  onSimulateSseDecrease,
  completeTheLookItems = [],
  similarItems = [],
  labels,
}: ProductDetailViewProps) {
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [heartAnimating, setHeartAnimating] = useState(false);

  const variants = product.variants ?? [];
  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) ?? variants[0];

  const liveStock = selectedVariant
    ? liveStockByVariant[selectedVariant.id] ?? {
        available_qty: selectedVariant.available_qty,
        status: selectedVariant.stock_status,
      }
    : { available_qty: 0, status: "OUT_OF_STOCK" as const };

  const isOutOfStock =
    liveStock.status === "OUT_OF_STOCK" || liveStock.available_qty <= 0;

  const sellingPaise = selectedVariant?.selling_price_paise ?? 0;
  const mrpPaise = selectedVariant?.mrp_paise ?? sellingPaise;
  const priorLowestPaise =
    selectedVariant?.prior_30d_lowest_price_paise ??
    product.prior_30d_lowest_price_paise;
  const isDiscounted = sellingPaise < mrpPaise;
  const discountPct = computeDiscountPct(mrpPaise, sellingPaise);

  const handleOpenSizeGuide = () => {
    setSizeGuideOpen(true);
    if (!previewMode) {
      onSizeGuideOpen?.();
    }
  };

  return (
    <div
      data-testid="pdp-view"
      data-locale={locale}
      className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 md:pb-12"
    >
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-2 text-xs text-ink-muted"
      >
        {previewMode ? (
          <span>{labels.homeBreadcrumb}</span>
        ) : (
          <Link href="/" className="hover:text-brand-teal-link">
            {labels.homeBreadcrumb}
          </Link>
        )}
        <span aria-hidden="true">/</span>
        {previewMode ? (
          <span>{product.category_slug || "collection"}</span>
        ) : (
          <Link
            href={`/c/${product.category_slug || "all"}`}
            className="capitalize hover:text-brand-teal-link"
          >
            {(product.category_slug || "collection").replace(/-/g, " ")}
          </Link>
        )}
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-ink-heading">
          {product.title}
        </span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-6">
          <MediaGalleryView
            productTitle={product.title}
            productSlug={product.slug}
            media={product.media}
            labels={labels}
            previewMode={previewMode}
            onZoomOpen={onZoomOpen}
            onVideoPlay={onVideoPlay}
            onShare={onShare}
          />
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-6">
          <div className="space-y-2 border-b border-border-hairline pb-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(product.craft_tags ?? []).slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-teal-tint px-2.5 py-1 text-xs font-semibold text-brand-teal-link"
                  >
                    <SparklesIcon className="h-3 w-3" />
                    <span>{tag}</span>
                  </span>
                ))}
                <span className="price-tabular text-xs text-ink-muted">
                  {labels.styleCodeLabel}: {product.style_code}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (previewMode) return;
                  if (!wishlisted) {
                    setHeartAnimating(true);
                    window.setTimeout(() => setHeartAnimating(false), 450);
                  }
                  onToggleWishlist?.();
                }}
                aria-label={
                  wishlisted ? labels.removeWishlist : labels.addWishlist
                }
                aria-pressed={wishlisted}
                data-testid="pdp-wishlist-button"
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-border-hairline bg-surface-elevated text-ink-heading transition-colors hover:border-brand-mauve hover:bg-cta-tint"
              >
                <HeartIcon
                  className={`h-5 w-5 ${
                    wishlisted ? "fill-cta-primary text-cta-primary" : ""
                  } ${heartAnimating ? "animate-heart-pop" : ""}`}
                />
              </button>
            </div>

            <h1 className="font-display text-2xl leading-tight font-semibold text-ink-heading sm:text-3xl">
              {product.title}
            </h1>
            {product.subtitle && (
              <p className="text-sm leading-relaxed text-ink-muted">
                {product.subtitle}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span
                data-testid="pdp-selling-price"
                className="price-tabular text-2xl font-bold text-ink-heading sm:text-3xl"
              >
                {formatMinorCurrency(sellingPaise, "INR")}
              </span>
              {isDiscounted && (
                <>
                  <span className="price-tabular text-base text-ink-muted line-through">
                    {formatMinorCurrency(mrpPaise, "INR")}
                  </span>
                  <span className="price-tabular rounded-full bg-cta-tint px-2.5 py-0.5 text-xs font-semibold text-cta-primary">
                    {discountPct}% OFF
                  </span>
                </>
              )}
            </div>

            <p className="text-xs text-ink-muted">{labels.inclusiveTaxes}</p>

            {isDiscounted && (
              <p
                data-testid="pdp-prior-30d-price"
                className="price-tabular text-xs font-medium text-ink-muted"
              >
                {labels.prior30dLowest}:{" "}
                <span className="font-semibold text-ink-heading">
                  {formatMinorCurrency(priorLowestPaise, "INR")}
                </span>
              </p>
            )}
          </div>

          <IndianSizeSelector
            constructionType={product.construction_type}
            sizeChart={product.size_chart}
            variants={product.variants}
            liveStockByVariant={liveStockByVariant}
            selectedVariantId={selectedVariant?.id ?? ""}
            labels={labels}
            onSelectVariant={onSelectVariant}
            onOpenSizeGuide={handleOpenSizeGuide}
          />

          <div className="flex flex-col gap-2.5 sm:flex-row">
            {isOutOfStock ? (
              <button
                type="button"
                onClick={() => !previewMode && onNotifyRestock?.()}
                data-testid="pdp-notify-button"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand-anchor px-6 py-3 text-sm font-semibold text-ink-inverse transition-colors hover:bg-brand-anchor-hover"
              >
                <BellIcon className="h-4 w-4" />
                <span>
                  {notifySaved
                    ? labels.notifySaved.replace(
                        "{size}",
                        selectedVariant?.size_code ?? ""
                      )
                    : labels.notifyMe}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => !previewMode && onAddToBag?.()}
                data-testid="pdp-atc-button"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-cta-primary px-6 py-3 text-sm font-semibold text-ink-inverse transition-colors hover:bg-cta-hover active:bg-cta-active"
              >
                <ShoppingBagIcon className="h-4 w-4" />
                <span>
                  {addedConfirmation ? labels.addedToBag : labels.addToBag}
                </span>
              </button>
            )}

            {!previewMode && onSimulateSseDecrease && (
              <button
                type="button"
                onClick={onSimulateSseDecrease}
                data-testid="pdp-simulate-sse-btn"
                title={labels.simulateSseLabel}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-brand-teal bg-brand-teal-tint px-4 py-2 text-xs font-semibold text-brand-teal-link transition-colors hover:bg-surface-elevated"
              >
                <ZapIcon className="h-4 w-4" />
                <span>{labels.simulateSseBtn}</span>
              </button>
            )}
          </div>

          <PincodeDeliveryWidget
            pincode={pincode}
            onPincodeChange={onPincodeChange}
            onCheckPincode={onCheckPincode}
            serviceability={serviceability}
            loading={pincodeLoading}
            error={pincodeError}
            labels={labels}
            previewMode={previewMode}
          />

          {(product.description_md || product.wash_care) && (
            <div className="space-y-3 rounded-2xl border border-border-hairline bg-surface-elevated p-4">
              {product.description_md && (
                <p className="text-sm leading-relaxed text-ink-body">
                  {product.description_md}
                </p>
              )}
              {product.wash_care && (
                <div className="border-t border-border-hairline pt-3 text-xs">
                  <span className="font-semibold text-ink-heading">
                    {labels.washCareTitle}:
                  </span>{" "}
                  <span className="text-ink-muted">{product.wash_care}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {((product.components && product.components.length > 0) ||
        Boolean(product.legal_metrology_json)) && (
        <div className="mt-10 space-y-6">
          {product.components && product.components.length > 0 && (
            <ComponentTextileCard
              components={product.components}
              labels={labels}
            />
          )}
          {product.legal_metrology_json && (
            <LegalMetrologyBlock
              metrology={product.legal_metrology_json}
              labels={labels}
            />
          )}
        </div>
      )}

      {completeTheLookItems.length > 0 && (
        <section className="mt-10 space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink-heading sm:text-2xl">
            {labels.completeLookTitle}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {completeTheLookItems.map((item) => (
              <ProductCardView
                key={item.id}
                item={item}
                labels={labels.cardLabels}
                previewMode={previewMode}
              />
            ))}
          </div>
        </section>
      )}

      {similarItems.length > 0 && (
        <section className="mt-10 space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink-heading sm:text-2xl">
            {labels.similarStylesTitle}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {similarItems.map((item) => (
              <ProductCardView
                key={item.id}
                item={item}
                labels={labels.cardLabels}
                previewMode={previewMode}
              />
            ))}
          </div>
        </section>
      )}

      {product.size_chart && (
        <DualFitModal
          open={sizeGuideOpen}
          sizeChart={product.size_chart}
          modelReference={product.model_reference}
          labels={labels}
          onClose={() => setSizeGuideOpen(false)}
        />
      )}
    </div>
  );
}

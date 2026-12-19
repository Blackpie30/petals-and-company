"use client";

import { RulerIcon } from "./PdpIcons";
import type { ConstructionType, ProductVariantDTO, SizeChartDTO } from "@/contracts";
import type { LiveStockByVariantMap } from "@/hooks/useInventoryStream";

export interface IndianSizeLabels {
  selectSizeTitle: string;
  sizeGuideTrigger: string;
  unstitchedSpecTitle: string;
  unstitchedSpecBody: string;
  stockInStock: string;
  stockLow: string;
  stockOut: string;
}

interface IndianSizeSelectorProps {
  constructionType: ConstructionType;
  sizeChart: SizeChartDTO;
  variants: ReadonlyArray<ProductVariantDTO>;
  liveStockByVariant: LiveStockByVariantMap;
  selectedVariantId: string;
  labels: IndianSizeLabels;
  onSelectVariant: (variantId: string) => void;
  onOpenSizeGuide: () => void;
}

function interpolateStock(
  template: string,
  qty: number,
  size: string
): string {
  return template.replace("{qty}", String(qty)).replace("{size}", size);
}

export function IndianSizeSelector({
  constructionType,
  sizeChart,
  variants,
  liveStockByVariant,
  selectedVariantId,
  labels,
  onSelectVariant,
  onOpenSizeGuide,
}: IndianSizeSelectorProps) {
  const isUnstitched =
    constructionType === "UNSTITCHED" ||
    sizeChart?.size_system === "FREE_SIZE_UNSTITCHED";

  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const activeStock = selectedVariant
    ? liveStockByVariant[selectedVariant.id] ?? {
        available_qty: selectedVariant.available_qty,
        status: selectedVariant.stock_status,
      }
    : { available_qty: 0, status: "OUT_OF_STOCK" as const };

  return (
    <div className="space-y-3" data-testid="pdp-size-selector">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink-heading">
          {isUnstitched ? labels.unstitchedSpecTitle : labels.selectSizeTitle}
        </span>
        <button
          type="button"
          onClick={onOpenSizeGuide}
          data-testid="pdp-size-guide-trigger"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-brand-teal-link underline-offset-4 hover:text-brand-teal-link-hover hover:underline"
        >
          <RulerIcon className="h-4 w-4" />
          <span>{labels.sizeGuideTrigger}</span>
        </button>
      </div>

      {isUnstitched ? (
        <div
          data-testid="pdp-unstitched-spec"
          className="rounded-md border border-brand-teal/40 bg-brand-teal-tint p-3.5 text-sm text-ink-heading"
        >
          <p className="font-semibold">{labels.unstitchedSpecTitle}</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-body">
            {labels.unstitchedSpecBody}
          </p>
        </div>
      ) : (
        <div
          role="radiogroup"
          aria-label={labels.selectSizeTitle}
          className="flex min-w-0 max-w-full flex-wrap gap-2"
        >
          {variants
            .slice()
            .sort((a, b) => a.size_sort_order - b.size_sort_order)
            .map((variant) => {
              const live = liveStockByVariant[variant.id] ?? {
                available_qty: variant.available_qty,
                status: variant.stock_status,
              };
              const isSelected = variant.id === selectedVariant?.id;
              const isOut = live.status === "OUT_OF_STOCK" || live.available_qty <= 0;
              const isLow = !isOut && live.status === "LOW_STOCK";

              let pillClass =
                "border-border-input bg-surface-elevated text-ink-heading hover:border-brand-anchor";
              if (isSelected && isOut) {
                pillClass =
                  "border-ink-muted bg-disabled-bg text-ink-heading ring-2 ring-brand-teal";
              } else if (isSelected) {
                pillClass =
                  "border-brand-anchor bg-brand-anchor text-ink-inverse";
              } else if (isOut) {
                pillClass =
                  "border-border-hairline bg-disabled-bg text-disabled-ink line-through";
              } else if (isLow) {
                pillClass =
                  "border-semantic-warning-border bg-semantic-warning-bg text-semantic-warning-ink";
              }

              return (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectVariant(variant.id)}
                  data-testid={`size-pill-${variant.size_code}`}
                  data-stock-status={live.status}
                  className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${pillClass}`}
                >
                  {variant.size_code}
                </button>
              );
            })}
        </div>
      )}

      {selectedVariant && (
        <div
          role="status"
          data-testid="pdp-live-stock-badge"
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
            activeStock.status === "OUT_OF_STOCK" || activeStock.available_qty <= 0
              ? "border-semantic-error/30 bg-semantic-error-bg text-semantic-error"
              : activeStock.status === "LOW_STOCK"
                ? "border-semantic-warning-border bg-semantic-warning-bg text-semantic-warning-ink"
                : "border-semantic-success/30 bg-semantic-success-bg text-semantic-success"
          }`}
        >
          {activeStock.status === "OUT_OF_STOCK" || activeStock.available_qty <= 0
            ? interpolateStock(
                labels.stockOut,
                activeStock.available_qty,
                selectedVariant.size_code
              )
            : activeStock.status === "LOW_STOCK"
              ? interpolateStock(
                  labels.stockLow,
                  activeStock.available_qty,
                  selectedVariant.size_code
                )
              : labels.stockInStock}
        </div>
      )}
    </div>
  );
}

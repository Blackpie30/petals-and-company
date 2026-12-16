"use client";

import { BellIcon, ShoppingBagIcon } from "./PdpIcons";
import { formatMinorCurrency } from "@/lib/currency";

interface StickyMobileATCBarProps {
  sellingPricePaise: number;
  selectedSizeCode: string;
  isOutOfStock: boolean;
  addedConfirmation: boolean;
  notifySaved: boolean;
  addToBagLabel: string;
  addedToBagLabel: string;
  notifyMeLabel: string;
  notifySavedLabel: string;
  previewMode?: boolean;
  onAddToBag: () => void;
  onNotifyRestock: () => void;
}

export function StickyMobileATCBar({
  sellingPricePaise,
  selectedSizeCode,
  isOutOfStock,
  addedConfirmation,
  notifySaved,
  addToBagLabel,
  addedToBagLabel,
  notifyMeLabel,
  notifySavedLabel,
  previewMode = false,
  onAddToBag,
  onNotifyRestock,
}: StickyMobileATCBarProps) {
  return (
    <div
      data-testid="pdp-sticky-mobile-bar"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-between gap-3 border-t border-border-hairline bg-surface-elevated px-4 shadow-sticky-bar md:hidden"
    >
      <div className="min-w-0">
        <div className="price-tabular text-base font-bold text-ink-heading">
          {formatMinorCurrency(sellingPricePaise, "INR")}
        </div>
        <div className="truncate text-xs text-ink-muted">{selectedSizeCode}</div>
      </div>

      {isOutOfStock ? (
        <button
          type="button"
          onClick={() => !previewMode && onNotifyRestock()}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-sm bg-brand-anchor px-4 text-sm font-semibold text-ink-inverse transition-colors hover:bg-brand-anchor-hover"
        >
          <BellIcon className="h-4 w-4" />
          <span>
            {notifySaved
              ? notifySavedLabel.replace("{size}", selectedSizeCode)
              : notifyMeLabel}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => !previewMode && onAddToBag()}
          data-testid="pdp-sticky-atc-button"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-sm bg-cta-primary px-4 text-sm font-semibold text-ink-inverse transition-colors hover:bg-cta-hover active:bg-cta-active"
        >
          <ShoppingBagIcon className="h-4 w-4" />
          <span>{addedConfirmation ? addedToBagLabel : addToBagLabel}</span>
        </button>
      )}
    </div>
  );
}

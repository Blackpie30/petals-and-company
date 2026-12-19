"use client";

import { useEffect, useState } from "react";
import type { ProductDetailDTO } from "@/contracts";

export interface ConfirmRemoveProductModalProps {
  open: boolean;
  products: ProductDetailDTO[];
  isReferenced: boolean;
  orderCount?: number;
  returnCount?: number;
  canPublishDirect: boolean;
  submitting?: boolean;
  onClose: () => void;
  onArchive: () => void;
  onDeletePermanent: () => void;
}

export function ConfirmRemoveProductModal({
  open,
  products,
  isReferenced,
  orderCount = 0,
  returnCount = 0,
  canPublishDirect,
  submitting = false,
  onClose,
  onArchive,
  onDeletePermanent,
}: ConfirmRemoveProductModalProps) {
  const [confirmPermanent, setConfirmPermanent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose, open]);

  if (!open || products.length === 0) return null;

  const isBulk = products.length > 1;
  const label = isBulk
    ? `${products.length} selected products`
    : `${products[0]!.style_code} — ${products[0]!.title}`;

  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center bg-brand-anchor/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-remove-product-title"
      data-testid="confirm-remove-product-modal"
    >
      <div className="w-full max-w-lg rounded-2xl border border-border-hairline bg-surface-elevated p-6 shadow-modal">
        <div className="flex items-start justify-between gap-4 border-b border-border-hairline pb-4">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-semantic-error">
              Remove Product
            </p>
            <h2
              id="confirm-remove-product-title"
              className="mt-1 font-display text-2xl font-semibold text-ink-heading"
            >
              {isBulk ? `Manage ${products.length} Selected Styles` : "Archive or Delete Style"}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{label}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-border-hairline text-ink-heading hover:bg-surface-card"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Option 1: Safe Archive (Default Recommended) */}
          <div className="rounded-xl border border-brand-mauve/60 bg-surface-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-heading">
                1. Archive (Recommended)
              </h3>
              <span className="rounded-full bg-brand-blush/60 px-2.5 py-0.5 text-xs font-semibold text-brand-anchor">
                Safe • Reversible
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-body">
              Hides from storefront carousels, search, mega-menu, PLP, and PDP
              immediately while preserving historical orders and return dossiers.
              You can restore it anytime from the <strong>Archived</strong> tab.
            </p>
            <button
              type="button"
              disabled={submitting}
              data-testid="confirm-archive-btn"
              onClick={() => {
                setConfirmPermanent(false);
                onArchive();
              }}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse transition-all duration-150 hover:bg-brand-anchor-hover active:scale-95 disabled:opacity-50"
            >
              {canPublishDirect
                ? isBulk
                  ? `Archive ${products.length} Styles`
                  : "Archive (Hide from Storefront)"
                : "Submit Archive Request to Owner"}
            </button>
          </div>

          {/* Option 2: Permanent Delete (only when unreferenced & single product) */}
          {!isBulk && (
            <div className="rounded-xl border border-semantic-error/30 bg-semantic-error-bg/50 p-4">
              <h3 className="text-sm font-semibold text-semantic-error">
                2. Delete Permanently
              </h3>
              {isReferenced ? (
                <p
                  data-testid="delete-disabled-reason"
                  className="mt-1.5 text-xs leading-relaxed text-ink-body"
                >
                  Disabled because this product is linked to{" "}
                  <strong>{orderCount}</strong> order(s) and{" "}
                  <strong>{returnCount}</strong> return(s). Use Archive instead
                  to preserve statutory order history.
                </p>
              ) : !canPublishDirect ? (
                <p className="mt-1.5 text-xs leading-relaxed text-ink-body">
                  Permanent deletion requires Owner or{" "}
                  <code>catalog:publish</code> permission.
                </p>
              ) : (
                <div className="mt-2 space-y-3">
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink-body">
                    <input
                      type="checkbox"
                      checked={confirmPermanent}
                      data-testid="confirm-permanent-delete-checkbox"
                      onChange={(e) => setConfirmPermanent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-semantic-error"
                    />
                    <span>
                      I understand this permanently deletes the product and its
                      variants from the catalog (cannot be undone).
                    </span>
                  </label>
                  <button
                    type="button"
                    disabled={!confirmPermanent || submitting}
                    data-testid="confirm-permanent-delete-btn"
                    onClick={onDeletePermanent}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-semantic-error px-5 text-xs font-semibold text-ink-inverse transition-all duration-150 hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Delete Permanently
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CartDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";
import { formatMinorCurrency } from "@/lib/currency";
import { FREE_DOMESTIC_SHIPPING_THRESHOLD_PAISE } from "@/lib/gst";
import { getApiClient } from "@/services/api";
import { useStorefrontChrome } from "./StorefrontProvider";
import { CloseIcon } from "@/components/storefront/pdp/PdpIcons";

export function SlideOverCartDrawer({
  isOpen = true,
}: {
  isOpen?: boolean;
}) {
  const t = useTranslations("cartDrawer");
  const {
    customer,
    cartCount,
    closeCartDrawer,
    refreshCartCount,
    openAuthModal,
  } = useStorefrontChrome();

  const [cart, setCart] = useState<CartDTO | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [mountedOpen, setMountedOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      Promise.resolve().then(() => setMountedOpen(false));
      return;
    }
    const raf = window.requestAnimationFrame(() => setMountedOpen(true));
    let active = true;
    getApiClient()
      .cartCheckout.getCart()
      .then((next) => {
        if (active) setCart(next);
      })
      .catch(() => {
        // Ignore offline errors
      });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [isOpen]);

  const handleQtyChange = async (itemId: string, nextQty: number) => {
    setBusyItemId(itemId);
    try {
      const updated = await getApiClient().cartCheckout.updateItemQty(
        itemId,
        nextQty
      );
      setCart(updated);
      await refreshCartCount();
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemove = async (itemId: string) => {
    setBusyItemId(itemId);
    try {
      const updated = await getApiClient().cartCheckout.removeItem(itemId);
      setCart(updated);
      await refreshCartCount();
    } finally {
      setBusyItemId(null);
    }
  };

  const itemsTotalPaise =
    cart?.items.reduce(
      (sum, item) => sum + item.unit_selling_price_paise * item.qty,
      0
    ) ?? 0;
  const remainingForFreeShipping = Math.max(
    0,
    FREE_DOMESTIC_SHIPPING_THRESHOLD_PAISE - itemsTotalPaise
  );

  return (
    <div
      data-testid="slide-over-cart-drawer"
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 ${
        mountedOpen && isOpen
          ? "pointer-events-auto bg-brand-anchor/45 opacity-100"
          : "pointer-events-none bg-brand-anchor/0 opacity-0"
      }`}
    >
      <div className="flex-1" onClick={closeCartDrawer} />
      <aside
        role={isOpen ? "dialog" : undefined}
        aria-modal={isOpen ? true : undefined}
        aria-label={t("title")}
        className={`z-60 flex h-full w-96 max-w-full flex-col justify-between rounded-l-2xl bg-surface-elevated p-5 shadow-drawer transition-transform duration-300 ease-out sm:p-6 ${
          mountedOpen && isOpen
            ? "translate-x-0"
            : "invisible translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border-hairline pb-4">
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            {t("title")} ({cartCount})
          </h2>
          <button
            type="button"
            onClick={closeCartDrawer}
            aria-label={t("close")}
            data-testid="cart-drawer-close"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline text-brand-anchor hover:bg-brand-teal-tint"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 flex-1 space-y-4 overflow-y-auto pr-1">
          {cart && cart.items.length > 0 && (
            <div className="rounded-sm border border-brand-teal/40 bg-brand-teal-tint px-3 py-2 text-xs font-medium text-brand-teal-link">
              {remainingForFreeShipping === 0
                ? t("freeShippingUnlocked")
                : t("freeShippingRemaining", {
                    amount: formatMinorCurrency(remainingForFreeShipping, "INR"),
                  })}
            </div>
          )}

          {!cart || cart.items.length === 0 ? (
            <div className="space-y-3 rounded-md border border-border-hairline bg-surface-card p-5 text-center">
              <p className="font-display text-base font-semibold text-ink-heading">
                {t("emptyTitle")}
              </p>
              <p className="text-xs text-ink-muted">{t("emptyBody")}</p>
              <Link
                href="/c/all"
                onClick={closeCartDrawer}
                className="inline-flex min-h-11 items-center rounded-sm bg-brand-anchor px-4 text-xs font-semibold text-ink-inverse"
              >
                {t("browseBtn")}
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {cart.items.map((item) => {
                const isBusy = busyItemId === item.id;
                return (
                  <li
                    key={item.id}
                    data-testid={`drawer-item-${item.sku_code}`}
                    className="flex gap-3 rounded-sm border border-border-hairline bg-canvas p-3"
                  >
                    <div className="aspect-4/5 w-16 shrink-0 overflow-hidden rounded-sm bg-surface-card">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="truncate text-sm font-semibold text-ink-heading">
                        {item.title}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {item.size_code} • {item.color_display_name}
                      </p>
                      <p className="price-tabular text-sm font-semibold text-ink-heading">
                        {formatMinorCurrency(
                          item.unit_selling_price_paise * item.qty,
                          "INR"
                        )}
                      </p>

                      <div className="flex items-center justify-between pt-1">
                        <div className="inline-flex items-center rounded-sm border border-border-hairline bg-surface-elevated">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQtyChange(item.id, item.qty - 1)
                            }
                            aria-label="Decrease quantity"
                            data-testid={`drawer-dec-${item.sku_code}`}
                            className="min-h-11 min-w-11 text-sm font-bold text-ink-heading hover:bg-surface-card disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="price-tabular px-2 text-xs font-semibold text-ink-heading">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQtyChange(item.id, item.qty + 1)
                            }
                            aria-label="Increase quantity"
                            data-testid={`drawer-inc-${item.sku_code}`}
                            className="min-h-11 min-w-11 text-sm font-bold text-ink-heading hover:bg-surface-card disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRemove(item.id)}
                          data-testid={`drawer-remove-${item.sku_code}`}
                          className="min-h-11 px-2 text-xs font-medium text-semantic-error hover:underline disabled:opacity-40"
                        >
                          {t("removeBtn")}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-3 border-t border-border-hairline pt-4">
          {cart && cart.items.length > 0 && (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-ink-muted">
                  {t("subtotalLabel")}
                </span>
                <span
                  data-testid="cart-drawer-payable"
                  className="price-tabular text-lg font-bold text-ink-heading"
                >
                  {formatMinorCurrency(cart.gst_breakdown.payable_paise, "INR")}
                </span>
              </div>
              <p className="text-xs text-ink-muted">{t("zeroFeesNote")}</p>
            </>
          )}

          {!customer && (
            <button
              type="button"
              onClick={openAuthModal}
              className="min-h-11 w-full rounded-sm border border-brand-anchor bg-canvas text-xs font-semibold text-brand-anchor hover:bg-brand-teal-tint"
            >
              {t("signInPrompt")}
            </button>
          )}

          {!cart || cart.items.length === 0 ? (
            <span
              aria-disabled="true"
              data-testid="cart-drawer-checkout-cta"
              className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-full bg-disabled-bg px-6 text-sm font-semibold text-disabled-ink"
            >
              {t("checkoutCta")}
            </span>
          ) : !customer ? (
            <Link
              href="/login?next=/checkout"
              onClick={closeCartDrawer}
              data-testid="cart-drawer-checkout-cta"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
            >
              Sign In to Checkout
            </Link>
          ) : (
            <Link
              href="/checkout"
              onClick={closeCartDrawer}
              data-testid="cart-drawer-checkout-cta"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
            >
              {t("checkoutCta")}
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { OrderDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";
import { formatMinorCurrency } from "@/lib/currency";
import { getApiClient } from "@/services/api";
import { CheckCircleIcon } from "@/components/storefront/pdp/PdpIcons";

export function CheckoutSuccessClient({ orderId }: { orderId?: string }) {
  const t = useTranslations("checkout.success");
  const [order, setOrder] = useState<OrderDTO | null>(null);

  useEffect(() => {
    let active = true;
    const api = getApiClient();
    (orderId
      ? api.ordersReturns.getOrderById(orderId)
      : api.ordersReturns.listOrders().then((list) => list[0] ?? null)
    )
      .then((found) => {
        if (active) setOrder(found);
      })
      .catch(() => {
        // Ignore offline fallback
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  return (
    <div
      data-testid="checkout-success-card"
      className="mx-auto my-8 max-w-2xl space-y-5 rounded-md border border-border-hairline bg-surface-elevated p-6 shadow-card-hover sm:p-8"
    >
      <div className="flex items-center gap-3 text-semantic-success">
        <CheckCircleIcon className="h-7 w-7 shrink-0" />
        <h1 className="font-display text-2xl font-semibold text-ink-heading">
          {t("title")}
        </h1>
      </div>

      {order && (
        <div className="space-y-3 rounded-sm border border-border-hairline bg-surface-card p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-ink-muted">{t("orderNumberLabel")}</span>
            <strong
              data-testid="success-order-number"
              className="price-tabular text-brand-anchor"
            >
              {order.order_number}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">{t("invoiceNumberLabel")}</span>
            <span className="price-tabular font-semibold text-ink-heading">
              {order.invoice_number ?? "INV-PENDING"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">{t("paymentSummaryLabel")}</span>
            <span className="font-semibold text-ink-heading">
              {order.payment_mode}
              {order.payment_method_detail &&
              order.payment_method_detail !== order.payment_mode
                ? ` (${order.payment_method_detail.replaceAll("_", " ")})`
                : ""}
            </span>
          </div>
          {order.payment_verification_status && (
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Order &amp; Payment Status</span>
              <span
                data-testid="success-verification-status"
                className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                  order.payment_verification_status === "PENDING_VERIFICATION"
                    ? "bg-semantic-warning-bg text-semantic-warning-ink"
                    : "bg-semantic-success-bg text-semantic-success"
                }`}
              >
                {order.order_status.replaceAll("_", " ")}
              </span>
            </div>
          )}
          {order.payment_reference && (
            <div className="flex justify-between">
              <span className="text-ink-muted">Payment UTR / Ref</span>
              <span
                data-testid="success-payment-ref"
                className="price-tabular font-semibold text-ink-heading"
              >
                {order.payment_reference}
              </span>
            </div>
          )}
          {order.prepaid_paid_minor !== undefined && (
            <div className="flex justify-between">
              <span className="text-ink-muted">{t("prepaidLabel")}</span>
              <span className="price-tabular font-semibold text-semantic-success">
                {formatMinorCurrency(
                  order.prepaid_paid_minor,
                  order.currency_code
                )}
              </span>
            </div>
          )}
          {order.cod_collectible_minor !== undefined &&
            order.cod_collectible_minor > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-muted">
                  {t("codCollectibleLabel")}
                </span>
                <span className="price-tabular font-semibold text-semantic-warning-ink">
                  {formatMinorCurrency(order.cod_collectible_minor, "INR")}
                </span>
              </div>
            )}
          {order.return_waived_by_promo && (
            <p className="rounded-sm bg-semantic-warning-bg px-3 py-2 text-xs font-semibold text-semantic-warning-ink">
              {t("finalSaleNotice")}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Link
          href="/account?tab=orders"
          data-testid="success-view-orders-link"
          className="inline-flex min-h-11 items-center rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
        >
          {t("viewOrdersBtn")}
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-sm border border-border-hairline px-5 text-xs font-semibold text-ink-body hover:bg-surface-card"
        >
          {t("continueShoppingBtn")}
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import type { OrderDTO } from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import { SELLER_GSTIN_JAIPUR } from "@/lib/gst";
import { CloseIcon } from "@/components/storefront/pdp/PdpIcons";

interface GstInvoiceModalProps {
  order: OrderDTO | null;
  onClose: () => void;
}

export function GstInvoiceModal({ order, onClose }: GstInvoiceModalProps) {
  const t = useTranslations("account.orders");

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gst-invoice-title"
      data-testid="gst-invoice-modal"
      className="fixed inset-0 z-70 flex items-center justify-center bg-brand-anchor/65 p-4 print:static print:bg-surface-elevated print:p-0"
    >
      <div className="petals-print-invoice max-h-screen w-full max-w-3xl overflow-y-auto rounded-md border border-border-hairline bg-surface-elevated p-6 shadow-modal sm:p-8 print:max-h-none print:border-0 print:shadow-none">
        <div className="flex items-start justify-between gap-4 border-b border-border-hairline pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand-teal-link uppercase">
              Petals and Company Atelier Pvt. Ltd.
            </p>
            <h2
              id="gst-invoice-title"
              className="mt-1 font-display text-xl font-semibold text-ink-heading"
            >
              {t("invoiceTitle")}
            </h2>
            <p className="price-tabular mt-1 text-xs text-ink-muted">
              {order.invoice_number ?? order.order_number} • {order.order_number}
            </p>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              data-testid="print-gst-invoice-btn"
              className="min-h-11 rounded-sm bg-brand-anchor px-4 text-xs font-semibold text-ink-inverse transition-colors hover:bg-brand-anchor-hover"
            >
              {t("printInvoiceBtn")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              data-testid="close-gst-invoice-btn"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline text-ink-body hover:bg-brand-teal-tint"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 rounded-sm border border-border-hairline bg-surface-card p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-ink-muted">{t("sellerLabel")}</p>
            <p className="mt-0.5 font-semibold text-ink-heading">
              Jaipur Craft Hub (Rajasthan 08)
            </p>
            <p className="price-tabular mt-1 text-ink-muted">
              {t("sellerGstinLabel")}:{" "}
              <span className="font-semibold text-ink-heading">
                {order.seller_gstin ?? SELLER_GSTIN_JAIPUR}
              </span>
            </p>
          </div>

          <div>
            <p className="text-ink-muted">{t("placeOfSupplyLabel")}</p>
            <p className="price-tabular mt-0.5 font-semibold text-ink-heading">
              State Code {order.place_of_supply_code ?? "08"}
            </p>
            {order.shipping_recipient_name && (
              <p className="mt-1 text-ink-body">
                {order.shipping_recipient_name} — {order.shipping_address_summary}
              </p>
            )}
            {order.buyer_gstin && (
              <p className="price-tabular mt-1 text-ink-muted">
                {t("buyerGstinLabel")}:{" "}
                <span className="font-semibold text-ink-heading">
                  {order.buyer_gstin}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-sm border border-border-hairline">
          <table className="price-tabular w-full border-collapse text-left text-xs">
            <thead className="bg-surface-card text-ink-heading">
              <tr>
                <th className="border-b border-border-hairline px-3 py-2.5">SKU</th>
                <th className="border-b border-border-hairline px-3 py-2.5">
                  {t("hsnCol")}
                </th>
                <th className="border-b border-border-hairline px-3 py-2.5">Qty</th>
                <th className="border-b border-border-hairline px-3 py-2.5">
                  {t("taxableCol")}
                </th>
                <th className="border-b border-border-hairline px-3 py-2.5">
                  {t("gstRateCol")}
                </th>
                <th className="border-b border-border-hairline px-3 py-2.5">
                  {t("cgstSgstCol")}
                </th>
                <th className="border-b border-border-hairline px-3 py-2.5">
                  {t("igstCol")}
                </th>
                <th className="border-b border-border-hairline px-3 py-2.5">
                  {t("totalCol")}
                </th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-border-hairline last:border-b-0"
                >
                  <td className="px-3 py-2.5 font-sans">
                    <div className="font-semibold text-ink-heading">
                      {item.title_snapshot}
                    </div>
                    <div className="price-tabular text-ink-muted">
                      {item.sku_snapshot} ({item.size_snapshot})
                    </div>
                  </td>
                  <td className="px-3 py-2.5">{item.hsn_code_snapshot}</td>
                  <td className="px-3 py-2.5">{item.qty}</td>
                  <td className="px-3 py-2.5">
                    {formatMinorCurrency(item.unit_taxable_paise * item.qty, "INR")}
                  </td>
                  <td className="px-3 py-2.5">{item.gst_rate_bps / 100}%</td>
                  <td className="px-3 py-2.5">
                    {formatMinorCurrency(item.cgst_paise + item.sgst_paise, "INR")}
                  </td>
                  <td className="px-3 py-2.5">
                    {formatMinorCurrency(item.igst_paise, "INR")}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-ink-heading">
                    {formatMinorCurrency(
                      item.unit_sale_incl_paise * item.qty,
                      "INR"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4 text-sm">
          <span className="text-ink-muted">
            {t("paymentModeLabel")}:{" "}
            <strong className="text-ink-heading">{order.payment_mode}</strong>
          </span>
          <span className="price-tabular text-lg font-bold text-ink-heading">
            {t("totalLabel")}: {formatMinorCurrency(order.grand_total_minor, "INR")}
          </span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { OrderDTO } from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import { SELLER_GSTIN_JAIPUR } from "@/lib/gst";
import { formatIstDateTime } from "@/lib/orders-utils";
import { CrispQrSvg } from "@/components/shared/CrispQrSvg";

interface OrderSlipPrintViewProps {
  orders: OrderDTO[];
  onClose: () => void;
}

const DISPATCH_ADDRESS =
  "64-65 Arya Spaces, Gayatri Nagar Extension, Shipra Path, Mansarovar, Jaipur, Rajasthan 302020";
const DISPATCH_CONTACT = "+91 9983692256 • petalsncompany@gmail.com";

export function OrderSlipPrintView({
  orders,
  onClose,
}: OrderSlipPrintViewProps) {
  const [layoutMode, setLayoutMode] = useState<"1_PER_PAGE" | "2_PER_PAGE">(
    "1_PER_PAGE"
  );

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Order Slips"
      data-testid="order-slip-print-modal"
      className="fixed inset-0 z-70 flex flex-col bg-brand-anchor/65 backdrop-blur-xs"
    >
      {/* Print Controls Toolbar (Hidden on @media print) */}
      <div className="petals-no-print flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline bg-surface-elevated px-5 py-3.5 shadow-card-hover">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-brand-teal-link">
            Bulk Dispatch Slip Preview
          </p>
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            {orders.length} {orders.length === 1 ? "Slip" : "Slips"} Ready in 1
            Printable File
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-border-hairline bg-surface-card p-1">
            <button
              type="button"
              onClick={() => setLayoutMode("1_PER_PAGE")}
              data-testid="slip-layout-1"
              className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                layoutMode === "1_PER_PAGE"
                  ? "bg-brand-anchor text-ink-inverse"
                  : "text-ink-heading"
              }`}
            >
              1 Slip / Page
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode("2_PER_PAGE")}
              data-testid="slip-layout-2"
              className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                layoutMode === "2_PER_PAGE"
                  ? "bg-brand-anchor text-ink-inverse"
                  : "text-ink-heading"
              }`}
            >
              2 Slips / A4 Page
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            data-testid="slip-trigger-print-btn"
            className="inline-flex min-h-11 items-center rounded-full bg-cta-primary px-6 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
          >
            Print / Save as PDF ({orders.length})
          </button>

          <button
            type="button"
            onClick={onClose}
            data-testid="slip-close-btn"
            className="inline-flex min-h-11 items-center rounded-full border border-border-input px-4 text-xs font-semibold text-ink-heading hover:bg-surface-card"
          >
            Close
          </button>
        </div>
      </div>

      {/* Printable Combined Slips Container */}
      <div className="flex-1 overflow-y-auto bg-canvas p-4 sm:p-8">
        <div
          className={`petals-print-slips mx-auto max-w-4xl ${
            layoutMode === "2_PER_PAGE" ? "space-y-4" : "space-y-8"
          }`}
        >
          {orders.map((order, idx) => {
            const totalCgst = order.items.reduce(
              (s, item) => s + item.cgst_paise,
              0
            );
            const totalSgst = order.items.reduce(
              (s, item) => s + item.sgst_paise,
              0
            );
            const totalIgst = order.items.reduce(
              (s, item) => s + item.igst_paise,
              0
            );
            const shipment = order.shipments[0];
            const isCod = order.payment_mode === "COD";
            const isPartialCod = order.payment_mode === "PARTIAL_COD";
            const prepaidPaid =
              order.prepaid_paid_minor ??
              (isCod
                ? 0
                : isPartialCod
                  ? Math.min(30000, order.grand_total_minor)
                  : order.grand_total_minor);
            const codDue =
              order.cod_collectible_minor ??
              (isCod
                ? order.grand_total_minor
                : isPartialCod
                  ? Math.max(0, order.grand_total_minor - prepaidPaid)
                  : 0);

            const breakClass =
              layoutMode === "1_PER_PAGE"
                ? "print-slip-page-break"
                : idx % 2 === 1
                  ? "print-slip-half print-slip-page-break"
                  : "print-slip-half";

            return (
              <article
                key={order.id}
                data-testid={`printed-slip-${order.order_number}`}
                className={`${breakClass} rounded-2xl border border-border-input bg-surface-elevated text-ink-body ${
                  layoutMode === "2_PER_PAGE" ? "p-4 text-xs" : "p-6 text-sm"
                }`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-3">
                  <div>
                    <p className="font-display text-xl font-bold tracking-tight text-brand-anchor">
                      PETALS &amp; COMPANY
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {DISPATCH_ADDRESS}
                    </p>
                    <p className="text-xs text-ink-muted">{DISPATCH_CONTACT}</p>
                    <p className="price-tabular mt-0.5 text-xs font-semibold text-ink-heading">
                      GSTIN: {order.seller_gstin ?? SELLER_GSTIN_JAIPUR}
                    </p>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="text-right text-xs">
                      <p className="font-semibold text-brand-anchor">
                        Order #{order.order_number}
                      </p>
                      <p className="price-tabular text-ink-muted">
                        {formatIstDateTime(order.placed_at)}
                      </p>
                      <p className="price-tabular text-ink-muted">
                        Invoice: {order.invoice_number ?? "PENDING"}
                      </p>
                      <p className="text-ink-muted">
                        Channel: <strong>{order.sales_channel}</strong> • AWB:{" "}
                        <strong className="price-tabular">
                          {shipment?.awb_number ?? "UNASSIGNED"}
                        </strong>{" "}
                        ({shipment?.carrier_code ?? "COURIER"})
                      </p>
                    </div>
                    <CrispQrSvg
                      value={`${order.order_number}|${order.invoice_number ?? ""}|${order.shipping_postal_code ?? ""}`}
                      sizeClass={
                        layoutMode === "2_PER_PAGE" ? "h-16 w-16 p-1" : "h-20 w-20 p-1.5"
                      }
                      label={`Order QR ${order.order_number}`}
                    />
                  </div>
                </div>

                {/* High-Visibility Payment Box */}
                <div
                  className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 px-4 py-2.5 text-xs font-bold tracking-wide uppercase ${
                    isCod
                      ? "border-semantic-warning-border bg-semantic-warning-bg text-semantic-warning-ink"
                      : isPartialCod
                        ? "border-brand-mauve-deep bg-cta-tint text-brand-anchor"
                        : "border-semantic-success bg-semantic-success-bg text-semantic-success"
                  }`}
                >
                  <span className="price-tabular">
                    {isCod
                      ? `CASH ON DELIVERY — COLLECT ${formatMinorCurrency(codDue, "INR")}`
                      : isPartialCod
                        ? `PARTIAL COD — ${formatMinorCurrency(prepaidPaid, "INR")} PAID | COLLECT ${formatMinorCurrency(codDue, "INR")} ON DELIVERY`
                        : "PREPAID — DO NOT COLLECT CASH"}
                  </span>
                  <span className="price-tabular">
                    {order.payment_reference
                      ? `Ref/UTR: ${order.payment_reference}`
                      : isCod
                        ? "PAY AT DELIVERY"
                        : order.payment_verification_status === "PENDING_VERIFICATION"
                          ? "AWAITING VERIFICATION"
                          : "PAYMENT VERIFIED"}
                  </span>
                </div>

                {/* Complete Customer Shipping Address Block */}
                <div className="mt-3 rounded-xl border border-border-hairline bg-canvas p-3 text-xs">
                  <p className="font-semibold tracking-wider uppercase text-ink-muted">
                    Deliver To
                  </p>
                  <p className="mt-1 text-sm font-bold text-ink-heading">
                    {order.shipping_recipient_name ?? "Customer"}
                  </p>
                  {order.shipping_phone_e164 && (
                    <p className="price-tabular font-semibold text-ink-body">
                      {order.shipping_phone_e164}
                    </p>
                  )}
                  <p className="mt-0.5 text-ink-body">
                    {order.shipping_address_line_1 ??
                      order.shipping_address_summary}
                    {order.shipping_address_line_2
                      ? `, ${order.shipping_address_line_2}`
                      : ""}
                  </p>
                  {order.shipping_landmark && (
                    <p className="text-ink-muted">
                      Landmark: {order.shipping_landmark}
                    </p>
                  )}
                  <p className="font-semibold text-ink-heading">
                    {[
                      order.shipping_city,
                      order.shipping_state_name,
                      order.shipping_postal_code,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>

                {/* Itemized Order Table */}
                <div className="mt-3 overflow-x-auto rounded-xl border border-border-hairline">
                  <table className="price-tabular w-full border-collapse text-left text-xs">
                    <thead className="bg-surface-card text-ink-heading">
                      <tr>
                        <th className="border-b border-border-hairline px-2.5 py-2 font-semibold">
                          SKU
                        </th>
                        <th className="border-b border-border-hairline px-2.5 py-2 font-semibold">
                          Item
                        </th>
                        <th className="border-b border-border-hairline px-2.5 py-2 font-semibold">
                          Size
                        </th>
                        <th className="border-b border-border-hairline px-2.5 py-2 text-right font-semibold">
                          Qty
                        </th>
                        <th className="border-b border-border-hairline px-2.5 py-2 text-right font-semibold">
                          Rate
                        </th>
                        <th className="border-b border-border-hairline px-2.5 py-2 text-right font-semibold">
                          GST
                        </th>
                        <th className="border-b border-border-hairline px-2.5 py-2 text-right font-semibold">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-border-hairline last:border-b-0"
                        >
                          <td className="px-2.5 py-1.5 font-medium text-ink-muted">
                            {item.sku_snapshot}
                          </td>
                          <td className="px-2.5 py-1.5 font-medium text-ink-heading">
                            {item.title_snapshot}
                          </td>
                          <td className="px-2.5 py-1.5 whitespace-nowrap">
                            {item.size_snapshot}
                          </td>
                          <td className="px-2.5 py-1.5 text-right">
                            {item.qty}
                          </td>
                          <td className="px-2.5 py-1.5 text-right">
                            {formatMinorCurrency(
                              item.unit_sale_incl_paise,
                              order.currency_code
                            )}
                          </td>
                          <td className="px-2.5 py-1.5 text-right">
                            {item.gst_rate_bps / 100}%
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-semibold text-ink-heading">
                            {formatMinorCurrency(
                              item.unit_sale_incl_paise * item.qty,
                              order.currency_code
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals Summary */}
                <div className="mt-3 flex justify-end">
                  <dl className="price-tabular w-full max-w-xs space-y-1 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-ink-muted">Subtotal</dt>
                      <dd>
                        {formatMinorCurrency(
                          order.subtotal_minor,
                          order.currency_code
                        )}
                      </dd>
                    </div>
                    {order.discount_minor > 0 && (
                      <div className="flex justify-between text-semantic-success">
                        <dt>Discount</dt>
                        <dd>
                          -
                          {formatMinorCurrency(
                            order.discount_minor,
                            order.currency_code
                          )}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-ink-muted">Shipping</dt>
                      <dd>
                        {order.shipping_fee_minor === 0
                          ? "FREE"
                          : formatMinorCurrency(
                              order.shipping_fee_minor,
                              order.currency_code
                            )}
                      </dd>
                    </div>
                    {totalCgst + totalSgst > 0 ? (
                      <div className="flex justify-between text-ink-muted">
                        <dt>CGST + SGST</dt>
                        <dd>
                          {formatMinorCurrency(totalCgst, "INR")} +{" "}
                          {formatMinorCurrency(totalSgst, "INR")}
                        </dd>
                      </div>
                    ) : (
                      <div className="flex justify-between text-ink-muted">
                        <dt>IGST</dt>
                        <dd>{formatMinorCurrency(totalIgst, "INR")}</dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border-hairline pt-1.5 text-sm font-bold text-ink-heading">
                      <dt>Grand Total</dt>
                      <dd>
                        {formatMinorCurrency(
                          order.grand_total_minor,
                          order.currency_code
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between text-semantic-success">
                      <dt>Prepaid Paid</dt>
                      <dd>{formatMinorCurrency(prepaidPaid, "INR")}</dd>
                    </div>
                    <div className="flex justify-between font-semibold text-semantic-warning-ink">
                      <dt>Balance Due on Delivery</dt>
                      <dd>{formatMinorCurrency(codDue, "INR")}</dd>
                    </div>
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

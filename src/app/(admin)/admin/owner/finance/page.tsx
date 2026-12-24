"use client";

import { useEffect, useState } from "react";
import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import type { OwnerFinanceSummaryDTO } from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import { getApiClient } from "@/services/api";

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, (part / total) * 100));
}

function OwnerFinanceDashboard() {
  const [summary, setSummary] = useState<OwnerFinanceSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getApiClient()
      .admin.getOwnerFinanceSummary()
      .then((res) => {
        if (!active) return;
        setSummary(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Unable to load finance summary."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleExportGstr1Csv = () => {
    if (!summary) return;
    const rows = [
      ["GSTR-1 Tax & Reconciliation Return", summary.period_label],
      ["Line Item", "Amount (INR)", "Tax / Note"],
      ["Gross GMV", (summary.gross_gmv_paise / 100).toFixed(2), "Inclusive of GST & Shipping"],
      [
        "Net Realized Revenue (ex-GST)",
        (summary.net_realized_revenue_paise / 100).toFixed(2),
        "Post-discount taxable merchandise value",
      ],
      [
        "GST 2.0 5% Slab Taxable Supply",
        (summary.gst_5pct_taxable_paise / 100).toFixed(2),
        "Stitched <=2500 & Flat-5% Unstitched",
      ],
      [
        "GST 2.0 18% Slab Taxable Supply",
        (summary.gst_18pct_taxable_paise / 100).toFixed(2),
        "Stitched >2500 (full value from Re 1)",
      ],
      [
        "Output CGST (Rajasthan Intrastate)",
        (summary.cgst_total_paise / 100).toFixed(2),
        "50% of Intrastate Tax",
      ],
      [
        "Output SGST (Rajasthan Intrastate)",
        (summary.sgst_total_paise / 100).toFixed(2),
        "50% of Intrastate Tax",
      ],
      [
        "Output IGST (Interstate)",
        (summary.igst_total_paise / 100).toFixed(2),
        "Interstate Place of Supply",
      ],
      [
        "Section 34 Credit Notes (Returns/Refunds)",
        (summary.section34_credit_notes_paise / 100).toFixed(2),
        "Reduces output tax liability",
      ],
      [
        "Closed-Loop Gift Voucher Liability (Zero GST)",
        (summary.gift_voucher_liability_paise / 100).toFixed(2),
        "Taxed only upon merchandise redemption",
      ],
      [
        "Closed-Loop Gift Voucher Breakage",
        (summary.gift_voucher_breakage_paise / 100).toFixed(2),
        "Non-cash redeemable expiry ledger",
      ],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "petals_gstr1_summary.csv";
    link.click();
    URL.revokeObjectURL(url);
    setExportStatus(
      `Exported petals_gstr1_summary.csv for ${summary.period_label}`
    );
  };

  if (loading) {
    return (
      <div className="space-y-6 py-2">
        <div className="h-16 rounded-xl border border-border-hairline bg-surface-elevated" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-border-hairline bg-surface-elevated"
            />
          ))}
        </div>
      </div>
    );
  }

  if (errorMsg || !summary) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-semantic-error/30 bg-semantic-error-bg p-6 text-sm text-semantic-error"
      >
        {errorMsg ?? "Unable to load finance ledger."}
      </div>
    );
  }

  const totalTaxable =
    summary.gst_5pct_taxable_paise + summary.gst_18pct_taxable_paise;
  const gst5Width = pct(summary.gst_5pct_taxable_paise, totalTaxable);
  const gst18Width = pct(summary.gst_18pct_taxable_paise, totalTaxable);

  const totalCod =
    summary.cod_remitted_paise + summary.cod_pending_remittance_paise;
  const codRemittedWidth = pct(summary.cod_remitted_paise, totalCod);

  const maxDwell = Math.max(
    1,
    ...summary.sku_engagement_roi.map((r) => r.avg_active_dwell_sec)
  );
  const maxConv = Math.max(
    1,
    ...summary.sku_engagement_roi.map((r) => r.conversion_pct)
  );

  return (
    <div className="space-y-6 py-2">
      {/* Page Header — calm context + single right-aligned action */}
      <header className="flex flex-col gap-4 border-b border-border-hairline pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-brand-teal-link"
            />
            <span>Owner ledger</span>
            <span aria-hidden="true">·</span>
            <span className="price-tabular">{summary.period_label}</span>
          </div>
          <h1 className="mt-1.5 font-display text-3xl leading-tight font-medium text-ink-heading">
            Finance &amp; GST overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Revenue, GST 2.0 slab liabilities, COD settlement, and garment
            conversion telemetry
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportGstr1Csv}
          data-testid="export-gstr1-csv-btn"
          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-brand-anchor px-4 text-sm font-medium whitespace-nowrap text-ink-inverse transition-colors duration-150 hover:bg-brand-anchor-hover"
        >
          Export GSTR-1 CSV
        </button>
      </header>

      {exportStatus && (
        <div
          role="status"
          data-testid="gstr1-export-toast"
          className="rounded-lg border border-semantic-success/30 bg-semantic-success-bg px-4 py-2.5 text-sm text-semantic-success"
        >
          {exportStatus}
        </div>
      )}

      {/* Primary KPIs — Revenue group (3) + Risk ratios (2) */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:col-span-8">
          <div className="flex flex-col justify-between rounded-xl border border-border-hairline bg-surface-elevated p-5">
            <p className="text-xs font-medium text-ink-muted">Gross GMV</p>
            <p
              data-testid="kpi-gross-gmv"
              className="price-tabular mt-3 text-2xl leading-none font-medium text-ink-heading"
            >
              {formatMinorCurrency(summary.gross_gmv_paise, "INR")}
            </p>
            <p className="mt-2 text-xs text-ink-muted">Incl. GST and shipping</p>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-border-hairline bg-surface-elevated p-5">
            <p className="text-xs font-medium text-ink-muted">
              Net revenue (ex-GST)
            </p>
            <p className="price-tabular mt-3 text-2xl leading-none font-medium text-ink-heading">
              {formatMinorCurrency(summary.net_realized_revenue_paise, "INR")}
            </p>
            <p className="mt-2 text-xs text-ink-muted">Taxable merchandise</p>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-border-hairline bg-surface-elevated p-5">
            <p className="text-xs font-medium text-ink-muted">
              Average order value
            </p>
            <p className="price-tabular mt-3 text-2xl leading-none font-medium text-ink-heading">
              {formatMinorCurrency(summary.aov_paise, "INR")}
            </p>
            <p className="mt-2 text-xs text-ink-muted">Per fulfilled order</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 xl:col-span-4">
          <div className="flex flex-col justify-between rounded-xl border border-border-hairline bg-surface-footer p-5">
            <p className="text-xs font-medium text-ink-muted">COD RTO rate</p>
            <p className="price-tabular mt-3 text-2xl leading-none font-medium text-semantic-warning-ink">
              {summary.cod_rto_rate_pct}%
            </p>
            <p className="mt-2 text-xs text-ink-muted">Undelivered COD share</p>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-border-hairline bg-surface-footer p-5">
            <p className="text-xs font-medium text-ink-muted">Return rate</p>
            <p className="price-tabular mt-3 text-2xl leading-none font-medium text-ink-heading">
              {summary.return_rate_pct}%
            </p>
            <p className="mt-2 text-xs text-ink-muted">All delivered orders</p>
          </div>
        </div>
      </section>

      {/* Main Visual Data Moment (2/3) + Ledger Sidecar (1/3) */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-6 rounded-xl border border-border-hairline bg-surface-elevated p-6 xl:col-span-8">
          {/* 1. GST 2.0 Slab Split */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-medium text-ink-heading">
                GST 2.0 taxable slab split
              </h2>
              <span className="price-tabular text-xs text-ink-muted">
                Total taxable: {formatMinorCurrency(totalTaxable, "INR")}
              </span>
            </div>

            <div
              role="img"
              aria-label={`5% slab ${gst5Width.toFixed(0)}%, 18% slab ${gst18Width.toFixed(0)}%`}
              className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-surface-card"
            >
              <div
                style={{ width: `${gst5Width}%` }}
                className="h-full bg-brand-teal-link"
              />
              <div
                style={{ width: `${gst18Width}%` }}
                className="h-full bg-brand-mauve"
              />
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-ink-body">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-brand-teal-link"
                  />
                  <span>5% slab (up to ₹2,500 + unstitched)</span>
                </span>
                <span className="price-tabular font-medium text-ink-heading">
                  {formatMinorCurrency(summary.gst_5pct_taxable_paise, "INR")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-ink-body">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-brand-mauve"
                  />
                  <span>18% slab (stitched above ₹2,500)</span>
                </span>
                <span className="price-tabular font-medium text-ink-heading">
                  {formatMinorCurrency(summary.gst_18pct_taxable_paise, "INR")}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Payment Tender Mix */}
          <div className="border-t border-border-hairline pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-medium text-ink-heading">
                Payment tender mix
              </h2>
              <span className="text-xs text-ink-muted">Share of orders</span>
            </div>

            <div
              role="img"
              aria-label={`Prepaid ${summary.prepaid_share_pct}%, Full COD ${summary.cod_share_pct}%, Partial COD ${summary.partial_cod_share_pct}%`}
              className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-surface-card"
            >
              <div
                style={{ width: `${summary.prepaid_share_pct}%` }}
                className="h-full bg-brand-anchor"
              />
              <div
                style={{ width: `${summary.partial_cod_share_pct}%` }}
                className="h-full bg-brand-teal-link"
              />
              <div
                style={{ width: `${summary.cod_share_pct}%` }}
                className="h-full bg-surface-shimmer"
              />
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-ink-body">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-anchor" />
                  <span>Prepaid</span>
                </span>
                <span className="price-tabular font-medium text-ink-heading">
                  {summary.prepaid_share_pct}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-ink-body">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-teal-link" />
                  <span>Partial COD</span>
                </span>
                <span className="price-tabular font-medium text-ink-heading">
                  {summary.partial_cod_share_pct}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-ink-body">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-surface-shimmer" />
                  <span>Full COD</span>
                </span>
                <span className="price-tabular font-medium text-ink-heading">
                  {summary.cod_share_pct}%
                </span>
              </div>
            </div>
          </div>

          {/* 3. COD Remittance Progress */}
          <div className="border-t border-border-hairline pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-medium text-ink-heading">
                COD remittance progress
              </h2>
              <span className="price-tabular text-xs text-ink-muted">
                {codRemittedWidth.toFixed(0)}% remitted via UTR batch
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-card">
              <div
                style={{ width: `${codRemittedWidth}%` }}
                className="h-full rounded-full bg-semantic-success"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-ink-body">
                Remitted:{" "}
                <span className="price-tabular font-medium text-semantic-success">
                  {formatMinorCurrency(summary.cod_remitted_paise, "INR")}
                </span>
              </span>
              <span className="text-ink-body">
                Pending:{" "}
                <span className="price-tabular font-medium text-semantic-warning-ink">
                  {formatMinorCurrency(
                    summary.cod_pending_remittance_paise,
                    "INR"
                  )}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Sidecar Tax, Fee & Gift Voucher Ledger */}
        <div className="flex flex-col gap-4 xl:col-span-4">
          <section className="space-y-3 rounded-xl border border-border-hairline bg-surface-elevated p-5">
            <h2 className="text-sm font-medium text-ink-heading">
              Output tax &amp; credit notes
            </h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-muted">CGST + SGST (Rajasthan)</dt>
                <dd className="price-tabular font-medium text-ink-heading">
                  {formatMinorCurrency(
                    summary.cgst_total_paise + summary.sgst_total_paise,
                    "INR"
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-muted">IGST (Interstate)</dt>
                <dd className="price-tabular font-medium text-ink-heading">
                  {formatMinorCurrency(summary.igst_total_paise, "INR")}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border-hairline pt-2.5">
                <dt className="text-semantic-warning-ink">
                  Section 34 credit notes
                </dt>
                <dd className="price-tabular font-medium text-semantic-warning-ink">
                  −{formatMinorCurrency(summary.section34_credit_notes_paise, "INR")}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border-hairline pt-2.5">
                <dt className="text-ink-muted">Gateway MDR (Cards/NB)</dt>
                <dd className="price-tabular font-medium text-ink-heading">
                  {formatMinorCurrency(summary.gateway_mdr_paise, "INR")}
                </dd>
              </div>
            </dl>
          </section>

          <section className="flex-1 space-y-3 rounded-xl border border-border-hairline bg-surface-elevated p-5">
            <h2 className="text-sm font-medium text-ink-heading">
              Closed-loop gift vouchers
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              Non-cash redeemable store vouchers carry zero GST at issuance; tax
              accrues only when redeemed against an order.
            </p>
            <dl className="space-y-2.5 border-t border-border-hairline pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-muted">Active voucher liability</dt>
                <dd className="price-tabular font-medium text-ink-heading">
                  {formatMinorCurrency(
                    summary.gift_voucher_liability_paise,
                    "INR"
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-muted">Expired breakage</dt>
                <dd className="price-tabular font-medium text-ink-heading">
                  {formatMinorCurrency(
                    summary.gift_voucher_breakage_paise,
                    "INR"
                  )}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </section>

      {/* Per-SKU Engagement ROI Telemetry */}
      <section className="rounded-xl border border-border-hairline bg-surface-elevated p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-medium text-ink-heading">
              SKU engagement &amp; conversion
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Idle-paused active dwell time from analytics-consented sessions
              alongside shares, add-to-bag clicks, and paid orders
            </p>
          </div>
          <span className="price-tabular text-xs text-ink-muted">
            {summary.sku_engagement_roi.length} styles tracked
          </span>
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto rounded-lg border border-border-hairline md:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-surface-footer text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Style code</th>
                <th className="px-4 py-3 font-medium">Garment</th>
                <th className="px-4 py-3 text-right font-medium">Views</th>
                <th className="px-4 py-3 text-right font-medium">Avg dwell</th>
                <th className="px-4 py-3 text-right font-medium">Shares</th>
                <th className="px-4 py-3 text-right font-medium">Add to bag</th>
                <th className="px-4 py-3 text-right font-medium">Orders</th>
                <th className="px-4 py-3 text-right font-medium">Conversion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {summary.sku_engagement_roi.map((row) => (
                <tr
                  key={row.product_id}
                  className="transition-colors duration-150 hover:bg-canvas"
                >
                  <td className="price-tabular px-4 py-3.5 font-medium whitespace-nowrap text-ink-muted">
                    {row.style_code}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-ink-heading">
                    {row.title}
                  </td>
                  <td className="price-tabular px-4 py-3.5 text-right text-ink-body">
                    {row.pdp_views.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="ml-auto flex w-24 flex-col items-end gap-1">
                      <span className="price-tabular font-medium text-brand-teal-link">
                        {row.avg_active_dwell_sec}s
                      </span>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-surface-card">
                        <div
                          style={{
                            width: `${pct(row.avg_active_dwell_sec, maxDwell)}%`,
                          }}
                          className="h-full rounded-full bg-brand-teal-link"
                        />
                      </div>
                    </div>
                  </td>
                  <td className="price-tabular px-4 py-3.5 text-right text-ink-body">
                    {row.share_clicks}
                  </td>
                  <td className="price-tabular px-4 py-3.5 text-right text-ink-body">
                    {row.atc_clicks}
                  </td>
                  <td className="price-tabular px-4 py-3.5 text-right text-ink-body">
                    {row.orders_completed}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="ml-auto flex w-20 flex-col items-end gap-1">
                      <span className="price-tabular font-medium text-semantic-success">
                        {row.conversion_pct}%
                      </span>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-surface-card">
                        <div
                          style={{
                            width: `${pct(row.conversion_pct, maxConv)}%`,
                          }}
                          className="h-full rounded-full bg-semantic-success"
                        />
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards (zero horizontal scroll at 360px) */}
        <ul className="mt-4 space-y-3 md:hidden">
          {summary.sku_engagement_roi.map((row) => (
            <li
              key={row.product_id}
              className="rounded-lg border border-border-hairline bg-canvas p-3.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-ink-heading">{row.title}</p>
                  <p className="price-tabular mt-0.5 text-ink-muted">
                    {row.style_code}
                  </p>
                </div>
                <span className="price-tabular shrink-0 font-medium text-semantic-success">
                  {row.conversion_pct}%
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border-hairline pt-2.5 text-xs">
                <div>
                  <dt className="text-ink-muted">Views</dt>
                  <dd className="price-tabular font-medium text-ink-heading">
                    {row.pdp_views.toLocaleString("en-IN")}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Dwell</dt>
                  <dd className="price-tabular font-medium text-brand-teal-link">
                    {row.avg_active_dwell_sec}s
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Orders</dt>
                  <dd className="price-tabular font-medium text-ink-heading">
                    {row.orders_completed}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function OwnerFinancePage() {
  return (
    <AdminRouteGuard requireOwner>
      {() => <OwnerFinanceDashboard />}
    </AdminRouteGuard>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import type { OwnerFinanceSummaryDTO } from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import { getApiClient } from "@/services/api";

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
            : "Failed to load Owner finance dashboard."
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
      [
        "Gross GMV",
        (summary.gross_gmv_paise / 100).toFixed(2),
        "Inclusive of GST & Shipping",
      ],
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
      `Exported petals_gstr1_summary.csv for ${summary.period_label} (5% + 18% GST 2.0 slabs & Section 34 Credit Notes).`
    );
  };

  if (loading) {
    return (
      <div className="rounded-sm border border-border-hairline bg-surface-elevated p-8 text-center text-sm text-ink-muted">
        Loading confidential Owner Finance &amp; GST 2.0 Ledger...
      </div>
    );
  }

  if (errorMsg || !summary) {
    return (
      <div
        role="alert"
        className="rounded-sm border border-semantic-error bg-semantic-error-bg p-6 text-sm text-semantic-error"
      >
        {errorMsg ?? "Unable to load finance telemetry."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-5">
        <div>
          <span className="inline-block rounded-pill bg-brand-anchor px-3 py-1 text-xs font-semibold text-brand-cobalt">
            OWNER-ONLY CONFIDENTIAL LEDGER • {summary.period_label}
          </span>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink-heading">
            Finance, GST 2.0 &amp; Engagement ROI Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Real-time gross GMV, GST 2.0 slab liability, Section 34 credit
            notes, closed-loop voucher obligations, COD UTR settlement, and SKU
            dwell conversion.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportGstr1Csv}
          data-testid="export-gstr1-csv-btn"
          className="min-h-11 rounded-sm bg-cta-primary px-5 text-sm font-semibold text-ink-inverse hover:bg-cta-hover"
        >
          1-Click Export GSTR-1 CSV
        </button>
      </div>

      {exportStatus && (
        <div
          role="status"
          data-testid="gstr1-export-toast"
          className="rounded-sm border border-semantic-success bg-semantic-success-bg px-4 py-3 text-sm text-semantic-success"
        >
          {exportStatus}
        </div>
      )}

      {/* Primary Revenue & Risk KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">Gross GMV</p>
          <p
            data-testid="kpi-gross-gmv"
            className="price-tabular mt-1 text-xl font-bold text-ink-heading"
          >
            {formatMinorCurrency(summary.gross_gmv_paise, "INR")}
          </p>
        </div>
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">
            Net Revenue (ex-GST)
          </p>
          <p className="price-tabular mt-1 text-xl font-bold text-ink-heading">
            {formatMinorCurrency(summary.net_realized_revenue_paise, "INR")}
          </p>
        </div>
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">
            Average Order Value
          </p>
          <p className="price-tabular mt-1 text-xl font-bold text-ink-heading">
            {formatMinorCurrency(summary.aov_paise, "INR")}
          </p>
        </div>
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">COD RTO Rate</p>
          <p className="price-tabular mt-1 text-xl font-bold text-semantic-warning-ink">
            {summary.cod_rto_rate_pct}%
          </p>
        </div>
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-4">
          <p className="text-xs font-medium text-ink-muted">Return Rate</p>
          <p className="price-tabular mt-1 text-xl font-bold text-ink-heading">
            {summary.return_rate_pct}%
          </p>
        </div>
      </div>

      {/* Tender Mix + GST 2.0 & Voucher Liability + Settlement Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Payment Tender Mix & Settlement */}
        <section className="space-y-4 rounded-sm border border-border-hairline bg-surface-elevated p-5">
          <h2 className="text-sm font-semibold text-ink-heading">
            Tender Mix, Gateway MDR &amp; COD UTR Settlement
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Prepaid (UPI / Cards / NB)</span>
              <span className="price-tabular font-semibold text-ink-heading">
                {summary.prepaid_share_pct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Full COD</span>
              <span className="price-tabular font-semibold text-ink-heading">
                {summary.cod_share_pct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">
                Partial COD (₹250–₹500 UPI Deposit)
              </span>
              <span className="price-tabular font-semibold text-ink-heading">
                {summary.partial_cod_share_pct}%
              </span>
            </div>
          </div>

          <div className="border-t border-border-hairline pt-3 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-ink-muted">
                Gateway MDR (Cards / NB only; Zero UPI fee)
              </span>
              <span className="price-tabular font-semibold text-ink-heading">
                {formatMinorCurrency(summary.gateway_mdr_paise, "INR")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">
                COD Remitted (UTR Batch Verified)
              </span>
              <span className="price-tabular font-semibold text-semantic-success">
                {formatMinorCurrency(summary.cod_remitted_paise, "INR")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">COD Pending Remittance</span>
              <span className="price-tabular font-semibold text-semantic-warning-ink">
                {formatMinorCurrency(
                  summary.cod_pending_remittance_paise,
                  "INR"
                )}
              </span>
            </div>
          </div>
        </section>

        {/* GST 2.0 Slab Split & Section 34 Credit Notes */}
        <section className="space-y-4 rounded-sm border border-border-hairline bg-surface-elevated p-5">
          <h2 className="text-sm font-semibold text-ink-heading">
            GST 2.0 Slab Split &amp; Section 34 Credit Notes
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">
                5% Slab Taxable Supply (≤₹2,500 + Unstitched)
              </span>
              <span className="price-tabular font-semibold text-ink-heading">
                {formatMinorCurrency(summary.gst_5pct_taxable_paise, "INR")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">
                18% Slab Taxable Supply (&gt;₹2,500 stitched)
              </span>
              <span className="price-tabular font-semibold text-ink-heading">
                {formatMinorCurrency(summary.gst_18pct_taxable_paise, "INR")}
              </span>
            </div>
            <div className="flex justify-between border-t border-border-hairline pt-2">
              <span className="text-ink-muted">Output CGST + SGST (RJ)</span>
              <span className="price-tabular font-semibold text-ink-heading">
                {formatMinorCurrency(
                  summary.cgst_total_paise + summary.sgst_total_paise,
                  "INR"
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Output IGST (Interstate)</span>
              <span className="price-tabular font-semibold text-ink-heading">
                {formatMinorCurrency(summary.igst_total_paise, "INR")}
              </span>
            </div>
            <div className="flex justify-between border-t border-border-hairline pt-2">
              <span className="text-semantic-warning-ink font-medium">
                Section 34 Credit Notes (Returns &amp; Tax Reversal)
              </span>
              <span className="price-tabular font-semibold text-semantic-warning-ink">
                −{" "}
                {formatMinorCurrency(
                  summary.section34_credit_notes_paise,
                  "INR"
                )}
              </span>
            </div>
          </div>
        </section>

        {/* Closed-Loop Gift Voucher Liability */}
        <section className="space-y-4 rounded-sm border border-border-hairline bg-surface-elevated p-5">
          <h2 className="text-sm font-semibold text-ink-heading">
            Closed-Loop Gift Voucher Liability (Zero GST)
          </h2>
          <p className="text-xs text-ink-muted">
            RBI-compliant closed-loop vouchers (<code>is_cash_redeemable = false</code>):
            zero GST on issuance; GST accrues strictly when redeemed against a
            garment order.
          </p>
          <div className="space-y-2 border-t border-border-hairline pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">
                Active Unredeemed Voucher Liability
              </span>
              <span className="price-tabular font-bold text-ink-heading">
                {formatMinorCurrency(
                  summary.gift_voucher_liability_paise,
                  "INR"
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">
                Expired Breakage (Non-Cash)
              </span>
              <span className="price-tabular font-semibold text-ink-heading">
                {formatMinorCurrency(
                  summary.gift_voucher_breakage_paise,
                  "INR"
                )}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Per-SKU Engagement ROI Table */}
      <section className="rounded-sm border border-border-hairline bg-surface-elevated p-5">
        <h2 className="text-base font-semibold text-ink-heading">
          Per-SKU Engagement ROI Telemetry (Active Dwell vs. Conversion)
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          Captures idle-paused Page Visibility dwell time (`ANALYTICS_ENGAGEMENT`
          consented sessions only) alongside PDP shares, ATC, and paid orders.
        </p>

        <div className="mt-4 overflow-x-auto rounded-sm border border-border-hairline">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-surface-card uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Style Code</th>
                <th className="px-4 py-3">Garment</th>
                <th className="px-4 py-3 text-right">PDP Views</th>
                <th className="px-4 py-3 text-right">Avg Active Dwell</th>
                <th className="px-4 py-3 text-right">Shares</th>
                <th className="px-4 py-3 text-right">ATC Clicks</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Conv. %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline bg-surface-elevated">
              {summary.sku_engagement_roi.map((row) => (
                <tr key={row.product_id}>
                  <td className="px-4 py-3 font-mono font-semibold text-ink-heading">
                    {row.style_code}
                  </td>
                  <td className="px-4 py-3 text-ink-body">{row.title}</td>
                  <td className="price-tabular px-4 py-3 text-right text-ink-heading">
                    {row.pdp_views.toLocaleString("en-IN")}
                  </td>
                  <td className="price-tabular px-4 py-3 text-right font-semibold text-brand-teal-link">
                    {row.avg_active_dwell_sec}s
                  </td>
                  <td className="price-tabular px-4 py-3 text-right text-ink-body">
                    {row.share_clicks}
                  </td>
                  <td className="price-tabular px-4 py-3 text-right text-ink-body">
                    {row.atc_clicks}
                  </td>
                  <td className="price-tabular px-4 py-3 text-right text-ink-heading">
                    {row.orders_completed}
                  </td>
                  <td className="price-tabular px-4 py-3 text-right font-bold text-semantic-success">
                    {row.conversion_pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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

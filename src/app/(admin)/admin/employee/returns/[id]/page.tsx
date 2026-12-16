"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import type {
  ReturnDecisionRequest,
  ReturnDossierDTO,
  StaffUserDTO,
} from "@/contracts";
import { canPublishDirectly } from "@/lib/admin-rbac";
import { formatMinorCurrency } from "@/lib/currency";
import { getApiClient } from "@/services/api";

function getRiskPillStyle(tier: ReturnDossierDTO["risk_tier"]): string {
  switch (tier) {
    case "HIGH":
      return "bg-semantic-error-bg text-semantic-error border-semantic-error/40";
    case "MEDIUM":
      return "bg-semantic-cliff-bg text-semantic-warning-ink border-semantic-warning-ink/40";
    default:
      return "bg-semantic-success-bg text-semantic-success border-semantic-success/40";
  }
}

function ReturnValidationWorkbench({
  staff,
  returnId,
}: {
  staff: StaffUserDTO;
  returnId: string;
}) {
  const [dossier, setDossier] = useState<ReturnDossierDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);

  const [verdict, setVerdict] =
    useState<ReturnDecisionRequest["proof_quality_verdict"]>("VALID");
  const [reviewNotes, setReviewNotes] = useState(
    "Verified tamper-evident hangtag barcode and garment condition against outbound packing scan."
  );
  const [carrier, setCarrier] = useState<"SHADOWFAX" | "DELHIVERY">(
    "SHADOWFAX"
  );
  const [dispatchNotification, setDispatchNotification] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const canValidateReturns = canPublishDirectly(staff, "returns:validate");

  useEffect(() => {
    let active = true;
    getApiClient()
      .admin.getReturnDossier(returnId)
      .then((res) => {
        if (!active) return;
        setDossier(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to load return dossier."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [returnId]);

  const handleDecision = async (
    decision: ReturnDecisionRequest["decision"]
  ) => {
    if (!dossier) return;
    if (reviewNotes.trim().length < 5) {
      setErrorMsg("Please enter at least 5 characters of review notes.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setStatusToast(null);
    try {
      const updated = await getApiClient().admin.submitReturnDecision(
        returnId,
        {
          decision,
          proof_quality_verdict: verdict,
          review_notes: reviewNotes.trim(),
          dispatch_notification: dispatchNotification,
          book_reverse_carrier:
            decision === "APPROVED" ? carrier : undefined,
        }
      );
      setDossier(updated);
      setStatusToast(
        `Decision recorded: ${decision} (New RMA Status: ${updated.return_request.rma_status}). ${
          dispatchNotification
            ? "Customer notification appended to outbound_message_logs."
            : ""
        }`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not submit review decision."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-sm border border-border-hairline bg-surface-elevated p-8 text-center text-sm text-ink-muted">
        Loading cross-purchase dossier &amp; proof gallery...
      </div>
    );
  }

  if (!dossier) {
    return (
      <div className="space-y-4 rounded-sm border border-semantic-error bg-semantic-error-bg p-6 text-sm text-semantic-error">
        <p className="font-semibold">
          {errorMsg ?? "Return request not found."}
        </p>
        <Link
          href="/admin/employee/returns"
          className="inline-flex min-h-11 items-center rounded-sm bg-surface-elevated px-4 text-xs font-semibold text-ink-heading"
        >
          ← Back to Return Queue
        </Link>
      </div>
    );
  }

  const { return_request, customer_profile, risk_summary, risk_tier } = dossier;
  const approveLabel =
    return_request.request_type === "SIZE_EXCHANGE"
      ? "Approve Size Exchange"
      : "Approve Refund";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div>
          <Link
            href="/admin/employee/returns"
            className="text-xs font-semibold text-brand-teal-link hover:underline"
          >
            ← Back to Return Validation Queue
          </Link>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink-heading">
            Return Validation Dossier — {return_request.order_number}
          </h1>
          <p className="text-xs text-ink-muted">
            {return_request.title_snapshot} ({return_request.sku_snapshot} •{" "}
            Size {return_request.size_snapshot}) • Type:{" "}
            <strong className="text-ink-heading">
              {return_request.request_type}
            </strong>{" "}
            • Reason: {return_request.reason_code}
          </p>
        </div>

        <span
          data-testid="dossier-rma-status"
          className="rounded-pill border border-brand-teal bg-brand-teal-tint px-3 py-1.5 text-xs font-semibold text-brand-teal-link"
        >
          Status: {return_request.rma_status}
        </span>
      </div>

      {statusToast && (
        <div
          role="status"
          data-testid="dossier-decision-toast"
          className="rounded-sm border border-semantic-success bg-semantic-success-bg px-4 py-3 text-sm text-semantic-success"
        >
          {statusToast}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-sm border border-semantic-error bg-semantic-error-bg px-4 py-3 text-sm text-semantic-error"
        >
          {errorMsg}
        </div>
      )}

      {!canValidateReturns && (
        <div className="rounded-sm border border-semantic-warning-ink/40 bg-semantic-cliff-bg px-4 py-3 text-xs text-semantic-warning-ink">
          Note: Your account does not currently have{" "}
          <code>returns:validate</code> enabled by the Owner. You may still
          inspect proof or escalate suspicious cases to the Owner.
        </div>
      )}

      {/* Split-Screen Workbench */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        {/* LEFT PANE: account_id Cross-Purchase Risk Dossier */}
        <section
          aria-label="Account Cross-Purchase Risk Dossier"
          data-testid="cross-purchase-dossier-pane"
          className="space-y-4 rounded-sm border border-border-hairline bg-surface-elevated p-5 md:col-span-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border-hairline pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Cross-Purchase Account Dossier
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-ink-heading">
                {customer_profile.full_name}
              </h2>
              <p className="font-mono text-xs text-brand-teal-link">
                {risk_summary.account_code} • {customer_profile.phone_e164}
              </p>
            </div>

            <span
              data-testid="risk-tier-pill"
              className={`rounded-pill border px-3 py-1 text-xs font-bold ${getRiskPillStyle(
                risk_tier
              )}`}
            >
              {risk_tier} RISK
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
              <p className="text-ink-muted">Total Valid Orders</p>
              <p className="price-tabular mt-1 text-lg font-bold text-ink-heading">
                {risk_summary.total_valid_orders}
              </p>
            </div>
            <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
              <p className="text-ink-muted">Lifetime Delivered Spend</p>
              <p className="price-tabular mt-1 text-lg font-bold text-ink-heading">
                {formatMinorCurrency(
                  risk_summary.total_delivered_spend_paise,
                  "INR"
                )}
              </p>
            </div>
            <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
              <p className="text-ink-muted">90d / Lifetime Return Rate</p>
              <p className="price-tabular mt-1 text-base font-bold text-ink-heading">
                {risk_summary.return_rate_90d_pct}% /{" "}
                {risk_summary.lifetime_return_rate_pct}%
              </p>
            </div>
            <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
              <p className="text-ink-muted">30d Velocity / Rejected / RTO</p>
              <p className="price-tabular mt-1 text-base font-bold text-ink-heading">
                {risk_summary.returns_last_30d} /{" "}
                {risk_summary.total_rejected_returns} /{" "}
                {risk_summary.rto_count_lifetime}
              </p>
            </div>
          </div>

          {/* Past Orders Scrollable Table */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-heading">
              Lifetime Order History ({dossier.past_orders.length})
            </h3>
            <div className="mt-2 max-h-56 overflow-y-auto rounded-sm border border-border-hairline">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-border-hairline bg-surface-card text-ink-muted">
                  <tr>
                    <th className="px-2.5 py-2">Order</th>
                    <th className="px-2.5 py-2">Mode</th>
                    <th className="px-2.5 py-2">Status</th>
                    <th className="px-2.5 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline bg-surface-elevated">
                  {dossier.past_orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-2.5 py-2 font-mono text-ink-heading">
                        {ord.order_number}
                      </td>
                      <td className="px-2.5 py-2 text-ink-muted">
                        {ord.payment_mode}
                      </td>
                      <td className="px-2.5 py-2 text-ink-body">
                        {ord.order_status}
                      </td>
                      <td className="price-tabular px-2.5 py-2 text-right font-semibold text-ink-heading">
                        {formatMinorCurrency(ord.grand_total_minor, "INR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Past Returns History */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-heading">
              Prior Return Requests ({dossier.past_returns.length})
            </h3>
            <ul className="mt-2 max-h-44 space-y-1.5 overflow-y-auto text-xs">
              {dossier.past_returns.map((pr) => (
                <li
                  key={pr.id}
                  className="rounded-sm border border-border-hairline bg-surface-card px-3 py-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-ink-heading">
                      {pr.order_number} ({pr.sku_snapshot})
                    </span>
                    <span className="text-ink-muted">{pr.rma_status}</span>
                  </div>
                  <p className="mt-0.5 text-ink-body">
                    {pr.request_type} • {pr.reason_code}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* RIGHT PANE: Proof Photos Comparison & Action Deck */}
        <section
          aria-label="Proof Comparison & Review Decision Deck"
          className="space-y-5 rounded-sm border border-border-hairline bg-surface-elevated p-5 md:col-span-7"
        >
          <div className="border-b border-border-hairline pb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-teal-link">
              Pre-Acceptance Audit &amp; Visual Proof Comparison
            </p>
            <p className="mt-1 text-xs text-ink-body">
              Pre-Request T&amp;C ID:{" "}
              <code className="font-mono">{return_request.tc_document_id}</code>{" "}
              • Accepted at{" "}
              {new Date(return_request.tc_accepted_at).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            {return_request.customer_note && (
              <p className="mt-2 rounded-sm bg-surface-card px-3 py-2 text-xs text-ink-heading">
                Customer Note: &ldquo;{return_request.customer_note}&rdquo;
              </p>
            )}
          </div>

          {/* Proof Gallery Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase text-ink-heading">
                Customer Uploaded Proof ({dossier.customer_proof_urls.length})
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {dossier.customer_proof_urls.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setZoomPhotoUrl(url)}
                    className="group overflow-hidden rounded-sm border border-border-hairline bg-surface-card text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Customer Proof ${idx + 1}`}
                      className="aspect-4/5 w-full object-cover transition-transform duration-150 group-hover:scale-105"
                    />
                    <span className="block px-2 py-1 text-xs font-medium text-brand-teal-link">
                      Proof {idx + 1} (Tap to zoom)
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase text-ink-heading">
                Studio Reference &amp; Outbound Packing Scan
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {dossier.studio_reference_urls.slice(0, 1).map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setZoomPhotoUrl(url)}
                    className="group overflow-hidden rounded-sm border border-border-hairline bg-surface-card text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt="Studio Reference Shot"
                      className="aspect-4/5 w-full object-cover transition-transform duration-150 group-hover:scale-105"
                    />
                    <span className="block px-2 py-1 text-xs font-medium text-ink-muted">
                      Studio Ref (Zoom)
                    </span>
                  </button>
                ))}
                {dossier.outbound_packing_proof_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhotoUrl(dossier.outbound_packing_proof_url)
                    }
                    className="group overflow-hidden rounded-sm border border-border-hairline bg-surface-card text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={dossier.outbound_packing_proof_url}
                      alt="Warehouse Packing Scan"
                      className="aspect-4/5 w-full object-cover transition-transform duration-150 group-hover:scale-105"
                    />
                    <span className="block px-2 py-1 text-xs font-medium text-ink-muted">
                      Packing Scan (Zoom)
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Verdict & Review Notes Form */}
          <div className="space-y-4 rounded-sm border border-border-hairline bg-surface-card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="proof-verdict-select"
                  className="block text-xs font-semibold text-ink-heading"
                >
                  Proof Quality Verdict
                </label>
                <select
                  id="proof-verdict-select"
                  value={verdict}
                  onChange={(e) =>
                    setVerdict(
                      e.target
                        .value as ReturnDecisionRequest["proof_quality_verdict"]
                    )
                  }
                  className="mt-1 min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
                >
                  <option value="VALID">VALID — Tag &amp; Condition Verified</option>
                  <option value="INSUFFICIENT">
                    INSUFFICIENT — Needs Clearer Photo
                  </option>
                  <option value="SUSPECTED_WARDROBING">
                    SUSPECTED_WARDROBING — Signs of Wear
                  </option>
                  <option value="SUSPECTED_SWAP">
                    SUSPECTED_SWAP — Wrong Garment Returned
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="reverse-carrier-select"
                  className="block text-xs font-semibold text-ink-heading"
                >
                  Reverse Pickup Carrier (If Approved)
                </label>
                <select
                  id="reverse-carrier-select"
                  value={carrier}
                  onChange={(e) =>
                    setCarrier(e.target.value as "SHADOWFAX" | "DELHIVERY")
                  }
                  className="mt-1 min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
                >
                  <option value="SHADOWFAX">Shadowfax Reverse QC (Doorstep)</option>
                  <option value="DELHIVERY">Delhivery Express Reverse</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="review-notes-input"
                className="block text-xs font-semibold text-ink-heading"
              >
                Mandatory Employee Audit Notes (Immutable Ledger)
              </label>
              <textarea
                id="review-notes-input"
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                className="mt-1 w-full rounded-sm border border-border-input bg-surface-elevated p-3 text-sm text-ink-heading"
              />
            </div>

            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-ink-heading">
              <input
                type="checkbox"
                checked={dispatchNotification}
                onChange={(e) => setDispatchNotification(e.target.checked)}
                className="h-4 w-4 accent-cta-primary"
              />
              Dispatch instant customer notification (WhatsApp / Email) upon
              decision
            </label>

            {/* 1-Click Decision + Notification Buttons */}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={submitting || !canValidateReturns}
                onClick={() => handleDecision("APPROVED")}
                data-testid="btn-approve-return"
                className="min-h-11 rounded-sm bg-cta-primary px-4 text-xs font-semibold text-ink-inverse hover:bg-cta-hover disabled:opacity-50"
              >
                {approveLabel}
              </button>
              <button
                type="button"
                disabled={submitting || !canValidateReturns}
                onClick={() => handleDecision("REQUEST_MORE_PROOF")}
                data-testid="btn-request-more-proof"
                className="min-h-11 rounded-sm border border-brand-teal bg-brand-teal-tint px-4 text-xs font-semibold text-brand-teal-link hover:opacity-90 disabled:opacity-50"
              >
                Request Clearer Proof
              </button>
              <button
                type="button"
                disabled={submitting || !canValidateReturns}
                onClick={() => handleDecision("REJECTED")}
                data-testid="btn-reject-return"
                className="min-h-11 rounded-sm border border-semantic-error bg-semantic-error-bg px-4 text-xs font-semibold text-semantic-error hover:opacity-90 disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision("ESCALATED_TO_OWNER")}
                data-testid="btn-escalate-owner"
                className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-4 text-xs font-semibold text-ink-heading hover:bg-surface-shimmer disabled:opacity-50"
              >
                Escalate to Owner
              </button>
            </div>
          </div>

          {/* Prior Validation Reviews */}
          {dossier.prior_reviews.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-heading">
                Immutable Validation Reviews ({dossier.prior_reviews.length})
              </h3>
              <ul className="mt-2 space-y-2 text-xs">
                {dossier.prior_reviews.map((rev) => (
                  <li
                    key={rev.id}
                    className="rounded-sm border border-border-hairline bg-surface-card p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink-heading">
                        {rev.decision} • Verdict: {rev.proof_quality_verdict}
                      </span>
                      <span className="text-ink-muted">
                        By {rev.reviewer_name} •{" "}
                        {new Date(rev.reviewed_at).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <p className="mt-1 text-ink-body">{rev.review_notes}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Proof Photo Lightbox */}
      {zoomPhotoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed Proof Photo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-anchor/80 p-4"
          onClick={() => setZoomPhotoUrl(null)}
        >
          <div
            className="max-w-xl rounded-sm border border-border-hairline bg-surface-elevated p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomPhotoUrl}
              alt="Zoomed proof comparison"
              className="max-h-96 w-full rounded-sm object-contain"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setZoomPhotoUrl(null)}
                className="min-h-11 rounded-sm bg-brand-anchor px-4 text-xs font-semibold text-ink-inverse"
              >
                Close Zoom
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ReturnDossierContent() {
  const params = useParams<{ id: string }>();
  const returnId = params?.id ?? "";
  return (
    <AdminRouteGuard>
      {(staff) => <ReturnValidationWorkbench staff={staff} returnId={returnId} />}
    </AdminRouteGuard>
  );
}

export default function ReturnDossierPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-sm border border-border-hairline bg-surface-elevated p-8 text-center text-sm text-ink-muted">
          Loading return dossier...
        </div>
      }
    >
      <ReturnDossierContent />
    </Suspense>
  );
}

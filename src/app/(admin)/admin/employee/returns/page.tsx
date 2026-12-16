"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminRouteGuard } from "@/components/admin/AdminRouteGuard";
import type { ReturnRequestDTO } from "@/contracts";
import { getApiClient } from "@/services/api";

function getRmaBadgeClass(status: ReturnRequestDTO["rma_status"]): string {
  switch (status) {
    case "APPROVED_PICKUP_SCHEDULED":
    case "QC_PASSED":
    case "EXCHANGE_DISPATCHED":
    case "REFUND_SETTLED":
      return "bg-semantic-success-bg text-semantic-success";
    case "REJECTED":
      return "bg-semantic-error-bg text-semantic-error";
    case "NEEDS_MORE_PROOF":
      return "bg-semantic-cliff-bg text-semantic-warning-ink";
    default:
      return "bg-brand-teal-tint text-brand-teal-link";
  }
}

function ReturnsQueueList() {
  const [returnsList, setReturnsList] = useState<ReturnRequestDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getApiClient()
      .admin.listReturnsAdmin()
      .then((list) => {
        if (!active) return;
        setReturnsList(list);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = returnsList.filter((item) =>
    statusFilter === "ALL" ? true : item.rma_status === statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-5">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-brand-teal-link">
            Employee Validation Queue
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink-heading">
            Return &amp; Exchange Requests
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Inspect full account-level purchase &amp; return history alongside
            customer proof photos before approving pickup or payout.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="returns-filter" className="text-xs font-semibold text-ink-heading">
            Filter Status:
          </label>
          <select
            id="returns-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
          >
            <option value="ALL">All Requests ({returnsList.length})</option>
            <option value="PENDING_EMPLOYEE_REVIEW">
              Pending Employee Review
            </option>
            <option value="NEEDS_MORE_PROOF">Needs More Proof</option>
            <option value="APPROVED_PICKUP_SCHEDULED">
              Approved Pickup Scheduled
            </option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-sm border border-border-hairline bg-surface-elevated">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border-hairline bg-surface-card text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Order &amp; Item</th>
              <th className="px-4 py-3">Request Type &amp; Reason</th>
              <th className="px-4 py-3">Proof Photos</th>
              <th className="px-4 py-3">T&amp;C Accepted</th>
              <th className="px-4 py-3">RMA Status</th>
              <th className="px-4 py-3 text-right">Dossier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  Loading return requests...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No return requests match the selected status filter.
                </td>
              </tr>
            ) : (
              filtered.map((ret) => (
                <tr key={ret.id} data-testid={`return-row-${ret.id}`}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink-heading">
                      {ret.order_number}
                    </p>
                    <p className="text-xs text-ink-body">{ret.title_snapshot}</p>
                    <p className="mt-0.5 font-mono text-xs text-ink-muted">
                      {ret.sku_snapshot} • Size {ret.size_snapshot}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-ink-heading">
                      {ret.request_type}
                    </p>
                    <p className="text-xs text-ink-muted">{ret.reason_code}</p>
                    {ret.customer_note && (
                      <p className="mt-1 max-w-xs truncate text-xs text-ink-body">
                        &ldquo;{ret.customer_note}&rdquo;
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-body">
                    {ret.proof_photo_keys.length} attached
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {new Date(ret.tc_accepted_at).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-pill px-2.5 py-1 text-xs font-semibold ${getRmaBadgeClass(
                        ret.rma_status
                      )}`}
                    >
                      {ret.rma_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/employee/returns/${ret.id}`}
                      data-testid={`open-dossier-${ret.id}`}
                      className="inline-flex min-h-11 items-center rounded-sm bg-brand-teal-link px-3 text-xs font-semibold text-ink-inverse hover:opacity-95"
                    >
                      Inspect Dossier →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function EmployeeReturnsQueuePage() {
  return (
    <AdminRouteGuard>
      {() => <ReturnsQueueList />}
    </AdminRouteGuard>
  );
}

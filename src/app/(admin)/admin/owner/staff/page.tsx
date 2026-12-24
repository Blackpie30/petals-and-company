"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  OutboundMessageLogDTO,
  StaffApprovalStatus,
  StaffAuditLogDTO,
  StaffUserDTO,
  ToggleableEmployeePermission,
} from "@/contracts";
import {
  sanitizeEmployeePermissions,
  TOGGLEABLE_EMPLOYEE_PERMISSIONS,
} from "@/lib/admin-rbac";
import { getApiClient, PetalsApiError } from "@/services/api";

export default function OwnerStaffManagerPage() {
  const [currentStaff, setCurrentStaff] = useState<StaffUserDTO | null>(null);
  const [staffList, setStaffList] = useState<StaffUserDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<StaffAuditLogDTO[]>([]);
  const [outboundLogs, setOutboundLogs] = useState<OutboundMessageLogDTO[]>([]);
  const [logChannelFilter, setLogChannelFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    const api = getApiClient();

    try {
      const me = await api.admin.getCurrentStaff();
      setCurrentStaff(me);
      if (!me || me.role !== "OWNER") {
        setStaffList([]);
        return;
      }
      const [users, logs, msgs] = await Promise.all([
        api.admin.listStaffUsers(),
        api.admin.listStaffAuditLogs(),
        api.admin.listOutboundMessageLogs(),
      ]);
      setStaffList(users);
      setAuditLogs(logs);
      setOutboundLogs(msgs);
    } catch (err) {
      setErrorBanner(
        err instanceof PetalsApiError
          ? err.message
          : "Failed to load staff roster."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const api = getApiClient();

    (async () => {
      try {
        const me = await api.admin.getCurrentStaff();
        if (!active) return;
        setCurrentStaff(me);
        if (!me || me.role !== "OWNER") {
          setStaffList([]);
          return;
        }
        const [users, logs, msgs] = await Promise.all([
          api.admin.listStaffUsers(),
          api.admin.listStaffAuditLogs(),
          api.admin.listOutboundMessageLogs(),
        ]);
        if (!active) return;
        setStaffList(users);
        setAuditLogs(logs);
        setOutboundLogs(msgs);
      } catch (err) {
        if (!active) return;
        setErrorBanner(
          err instanceof PetalsApiError
            ? err.message
            : "Failed to load staff roster."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  async function handleApprovalChange(
    staffId: string,
    approvalStatus: StaffApprovalStatus,
    isActive: boolean
  ) {
    setErrorBanner(null);
    setStatusBanner(null);
    try {
      const updated = await getApiClient().admin.updateStaffApproval(staffId, {
        approval_status: approvalStatus,
        is_active: isActive,
      });
      setStatusBanner(
        `Updated ${updated.full_name} to ${updated.approval_status} (active: ${String(updated.is_active)}).`
      );
      await loadData();
    } catch (err) {
      setErrorBanner(
        err instanceof PetalsApiError ? err.message : "Approval update failed."
      );
    }
  }

  async function handlePermissionToggle(
    target: StaffUserDTO,
    permKey: ToggleableEmployeePermission
  ) {
    setErrorBanner(null);
    setStatusBanner(null);
    const current = sanitizeEmployeePermissions(target.permissions_json);
    const next = current.includes(permKey)
      ? current.filter((p) => p !== permKey)
      : [...current, permKey];

    try {
      const updated = await getApiClient().admin.updateStaffPermissions(
        target.id,
        { permissions_json: next }
      );
      setStatusBanner(
        `Saved permissions_json for ${updated.full_name} (${updated.permissions_json.length} active).`
      );
      await loadData();
    } catch (err) {
      setErrorBanner(
        err instanceof PetalsApiError
          ? err.message
          : "Permission update failed."
      );
    }
  }

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 md:px-8">
        <div className="h-48 animate-pulse rounded-md bg-surface-shimmer" />
      </main>
    );
  }

  if (!currentStaff) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold text-ink-heading">
          Staff Sign-In Required
        </h1>
        <p className="text-sm text-ink-body">
          Please authenticate with an approved Owner account to manage staff
          permissions.
        </p>
        <Link
          href="/en/login"
          className="inline-flex min-h-11 items-center rounded-full bg-cta-primary px-6 text-sm font-semibold text-ink-inverse hover:bg-cta-hover"
        >
          Go to Sign In
        </Link>
      </main>
    );
  }

  if (currentStaff.role !== "OWNER") {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <span className="rounded-pill bg-semantic-error-bg px-3 py-1 text-xs font-semibold text-semantic-error">
          403 FORBIDDEN • OWNER ONLY
        </span>
        <h1 className="font-display text-3xl font-semibold text-ink-heading">
          Owner Access Required
        </h1>
        <p className="text-sm text-ink-body">
          Signed in as <strong>{currentStaff.full_name}</strong> (EMPLOYEE).
          Employee approval and <code className="font-mono text-xs">permissions_json</code>{" "}
          governance are strictly restricted to OWNER accounts.
        </p>
        <Link
          href="/admin/studio"
          className="inline-flex min-h-11 items-center rounded-sm bg-brand-anchor px-6 text-sm font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
        >
          Return to Merchandising Studio
        </Link>
      </main>
    );
  }

  const employees = staffList.filter((s) => s.role === "EMPLOYEE");

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-4 border-b border-border-hairline pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs text-ink-muted">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-brand-teal-link"
            />
            <span>Owner governance</span>
          </p>
          <h1 className="mt-1.5 font-display text-3xl leading-tight font-medium text-ink-heading">
            Staff &amp; permissions
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Approve or suspend staff logins and control direct-publish access.
            Finance ledger access stays strictly owner-only.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-border-hairline bg-surface-footer px-3.5 py-1.5 text-xs font-medium whitespace-nowrap text-ink-body sm:self-auto">
          Finance access · Owner locked
        </span>
      </div>

      {statusBanner && (
        <div
          role="status"
          className="rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-4 py-3 text-sm font-semibold text-semantic-success"
        >
          {statusBanner}
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="rounded-sm border border-semantic-error/30 bg-semantic-error-bg px-4 py-3 text-sm font-semibold text-semantic-error"
        >
          {errorBanner}
        </div>
      )}

      <section className="flex flex-col gap-5">
        {employees.map((employee) => {
          const approver = employee.approved_by_owner_id
            ? staffList.find((s) => s.id === employee.approved_by_owner_id)
            : undefined;
          const statusStyle =
            employee.approval_status === "APPROVED" && employee.is_active
              ? "bg-semantic-success-bg text-semantic-success"
              : employee.approval_status === "PENDING_APPROVAL"
                ? "bg-semantic-cliff-bg text-semantic-warning-ink"
                : "bg-semantic-error-bg text-semantic-error";

          return (
            <article
              key={employee.id}
              className="rounded-xl border border-border-hairline bg-surface-elevated p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-medium text-ink-heading">
                      {employee.full_name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle}`}
                    >
                      {employee.approval_status === "APPROVED"
                        ? "Approved"
                        : employee.approval_status === "PENDING_APPROVAL"
                          ? "Pending approval"
                          : "Suspended"}{" "}
                      · {employee.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {employee.email}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Approved by:{" "}
                    <span className="font-medium text-ink-body">
                      {approver?.full_name ?? "—"}
                    </span>{" "}
                    · Approved:{" "}
                    <span>
                      {employee.approved_at
                        ? new Date(employee.approved_at).toLocaleString("en-IN")
                        : "Pending"}
                    </span>{" "}
                    · Updated:{" "}
                    <span>
                      {employee.permissions_updated_at
                        ? new Date(
                            employee.permissions_updated_at
                          ).toLocaleString("en-IN")
                        : "Never"}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      employee.approval_status === "APPROVED" &&
                      employee.is_active
                    }
                    onClick={() =>
                      handleApprovalChange(employee.id, "APPROVED", true)
                    }
                    className="inline-flex min-h-10 items-center rounded-lg bg-semantic-success px-4 text-xs font-medium whitespace-nowrap text-ink-inverse disabled:bg-disabled-bg disabled:text-disabled-ink"
                  >
                    Approve account
                  </button>
                  <button
                    type="button"
                    disabled={employee.approval_status === "SUSPENDED"}
                    onClick={() =>
                      handleApprovalChange(employee.id, "SUSPENDED", false)
                    }
                    className="inline-flex min-h-10 items-center rounded-lg bg-semantic-error px-4 text-xs font-medium whitespace-nowrap text-ink-inverse disabled:bg-disabled-bg disabled:text-disabled-ink"
                  >
                    Suspend account
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-medium text-ink-muted">
                  Direct-publish &amp; operations permissions
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {TOGGLEABLE_EMPLOYEE_PERMISSIONS.map((perm) => {
                    const enabled = employee.permissions_json.includes(perm.key);
                    return (
                      <div
                        key={perm.key}
                        className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 ${
                          enabled
                            ? "border-brand-teal/40 bg-brand-teal-tint/40"
                            : "border-border-hairline bg-canvas"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-ink-heading">
                            {perm.label}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                            {perm.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`Toggle ${perm.key} for ${employee.full_name}`}
                          onClick={() =>
                            handlePermissionToggle(employee, perm.key)
                          }
                          className={`inline-flex min-h-9 min-w-14 shrink-0 items-center justify-center rounded-full px-3 text-xs font-medium transition-colors duration-150 ${
                            enabled
                              ? "bg-brand-anchor text-ink-inverse"
                              : "border border-border-hairline bg-surface-elevated text-ink-muted"
                          }`}
                        >
                          {enabled ? "On" : "Off"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="rounded-xl border border-border-hairline bg-surface-elevated p-5 sm:p-6">
        <h2 className="text-base font-medium text-ink-heading">
          Staff audit trail
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline text-ink-muted">
                <th className="py-2 pr-4 font-medium">Action</th>
                <th className="py-2 pr-4 font-medium">Actor</th>
                <th className="py-2 pr-4 font-medium">Entity</th>
                <th className="py-2 pr-4 font-medium">After snapshot</th>
                <th className="py-2 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.slice(0, 8).map((log) => (
                <tr key={log.id} className="border-b border-border-hairline/60">
                  <td className="py-2.5 pr-4 font-mono font-semibold text-ink-heading">
                    {log.action}
                  </td>
                  <td className="py-2.5 pr-4 text-ink-body">{log.staff_name}</td>
                  <td className="py-2.5 pr-4 font-mono text-ink-muted">
                    {log.entity_type}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-ink-muted">
                    {JSON.stringify(log.after_json ?? {})}
                  </td>
                  <td className="py-2.5 text-ink-muted">
                    {new Date(log.created_at).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        data-testid="staff-outbound-logs-section"
        className="rounded-xl border border-border-hairline bg-surface-elevated p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-medium text-ink-heading">
            Outbound customer notifications
          </h2>
          <select
            value={logChannelFilter}
            onChange={(e) => setLogChannelFilter(e.target.value)}
            aria-label="Filter outbound logs by channel"
            className="min-h-10 rounded-lg border border-border-hairline bg-canvas px-3 text-xs font-medium"
          >
            <option value="ALL">All channels</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS_DLT">SMS DLT</option>
            <option value="EMAIL">Email</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline text-ink-muted">
                <th className="py-2 pr-4 font-medium">Template</th>
                <th className="py-2 pr-4 font-medium">Channel / category</th>
                <th className="py-2 pr-4 font-medium">Idempotency key</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 font-medium">Est. cost</th>
              </tr>
            </thead>
            <tbody>
              {outboundLogs
                .filter(
                  (m) => logChannelFilter === "ALL" || m.channel === logChannelFilter
                )
                .slice(0, 12)
                .map((msg) => (
                  <tr key={msg.id} className="border-b border-border-hairline/60">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-ink-heading">
                      {msg.template_key}
                    </td>
                    <td className="py-2.5 pr-4 text-ink-body">
                      {msg.channel} ({msg.category})
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-ink-muted">
                      {msg.idempotency_key ?? msg.id.slice(0, 8)}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-semantic-success">
                      {msg.delivery_status}
                    </td>
                    <td className="price-tabular py-2.5 text-ink-heading">
                      ₹{(msg.estimated_cost_paise / 100).toFixed(2)}
                    </td>
                  </tr>
                ))}
              {outboundLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-ink-muted">
                    No outbound messages dispatched yet in this session.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

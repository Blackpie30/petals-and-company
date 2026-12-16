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
          href="/admin/login"
          className="inline-flex min-h-11 items-center rounded-sm bg-cta-primary px-6 text-sm font-semibold text-ink-inverse hover:bg-cta-hover"
        >
          Go to Admin Login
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
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-hairline pb-5">
        <div>
          <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
            Owner Governance • /admin/owner/staff
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink-heading">
            Staff Approvals & Per-Employee Permissions
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Approve or suspend Employee logins and toggle direct-publish
            permissions stored in{" "}
            <code className="font-mono text-xs">staff_users.permissions_json</code>.
            {" "}
            <code className="font-mono text-xs">finance:read</code> remains
            strictly OWNER-only.
          </p>
        </div>
        <span className="rounded-pill border border-border-hairline bg-surface-card px-4 py-2 text-xs font-semibold text-brand-anchor">
          finance:read • OWNER LOCKED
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

      <section className="flex flex-col gap-6">
        {employees.map((employee) => {
          const statusStyle =
            employee.approval_status === "APPROVED" && employee.is_active
              ? "bg-semantic-success-bg text-semantic-success"
              : employee.approval_status === "PENDING_APPROVAL"
                ? "bg-semantic-cliff-bg text-semantic-warning-ink"
                : "bg-semantic-error-bg text-semantic-error";

          return (
            <article
              key={employee.id}
              className="rounded-md border border-border-hairline bg-surface-elevated p-6 shadow-card-hover"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-semibold text-ink-heading">
                      {employee.full_name}
                    </h2>
                    <span
                      className={`rounded-pill px-3 py-1 text-xs font-semibold ${statusStyle}`}
                    >
                      {employee.approval_status} •{" "}
                      {employee.is_active ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-muted">
                    {employee.email}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Approved By:{" "}
                    <span className="font-mono">
                      {employee.approved_by_owner_id ?? "—"}
                    </span>{" "}
                    • Approved At:{" "}
                    <span>
                      {employee.approved_at
                        ? new Date(employee.approved_at).toLocaleString("en-IN")
                        : "Pending"}
                    </span>{" "}
                    • Permissions Updated:{" "}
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
                    className="inline-flex min-h-11 items-center rounded-sm bg-semantic-success px-4 text-xs font-semibold text-ink-inverse disabled:bg-disabled-bg disabled:text-disabled-ink"
                  >
                    Approve Account
                  </button>
                  <button
                    type="button"
                    disabled={employee.approval_status === "SUSPENDED"}
                    onClick={() =>
                      handleApprovalChange(employee.id, "SUSPENDED", false)
                    }
                    className="inline-flex min-h-11 items-center rounded-sm bg-semantic-error px-4 text-xs font-semibold text-ink-inverse disabled:bg-disabled-bg disabled:text-disabled-ink"
                  >
                    Suspend Account
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold tracking-wider uppercase text-ink-muted">
                  Direct-Publish & Ops Permissions (
                  <code className="font-mono">permissions_json</code>)
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {TOGGLEABLE_EMPLOYEE_PERMISSIONS.map((perm) => {
                    const enabled = employee.permissions_json.includes(perm.key);
                    return (
                      <div
                        key={perm.key}
                        className={`flex items-start justify-between gap-3 rounded-sm border p-3.5 ${
                          enabled
                            ? "border-brand-teal bg-brand-teal-tint/40"
                            : "border-border-hairline bg-surface-card"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-ink-heading">
                            {perm.key}
                          </p>
                          <p className="mt-0.5 text-xs font-semibold text-brand-anchor">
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
                          className={`inline-flex min-h-11 min-w-16 shrink-0 items-center justify-center rounded-pill px-3 text-xs font-semibold transition-colors duration-150 ${
                            enabled
                              ? "bg-brand-anchor text-ink-inverse"
                              : "border border-border-input bg-surface-elevated text-ink-muted"
                          }`}
                        >
                          {enabled ? "ON" : "OFF"}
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

      <section className="rounded-md border border-border-hairline bg-surface-card p-6">
        <h2 className="font-display text-xl font-semibold text-ink-heading">
          Immutable Staff Audit Trail (<code className="font-mono text-sm">staff_audit_logs</code>)
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline text-ink-muted">
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Entity</th>
                <th className="py-2 pr-4">After Snapshot</th>
                <th className="py-2">Timestamp</th>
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
        className="rounded-md border border-border-hairline bg-surface-card p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            Outbound Customer Notifications (<code className="font-mono text-sm">outbound_message_logs</code>)
          </h2>
          <select
            value={logChannelFilter}
            onChange={(e) => setLogChannelFilter(e.target.value)}
            aria-label="Filter outbound logs by channel"
            className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-xs font-semibold"
          >
            <option value="ALL">All Channels</option>
            <option value="WHATSAPP">WHATSAPP</option>
            <option value="SMS_DLT">SMS_DLT</option>
            <option value="EMAIL">EMAIL</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline text-ink-muted">
                <th className="py-2 pr-4">Template</th>
                <th className="py-2 pr-4">Channel / Category</th>
                <th className="py-2 pr-4">Idempotency Key</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Est. Cost</th>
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

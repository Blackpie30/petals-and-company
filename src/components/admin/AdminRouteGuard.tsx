"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { StaffUserDTO } from "@/contracts";
import { evaluateStaffLoginAccess } from "@/lib/admin-rbac";
import { getApiClient } from "@/services/api";

interface AdminRouteGuardProps {
  requireOwner?: boolean;
  children: (staff: StaffUserDTO) => React.ReactNode;
}

/**
 * Shared RBAC guard for all /admin/* views.
 * Enforces approval_status === 'APPROVED' && is_active === true,
 * and blocks Employees with 403 Access Restricted on /admin/owner/* routes.
 */
export function AdminRouteGuard({
  requireOwner = false,
  children,
}: AdminRouteGuardProps) {
  const [staff, setStaff] = useState<StaffUserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getApiClient()
      .admin.getCurrentStaff()
      .then((me) => {
        if (active) setStaff(me);
      })
      .catch(() => {
        if (active) setStaff(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-8">
        <div className="h-64 animate-pulse rounded-md bg-surface-shimmer" />
      </div>
    );
  }

  const access = staff ? evaluateStaffLoginAccess(staff) : null;
  if (!staff || !access?.allowed) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div
          role="alert"
          data-testid="admin-auth-required"
          className="rounded-md border border-semantic-error/30 bg-semantic-error-bg p-6 text-center"
        >
          <p className="text-xs font-semibold tracking-wider text-semantic-error uppercase">
            401 Staff Authentication Required
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink-heading">
            Approved Active Staff Sign-In Required
          </h1>
          <p className="mt-2 text-sm text-ink-body">
            {access?.message ??
              "Sign in with an Owner-approved active staff account in /admin/login."}
          </p>
          <Link
            href="/admin/login"
            className="mt-5 inline-flex min-h-11 items-center rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse"
          >
            Go to Admin Sign-In
          </Link>
        </div>
      </main>
    );
  }

  if (requireOwner && staff.role !== "OWNER") {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div
          role="alert"
          data-testid="admin-403-forbidden"
          className="rounded-md border border-semantic-error/30 bg-semantic-error-bg p-6 text-center"
        >
          <p className="text-xs font-semibold tracking-wider text-semantic-error uppercase">
            403 Access Restricted
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink-heading">
            Owner Role Required
          </h1>
          <p className="mt-2 text-sm text-ink-body">
            Signed in as {staff.full_name} ({staff.role}). Owner-only
            finance, visual diff approvals, and staff permission routes are
            restricted strictly to OWNER accounts.
          </p>
          <Link
            href="/admin/employee/inventory"
            className="mt-5 inline-flex min-h-11 items-center rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse"
          >
            Return to Employee Workspace
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8">
      {children(staff)}
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { StaffUserDTO } from "@/contracts";
import { getApiClient } from "@/services/api";
import { PetalsLogo } from "@/components/brand/PetalsLogo";

interface NavItem {
  href: string;
  label: string;
  icon: (props: { className?: string }) => React.ReactNode;
}

function IconGrid({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function IconPackage({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
    </svg>
  );
}

function IconReceipt({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
      <path d="M8 7h8M8 11h8M8 15h5" />
    </svg>
  );
}

function IconReturn({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}

function IconInbox({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
    </svg>
  );
}

function IconLedger({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3v18h18" />
      <path d="m7 14 4-4 4 4 5-6" />
    </svg>
  );
}

function IconCheck({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function IconUsers({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconExternal({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

function IconMenu({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function IconClose({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

const WORKSPACE_LINKS: NavItem[] = [
  { href: "/admin/studio", label: "Studio", icon: IconGrid },
  { href: "/admin/employee/orders", label: "Orders & Slips", icon: IconReceipt },
  { href: "/admin/employee/inventory", label: "Inventory & Excel", icon: IconPackage },
  { href: "/admin/employee/returns", label: "Returns", icon: IconReturn },
  { href: "/admin/employee/support", label: "Support Inbox", icon: IconInbox },
];

const OWNER_LINKS: NavItem[] = [
  { href: "/admin/owner/finance", label: "Finance & GST", icon: IconLedger },
  { href: "/admin/owner/orders", label: "Owner Orders", icon: IconReceipt },
  { href: "/admin/owner/approvals", label: "Approvals", icon: IconCheck },
  { href: "/admin/owner/staff", label: "Staff & Access", icon: IconUsers },
];

export function AdminShellNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [staff, setStaff] = useState<StaffUserDTO | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getApiClient()
      .admin.getCurrentStaff()
      .then((user) => {
        if (active) setStaff(user);
      })
      .catch(() => {
        if (active) setStaff(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    await getApiClient().admin.logoutStaff();
    setStaff(null);
    setDrawerOpen(false);
    router.push("/en/login");
  }

  function renderNavLink(item: NavItem) {
    const isActive =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setDrawerOpen(false)}
        className={`group flex min-h-9 items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors duration-150 ${
          isActive
            ? "border-border-hairline bg-surface-elevated font-medium text-ink-heading"
            : "border-transparent font-normal text-ink-body hover:bg-surface-card/70 hover:text-ink-heading"
        }`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 ${
            isActive ? "text-brand-teal-link" : "text-ink-muted"
          }`}
        />
        <span className="truncate">{item.label}</span>
        {isActive && (
          <span
            aria-hidden="true"
            className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-brand-teal-link"
          />
        )}
      </Link>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex h-10 items-center justify-between gap-2 px-1">
          <Link
            href={staff?.role === "OWNER" ? "/admin/owner/finance" : "/admin/studio"}
            onClick={() => setDrawerOpen(false)}
            className="inline-flex items-center"
          >
            <PetalsLogo variant="dark" brandName="Petals Studio" />
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-card hover:text-ink-heading lg:hidden"
          >
            <IconClose />
          </button>
        </div>

        <nav aria-label="Admin navigation" className="mt-6 flex flex-col">
          {staff && (
            <>
              <p className="mb-2 px-2.5 text-xs font-medium text-ink-muted">
                Workspace
              </p>
              <div className="flex flex-col gap-0.5">
                {WORKSPACE_LINKS.map(renderNavLink)}
              </div>
            </>
          )}

          {staff?.role === "OWNER" && (
            <>
              <p className="mt-6 mb-2 px-2.5 text-xs font-medium text-ink-muted">
                Owner
              </p>
              <div className="flex flex-col gap-0.5">
                {OWNER_LINKS.map(renderNavLink)}
              </div>
            </>
          )}

          <div className="mt-6 border-t border-border-hairline pt-4">
            <Link
              href="/en"
              onClick={() => setDrawerOpen(false)}
              className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-normal text-ink-muted transition-colors duration-150 hover:bg-surface-card/70 hover:text-ink-heading"
            >
              <IconExternal className="h-4 w-4 shrink-0" />
              <span className="truncate">Storefront</span>
            </Link>
          </div>
        </nav>
      </div>

      <div className="mt-6 border-t border-border-hairline pt-4">
        {staff ? (
          <div className="space-y-3">
            <div className="px-1">
              <p className="truncate text-sm font-medium text-ink-heading">
                {staff.full_name}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {staff.role === "OWNER" ? "Owner" : "Staff"} •{" "}
                {staff.approval_status === "APPROVED" ? "Approved" : "Pending"}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/en/login"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-border-hairline bg-surface-elevated px-3 text-xs font-medium whitespace-nowrap text-ink-heading transition-colors duration-150 hover:bg-surface-card"
              >
                Switch
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-9 items-center justify-center rounded-lg bg-brand-anchor px-3 text-xs font-medium whitespace-nowrap text-ink-inverse transition-colors duration-150 hover:bg-brand-anchor-hover"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <Link
            href="/en/login"
            onClick={() => setDrawerOpen(false)}
            className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-brand-anchor px-4 text-xs font-medium whitespace-nowrap text-ink-inverse transition-colors duration-150 hover:bg-brand-anchor-hover"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile / Tablet single-row 56px top bar */}
      <header className="petals-no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border-hairline bg-surface-footer px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border-hairline bg-surface-elevated text-ink-heading hover:bg-surface-card"
          >
            <IconMenu />
          </button>
          <Link
            href={staff?.role === "OWNER" ? "/admin/owner/finance" : "/admin/studio"}
            className="inline-flex min-w-0 items-center"
          >
            <PetalsLogo variant="dark" brandName="Petals Studio" />
          </Link>
        </div>
        <Link
          href="/en"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border-hairline bg-surface-elevated px-3 text-xs font-medium whitespace-nowrap text-ink-heading hover:bg-surface-card"
        >
          <span>Storefront</span>
        </Link>
      </header>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="petals-no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-brand-anchor/35"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            className="order-first h-full w-64 max-w-full border-r border-border-hairline bg-surface-footer shadow-drawer"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop sticky 240px left sidebar */}
      <aside className="petals-no-print sticky top-0 hidden h-screen w-60 shrink-0 border-r border-border-hairline bg-surface-footer lg:block">
        {sidebarContent}
      </aside>
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { StaffUserDTO } from "@/contracts";
import { getApiClient } from "@/services/api";
import { PetalsLogo } from "@/components/brand/PetalsLogo";

export function AdminShellNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [staff, setStaff] = useState<StaffUserDTO | null>(null);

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
    router.push("/admin/login");
  }

  const staffLinks = [
    { href: "/admin/studio", label: "Studio" },
    { href: "/admin/employee/inventory", label: "Inventory & Excel" },
    { href: "/admin/employee/returns", label: "Returns Workbench" },
    { href: "/admin/employee/support", label: "Support Inbox" },
  ];

  const ownerLinks = [
    { href: "/admin/owner/finance", label: "Finance & GST" },
    { href: "/admin/owner/approvals", label: "Approvals" },
    { href: "/admin/owner/staff", label: "Staff & Permissions" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-border-hairline bg-brand-anchor text-ink-inverse">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
        <div className="flex items-center gap-3">
          <Link
            href={staff?.role === "OWNER" ? "/admin/owner/finance" : "/admin/studio"}
            className="inline-flex min-h-11 items-center"
          >
            <PetalsLogo variant="inverse" brandName="Petals Admin" />
          </Link>
          <span className="rounded-pill bg-brand-teal/25 px-2.5 py-1 text-xs font-semibold text-brand-cobalt">
            RBAC Console
          </span>
        </div>

        <nav aria-label="Admin navigation" className="flex flex-wrap items-center gap-1.5">
          {staff &&
            staffLinks.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-11 items-center rounded-sm px-2.5 text-xs font-semibold transition-colors duration-150 ${
                    isActive
                      ? "bg-brand-cobalt text-brand-anchor"
                      : "text-ink-inverse hover:bg-brand-anchor-hover"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

          {staff?.role === "OWNER" &&
            ownerLinks.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-11 items-center rounded-sm px-2.5 text-xs font-semibold transition-colors duration-150 ${
                    isActive
                      ? "bg-brand-cobalt text-brand-anchor"
                      : "text-brand-cobalt/90 hover:bg-brand-anchor-hover"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

          <Link
            href="/en"
            className="inline-flex min-h-11 items-center rounded-sm border border-brand-teal/50 px-3 text-xs font-medium text-brand-cobalt hover:bg-brand-anchor-hover"
          >
            Storefront
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {staff ? (
            <>
              <div className="hidden text-right xl:block">
                <p className="text-xs font-semibold text-ink-inverse">
                  {staff.full_name}
                </p>
                <p className="text-xs text-brand-cobalt">
                  {staff.role} • {staff.approval_status}
                </p>
              </div>
              <Link
                href="/admin/login"
                className="inline-flex min-h-11 items-center rounded-sm border border-brand-cobalt/60 px-3 text-xs font-semibold text-brand-cobalt hover:bg-brand-anchor-hover"
              >
                Switch
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-11 items-center rounded-sm bg-cta-primary px-3 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
              >
                Sign Out
              </button>
            </>
          ) : (
            <Link
              href="/admin/login"
              className="inline-flex min-h-11 items-center rounded-sm bg-cta-primary px-4 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
            >
              Staff Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

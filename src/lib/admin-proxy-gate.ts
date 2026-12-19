export type AdminProxyDecision =
  | { type: "ALLOW" }
  | { type: "REDIRECT"; destination: string };

/**
 * Pure URL & cookie gate for /admin paths.
 * Prevents unauthenticated URL discovery and removes standalone /admin/login.
 */
export function resolveAdminProxyAction(params: {
  pathname: string;
  locale: string;
  rawStaffCookie?: string;
}): AdminProxyDecision {
  const { pathname, locale, rawStaffCookie } = params;
  const staffCookie = rawStaffCookie ? decodeURIComponent(rawStaffCookie) : "";

  if (pathname === "/admin/login" || !staffCookie) {
    return { type: "REDIRECT", destination: `/${locale}/login` };
  }

  if (pathname === "/admin") {
    return {
      type: "REDIRECT",
      destination: staffCookie.startsWith("OWNER:")
        ? "/admin/owner/finance"
        : "/admin/employee/inventory",
    };
  }

  return { type: "ALLOW" };
}

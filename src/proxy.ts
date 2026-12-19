import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { hasLocale } from "next-intl";
import { resolveAdminProxyAction } from "./lib/admin-proxy-gate";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

// Allowlist for physical hangtag QR short codes (prevents path traversal & open redirects)
const QR_SHORT_CODE_PATTERN = /^[A-Za-z0-9_-]{2,32}$/;

function resolveRequestLocale(request: NextRequest): string {
  const localeCookie = request.cookies.get("NEXT_LOCALE")?.value;
  return hasLocale(routing.locales, localeCookie)
    ? localeCookie
    : routing.defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const targetLocale = resolveRequestLocale(request);

  // 1. Unified Auth Gate for /admin paths (prevents unauthenticated URL discovery)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const decision = resolveAdminProxyAction({
      pathname,
      locale: targetLocale,
      rawStaffCookie: request.cookies.get("petals_staff_session")?.value,
    });
    if (decision.type === "REDIRECT") {
      const res = NextResponse.redirect(
        new URL(decision.destination, request.nextUrl.origin),
        302
      );
      res.headers.set("Cache-Control", "no-store");
      return res;
    }
    return NextResponse.next();
  }

  // 2. Physical hangtag QR short-code redirects (/q/[short_code])
  if (pathname === "/q" || pathname.startsWith("/q/")) {
    const rawCode = pathname.slice(3).split("/")[0] ?? "";
    const destination = new URL(`/${targetLocale}/about-us`, request.nextUrl.origin);
    if (QR_SHORT_CODE_PATTERN.test(rawCode)) {
      destination.searchParams.set("utm_source", "qr");
      destination.searchParams.set("utm_campaign", rawCode);
    }

    const response = NextResponse.redirect(destination, 302);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  // 3. Storefront bilingual routing (/en, /hi)
  return intlMiddleware(request);
}

export default proxy;

export const config = {
  // Match all pathnames except API routes, Next.js internals, Vercel internals, and static files
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};

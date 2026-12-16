import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { hasLocale } from "next-intl";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

// Allowlist for physical hangtag QR short codes (prevents path traversal & open redirects)
const QR_SHORT_CODE_PATTERN = /^[A-Za-z0-9_-]{2,32}$/;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Admin portal bypasses storefront [locale] routing
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.next();
  }

  // 2. Physical hangtag QR short-code redirects (/q/[short_code])
  if (pathname === "/q" || pathname.startsWith("/q/")) {
    const rawCode = pathname.slice(3).split("/")[0] ?? "";
    const localeCookie = request.cookies.get("NEXT_LOCALE")?.value;
    const targetLocale = hasLocale(routing.locales, localeCookie)
      ? localeCookie
      : routing.defaultLocale;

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

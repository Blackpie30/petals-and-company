import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ReturnPortalClient } from "@/components/account/ReturnPortalClient";

async function ReturnsContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ orderId?: string | string[]; itemId?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const sp = await searchParams;
  const orderId = Array.isArray(sp.orderId) ? sp.orderId[0] : sp.orderId;
  const itemId = Array.isArray(sp.itemId) ? sp.itemId[0] : sp.itemId;

  return (
    <main id="main-content" className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <ReturnPortalClient initialOrderId={orderId} initialItemId={itemId} />
    </main>
  );
}

export default function ReturnsPortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ orderId?: string | string[]; itemId?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 h-96 max-w-5xl animate-pulse rounded-md bg-surface-shimmer" />
      }
    >
      <ReturnsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

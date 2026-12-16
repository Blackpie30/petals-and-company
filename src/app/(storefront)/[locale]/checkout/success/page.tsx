import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { CheckoutSuccessClient } from "@/components/checkout/CheckoutSuccessClient";

async function CheckoutSuccessContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ orderId?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const sp = await searchParams;
  const orderId = Array.isArray(sp.orderId) ? sp.orderId[0] : sp.orderId;

  return (
    <main id="main-content" className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <CheckoutSuccessClient orderId={orderId} />
    </main>
  );
}

export default function CheckoutSuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ orderId?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 h-64 max-w-2xl animate-pulse rounded-md bg-surface-shimmer" />
      }
    >
      <CheckoutSuccessContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

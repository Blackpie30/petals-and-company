import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { AccountPortalClient } from "@/components/account/AccountPortalClient";

async function AccountContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const sp = await searchParams;
  const tabRaw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;

  return (
    <main id="main-content" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <AccountPortalClient initialTab={tabRaw} />
    </main>
  );
}

export default function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 h-96 max-w-6xl animate-pulse rounded-md bg-surface-shimmer" />
      }
    >
      <AccountContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

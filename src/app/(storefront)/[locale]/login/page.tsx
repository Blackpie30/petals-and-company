import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { LoginRouteClient } from "@/components/auth/LoginRouteClient";

async function LoginContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const [tAuth, sp] = await Promise.all([
    getTranslations({ locale, namespace: "auth" }),
    searchParams,
  ]);
  const nextRaw = Array.isArray(sp.next) ? sp.next[0] : sp.next;

  return (
    <main id="main-content" className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-border-hairline bg-surface-elevated p-6 shadow-card-hover sm:p-8">
        <h1 className="font-display text-2xl font-semibold text-ink-heading">
          {tAuth("modalTitle")}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {tAuth("modalSubtitle")}
        </p>

        <div className="mt-6">
          <LoginRouteClient nextPath={nextRaw} />
        </div>
      </div>
    </main>
  );
}

export default function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-12 h-96 max-w-lg animate-pulse rounded-md bg-surface-shimmer" />
      }
    >
      <LoginContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

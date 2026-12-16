import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getApiClient } from "@/services/api";
import { ProductCardView } from "@/components/catalog/ProductCardView";

const SAFE_CAMPAIGN_PATTERN = /^[A-Za-z0-9_-]{2,32}$/;

interface WeaveShowcaseItem {
  name: string;
  origin: string;
  detail: string;
}

async function QrAuthenticityBanner({
  locale,
  searchParams,
}: {
  locale: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const rawCampaign = resolved.utm_campaign;
  const candidate = Array.isArray(rawCampaign) ? rawCampaign[0] : rawCampaign;

  if (!candidate || !SAFE_CAMPAIGN_PATTERN.test(candidate)) {
    return null;
  }

  const campaign = await getApiClient().catalog.getQrCampaign(candidate);
  if (!campaign) {
    return null;
  }

  const t = await getTranslations({ locale, namespace: "aboutUs" });
  const title =
    locale === "hi" ? campaign.campaign_name_hi : campaign.campaign_name;

  return (
    <div
      data-testid="qr-verified-authenticity-banner"
      className="rounded-md border border-brand-teal bg-brand-teal-tint p-4 text-xs text-ink-heading"
    >
      <p className="font-semibold tracking-wider text-brand-teal-link uppercase">
        {t("verifiedAuthenticityTitle")} • {campaign.short_code}
      </p>
      <p className="mt-1 text-sm font-semibold text-ink-heading">{title}</p>
      <p className="price-tabular mt-1 text-ink-body">
        {t("verifiedBatchLabel")}: <strong>{campaign.batch_tag}</strong> •{" "}
        {t("verifiedOriginLabel")}: {campaign.craft_origin}
      </p>
    </div>
  );
}

export default async function AboutUsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const api = getApiClient();
  const [tAbout, tCatalog, featuredRes] = await Promise.all([
    getTranslations({ locale, namespace: "aboutUs" }),
    getTranslations({ locale, namespace: "catalog" }),
    api.catalog.searchCatalog({ locale, sort: "featured", per_page: 4 }),
  ]);

  const weaves = tAbout.raw("weaves") as WeaveShowcaseItem[];
  const washCareTips = tAbout.raw("washCareTips") as string[];

  const cardLabels = {
    featuredBadge: tCatalog("featuredBadge"),
    unstitchedBadge: tCatalog("unstitchedBadge"),
    priorLowestLabel: tCatalog("priorLowestLabel"),
    discountOff: tCatalog("discountOff"),
    addToBag: tCatalog("addToBag"),
    addedToBag: tCatalog("addedToBag"),
    addWishlist: tCatalog("addWishlist"),
    removeWishlist: tCatalog("removeWishlist"),
  };

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-10 sm:px-6 lg:px-8"
    >
      <header className="space-y-4 border-b border-border-hairline pb-8">
        <p className="text-xs font-semibold tracking-widest text-brand-teal-link uppercase">
          {tAbout("overline")}
        </p>
        <h1 className="font-display text-3xl leading-tight font-semibold text-ink-heading md:text-5xl">
          {tAbout("title")}
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-ink-body md:text-lg">
          {tAbout("subtitle")}
        </p>

        <Suspense fallback={null}>
          <QrAuthenticityBanner locale={locale} searchParams={searchParams} />
        </Suspense>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a
            href="https://wa.me/911414002710?text=Hello%20Petals%20Jaipur%20Atelier%20Stylist"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="about-whatsapp-stylist-cta"
            className="inline-flex min-h-11 items-center justify-center rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse transition-colors hover:bg-brand-anchor-hover"
          >
            {tAbout("whatsappCtaLabel")}
          </a>
          <Link
            href="/c/all"
            className="inline-flex min-h-11 items-center justify-center rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse transition-colors hover:bg-cta-hover"
          >
            {tAbout("browseAllCta")}
          </Link>
        </div>
      </header>

      <section className="grid gap-6 md:grid-cols-12">
        <article className="rounded-md border border-border-hairline bg-surface-elevated p-6 md:col-span-6">
          <h2 className="font-display text-2xl font-semibold text-ink-heading">
            {tAbout("heritageHeading")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-body">
            {tAbout("heritageBody")}
          </p>
        </article>

        <div className="grid gap-4 md:col-span-6">
          <article className="rounded-md border border-border-hairline bg-surface-card p-5">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              {tAbout("pillarOneTitle")}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-body">
              {tAbout("pillarOneBody")}
            </p>
          </article>
          <article className="rounded-md border border-border-hairline bg-surface-card p-5">
            <h3 className="font-display text-lg font-semibold text-ink-heading">
              {tAbout("pillarTwoTitle")}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-body">
              {tAbout("pillarTwoBody")}
            </p>
          </article>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-ink-heading">
          {tAbout("weavesHeading")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {weaves.map((weave) => (
            <article
              key={weave.name}
              className="rounded-md border border-border-hairline bg-surface-elevated p-5"
            >
              <p className="text-xs font-semibold text-brand-teal-link">
                {weave.origin}
              </p>
              <h3 className="mt-1 font-display text-base font-semibold text-ink-heading">
                {weave.name}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-body">
                {weave.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-md border border-border-hairline bg-surface-card p-6">
        <h2 className="font-display text-xl font-semibold text-ink-heading">
          {tAbout("washCareHeading")}
        </h2>
        <ul className="space-y-2 text-sm text-ink-body">
          {washCareTips.map((tip) => (
            <li key={tip} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-teal"
              />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold text-ink-heading">
            {tAbout("shopNewArrivalsHeading")}
          </h2>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center text-xs font-semibold text-brand-teal-link hover:underline"
          >
            {tAbout("backHome")}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {featuredRes.items.map((item) => (
            <ProductCardView key={item.id} item={item} labels={cardLabels} />
          ))}
        </div>
      </section>
    </main>
  );
}

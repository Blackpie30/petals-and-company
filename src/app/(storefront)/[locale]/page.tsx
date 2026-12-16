import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getApiClient } from "@/services/api";
import { HomeShowcaseExplorer } from "@/components/catalog/HomeShowcaseExplorer";
import {
  LiveHeroBannerSlot,
  LiveHomepageSectionsSlot,
} from "@/components/catalog/LiveStorefrontSync";

interface CraftStoryCard {
  title: string;
  origin: string;
  note: string;
  href: string;
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const api = getApiClient();
  const [tHome, tCatalog, categories, banners, homepageSections, catalogResponse] =
    await Promise.all([
      getTranslations({ locale, namespace: "home" }),
      getTranslations({ locale, namespace: "catalog" }),
      api.catalog.getCategories(locale),
      api.catalog.getBanners(locale),
      api.catalog.getHomepageSections(locale),
      api.catalog.searchCatalog({ locale, sort: "featured", per_page: 24 }),
    ]);

  const allItems = catalogResponse.items;
  const heroBanner = banners.find(
    (b) => b.placement === "HOME_HERO" && b.is_active
  );
  const editorialMidBanner = banners.find(
    (b) => b.placement === "HOME_EDITORIAL_MID" && b.is_active
  );

  const newArrivalsSection = homepageSections.find(
    (s) => s.section_key === "NEW_ARRIVALS" && s.is_active
  );
  const secondarySections = homepageSections.filter(
    (s) => s.section_key !== "NEW_ARRIVALS" && s.is_active
  );

  const sectionLabels = {
    viewAll: tCatalog("viewAll"),
    prevSlide: tCatalog("prevSlide"),
    nextSlide: tCatalog("nextSlide"),
    cardLabels: {
      featuredBadge: tCatalog("featuredBadge"),
      unstitchedBadge: tCatalog("unstitchedBadge"),
      priorLowestLabel: tCatalog("priorLowestLabel"),
      discountOff: tCatalog("discountOff"),
      addToBag: tCatalog("addToBag"),
      addedToBag: tCatalog("addedToBag"),
      addWishlist: tCatalog("addWishlist"),
      removeWishlist: tCatalog("removeWishlist"),
    },
  };

  const crafts = tHome.raw("crafts") as CraftStoryCard[];

  return (
    <main id="main-content" className="flex flex-1 flex-col bg-canvas">
      {/* 1. Editorial Campaign Hero (sourced from BannerDTO via API) */}
      {heroBanner && (
        <LiveHeroBannerSlot
          initialBanner={heroBanner}
          locale={locale}
        />
      )}

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-16 px-4 py-12 md:px-8 lg:px-12">
        {/* 2. Interactive Category Inventory Toggle Bar + Filtered Grid */}
        <HomeShowcaseExplorer
          categories={categories}
          initialItems={allItems}
        />

        {/* 3. New Festive Arrivals Pinned Section */}
        <LiveHomepageSectionsSlot
          initialSections={newArrivalsSection ? [newArrivalsSection] : []}
          locale={locale}
          labels={sectionLabels}
          filterFn="primary"
        />

        {/* 4. Craft & Weaves Editorial Grid */}
        <section className="flex flex-col gap-6 rounded-md border border-border-hairline bg-surface-card p-6 md:p-10">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
              {tHome("craftGridOverline")}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink-heading md:text-3xl">
              {tHome("craftGridTitle")}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {crafts.map((craft) => (
              <Link
                key={craft.title}
                href={craft.href}
                className="flex flex-col justify-between gap-3 rounded-sm border border-border-hairline bg-surface-elevated p-5 transition-shadow duration-200 hover:shadow-card-hover"
              >
                <div>
                  <span className="inline-block rounded-pill bg-brand-teal-tint px-2.5 py-1 text-xs font-semibold text-brand-teal-link">
                    {craft.origin}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-semibold text-ink-heading">
                    {craft.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-body">
                    {craft.note}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="text-xs font-semibold text-brand-teal-link"
                >
                  →
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* 5–6. Most Loved & Unstitched Craft Pinned Sections */}
        <LiveHomepageSectionsSlot
          initialSections={secondarySections}
          locale={locale}
          labels={sectionLabels}
          filterFn="secondary"
        />

        {/* 7. Brand Story & QR Heritage Editorial Banner (sourced from BannerDTO) */}
        <section className="flex flex-col items-start justify-between gap-6 rounded-md border border-border-hairline bg-brand-anchor p-8 text-ink-inverse md:flex-row md:items-center md:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-widest uppercase text-brand-cobalt">
              {editorialMidBanner?.overline ?? tHome("heritageOverline")}
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-ink-inverse md:text-3xl">
              {editorialMidBanner?.title ?? tHome("heritageTitle")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-inverse/90">
              {editorialMidBanner?.body ?? tHome("heritageBody")}
            </p>
          </div>
          <Link
            href={editorialMidBanner?.cta_href ?? "/about-us"}
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-sm bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
          >
            {editorialMidBanner?.cta_label ?? tHome("heritageCta")}
          </Link>
        </section>
      </div>
    </main>
  );
}

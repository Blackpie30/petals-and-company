import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getApiClient } from "@/services/api";
import {
  LiveHeroBannerSlot,
  LiveHomepageFlow,
} from "@/components/catalog/LiveStorefrontSync";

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
  const [
    tHome,
    tCatalog,
    categories,
    banners,
    homepageSections,
    siteConfig,
    catalogResponse,
  ] = await Promise.all([
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "catalog" }),
    api.catalog.getCategories(locale),
    api.catalog.getBanners(locale),
    api.catalog.getHomepageSections(locale),
    api.catalog.getSiteConfig(),
    api.catalog.searchCatalog({ locale, sort: "newest", per_page: 60 }),
  ]);

  const heroBanner = banners.find(
    (b) => b.placement === "HOME_HERO" && b.is_active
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

  return (
    <main
      id="main-content"
      className="flex min-w-0 flex-1 flex-col overflow-x-clip bg-canvas"
    >
      {heroBanner && (
        <LiveHeroBannerSlot
          initialBanner={heroBanner}
          locale={locale}
          swipeHintLabel={tHome("heroSwipeHint")}
        />
      )}

      <LiveHomepageFlow
        locale={locale}
        initialSiteConfig={siteConfig}
        initialCategories={categories}
        initialItems={catalogResponse.items}
        initialSections={homepageSections}
        sectionLabels={sectionLabels}
        carouselStrings={{
          overline: tHome("categoryCarouselOverline"),
          prevLabel: tHome("categoryPrev"),
          nextLabel: tHome("categoryNext"),
          exploreLabel: tHome("categoryExplore"),
        }}
      />
    </main>
  );
}

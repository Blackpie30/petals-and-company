import { Suspense } from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { isMockMode } from "@/services/config";
import { getApiClient } from "@/services/api";
import { SEED_PRODUCTS_EN } from "@/services/mocks/fixtures/catalog.fixtures";
import { MockProductDetailClient } from "@/components/storefront/MockProductDetailClient";
import { ProductDetailShell } from "@/components/storefront/ProductDetailShell";
import type { ProductDetailLabels } from "@/components/storefront/ProductDetailView";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";

export function generateStaticParams() {
  return SEED_PRODUCTS_EN.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }
  const product = await getApiClient().catalog.getProductBySlug(slug, locale);
  if (!product) {
    if (isMockMode()) {
      const readableSlug = slug.replace(/-/g, " ");
      return {
        title: readableSlug,
      };
    }
    return { title: "Product Not Found" };
  }
  return {
    title: product.title,
    description: product.subtitle ?? product.description_md.slice(0, 155),
  };
}

function PdpSkeletonFallback() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="aspect-4/5 rounded-2xl petals-shimmer lg:col-span-6" />
        <div className="space-y-4 lg:col-span-6">
          <div className="h-8 w-3/4 rounded-xl petals-shimmer" />
          <div className="h-6 w-1/3 rounded-xl petals-shimmer" />
          <div className="grid grid-cols-4 gap-2 pt-2">
            <ProductCardSkeleton />
            <ProductCardSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}

async function PdpContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const api = getApiClient();
  const [
    product,
    query,
    tPdp,
    tCatalog,
    tNotFound,
    relatedRes,
    defaultServiceability,
  ] = await Promise.all([
    api.catalog.getProductBySlug(slug, locale),
    searchParams,
    getTranslations({ locale, namespace: "pdp" }),
    getTranslations({ locale, namespace: "catalog" }),
    getTranslations({ locale, namespace: "notFound" }),
    api.catalog.searchCatalog({ locale, sort: "popular", per_page: 12 }),
    api.serviceability.checkPincode("302001"),
  ]);

  if (!product && !isMockMode()) {
    notFound();
  }

  const sizeQueryRaw = Array.isArray(query.size) ? query.size[0] : query.size;

  const labels: ProductDetailLabels = {
    homeBreadcrumb: tPdp("homeBreadcrumb"),
    styleCodeLabel: tPdp("styleCodeLabel"),
    inclusiveTaxes: tPdp("inclusiveTaxes"),
    prior30dLowest: tPdp("prior30dLowest"),
    photosTab: tPdp("photosTab"),
    drapeReelTab: tPdp("drapeReelTab"),
    zoomTrigger: tPdp("zoomTrigger"),
    zoomModalTitle: tPdp("zoomModalTitle"),
    zoomOut: tPdp("zoomOut"),
    zoomIn: tPdp("zoomIn"),
    shareLabel: tPdp("shareLabel"),
    shareWhatsApp: tPdp("shareWhatsApp"),
    shareCopyLink: tPdp("shareCopyLink"),
    shareCopiedToast: tPdp("shareCopiedToast"),
    drapeReelPlay: tPdp("drapeReelPlay"),
    drapeReelPlaying: tPdp("drapeReelPlaying"),
    selectSizeTitle: tPdp("selectSizeTitle"),
    sizeGuideTrigger: tPdp("sizeGuideTrigger"),
    unstitchedSpecTitle: tPdp("unstitchedSpecTitle"),
    unstitchedSpecBody: tPdp("unstitchedSpecBody"),
    stockInStock: tPdp("stockInStock"),
    stockLow: tPdp("stockLow"),
    stockOut: tPdp("stockOut"),
    addToBag: tPdp("addToBag"),
    addedToBag: tPdp("addedToBag"),
    notifyMe: tPdp("notifyMe"),
    notifySaved: tPdp("notifySaved"),
    pincodeTitle: tPdp("pincodeTitle"),
    pincodePlaceholder: tPdp("pincodePlaceholder"),
    pincodeCheckBtn: tPdp("pincodeCheckBtn"),
    pincodeInvalid: tPdp("pincodeInvalid"),
    pincodeEdd: tPdp("pincodeEdd"),
    pincodeCodAllowed: tPdp("pincodeCodAllowed"),
    pincodePartialCod: tPdp("pincodePartialCod"),
    pincodeBopis: tPdp("pincodeBopis"),
    componentMatrixTitle: tPdp("componentMatrixTitle"),
    componentMatrixSubtitle: tPdp("componentMatrixSubtitle"),
    fabricLabel: tPdp("fabricLabel"),
    fiberLabel: tPdp("fiberLabel"),
    liningLabel: tPdp("liningLabel"),
    noLining: tPdp("noLining"),
    gsmLabel: tPdp("gsmLabel"),
    opacityLabel: tPdp("opacityLabel"),
    cutLengthLabel: tPdp("cutLengthLabel"),
    craftLabel: tPdp("craftLabel"),
    washCareTitle: tPdp("washCareTitle"),
    legalMetrologyTitle: tPdp("legalMetrologyTitle"),
    lmNetQty: tPdp("lmNetQty"),
    lmPackContains: tPdp("lmPackContains"),
    lmOrigin: tPdp("lmOrigin"),
    lmManufacture: tPdp("lmManufacture"),
    lmManufacturer: tPdp("lmManufacturer"),
    lmGstin: tPdp("lmGstin"),
    lmCare: tPdp("lmCare"),
    dualFitTitle: tPdp("dualFitTitle"),
    dualFitEaseNote: tPdp("dualFitEaseNote"),
    dualFitInches: tPdp("dualFitInches"),
    dualFitCm: tPdp("dualFitCm"),
    dualFitBodyTab: tPdp("dualFitBodyTab"),
    dualFitGarmentTab: tPdp("dualFitGarmentTab"),
    dualFitModelPrefix: tPdp("dualFitModelPrefix"),
    dualFitWears: tPdp("dualFitWears"),
    dualFitTranslatorTitle: tPdp("dualFitTranslatorTitle"),
    completeLookTitle: tPdp("completeLookTitle"),
    similarStylesTitle: tPdp("similarStylesTitle"),
    simulateSseLabel: tPdp("simulateSseLabel"),
    simulateSseBtn: tPdp("simulateSseBtn"),
    close: tPdp("close"),
    addWishlist: tCatalog("addWishlist"),
    removeWishlist: tCatalog("removeWishlist"),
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

  if (!product) {
    return (
      <main id="main-content">
        <Suspense fallback={<PdpSkeletonFallback />}>
          <MockProductDetailClient
            slug={slug}
            locale={locale}
            preferredSize={sizeQueryRaw}
            initialServiceability={defaultServiceability}
            labels={labels}
            notFoundCopy={{
              title: tNotFound("title"),
              body: tNotFound("body"),
              backHome: tNotFound("backHome"),
            }}
          />
        </Suspense>
      </main>
    );
  }

  const preferredVariant =
    product.variants.find((v) => v.size_code === sizeQueryRaw) ??
    product.variants.find((v) => v.available_qty > 0) ??
    product.variants[0];

  const others = relatedRes.items.filter((item) => item.id !== product.id);
  const completeTheLookItems = others.slice(0, 4);
  const similarItems = others.slice(2, 6);

  const productGroupJsonLd = {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: product.title,
    description: product.subtitle ?? product.description_md,
    productGroupID: product.style_code,
    variesBy: ["https://schema.org/size"],
    hasVariant: product.variants.map((variant) => ({
      "@type": "Product",
      sku: variant.sku_code,
      name: `${product.title} — ${variant.size_code}`,
      size: variant.size_code,
      offers: {
        "@type": "Offer",
        priceCurrency: "INR",
        price: (variant.selling_price_paise / 100).toFixed(2),
        availability:
          variant.available_qty > 0
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
      },
    })),
  };

  const safeJsonLd = JSON.stringify(productGroupJsonLd).replace(
    /</g,
    "\\u003c"
  );

  return (
    <main id="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd }}
      />
      <ProductDetailShell
        key={`${product.id}-${preferredVariant?.id ?? ""}`}
        product={product}
        locale={locale}
        initialSelectedVariantId={preferredVariant?.id ?? product.variants[0]?.id ?? ""}
        initialServiceability={defaultServiceability}
        completeTheLookItems={completeTheLookItems}
        similarItems={similarItems}
        labels={labels}
      />
    </main>
  );
}

export default function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PdpSkeletonFallback />}>
      <PdpContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

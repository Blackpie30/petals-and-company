import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type {
  CatalogSortOption,
  ConstructionType,
  IndianSizeCode,
  SetType,
} from "@/contracts";
import { routing } from "@/i18n/routing";
import { normalizeSizeCode } from "@/lib/sizes";
import { getApiClient } from "@/services/api";
import { PlpExplorer } from "@/components/catalog/PlpExplorer";
import { ProductCardSkeleton } from "@/components/catalog/ProductCardSkeleton";

const STATIC_CATEGORY_SLUGS = [
  "all",
  "3-pcs-kurti-set",
  "2-pcs-kurti-set",
  "indo-western",
  "co-ord-set",
  "kaftan",
  "festive-party-wear",
  "daily-wear",
  "unstitched-suit-materials",
  "casual-wear",
  "gowns-and-dresses",
  "suit-sets",
  "kurta-sets",
  "kurtas",
  "unstitched-couture",
  "festive-wedding",
  "craft-weaves",
  "separates-dupattas",
];

export function generateStaticParams() {
  return STATIC_CATEGORY_SLUGS.map((s) => ({ slug: [s] }));
}

function firstStr(
  val: string | string[] | undefined
): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

function csvList(val: string | string[] | undefined): string[] | undefined {
  const s = firstStr(val);
  if (!s) return undefined;
  return s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

async function PlpContent({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, slug }, sp] = await Promise.all([params, searchParams]);
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const categorySlug = slug[0] ?? "all";

  const q = firstStr(sp.q);
  const rawCons = firstStr(sp.construction);
  const construction =
    rawCons === "STITCHED" || rawCons === "UNSTITCHED"
      ? (rawCons as ConstructionType)
      : undefined;
  const set_type = csvList(sp.set) as SetType[] | undefined;
  const sizes = csvList(sp.sizes)?.map((s) =>
    normalizeSizeCode(s)
  ) as IndianSizeCode[] | undefined;
  const color_families = csvList(sp.color);
  const kurta_fabrics = csvList(sp.fabric);
  const craft_tags = csvList(sp.craft);
  const occasion_tags = csvList(sp.occasion);
  const country_of_origin = firstStr(sp.origin);
  const has_lining = firstStr(sp.lining) === "true" ? true : undefined;
  const in_stock_only = firstStr(sp.in_stock) === "true" ? true : undefined;
  const priceKey = firstStr(sp.price);
  const min_price_paise =
    priceKey === "2500_4500"
      ? 250000
      : priceKey === "ABOVE_4500"
        ? 450100
        : undefined;
  const max_price_paise =
    priceKey === "UNDER_2500"
      ? 250000
      : priceKey === "2500_4500"
        ? 450000
        : undefined;
  const rawSort = firstStr(sp.sort);
  const sort: CatalogSortOption =
    rawSort === "popular" ||
    rawSort === "newest" ||
    rawSort === "price_asc" ||
    rawSort === "price_desc" ||
    rawSort === "discount_desc"
      ? rawSort
      : "featured";

  const api = getApiClient();
  const [tPlp, categories, initialResponse] = await Promise.all([
    getTranslations({ locale, namespace: "plp" }),
    api.catalog.getCategories(locale),
    api.catalog.searchCatalog({
      locale,
      q,
      category: categorySlug === "all" ? undefined : categorySlug,
      construction_type: construction,
      set_type,
      sizes,
      color_families,
      kurta_fabrics,
      craft_tags,
      occasion_tags,
      country_of_origin,
      has_lining,
      in_stock_only,
      min_price_paise,
      max_price_paise,
      sort,
      per_page: 60,
    }),
  ]);

  const CATEGORY_SLUG_ALIASES: Record<string, string> = {
    "suit-sets": "3-pcs-kurti-set",
    "kurta-sets": "3-pcs-kurti-set",
    "unstitched-couture": "unstitched-suit-materials",
    kurtas: "daily-wear",
    "festive-wedding": "festive-party-wear",
    "craft-weaves": "2-pcs-kurti-set",
    "separates-dupattas": "festive-party-wear",
  };
  const resolvedSlug = CATEGORY_SLUG_ALIASES[categorySlug] ?? categorySlug;
  const matchedCategory = categories.find((c) => c.slug === resolvedSlug);
  const categoryTitle = matchedCategory?.name ?? tPlp("allCatalogTitle");
  const categoryIntro = matchedCategory?.intro_copy_md ?? tPlp("allCatalogIntro");

  return (
    <PlpExplorer
      key={categorySlug}
      categorySlug={categorySlug}
      categoryTitle={categoryTitle}
      categoryIntro={categoryIntro}
      categories={categories}
      initialResponse={initialResponse}
      initialQuery={{
        q,
        construction,
        set_type,
        sizes,
        color_families,
        kurta_fabrics,
        craft_tags,
        occasion_tags,
        country_of_origin,
        has_lining,
        in_stock_only,
        min_price_paise,
        max_price_paise,
        sort,
      }}
    />
  );
}

export default function CategoryPlpPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-3 px-4 py-12 md:grid-cols-4 md:gap-6 md:px-8 lg:px-12">
          {[1, 2, 3, 4].map((n) => (
            <ProductCardSkeleton key={n} />
          ))}
        </main>
      }
    >
      <PlpContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  CatalogSearchResponseDTO,
  CatalogSortOption,
  CategoryDTO,
  ConstructionType,
  IndianSizeCode,
  SetType,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { getApiClient } from "@/services/api";
import { CategoryToggleBar } from "./CategoryToggleBar";
import { ProductCard } from "./ProductCard";
import { ProductCardSkeleton } from "./ProductCardSkeleton";

interface PlpExplorerProps {
  categorySlug: string;
  categoryTitle: string;
  categoryIntro: string;
  categories: CategoryDTO[];
  initialResponse: CatalogSearchResponseDTO;
  initialQuery: {
    q?: string;
    construction?: ConstructionType;
    set_type?: SetType[];
    sizes?: IndianSizeCode[];
    color_families?: string[];
    kurta_fabrics?: string[];
    craft_tags?: string[];
    occasion_tags?: string[];
    country_of_origin?: string;
    has_lining?: boolean;
    in_stock_only?: boolean;
    min_price_paise?: number;
    max_price_paise?: number;
    sort?: CatalogSortOption;
  };
}

export function PlpExplorer({
  categorySlug,
  categoryTitle,
  categoryIntro,
  categories,
  initialResponse,
  initialQuery,
}: PlpExplorerProps) {
  const locale = useLocale() as "en" | "hi";
  const tPlp = useTranslations("plp");

  const [selectedCategory, setSelectedCategory] = useState(categorySlug);
  const [construction, setConstruction] = useState<ConstructionType | "ALL">(
    initialQuery.construction ?? "ALL"
  );
  const [inStockOnly, setInStockOnly] = useState(
    Boolean(initialQuery.in_stock_only)
  );
  const [selectedSetTypes, setSelectedSetTypes] = useState<SetType[]>(
    initialQuery.set_type ?? []
  );
  const [selectedSizes, setSelectedSizes] = useState<IndianSizeCode[]>(
    initialQuery.sizes ?? []
  );
  const [selectedColors, setSelectedColors] = useState<string[]>(
    initialQuery.color_families ?? []
  );
  const [selectedFabrics, setSelectedFabrics] = useState<string[]>(
    initialQuery.kurta_fabrics ?? []
  );
  const [selectedCrafts, setSelectedCrafts] = useState<string[]>(
    initialQuery.craft_tags ?? []
  );
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>(
    initialQuery.occasion_tags ?? []
  );
  const [hasLiningOnly, setHasLiningOnly] = useState(
    Boolean(initialQuery.has_lining)
  );
  const [originFilter, setOriginFilter] = useState<string>(
    initialQuery.country_of_origin ?? ""
  );
  const [originSearch, setOriginSearch] = useState("");
  const [priceBand, setPriceBand] = useState<
    "ALL" | "UNDER_2500" | "2500_4500" | "ABOVE_4500"
  >(() => {
    if (initialQuery.max_price_paise === 250000) return "UNDER_2500";
    if (initialQuery.min_price_paise === 250000) return "2500_4500";
    if (initialQuery.min_price_paise === 450100) return "ABOVE_4500";
    return "ALL";
  });
  const [sort, setSort] = useState<CatalogSortOption>(
    initialQuery.sort ?? "featured"
  );
  const [searchTerm, setSearchTerm] = useState(initialQuery.q ?? "");

  const [response, setResponse] = useState<CatalogSearchResponseDTO>(initialResponse);
  const [loading, setLoading] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    if (!hasInteracted) return;

    let active = true;
    const minPrice =
      priceBand === "2500_4500"
        ? 250000
        : priceBand === "ABOVE_4500"
          ? 450100
          : undefined;
    const maxPrice =
      priceBand === "UNDER_2500"
        ? 250000
        : priceBand === "2500_4500"
          ? 450000
          : undefined;

    const urlParams = new URLSearchParams();
    if (searchTerm) urlParams.set("q", searchTerm);
    if (construction !== "ALL") urlParams.set("construction", construction);
    if (inStockOnly) urlParams.set("in_stock", "true");
    if (selectedSetTypes[0]) urlParams.set("set", selectedSetTypes[0]);
    if (selectedSizes.length > 0) urlParams.set("sizes", selectedSizes.join(","));
    if (selectedColors.length > 0)
      urlParams.set("color", selectedColors.join(","));
    if (selectedFabrics.length > 0)
      urlParams.set("fabric", selectedFabrics.join(","));
    if (selectedCrafts.length > 0)
      urlParams.set("craft", selectedCrafts.join(","));
    if (selectedOccasions.length > 0)
      urlParams.set("occasion", selectedOccasions.join(","));
    if (hasLiningOnly) urlParams.set("lining", "true");
    if (originFilter) urlParams.set("origin", originFilter);
    if (priceBand !== "ALL") urlParams.set("price", priceBand);
    if (sort !== "featured") urlParams.set("sort", sort);

    const qs = urlParams.toString();
    const targetPath = `/${locale}/c/${selectedCategory}`;
    window.history.replaceState(null, "", qs ? `${targetPath}?${qs}` : targetPath);

    const timer = window.setTimeout(async () => {
      try {
        const res = await getApiClient().catalog.searchCatalog({
          locale,
          q: searchTerm || undefined,
          category: selectedCategory === "all" ? undefined : selectedCategory,
          construction_type:
            construction === "ALL" ? undefined : construction,
          set_type: selectedSetTypes.length > 0 ? selectedSetTypes : undefined,
          sizes: selectedSizes.length > 0 ? selectedSizes : undefined,
          color_families:
            selectedColors.length > 0 ? selectedColors : undefined,
          kurta_fabrics:
            selectedFabrics.length > 0 ? selectedFabrics : undefined,
          craft_tags: selectedCrafts.length > 0 ? selectedCrafts : undefined,
          occasion_tags:
            selectedOccasions.length > 0 ? selectedOccasions : undefined,
          has_lining: hasLiningOnly ? true : undefined,
          country_of_origin: originFilter || undefined,
          in_stock_only: inStockOnly || undefined,
          min_price_paise: minPrice,
          max_price_paise: maxPrice,
          sort,
          per_page: 24,
        });
        if (active) setResponse(res);
      } finally {
        if (active) setLoading(false);
      }
    }, 80);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    construction,
    hasInteracted,
    hasLiningOnly,
    inStockOnly,
    locale,
    originFilter,
    priceBand,
    searchTerm,
    selectedCategory,
    selectedColors,
    selectedCrafts,
    selectedFabrics,
    selectedOccasions,
    selectedSetTypes,
    selectedSizes,
    sort,
  ]);

  function toggleValue<T extends string>(
    list: T[],
    value: T,
    setter: (next: T[]) => void
  ) {
    setHasInteracted(true);
    setLoading(true);
    setter(
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
    );
  }

  function clearAllFilters() {
    setHasInteracted(true);
    setLoading(true);
    setConstruction("ALL");
    setInStockOnly(false);
    setSelectedSetTypes([]);
    setSelectedSizes([]);
    setSelectedColors([]);
    setSelectedFabrics([]);
    setSelectedCrafts([]);
    setSelectedOccasions([]);
    setHasLiningOnly(false);
    setOriginFilter("");
    setPriceBand("ALL");
    setSearchTerm("");
    setSort("featured");
  }

  const originFacets = response.facets.countries_of_origin.filter((c) => {
    const term = originSearch.trim().toLowerCase();
    if (!term) return true;
    const label = c.value === "IN" ? tPlp("originIndia") : c.label;
    return (
      label.toLowerCase().includes(term) || c.value.toLowerCase().includes(term)
    );
  });

  const facetPanels = (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between border-b border-border-hairline pb-3">
        <span className="font-display text-lg font-semibold text-ink-heading">
          {tPlp("filtersButton")}
        </span>
        <button
          type="button"
          onClick={clearAllFilters}
          className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-brand-teal-link hover:underline"
        >
          {tPlp("clearAllFilters")}
        </button>
      </div>

      {/* Indian Size */}
      <details open className="border-b border-border-hairline pb-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetSize")}
        </summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {response.facets.sizes.map((facet) => {
            const code = facet.value as IndianSizeCode;
            const active = selectedSizes.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => toggleValue(selectedSizes, code, setSelectedSizes)}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border px-3 text-xs font-semibold transition-colors duration-150 ${
                  active
                    ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                    : "border-border-hairline bg-surface-card text-brand-anchor hover:bg-surface-elevated"
                }`}
              >
                {code === "FREE_SIZE" ? "Free" : code} ({facet.count})
              </button>
            );
          })}
        </div>
      </details>

      {/* Set Composition */}
      <details open className="border-b border-border-hairline pb-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetSetType")}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          {response.facets.set_types.map((facet) => {
            const st = facet.value as SetType;
            const checked = selectedSetTypes.includes(st);
            return (
              <label
                key={st}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm text-ink-body"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      toggleValue(selectedSetTypes, st, setSelectedSetTypes)
                    }
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>{st.replaceAll("_", " ")}</span>
                </span>
                <span className="price-tabular text-xs text-ink-muted">
                  ({facet.count})
                </span>
              </label>
            );
          })}
        </div>
      </details>

      {/* Color Family */}
      <details open className="border-b border-border-hairline pb-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetColor")}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          {response.facets.color_families.map((facet) => {
            const checked = selectedColors.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm text-ink-body"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      toggleValue(selectedColors, facet.value, setSelectedColors)
                    }
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>{facet.label}</span>
                </span>
                <span className="price-tabular text-xs text-ink-muted">
                  ({facet.count})
                </span>
              </label>
            );
          })}
        </div>
      </details>

      {/* Kurta Fabric */}
      <details className="border-b border-border-hairline pb-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetKurtaFabric")}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          {response.facets.kurta_fabrics.map((facet) => {
            const checked = selectedFabrics.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm text-ink-body"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      toggleValue(selectedFabrics, facet.value, setSelectedFabrics)
                    }
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>{facet.label}</span>
                </span>
                <span className="price-tabular text-xs text-ink-muted">
                  ({facet.count})
                </span>
              </label>
            );
          })}
        </div>
      </details>

      {/* Craft & Embroidery */}
      <details open className="border-b border-border-hairline pb-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetCraft")}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          {response.facets.craft_tags.map((facet) => {
            const checked = selectedCrafts.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm text-ink-body"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      toggleValue(selectedCrafts, facet.value, setSelectedCrafts)
                    }
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>{facet.label}</span>
                </span>
                <span className="price-tabular text-xs text-ink-muted">
                  ({facet.count})
                </span>
              </label>
            );
          })}
        </div>
      </details>

      {/* Occasion & Lining */}
      <details className="border-b border-border-hairline pb-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetOccasion")}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          {response.facets.occasion_tags.map((facet) => {
            const checked = selectedOccasions.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm text-ink-body"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      toggleValue(
                        selectedOccasions,
                        facet.value,
                        setSelectedOccasions
                      )
                    }
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>{facet.label}</span>
                </span>
                <span className="price-tabular text-xs text-ink-muted">
                  ({facet.count})
                </span>
              </label>
            );
          })}
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-border-hairline pt-2 text-sm font-medium text-ink-heading">
            <input
              type="checkbox"
              checked={hasLiningOnly}
              onChange={(e) => {
                setHasInteracted(true);
                setLoading(true);
                setHasLiningOnly(e.target.checked);
              }}
              className="h-4 w-4 accent-brand-anchor"
            />
            <span>{tPlp("facetLiningOnly")}</span>
          </label>
        </div>
      </details>

      {/* Price Band */}
      <details className="border-b border-border-hairline pb-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetPrice")}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          {(
            [
              { key: "ALL", label: "All" },
              { key: "UNDER_2500", label: tPlp("priceUnder2500") },
              { key: "2500_4500", label: tPlp("price2500To4500") },
              { key: "ABOVE_4500", label: tPlp("priceAbove4500") },
            ] as const
          ).map((band) => (
            <label
              key={band.key}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-body"
            >
              <input
                type="radio"
                name="price-band"
                checked={priceBand === band.key}
                onChange={() => {
                  setHasInteracted(true);
                  setLoading(true);
                  setPriceBand(band.key);
                }}
                className="h-4 w-4 accent-brand-anchor"
              />
              <span>{band.label}</span>
            </label>
          ))}
        </div>
      </details>

      {/* Mandatory Country of Origin Filter (Legal Metrology 2026) */}
      <details open className="pb-2">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          {tPlp("facetOrigin")}
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <input
            type="search"
            value={originSearch}
            onChange={(e) => setOriginSearch(e.target.value)}
            placeholder={tPlp("originSearchPlaceholder")}
            aria-label={tPlp("facetOrigin")}
            className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-xs text-ink-body placeholder:text-ink-placeholder"
          />
          {originFacets.map((facet) => {
            const active = originFilter === facet.value;
            return (
              <label
                key={facet.value}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm text-ink-body"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => {
                      setHasInteracted(true);
                      setLoading(true);
                      setOriginFilter(active ? "" : facet.value);
                    }}
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>
                    {facet.value === "IN" ? tPlp("originIndia") : facet.label}
                  </span>
                </span>
                <span className="price-tabular text-xs text-ink-muted">
                  ({facet.count})
                </span>
              </label>
            );
          })}
        </div>
      </details>
    </div>
  );

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 md:px-8 lg:px-12"
    >
      {/* Breadcrumbs & SEO Intro */}
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
          <Link href="/" className="text-brand-teal-link hover:underline">
            {tPlp("homeBreadcrumb")}
          </Link>{" "}
          / <span className="font-semibold text-ink-heading">{categoryTitle}</span>
        </nav>
        <h1 className="font-display text-3xl font-semibold text-ink-heading md:text-4xl">
          {categoryTitle}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-body">
          {categoryIntro}
        </p>
      </div>

      {/* Category Inventory Toggle Bar */}
      <CategoryToggleBar
        categories={categories}
        selectedCategory={selectedCategory}
        selectedConstruction={construction}
        inStockOnly={inStockOnly}
        onCategoryChange={(slug) => {
          setHasInteracted(true);
          setLoading(true);
          setSelectedCategory(slug);
        }}
        onConstructionChange={(val) => {
          setHasInteracted(true);
          setLoading(true);
          setConstruction(val);
        }}
        onInStockChange={(val) => {
          setHasInteracted(true);
          setLoading(true);
          setInStockOnly(val);
        }}
      />

      {/* Toolbar: Count, Mobile Filter Trigger, Sort By */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-brand-anchor bg-surface-card px-4 text-sm font-semibold text-brand-anchor lg:hidden"
          >
            <span>{tPlp("filtersButton")}</span>
          </button>
          <p className="price-tabular text-sm font-semibold text-ink-heading">
            {tPlp("resultsCount", { count: response.total })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="plp-sort-select"
            className="text-xs font-semibold text-ink-muted"
          >
            {tPlp("sortByLabel")}
          </label>
          <select
            id="plp-sort-select"
            value={sort}
            onChange={(e) => {
              setHasInteracted(true);
              setLoading(true);
              setSort(e.target.value as CatalogSortOption);
            }}
            className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm font-medium text-ink-heading"
          >
            <option value="featured">{tPlp("sortFeatured")}</option>
            <option value="popular">{tPlp("sortPopular")}</option>
            <option value="newest">{tPlp("sortNewest")}</option>
            <option value="price_asc">{tPlp("sortPriceAsc")}</option>
            <option value="price_desc">{tPlp("sortPriceDesc")}</option>
            <option value="discount_desc">{tPlp("sortDiscountDesc")}</option>
          </select>
        </div>
      </div>

      <p className="text-xs text-ink-muted">{tPlp("organicNotice")}</p>

      {/* Main Split: Desktop Sidebar + Product Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden rounded-md border border-border-hairline bg-surface-card p-5 lg:col-span-3 lg:block">
          {facetPanels}
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {[1, 2, 3, 4].map((n) => (
                <ProductCardSkeleton key={n} />
              ))}
            </div>
          ) : response.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-md border border-border-hairline bg-surface-card p-10 text-center">
              <h2 className="font-display text-xl font-semibold text-ink-heading">
                {tPlp("emptyTitle")}
              </h2>
              <p className="text-sm text-ink-body">{tPlp("emptyBody")}</p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex min-h-11 items-center rounded-sm bg-cta-primary px-6 text-sm font-semibold text-ink-inverse hover:bg-cta-hover"
              >
                {tPlp("clearAllFilters")}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {response.items.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet (z-60) */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-brand-anchor/45 lg:hidden">
          <div
            className="flex-1"
            onClick={() => setMobileSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tPlp("filtersButton")}
            className="z-60 flex h-5/6 flex-col rounded-t-md bg-surface-elevated shadow-modal"
          >
            <div className="flex items-center justify-between border-b border-border-hairline px-5 py-3">
              <span className="font-display text-lg font-semibold text-ink-heading">
                {tPlp("filtersButton")}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline text-brand-anchor"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">{facetPanels}</div>
            <div className="border-t border-border-hairline bg-canvas p-4">
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-sm bg-cta-primary px-6 text-sm font-semibold text-ink-inverse hover:bg-cta-hover"
              >
                {tPlp("applyFilters", { count: response.total })}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

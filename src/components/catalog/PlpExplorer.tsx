"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  CatalogSearchResponseDTO,
  CatalogSortOption,
  CategoryDTO,
  ConstructionType,
  IndianSizeCode,
  ProductCardDTO,
  SetType,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { ALL_SIZE_CODES } from "@/lib/sizes";
import { getApiClient } from "@/services/api";
import { CategoryToggleBar } from "./CategoryToggleBar";
import { ProductCard } from "./ProductCard";
import { ProductCardSkeleton } from "./ProductCardSkeleton";

const INITIAL_BATCH_SIZE = 8;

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

interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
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
  const [allCatalogItems, setAllCatalogItems] = useState<ProductCardDTO[]>([]);
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH_SIZE);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filterContainerRef = useRef<HTMLDivElement>(null);
  const filterTriggerRef = useRef<HTMLButtonElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const activeFilterCount =
    selectedSizes.length +
    selectedSetTypes.length +
    selectedColors.length +
    selectedFabrics.length +
    selectedCrafts.length +
    selectedOccasions.length +
    (hasLiningOnly ? 1 : 0) +
    (originFilter ? 1 : 0) +
    (priceBand !== "ALL" ? 1 : 0);

  // Close Filters dropdown on outside click or Escape key
  useEffect(() => {
    if (!filtersOpen) return;

    function handleMouseDown(event: MouseEvent) {
      const target = event.target as Node | null;
      if (
        filterContainerRef.current &&
        target &&
        !filterContainerRef.current.contains(target)
      ) {
        setFiltersOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFiltersOpen(false);
        filterTriggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [filtersOpen]);

  // Hydrate full catalog and full initial query on mount
  useEffect(() => {
    let active = true;
    const api = getApiClient();
    api.catalog
      .searchCatalog({ locale, sort: "newest", per_page: 60 })
      .then((res) => {
        if (active) setAllCatalogItems(res.items);
      })
      .catch(() => {
        // Ignore transient offline error
      });

    if (hasInteracted) {
      return () => {
        active = false;
      };
    }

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

    api.catalog
      .searchCatalog({
        locale,
        category: selectedCategory === "all" ? undefined : selectedCategory,
        construction_type: construction === "ALL" ? undefined : construction,
        set_type: selectedSetTypes.length > 0 ? selectedSetTypes : undefined,
        sizes: selectedSizes.length > 0 ? selectedSizes : undefined,
        color_families: selectedColors.length > 0 ? selectedColors : undefined,
        kurta_fabrics: selectedFabrics.length > 0 ? selectedFabrics : undefined,
        craft_tags: selectedCrafts.length > 0 ? selectedCrafts : undefined,
        occasion_tags:
          selectedOccasions.length > 0 ? selectedOccasions : undefined,
        has_lining: hasLiningOnly ? true : undefined,
        country_of_origin: originFilter || undefined,
        in_stock_only: inStockOnly || undefined,
        min_price_paise: minPrice,
        max_price_paise: maxPrice,
        sort,
        q: searchTerm || undefined,
        per_page: 60,
      })
      .then((res) => {
        if (active) setResponse(res);
      })
      .catch(() => {
        // Keep SSR initialResponse
      });
    return () => {
      active = false;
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

  // Refetch + sync URL whenever filters, category, or sort change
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
    if (selectedSetTypes.length > 0)
      urlParams.set("set", selectedSetTypes.join(","));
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
          per_page: 60,
        });
        if (active) setResponse(res);
      } finally {
        if (active) setLoading(false);
      }
    }, 60);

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

  function beginFilterUpdate() {
    setHasInteracted(true);
    setLoading(true);
    setVisibleCount(INITIAL_BATCH_SIZE);
  }

  function toggleValue<T extends string>(
    list: T[],
    value: T,
    setter: (next: T[]) => void
  ) {
    beginFilterUpdate();
    setter(
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
    );
  }

  function clearAllFilters() {
    beginFilterUpdate();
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

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    for (const s of selectedSizes) {
      chips.push({
        key: `size-${s}`,
        label: s === "FREE_SIZE" ? "Free Size" : s,
        onRemove: () => toggleValue(selectedSizes, s, setSelectedSizes),
      });
    }
    for (const st of selectedSetTypes) {
      chips.push({
        key: `set-${st}`,
        label: st.replaceAll("_", " "),
        onRemove: () => toggleValue(selectedSetTypes, st, setSelectedSetTypes),
      });
    }
    for (const col of selectedColors) {
      chips.push({
        key: `color-${col}`,
        label: col,
        onRemove: () => toggleValue(selectedColors, col, setSelectedColors),
      });
    }
    for (const fab of selectedFabrics) {
      chips.push({
        key: `fabric-${fab}`,
        label: fab,
        onRemove: () => toggleValue(selectedFabrics, fab, setSelectedFabrics),
      });
    }
    for (const cr of selectedCrafts) {
      chips.push({
        key: `craft-${cr}`,
        label: cr,
        onRemove: () => toggleValue(selectedCrafts, cr, setSelectedCrafts),
      });
    }
    for (const occ of selectedOccasions) {
      chips.push({
        key: `occasion-${occ}`,
        label: occ,
        onRemove: () =>
          toggleValue(selectedOccasions, occ, setSelectedOccasions),
      });
    }
    if (hasLiningOnly) {
      chips.push({
        key: "lining",
        label: tPlp("facetLiningOnly"),
        onRemove: () => {
          beginFilterUpdate();
          setHasLiningOnly(false);
        },
      });
    }
    if (priceBand !== "ALL") {
      const bandLabel =
        priceBand === "UNDER_2500"
          ? tPlp("priceUnder2500")
          : priceBand === "2500_4500"
            ? tPlp("price2500To4500")
            : tPlp("priceAbove4500");
      chips.push({
        key: `price-${priceBand}`,
        label: bandLabel,
        onRemove: () => {
          beginFilterUpdate();
          setPriceBand("ALL");
        },
      });
    }
    if (originFilter) {
      chips.push({
        key: `origin-${originFilter}`,
        label: originFilter === "IN" ? tPlp("originIndia") : originFilter,
        onRemove: () => {
          beginFilterUpdate();
          setOriginFilter("");
        },
      });
    }
    if (construction !== "ALL") {
      chips.push({
        key: `construction-${construction}`,
        label: construction === "STITCHED" ? "Ready-to-Wear" : "Unstitched",
        onRemove: () => {
          beginFilterUpdate();
          setConstruction("ALL");
        },
      });
    }
    if (inStockOnly) {
      chips.push({
        key: "in-stock",
        label: locale === "hi" ? "केवल स्टॉक में" : "In-Stock Only",
        onRemove: () => {
          beginFilterUpdate();
          setInStockOnly(false);
        },
      });
    }
    if (searchTerm.trim()) {
      chips.push({
        key: "query",
        label: `"${searchTerm.trim()}"`,
        onRemove: () => {
          beginFilterUpdate();
          setSearchTerm("");
        },
      });
    }
    return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    construction,
    hasLiningOnly,
    inStockOnly,
    locale,
    originFilter,
    priceBand,
    searchTerm,
    selectedColors,
    selectedCrafts,
    selectedFabrics,
    selectedOccasions,
    selectedSetTypes,
    selectedSizes,
    tPlp,
  ]);

  const facetPanels = (
    <div className="flex flex-col gap-4">
      {/* Indian Size (Standardized 8-Size Scale + Free Size / Unstitched) */}
      <details open className="group border-b border-border-hairline pb-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetSize")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {ALL_SIZE_CODES.map((code) => {
            const facet = response.facets.sizes.find(
              (f) => f.value.toLowerCase() === code.toLowerCase()
            );
            const count = facet?.count ?? 0;
            const active = selectedSizes.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                data-testid={`plp-size-filter-${code}`}
                onClick={() =>
                  toggleValue(selectedSizes, code, setSelectedSizes)
                }
                className={`inline-flex min-h-10 items-center justify-center rounded-full border px-3 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                  active
                    ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                    : "border-border-hairline bg-surface-card text-brand-anchor hover:border-brand-mauve hover:bg-surface-elevated"
                }`}
              >
                {code === "FREE_SIZE" ? "Free Size" : code} ({count})
              </button>
            );
          })}
        </div>
      </details>

      {/* Set Composition */}
      <details open className="group border-b border-border-hairline pb-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetSetType")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-1 flex flex-col gap-0.5">
          {response.facets.set_types.map((facet) => {
            const st = facet.value as SetType;
            const checked = selectedSetTypes.includes(st);
            return (
              <label
                key={st}
                className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-1.5 text-sm text-ink-body transition-colors hover:bg-surface-card/70"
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
      <details open className="group border-b border-border-hairline pb-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetColor")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-1 flex flex-col gap-0.5">
          {response.facets.color_families.map((facet) => {
            const checked = selectedColors.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-1.5 text-sm text-ink-body transition-colors hover:bg-surface-card/70"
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

      {/* Kurta / Top Fabric */}
      <details className="group border-b border-border-hairline pb-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetKurtaFabric")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-1 flex flex-col gap-0.5">
          {response.facets.kurta_fabrics.map((facet) => {
            const checked = selectedFabrics.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-1.5 text-sm text-ink-body transition-colors hover:bg-surface-card/70"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      toggleValue(
                        selectedFabrics,
                        facet.value,
                        setSelectedFabrics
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
        </div>
      </details>

      {/* Craft & Embroidery */}
      <details className="group border-b border-border-hairline pb-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetCraft")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-1 flex flex-col gap-0.5">
          {response.facets.craft_tags.map((facet) => {
            const checked = selectedCrafts.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-1.5 text-sm text-ink-body transition-colors hover:bg-surface-card/70"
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
      <details className="group border-b border-border-hairline pb-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetOccasion")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-1 flex flex-col gap-0.5">
          {response.facets.occasion_tags.map((facet) => {
            const checked = selectedOccasions.includes(facet.value);
            return (
              <label
                key={facet.value}
                className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-1.5 text-sm text-ink-body transition-colors hover:bg-surface-card/70"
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
          <label className="mt-2 flex min-h-10 cursor-pointer items-center gap-2.5 border-t border-border-hairline pt-2 text-sm font-medium text-ink-heading">
            <input
              type="checkbox"
              checked={hasLiningOnly}
              onChange={(e) => {
                beginFilterUpdate();
                setHasLiningOnly(e.target.checked);
              }}
              className="h-4 w-4 accent-brand-anchor"
            />
            <span>{tPlp("facetLiningOnly")}</span>
          </label>
        </div>
      </details>

      {/* Price Band */}
      <details className="group border-b border-border-hairline pb-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetPrice")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-1 flex flex-col gap-0.5">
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
              className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-1.5 text-sm text-ink-body transition-colors hover:bg-surface-card/70"
            >
              <input
                type="radio"
                name="price-band"
                checked={priceBand === band.key}
                onChange={() => {
                  beginFilterUpdate();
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
      <details className="group pb-1">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-ink-heading">
          <span>{tPlp("facetOrigin")}</span>
          <span
            aria-hidden="true"
            className="text-xs text-ink-muted transition-transform duration-200 group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <input
            type="search"
            value={originSearch}
            onChange={(e) => setOriginSearch(e.target.value)}
            placeholder={tPlp("originSearchPlaceholder")}
            aria-label={tPlp("facetOrigin")}
            className="min-h-10 w-full rounded-xl border border-border-input bg-surface-elevated px-3 text-xs text-ink-body placeholder:text-ink-placeholder"
          />
          {originFacets.map((facet) => {
            const active = originFilter === facet.value;
            return (
              <label
                key={facet.value}
                className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-1.5 text-sm text-ink-body transition-colors hover:bg-surface-card/70"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => {
                      beginFilterUpdate();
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
          beginFilterUpdate();
          setSelectedCategory(slug);
        }}
        onConstructionChange={(val) => {
          beginFilterUpdate();
          setConstruction(val);
        }}
        onInStockChange={(val) => {
          beginFilterUpdate();
          setInStockOnly(val);
        }}
      />

      {/* Toolbar: Results Count (Left) + Right-Side Filters ▾ Dropdown & Sort By (Right) */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <p
          data-testid="plp-results-count"
          className="price-tabular text-sm font-semibold text-ink-heading"
        >
          {tPlp("resultsCount", { count: response.total })}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Right-Aligned Filters Dropdown Popover */}
          <div ref={filterContainerRef} className="relative">
            <button
              ref={filterTriggerRef}
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="plp-filters-popover"
              data-testid="plp-filters-toggle"
              onClick={() => setFiltersOpen((prev) => !prev)}
              className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-all duration-150 active:scale-95 ${
                filtersOpen || activeFilterCount > 0
                  ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                  : "border-border-input bg-surface-elevated text-ink-heading hover:bg-surface-card"
              }`}
            >
              <span>
                {tPlp("filtersButton")}
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </span>
              <span
                aria-hidden="true"
                className={`text-xs transition-transform duration-200 ${
                  filtersOpen ? "rotate-180" : ""
                }`}
              >
                ▾
              </span>
            </button>

            {/* Desktop & Tablet Right-Aligned Dropdown Menu */}
            {filtersOpen && (
              <div
                id="plp-filters-popover"
                role="dialog"
                aria-label={tPlp("filtersButton")}
                data-testid="plp-filters-dropdown"
                className="animate-panel-in fixed inset-x-3 bottom-3 z-50 flex max-h-[82vh] flex-col overflow-hidden rounded-2xl border border-border-hairline bg-surface-elevated shadow-modal md:absolute md:inset-x-auto md:top-13 md:right-0 md:bottom-auto md:max-h-[75vh] md:w-96"
              >
                <div className="flex items-center justify-between border-b border-border-hairline bg-surface-elevated px-5 py-3.5">
                  <span className="font-display text-lg font-semibold text-ink-heading">
                    {tPlp("filtersButton")}
                    {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      data-testid="plp-filters-clear-btn"
                      className="inline-flex min-h-10 items-center rounded-full px-3 text-xs font-semibold text-brand-teal-link hover:bg-surface-card hover:underline"
                    >
                      {tPlp("clearAllFilters")}
                    </button>
                    <button
                      type="button"
                      aria-label={locale === "hi" ? "फ़िल्टर बंद करें" : "Close filters"}
                      onClick={() => {
                        setFiltersOpen(false);
                        filterTriggerRef.current?.focus();
                      }}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border-hairline text-xs text-ink-heading hover:bg-surface-card"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-3">
                  {facetPanels}
                </div>

                <div className="border-t border-border-hairline bg-canvas px-5 py-3">
                  <button
                    type="button"
                    data-testid="plp-filters-apply-btn"
                    onClick={() => {
                      setFiltersOpen(false);
                      filterTriggerRef.current?.focus();
                    }}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-all duration-150 hover:bg-cta-hover active:scale-95"
                  >
                    {tPlp("applyFilters", { count: response.total })}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="plp-sort-select"
              className="hidden text-xs font-semibold text-ink-muted sm:inline"
            >
              {tPlp("sortByLabel")}
            </label>
            <select
              id="plp-sort-select"
              data-testid="plp-sort-select"
              value={sort}
              onChange={(e) => {
                beginFilterUpdate();
                setSort(e.target.value as CatalogSortOption);
              }}
              className="h-11 rounded-full border border-border-input bg-surface-elevated px-4 py-2 text-sm leading-tight font-medium text-ink-heading transition-colors hover:bg-surface-card"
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
      </div>

      {/* Active Filter Chips (shown only when at least one filter is active) */}
      {activeChips.length > 0 && (
        <div
          data-testid="plp-active-chips"
          className="flex flex-wrap items-center gap-2"
        >
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Remove filter ${chip.label}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand-mauve bg-cta-tint px-3.5 text-xs font-semibold text-ink-heading transition-all duration-150 hover:border-brand-anchor active:scale-95"
            >
              <span>{chip.label}</span>
              <span aria-hidden="true" className="text-ink-muted">
                ×
              </span>
            </button>
          ))}
          {activeChips.length >= 2 && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex min-h-9 items-center px-2.5 text-xs font-semibold text-brand-teal-link underline-offset-4 hover:underline"
            >
              {tPlp("clearAllFilters")}
            </button>
          )}
        </div>
      )}

      <p className="text-xs text-ink-muted">{tPlp("organicNotice")}</p>

      {/* Full-Width Symmetric Product Grid (No Left Sidebar) */}
      <div className="w-full min-w-0">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <ProductCardSkeleton key={n} />
            ))}
          </div>
        ) : response.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border-hairline bg-surface-card p-10 text-center">
            <h2 className="font-display text-xl font-semibold text-ink-heading">
              {tPlp("emptyTitle")}
            </h2>
            <p className="text-sm text-ink-body">{tPlp("emptyBody")}</p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex min-h-11 items-center rounded-full bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-all duration-150 hover:bg-cta-hover active:scale-95"
            >
              {tPlp("clearAllFilters")}
            </button>
          </div>
        ) : (
          <PlpInfiniteStream
            primaryItems={response.items}
            allCatalogItems={allCatalogItems}
            selectedCategory={selectedCategory}
            visibleCount={visibleCount}
            loadingMore={loadingMore}
            sentinelRef={sentinelRef}
            locale={locale}
            onLoadMore={() => {
              if (loadingMore) return;
              setLoadingMore(true);
              window.setTimeout(() => {
                const batchStep =
                  typeof window !== "undefined" && window.innerWidth >= 1280
                    ? 12
                    : 8;
                setVisibleCount((prev) => prev + batchStep);
                setLoadingMore(false);
              }, 180);
            }}
          />
        )}
      </div>

      {/* Mobile Backdrop Dimmer When Filters Sheet Is Open */}
      {filtersOpen && (
        <div
          aria-hidden="true"
          onClick={() => setFiltersOpen(false)}
          className="fixed inset-0 z-40 bg-brand-anchor/35 backdrop-blur-xs md:hidden"
        />
      )}
    </main>
  );
}

function PlpInfiniteStream({
  primaryItems,
  allCatalogItems,
  selectedCategory,
  visibleCount,
  loadingMore,
  sentinelRef,
  locale,
  onLoadMore,
}: {
  primaryItems: ProductCardDTO[];
  allCatalogItems: ProductCardDTO[];
  selectedCategory: string;
  visibleCount: number;
  loadingMore: boolean;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
  locale: "en" | "hi";
  onLoadMore: () => void;
}) {
  const crossItems = useMemo(() => {
    if (selectedCategory === "all") return [];
    const primaryIds = new Set(primaryItems.map((p) => p.id));
    return allCatalogItems.filter((p) => !primaryIds.has(p.id));
  }, [allCatalogItems, primaryItems, selectedCategory]);

  const totalAvailable = primaryItems.length + crossItems.length;
  const hasMore = visibleCount < totalAvailable;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      { rootMargin: "400px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore, sentinelRef]);

  const primaryVisible = primaryItems.slice(0, visibleCount);
  const crossVisibleCount = Math.max(0, visibleCount - primaryItems.length);
  const crossVisible = crossItems.slice(0, crossVisibleCount);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
        {primaryVisible.map((item) => (
          <ProductCard key={item.id} item={item} />
        ))}
      </div>

      {crossVisible.length > 0 && (
        <div className="space-y-5 pt-2" data-testid="plp-explore-more-divider">
          <div className="flex items-center gap-4">
            <div className="h-px flex-1 bg-border-hairline" />
            <p className="font-display text-lg font-semibold text-ink-heading">
              {locale === "hi"
                ? "पेटल्स एंड कंपनी के अन्य संग्रह देखें"
                : "Explore More From Petals & Company"}
            </p>
            <div className="h-px flex-1 bg-border-hairline" />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
            {crossVisible.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      {loadingMore && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {[1, 2, 3, 4].map((n) => (
            <ProductCardSkeleton key={`plp-more-${n}`} />
          ))}
        </div>
      )}

      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center pt-2">
          <button
            type="button"
            onClick={onLoadMore}
            data-testid="plp-load-more-btn"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-brand-anchor bg-surface-elevated px-7 text-xs font-semibold tracking-wider uppercase text-brand-anchor transition-all duration-150 hover:bg-brand-anchor hover:text-ink-inverse active:scale-95"
          >
            {locale === "hi"
              ? `और परिधान देखें (${totalAvailable - visibleCount} शेष)`
              : `Load more styles (${totalAvailable - visibleCount} more)`}
          </button>
        </div>
      )}
    </div>
  );
}

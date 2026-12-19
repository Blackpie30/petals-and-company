"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  CategoryDTO,
  ConstructionType,
  ProductCardDTO,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { getApiClient } from "@/services/api";
import { CategoryToggleBar } from "./CategoryToggleBar";
import { ProductCard } from "./ProductCard";
import { ProductCardSkeleton } from "./ProductCardSkeleton";

const BATCH_SIZE = 8;

interface HomeShowcaseExplorerProps {
  categories: CategoryDTO[];
  initialItems: ProductCardDTO[];
}

function sortNewestFirst(items: ProductCardDTO[]): ProductCardDTO[] {
  return [...items].sort((a, b) => {
    const ta = Date.parse(a.published_at ?? a.created_at ?? "2026-01-01");
    const tb = Date.parse(b.published_at ?? b.created_at ?? "2026-01-01");
    return tb - ta;
  });
}

export function HomeShowcaseExplorer({
  categories,
  initialItems,
}: HomeShowcaseExplorerProps) {
  const locale = useLocale() as "en" | "hi";
  const tHome = useTranslations("home");

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedConstruction, setSelectedConstruction] = useState<
    ConstructionType | "ALL"
  >("ALL");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [allItems, setAllItems] = useState<ProductCardDTO[]>(initialItems);
  const [items, setItems] = useState<ProductCardDTO[]>(initialItems);
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const arrivalsTrackRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const displayedItems = hasInteracted ? items : initialItems;
  const masterCatalog = hasInteracted ? allItems : initialItems;

  // Hydrate full catalog on mount + URL params if present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("category");
    const cons = params.get("construction");
    const stock = params.get("in_stock");

    let active = true;
    const api = getApiClient();

    api.catalog
      .searchCatalog({ locale, sort: "newest", per_page: 60 })
      .then((res) => {
        if (!active) return;
        setAllItems(res.items);
        if (!cat && !cons && !stock) return;

        const nextCategory = cat ?? "all";
        const nextConstruction: ConstructionType | "ALL" =
          cons === "STITCHED" || cons === "UNSTITCHED" ? cons : "ALL";
        const nextInStock = stock === "true";

        setSelectedCategory(nextCategory);
        setSelectedConstruction(nextConstruction);
        setInStockOnly(nextInStock);
        setHasInteracted(true);
      })
      .catch(() => {
        // Keep initial SSR items
      });

    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => {
    if (!hasInteracted) return;
    let active = true;

    getApiClient()
      .catalog.searchCatalog({
        locale,
        category: selectedCategory === "all" ? undefined : selectedCategory,
        construction_type:
          selectedConstruction === "ALL" ? undefined : selectedConstruction,
        in_stock_only: inStockOnly || undefined,
        sort: "newest",
        per_page: 60,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setVisibleCount(BATCH_SIZE);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasInteracted, inStockOnly, locale, selectedCategory, selectedConstruction]);

  // Smoothly reset New Arrivals carousel scroll position on category switch
  useEffect(() => {
    arrivalsTrackRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [selectedCategory, selectedConstruction]);

  const categoryNewArrivals = useMemo(() => {
    const filtered = sortNewestFirst(displayedItems);
    return filtered.slice(0, 12);
  }, [displayedItems]);

  const fallbackNewArrivals = useMemo(() => {
    if (selectedCategory === "all" || categoryNewArrivals.length >= 4) {
      return [];
    }
    const existingIds = new Set(categoryNewArrivals.map((p) => p.id));
    return sortNewestFirst(masterCatalog)
      .filter((p) => !existingIds.has(p.id))
      .slice(0, 4);
  }, [categoryNewArrivals, masterCatalog, selectedCategory]);

  // Cross-category discovery stream after active category items end
  const crossCategoryItems = useMemo(() => {
    if (selectedCategory === "all") return [];
    const primaryIds = new Set(displayedItems.map((p) => p.id));
    return sortNewestFirst(masterCatalog).filter((p) => !primaryIds.has(p.id));
  }, [displayedItems, masterCatalog, selectedCategory]);

  const totalAvailable = displayedItems.length + crossCategoryItems.length;
  const hasMore = visibleCount < totalAvailable;

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(totalAvailable, prev + BATCH_SIZE));
      setLoadingMore(false);
    }, 180);
  }, [hasMore, loadingMore, totalAvailable]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      { rootMargin: "400px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  function handleCategoryChange(slug: string) {
    setHasInteracted(true);
    setLoading(true);
    setVisibleCount(BATCH_SIZE);
    setSelectedCategory(slug);
  }

  function handleConstructionChange(value: ConstructionType | "ALL") {
    setHasInteracted(true);
    setLoading(true);
    setVisibleCount(BATCH_SIZE);
    setSelectedConstruction(value);
  }

  function handleInStockChange(value: boolean) {
    setHasInteracted(true);
    setLoading(true);
    setVisibleCount(BATCH_SIZE);
    setInStockOnly(value);
  }

  const activeCategoryName =
    selectedCategory === "all"
      ? locale === "hi"
        ? "सभी श्रेणियां"
        : "All"
      : categories.find((c) => c.slug === selectedCategory)?.name ??
        selectedCategory;

  const primaryVisible = displayedItems.slice(0, visibleCount);
  const crossVisibleCount = Math.max(0, visibleCount - displayedItems.length);
  const crossVisible = crossCategoryItems.slice(0, crossVisibleCount);

  return (
    <section className="flex min-w-0 max-w-full flex-col gap-8 overflow-x-clip">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink-heading md:text-3xl">
            {tHome("toggleSectionTitle")}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {tHome("toggleSectionSubtitle")}
          </p>
        </div>
        <p className="text-xs font-semibold text-brand-teal-link">
          {tHome("toggleMatchingCount", { count: displayedItems.length })}
        </p>
      </div>

      <CategoryToggleBar
        categories={categories}
        selectedCategory={selectedCategory}
        selectedConstruction={selectedConstruction}
        inStockOnly={inStockOnly}
        onCategoryChange={handleCategoryChange}
        onConstructionChange={handleConstructionChange}
        onInStockChange={handleInStockChange}
      />

      {/* Category-Aware New Arrivals Carousel */}
      <div
        data-testid="category-new-arrivals"
        className="flex flex-col gap-4 rounded-2xl border border-border-hairline bg-surface-card/60 p-4 md:p-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
              {locale === "hi" ? "नवीनतम आगमन" : "NEW ARRIVALS"}
            </p>
            <h3 className="mt-0.5 font-display text-xl font-semibold text-ink-heading md:text-2xl">
              {locale === "hi"
                ? `${activeCategoryName} में नवीनतम`
                : `New in ${activeCategoryName}`}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={
                selectedCategory === "all"
                  ? "/c/all?sort=newest"
                  : `/c/${selectedCategory}?sort=newest`
              }
              data-testid="new-arrivals-view-all"
              className="inline-flex min-h-10 items-center px-2 text-xs font-semibold text-brand-teal-link underline-offset-4 hover:underline"
            >
              {locale === "hi" ? "सभी देखें →" : "View all →"}
            </Link>
            <button
              type="button"
              aria-label="Previous new arrivals"
              onClick={() =>
                arrivalsTrackRef.current?.scrollBy({
                  left: -320,
                  behavior: "smooth",
                })
              }
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border-hairline bg-surface-elevated text-brand-anchor transition-transform duration-150 hover:bg-brand-teal-tint active:scale-95"
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next new arrivals"
              onClick={() =>
                arrivalsTrackRef.current?.scrollBy({
                  left: 320,
                  behavior: "smooth",
                })
              }
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border-hairline bg-surface-elevated text-brand-anchor transition-transform duration-150 hover:bg-brand-teal-tint active:scale-95"
            >
              →
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {[1, 2, 3, 4].map((n) => (
              <ProductCardSkeleton key={n} />
            ))}
          </div>
        ) : (
          <div
            ref={arrivalsTrackRef}
            className="scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 scroll-smooth md:gap-5"
          >
            {categoryNewArrivals.map((item) => (
              <div
                key={item.id}
                className="w-56 shrink-0 snap-start sm:w-64"
              >
                <ProductCard item={item} />
              </div>
            ))}
          </div>
        )}

        {fallbackNewArrivals.length > 0 && (
          <div className="space-y-3 border-t border-border-hairline pt-4">
            <p className="text-xs font-semibold tracking-wider uppercase text-ink-muted">
              {locale === "hi"
                ? "अन्य पसंदीदा परिधान"
                : "More styles you may like"}
            </p>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
              {fallbackNewArrivals.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Discovery Grid with Infinite Scroll */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
          {[1, 2, 3, 4].map((n) => (
            <ProductCardSkeleton key={n} />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
            {primaryVisible.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>

          {crossVisible.length > 0 && (
            <div className="space-y-5 pt-4">
              <div className="flex items-center gap-4">
                <div className="h-px flex-1 bg-border-hairline" />
                <p className="font-display text-lg font-semibold text-ink-heading">
                  {locale === "hi"
                    ? "पेटल्स एंड कंपनी के अन्य संग्रह देखें"
                    : "Explore More From Petals & Company"}
                </p>
                <div className="h-px flex-1 bg-border-hairline" />
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
                {crossVisible.map((item) => (
                  <ProductCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          )}

          {loadingMore && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
              {[1, 2, 3, 4].map((n) => (
                <ProductCardSkeleton key={`more-${n}`} />
              ))}
            </div>
          )}

          {hasMore && (
            <div
              ref={sentinelRef}
              className="flex justify-center pt-4"
            >
              <button
                type="button"
                onClick={loadMore}
                data-testid="home-load-more-btn"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-brand-anchor bg-surface-elevated px-7 text-xs font-semibold tracking-wider uppercase text-brand-anchor transition-all duration-150 hover:bg-brand-anchor hover:text-ink-inverse active:scale-95"
              >
                {locale === "hi"
                  ? `और परिधान देखें (${totalAvailable - visibleCount} शेष)`
                  : `Load more styles (${totalAvailable - visibleCount} more)`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

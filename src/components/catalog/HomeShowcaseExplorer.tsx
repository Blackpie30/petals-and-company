"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  CategoryDTO,
  ConstructionType,
  ProductCardDTO,
} from "@/contracts";
import { getApiClient } from "@/services/api";
import { CategoryToggleBar } from "./CategoryToggleBar";
import { ProductCard } from "./ProductCard";
import { ProductCardSkeleton } from "./ProductCardSkeleton";

interface HomeShowcaseExplorerProps {
  categories: CategoryDTO[];
  initialItems: ProductCardDTO[];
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
  const [items, setItems] = useState<ProductCardDTO[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  // Hydrate initial URL query params asynchronously if present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("category");
    const cons = params.get("construction");
    const stock = params.get("in_stock");

    if (!cat && !cons && !stock) return;

    const nextCategory = cat ?? "all";
    const nextConstruction: ConstructionType | "ALL" =
      cons === "STITCHED" || cons === "UNSTITCHED" ? cons : "ALL";
    const nextInStock = stock === "true";

    let active = true;
    getApiClient()
      .catalog.searchCatalog({
        locale,
        category: nextCategory === "all" ? undefined : nextCategory,
        construction_type:
          nextConstruction === "ALL" ? undefined : nextConstruction,
        in_stock_only: nextInStock || undefined,
        sort: "featured",
        per_page: 8,
      })
      .then((res) => {
        if (!active) return;
        setSelectedCategory(nextCategory);
        setSelectedConstruction(nextConstruction);
        setInStockOnly(nextInStock);
        setItems(res.items);
      })
      .catch(() => {
        // Keep initial SSR items on transient failure
      });

    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => {
    if (!hasInteracted) return;

    let active = true;
    const params = new URLSearchParams();
    if (selectedCategory !== "all") params.set("category", selectedCategory);
    if (selectedConstruction !== "ALL")
      params.set("construction", selectedConstruction);
    if (inStockOnly) params.set("in_stock", "true");

    const nextQs = params.toString();
    const nextUrl = nextQs
      ? `${window.location.pathname}?${nextQs}`
      : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);

    const timer = window.setTimeout(async () => {
      try {
        const res = await getApiClient().catalog.searchCatalog({
          locale,
          category: selectedCategory === "all" ? undefined : selectedCategory,
          construction_type:
            selectedConstruction === "ALL" ? undefined : selectedConstruction,
          in_stock_only: inStockOnly || undefined,
          sort: "featured",
          per_page: 8,
        });
        if (active) setItems(res.items);
      } finally {
        if (active) setLoading(false);
      }
    }, 90);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    hasInteracted,
    inStockOnly,
    locale,
    selectedCategory,
    selectedConstruction,
  ]);

  function handleCategoryChange(slug: string) {
    setHasInteracted(true);
    setLoading(true);
    setSelectedCategory(slug);
  }

  function handleConstructionChange(value: ConstructionType | "ALL") {
    setHasInteracted(true);
    setLoading(true);
    setSelectedConstruction(value);
  }

  function handleInStockChange(value: boolean) {
    setHasInteracted(true);
    setLoading(true);
    setInStockOnly(value);
  }

  return (
    <section className="flex flex-col gap-6">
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
          {tHome("toggleMatchingCount", { count: items.length })}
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

      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
          {[1, 2, 3, 4].map((n) => (
            <ProductCardSkeleton key={n} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
          {items.map((item) => (
            <ProductCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}

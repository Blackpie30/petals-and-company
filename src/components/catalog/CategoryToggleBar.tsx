"use client";

import { useTranslations } from "next-intl";
import type { CategoryDTO, ConstructionType } from "@/contracts";

interface CategoryToggleBarProps {
  categories: CategoryDTO[];
  selectedCategory: string;
  selectedConstruction: ConstructionType | "ALL";
  inStockOnly: boolean;
  onCategoryChange: (slug: string) => void;
  onConstructionChange: (value: ConstructionType | "ALL") => void;
  onInStockChange: (value: boolean) => void;
}

export function CategoryToggleBar({
  categories,
  selectedCategory,
  selectedConstruction,
  inStockOnly,
  onCategoryChange,
  onConstructionChange,
  onInStockChange,
}: CategoryToggleBarProps) {
  const tCatalog = useTranslations("catalog");

  const toggleCategories = categories.filter((c) => c.show_in_toggle_bar);

  return (
    <div className="sticky top-14 z-20 min-w-0 border-y border-border-hairline bg-canvas/95 py-3 backdrop-blur-xs">
      <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Horizontal scrollable category pill strip (wraps cleanly on desktop) */}
        <div
          role="tablist"
          aria-label={tCatalog("allCategories")}
          className="scrollbar-none flex max-w-full min-w-0 items-center gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === "all"}
            onClick={() => onCategoryChange("all")}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-pill border px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150 ${
              selectedCategory === "all"
                ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                : "border-border-hairline bg-surface-card text-brand-anchor hover:bg-surface-elevated"
            }`}
          >
            {tCatalog("allCategories")}
          </button>

          {toggleCategories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryChange(cat.slug)}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-pill border px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                    : "border-border-hairline bg-surface-card text-brand-anchor hover:bg-surface-elevated"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Construction & In-Stock Switches */}
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <div className="inline-flex max-w-full flex-wrap rounded-md border border-border-hairline bg-surface-card p-0.5 sm:rounded-pill">
            {(
              [
                { value: "ALL", label: tCatalog("constructionAll") },
                { value: "STITCHED", label: tCatalog("constructionStitched") },
                { value: "UNSTITCHED", label: tCatalog("constructionUnstitched") },
              ] as const
            ).map((opt) => {
              const active = selectedConstruction === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onConstructionChange(opt.value)}
                  className={`inline-flex min-h-11 items-center rounded-pill px-3 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
                    active
                      ? "bg-brand-anchor text-ink-inverse"
                      : "text-brand-anchor hover:bg-surface-elevated"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={inStockOnly}
            onClick={() => onInStockChange(!inStockOnly)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-pill border px-4 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
              inStockOnly
                ? "border-semantic-success bg-semantic-success-bg text-semantic-success"
                : "border-border-hairline bg-surface-card text-brand-anchor hover:bg-surface-elevated"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-pill ${
                inStockOnly ? "bg-semantic-success" : "bg-border-input"
              }`}
            />
            <span>{tCatalog("inStockOnly")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

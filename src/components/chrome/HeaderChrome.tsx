"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { ProductCardDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";
import { formatMinorCurrency } from "@/lib/currency";
import { POPULAR_ETHNIC_SEARCHES } from "@/lib/search-synonyms";
import { getApiClient } from "@/services/api";
import { PetalsLogo } from "@/components/brand/PetalsLogo";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { useStorefrontChrome } from "./StorefrontProvider";

const LazySlideOverCartDrawer = dynamic(
  () =>
    import("./SlideOverCartDrawer").then((mod) => mod.SlideOverCartDrawer),
  { ssr: false }
);

interface MegaMenuLink {
  label: string;
  href: string;
}

interface MegaMenuPillar {
  key: string;
  label: string;
  href: string;
  description: string;
  links: MegaMenuLink[];
}

const PILLAR_KEYS = [
  "suitSets",
  "kurtas",
  "unstitched",
  "festive",
  "craftWeaves",
  "separates",
] as const;

export function HeaderChrome() {
  const locale = useLocale() as "en" | "hi";
  const tA11y = useTranslations("accessibility");
  const tBrand = useTranslations("brand");
  const tHeader = useTranslations("header");

  const {
    cartCount,
    wishlistCount,
    isSearchOpen,
    isCartDrawerOpen,
    isMobileMenuOpen,
    openSearch,
    closeSearch,
    openCartDrawer,
    closeCartDrawer,
    openMobileMenu,
    closeMobileMenu,
  } = useStorefrontChrome();

  const [activePillarKey, setActivePillarKey] = useState<string | null>(null);
  const megaTriggerModeRef = useRef<"hover" | "click">("hover");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProductCardDTO[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const pillars: MegaMenuPillar[] = PILLAR_KEYS.map((key) => ({
    key,
    label: tHeader(`pillars.${key}.label`),
    href: tHeader(`pillars.${key}.href`),
    description: tHeader(`pillars.${key}.description`),
    links: tHeader.raw(`pillars.${key}.links`) as MegaMenuLink[],
  }));

  const activePillar =
    pillars.find((pillar) => pillar.key === activePillarKey) ?? null;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActivePillarKey(null);
        closeSearch();
        closeMobileMenu();
        closeCartDrawer();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeCartDrawer, closeMobileMenu, closeSearch]);

  useEffect(() => {
    if (isSearchOpen) {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [isSearchOpen]);

  function handleSearchInputChange(nextValue: string) {
    setSearchQuery(nextValue);
    if (nextValue.trim().length === 0) {
      setSearchResults([]);
      setIsSearching(false);
    } else {
      setIsSearching(true);
    }
  }

  useEffect(() => {
    if (!isSearchOpen) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await getApiClient().catalog.searchCatalog({
          locale,
          q: trimmed,
          per_page: 6,
        });
        if (active) setSearchResults(res.items);
      } catch {
        if (active) setSearchResults([]);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isSearchOpen, locale, searchQuery]);

  return (
    <>
      <header
        className="sticky top-0 z-30 border-b border-border-hairline bg-canvas/95 backdrop-blur-xs"
        onMouseLeave={() => {
          megaTriggerModeRef.current = "hover";
          setActivePillarKey(null);
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-2 py-2 sm:px-6 xl:px-8">
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={openMobileMenu}
              aria-label={tA11y("openMenu")}
              aria-expanded={isMobileMenuOpen}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-sm text-brand-anchor transition-colors duration-150 hover:bg-surface-card lg:hidden"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 5H17M3 10H17M3 15H17"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <Link
              href="/"
              className="inline-flex min-h-11 shrink-0 items-center rounded-sm py-1 pr-1 sm:pr-2"
            >
              <PetalsLogo brandName={tBrand("name")} />
            </Link>
          </div>

          <nav
            aria-label={tA11y("primaryNavLabel")}
            className="hidden shrink-0 items-center gap-0.5 lg:flex xl:gap-1"
          >
            {pillars.map((pillar) => {
              const isExpanded = activePillarKey === pillar.key;
              return (
                <div
                  key={pillar.key}
                  onMouseEnter={() => {
                    megaTriggerModeRef.current = "hover";
                    setActivePillarKey(pillar.key);
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`mega-panel-${pillar.key}`}
                    onClick={() => {
                      if (
                        activePillarKey === pillar.key &&
                        megaTriggerModeRef.current === "click"
                      ) {
                        setActivePillarKey(null);
                      } else {
                        megaTriggerModeRef.current = "click";
                        setActivePillarKey(pillar.key);
                      }
                    }}
                    className={`inline-flex min-h-11 items-center gap-1 rounded-sm border-b-2 px-1.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 2xl:px-2.5 2xl:text-sm ${
                      isExpanded
                        ? "border-brand-teal text-brand-anchor"
                        : "border-transparent text-ink-body hover:text-brand-anchor"
                    }`}
                  >
                    <span>{pillar.label}</span>
                  </button>
                </div>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            <button
              type="button"
              onClick={openSearch}
              aria-label={tA11y("openSearch")}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill text-brand-teal transition-colors duration-150 hover:bg-surface-card"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="9"
                  cy="9"
                  r="6"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
                <path
                  d="M13.5 13.5L17 17"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <div className="hidden sm:block">
              <Suspense
                fallback={
                  <div className="h-11 w-24 rounded-pill bg-surface-shimmer" />
                }
              >
                <LocaleSwitcher />
              </Suspense>
            </div>

            <Link
              href="/account"
              aria-label={tA11y("accountLabel")}
              className="hidden min-h-11 min-w-11 items-center justify-center rounded-pill text-brand-anchor transition-colors duration-150 hover:bg-surface-card sm:inline-flex"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="10"
                  cy="6.5"
                  r="3.25"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
                <path
                  d="M4 17C4 13.9 6.7 11.75 10 11.75C13.3 11.75 16 13.9 16 17"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </Link>

            <Link
              href="/account?tab=wishlist"
              aria-label={`${tA11y("wishlistLabel")} (${wishlistCount})`}
              className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill text-brand-anchor transition-colors duration-150 hover:bg-surface-card"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M10 16.75L8.75 15.6C4.4 11.65 2 9.45 2 6.65C2 4.4 3.75 2.75 5.95 2.75C7.25 2.75 8.5 3.35 9.3 4.35L10 5.2L10.7 4.35C11.5 3.35 12.75 2.75 14.05 2.75C16.25 2.75 18 4.4 18 6.65C18 9.45 15.6 11.65 11.25 15.6L10 16.75Z"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinejoin="round"
                />
              </svg>
              {wishlistCount > 0 && (
                <span className="price-tabular absolute top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-pill bg-brand-anchor px-1 text-xs font-semibold text-ink-inverse">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openCartDrawer}
              aria-label={`${tA11y("cartLabel")} (${cartCount})`}
              className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill text-brand-anchor transition-colors duration-150 hover:bg-surface-card"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4.5 6.5H15.5L16.5 17H3.5L4.5 6.5Z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                <path
                  d="M7 6.5V5.25C7 3.6 8.35 2.25 10 2.25C11.65 2.25 13 3.6 13 5.25V6.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
              {cartCount > 0 && (
                <span className="price-tabular absolute top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-pill bg-cta-primary px-1 text-xs font-semibold text-ink-inverse">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Desktop 6-Pillar Mega-Menu Dropdown */}
        {activePillar && (
          <div
            id={`mega-panel-${activePillar.key}`}
            className="hidden border-t border-border-hairline bg-surface-elevated shadow-card-hover lg:block"
          >
            <div className="mx-auto grid max-w-7xl grid-cols-12 gap-8 px-12 py-8">
              <div className="col-span-5 flex flex-col justify-between gap-4 border-r border-border-hairline pr-8">
                <div>
                  <p className="font-display text-2xl font-semibold text-ink-heading">
                    {activePillar.label}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-body">
                    {activePillar.description}
                  </p>
                </div>
                <Link
                  href={activePillar.href}
                  onClick={() => setActivePillarKey(null)}
                  className="inline-flex min-h-11 w-fit items-center rounded-sm bg-cta-primary px-5 py-2.5 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
                >
                  {activePillar.label}
                </Link>
              </div>
              <div className="col-span-7 flex flex-col gap-2">
                {activePillar.links.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setActivePillarKey(null)}
                    className="inline-flex min-h-11 items-center justify-between rounded-sm px-4 py-2 text-sm font-medium text-ink-body transition-colors duration-150 hover:bg-surface-card hover:text-brand-anchor"
                  >
                    <span>{item.label}</span>
                    <span aria-hidden="true" className="text-brand-teal-link">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Predictive Hinglish Search Dialog */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-brand-anchor/45 px-4 pt-16 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tA11y("openSearch")}
            className="z-60 w-full max-w-3xl overflow-hidden rounded-md border border-border-hairline bg-surface-elevated shadow-modal"
          >
            <div className="flex items-center gap-3 border-b border-border-hairline px-4 py-3">
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder={tHeader("searchPlaceholder")}
                aria-label={tHeader("searchPlaceholder")}
                className="min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-4 text-sm text-ink-body placeholder:text-ink-placeholder"
              />
              <button
                type="button"
                onClick={closeSearch}
                aria-label={tA11y("closeSearch")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline px-4 text-sm font-semibold text-brand-anchor hover:bg-surface-card"
              >
                {tHeader("close")}
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-4 md:p-6">
              {searchQuery.trim().length === 0 ? (
                <div>
                  <p className="text-xs font-semibold tracking-wider uppercase text-ink-muted">
                    {tHeader("searchPopularTitle")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {POPULAR_ETHNIC_SEARCHES.map((chip) => (
                      <button
                        key={chip.query}
                        type="button"
                        onClick={() => handleSearchInputChange(chip.query)}
                        className="inline-flex min-h-11 items-center rounded-pill border border-border-hairline bg-surface-card px-4 text-sm font-medium text-brand-anchor transition-colors duration-150 hover:bg-brand-teal-tint"
                      >
                        {locale === "hi" ? chip.label_hi : chip.label_en}
                      </button>
                    ))}
                  </div>
                </div>
              ) : isSearching ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[1, 2].map((skeleton) => (
                    <div
                      key={skeleton}
                      className="h-24 animate-pulse rounded-sm bg-surface-shimmer"
                    />
                  ))}
                </div>
              ) : searchResults.length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-muted">
                  {tHeader("searchNoResults")}
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold tracking-wider uppercase text-ink-muted">
                      {tHeader("searchResultsTitle")} ({searchResults.length})
                    </p>
                    <Link
                      href={`/c/suit-sets?q=${encodeURIComponent(searchQuery.trim())}`}
                      onClick={closeSearch}
                      className="inline-flex min-h-11 items-center text-xs font-semibold text-brand-teal-link hover:underline"
                    >
                      {tHeader("searchViewAll")}
                    </Link>
                  </div>
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {searchResults.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/p/${item.slug}`}
                          onClick={closeSearch}
                          className="flex min-h-11 items-center gap-3 rounded-sm border border-border-hairline bg-canvas p-2.5 transition-colors duration-150 hover:bg-surface-card"
                        >
                          <div className="aspect-4/5 w-14 shrink-0 overflow-hidden rounded-sm bg-surface-card">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.hero_image.url}
                              alt={item.hero_image.alt_text}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-brand-teal-link">
                              {item.craft_tags[0] ?? item.kurta_fabric}
                            </p>
                            <p className="truncate text-sm font-semibold text-ink-heading">
                              {item.title}
                            </p>
                            <p className="price-tabular mt-0.5 text-sm font-semibold text-ink-heading">
                              {formatMinorCurrency(
                                item.selling_price_paise,
                                "INR"
                              )}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex bg-brand-anchor/45 lg:hidden">
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={tA11y("primaryNavLabel")}
            className="z-60 flex h-full w-80 max-w-full flex-col overflow-y-auto bg-canvas p-5 shadow-drawer"
          >
            <div className="flex items-center justify-between border-b border-border-hairline pb-4">
              <PetalsLogo brandName={tBrand("name")} />
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label={tA11y("closeMenu")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border-hairline text-brand-anchor"
              >
                ✕
              </button>
            </div>

            <div className="my-4 flex items-center justify-between gap-3">
              <Suspense
                fallback={
                  <div className="h-11 w-24 rounded-pill bg-surface-shimmer" />
                }
              >
                <LocaleSwitcher />
              </Suspense>
              <Link
                href="/account"
                onClick={closeMobileMenu}
                className="inline-flex min-h-11 items-center rounded-sm border border-border-hairline bg-surface-card px-3 text-xs font-semibold text-brand-anchor"
              >
                {tA11y("accountLabel")}
              </Link>
            </div>

            <nav className="flex flex-1 flex-col gap-2">
              {pillars.map((pillar) => (
                <details
                  key={pillar.key}
                  className="rounded-sm border border-border-hairline bg-surface-card"
                >
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between px-4 text-sm font-semibold text-ink-heading">
                    <span>{pillar.label}</span>
                  </summary>
                  <div className="flex flex-col border-t border-border-hairline px-4 py-2">
                    {pillar.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={closeMobileMenu}
                        className="inline-flex min-h-11 items-center text-sm text-ink-body hover:text-brand-anchor"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </details>
              ))}
            </nav>
          </aside>
          <div className="flex-1" onClick={closeMobileMenu} />
        </div>
      )}

      {/* Slide-Over Cart Drawer (dynamically loaded on demand) */}
      {isCartDrawerOpen && <LazySlideOverCartDrawer />}
    </>
  );
}

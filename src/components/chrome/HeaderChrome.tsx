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

interface MegaMenuLookbook {
  tag: string;
  title: string;
  imageUrl: string;
  ctaLabel: string;
}

interface MegaMenuPillar {
  key: string;
  label: string;
  href: string;
  description: string;
  links: MegaMenuLink[];
  craftLinks: MegaMenuLink[];
  lookbook: MegaMenuLookbook;
}

const PILLAR_KEYS = [
  "threePcsKurtiSet",
  "twoPcsKurtiSet",
  "indoWestern",
  "coordSet",
  "kaftan",
  "festivePartyWear",
  "dailyWear",
  "unstitchedSuitMaterials",
  "casualWear",
  "gownsAndDresses",
] as const;

export function HeaderChrome() {
  const locale = useLocale() as "en" | "hi";
  const tA11y = useTranslations("accessibility");
  const tBrand = useTranslations("brand");
  const tHeader = useTranslations("header");

  const {
    customer,
    cartCount,
    wishlistCount,
    wishlistPulse,
    siteConfig,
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

  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [activePillarKey, setActivePillarKey] = useState<string>(PILLAR_KEYS[0]);
  const megaTriggerModeRef = useRef<"hover" | "click">("hover");
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const scheduleOpenShop = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (shopMenuOpen) return;
    openTimerRef.current = window.setTimeout(() => {
      megaTriggerModeRef.current = "hover";
      setShopMenuOpen(true);
    }, 120);
  };

  const scheduleCloseShop = () => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    closeTimerRef.current = window.setTimeout(() => {
      megaTriggerModeRef.current = "hover";
      setShopMenuOpen(false);
    }, 180);
  };

  useEffect(() => {
    return () => {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProductCardDTO[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasOpenedCart, setHasOpenedCart] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const pillars: MegaMenuPillar[] = PILLAR_KEYS.map((key) => ({
    key,
    label: tHeader(`pillars.${key}.label`),
    href: tHeader(`pillars.${key}.href`),
    description: tHeader(`pillars.${key}.description`),
    links: tHeader.raw(`pillars.${key}.links`) as MegaMenuLink[],
    craftLinks: tHeader.raw(`pillars.${key}.craftLinks`) as MegaMenuLink[],
    lookbook: tHeader.raw(`pillars.${key}.lookbook`) as MegaMenuLookbook,
  }));

  const activePillar =
    pillars.find((pillar) => pillar.key === activePillarKey) ?? pillars[0]!;

  const navItems = (
    siteConfig?.nav_items ?? [
      {
        id: "nav-home",
        label_en: "Home",
        label_hi: "होम",
        href: "/",
        has_mega_menu: false,
        is_visible: true,
        sort_order: 1,
      },
      {
        id: "nav-shop",
        label_en: "Shop",
        label_hi: "संग्रह",
        href: "/c/all",
        has_mega_menu: true,
        is_visible: true,
        sort_order: 2,
      },
      {
        id: "nav-new-arrivals",
        label_en: "New Arrivals",
        label_hi: "नवीनतम संग्रह",
        href: "/c/festive-party-wear",
        has_mega_menu: false,
        is_visible: true,
        sort_order: 3,
      },
      {
        id: "nav-about",
        label_en: "About",
        label_hi: "हमारे बारे में",
        href: "/about-us",
        has_mega_menu: false,
        is_visible: true,
        sort_order: 4,
      },
    ]
  )
    .filter((item) => item.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  const visibleCategories = siteConfig?.categories
    ? siteConfig.categories
        .filter((c) => c.is_visible)
        .sort((a, b) => a.sort_order - b.sort_order)
    : null;

  useEffect(() => {
    if (isCartDrawerOpen && !hasOpenedCart) {
      Promise.resolve().then(() => setHasOpenedCart(true));
    }
  }, [hasOpenedCart, isCartDrawerOpen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShopMenuOpen(false);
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
        onMouseLeave={scheduleCloseShop}
        onMouseEnter={() => {
          if (closeTimerRef.current) {
            window.clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
          }
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-1 px-2.5 py-2 sm:gap-3 sm:px-4 lg:grid lg:grid-cols-3 lg:px-8 xl:px-10">
          {/* Left: Mobile Menu Trigger + Minimal Desktop Nav */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openMobileMenu}
              aria-label={tA11y("openMenu")}
              aria-expanded={isMobileMenuOpen}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-brand-anchor transition-colors duration-150 hover:bg-surface-card lg:hidden"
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

            <nav
              aria-label={tA11y("primaryNavLabel")}
              className="hidden items-center gap-1 lg:flex lg:flex-nowrap"
            >
              {navItems.map((item) => {
                const label = locale === "hi" ? item.label_hi : item.label_en;
                if (item.has_mega_menu) {
                  return (
                    <div
                      key={item.id}
                      onMouseEnter={scheduleOpenShop}
                    >
                      <button
                        type="button"
                        aria-expanded={shopMenuOpen}
                        aria-controls="mega-panel-shop"
                        onClick={() => {
                          if (openTimerRef.current) {
                            window.clearTimeout(openTimerRef.current);
                            openTimerRef.current = null;
                          }
                          if (
                            shopMenuOpen &&
                            megaTriggerModeRef.current === "click"
                          ) {
                            setShopMenuOpen(false);
                          } else {
                            megaTriggerModeRef.current = "click";
                            setShopMenuOpen(true);
                          }
                        }}
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-all duration-150 active:scale-95 ${
                          shopMenuOpen
                            ? "bg-surface-card text-brand-anchor"
                            : "text-ink-body hover:bg-surface-card hover:text-brand-anchor"
                        }`}
                      >
                        <span>{label}</span>
                        <span
                          aria-hidden="true"
                          className={`inline-block text-xs opacity-75 transition-transform duration-200 ${
                            shopMenuOpen ? "rotate-180" : ""
                          }`}
                        >
                          ▾
                        </span>
                      </button>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onMouseEnter={() => setShopMenuOpen(false)}
                    className="inline-flex min-h-11 items-center rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink-body transition-colors duration-150 hover:bg-surface-card hover:text-brand-anchor"
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Center: Serif Brand Wordmark or Uploaded Logo */}
          <div className="flex justify-center">
            <Link
              href="/"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-2 py-1"
            >
              {siteConfig?.brand_logo_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={siteConfig.brand_logo_url}
                  alt={siteConfig.brand_wordmark || tBrand("name")}
                  className="h-8 w-auto max-w-44 object-contain"
                />
              ) : (
                <PetalsLogo
                  brandName={siteConfig?.brand_wordmark || tBrand("name")}
                />
              )}
            </Link>
          </div>

          {/* Right: Search Pill, Locale, Wishlist (Pop), Bag & Login/Account */}
          <div className="flex shrink-0 items-center justify-end gap-0 sm:gap-1.5">
            {siteConfig?.search_enabled !== false && (
              <button
                type="button"
                onClick={openSearch}
                aria-label={tA11y("openSearch")}
                className="inline-flex min-h-11 min-w-10 items-center justify-center gap-2 rounded-full border border-transparent bg-surface-elevated px-2 text-xs font-medium text-ink-muted transition-colors duration-150 hover:border-brand-mauve hover:text-brand-anchor sm:min-w-11 sm:border-border-hairline sm:px-3 xl:min-w-36 xl:justify-start"
              >
                <svg
                  width="16"
                  height="16"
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
                <span className="hidden xl:inline">{tHeader("searchLabel")}</span>
              </button>
            )}

            <div className="hidden sm:block">
              <Suspense
                fallback={
                  <div className="h-11 w-20 rounded-full bg-surface-shimmer" />
                }
              >
                <LocaleSwitcher />
              </Suspense>
            </div>

            <Link
              href="/account?tab=wishlist"
              aria-label={`${tA11y("wishlistLabel")} (${wishlistCount})`}
              className={`relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-brand-anchor transition-colors duration-150 hover:bg-surface-card ${
                wishlistPulse ? "animate-heart-pop bg-brand-blush/35" : ""
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill={wishlistPulse ? "currentColor" : "none"}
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
                <span className="price-tabular absolute top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-blush px-1 text-xs font-semibold text-brand-anchor">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openCartDrawer}
              aria-label={`${tA11y("cartLabel")} (${cartCount})`}
              data-testid="header-cart-trigger"
              className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-brand-anchor transition-colors duration-150 hover:bg-surface-card"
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
                <span className="price-tabular absolute top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-cta-primary px-1 text-xs font-semibold text-ink-inverse">
                  {cartCount}
                </span>
              )}
            </button>

            <Link
              href={customer ? "/account" : "/login"}
              aria-label={tA11y("accountLabel")}
              className="hidden min-h-11 min-w-11 items-center justify-center rounded-full text-brand-anchor transition-colors duration-150 hover:bg-surface-card sm:inline-flex"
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
          </div>
        </div>

        {/* Aza Fashions-Inspired 3-Column Shop Mega-Dropdown (10 Balanced Categories + Craft + Lookbook) */}
        <div
          id="mega-panel-shop"
          data-testid="mega-panel-shop"
          aria-hidden={!shopMenuOpen}
          className={`absolute inset-x-0 top-full hidden origin-top border-t border-border-hairline bg-surface-elevated shadow-card-hover transition-all duration-200 ease-out lg:block ${
            shopMenuOpen
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-2 opacity-0"
          }`}
        >
            <div className="mx-auto grid max-w-7xl grid-cols-12 gap-8 px-10 py-7">
              {/* Column 1: 10 Signature Categories (Balanced 2-subcolumn grid) */}
              <div className="col-span-5 flex flex-col justify-between gap-4 border-r border-border-hairline pr-6">
                <div>
                  <p className="mb-3 text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
                    Shop By Category (10)
                  </p>
                  <ul className="grid grid-cols-2 gap-1.5">
                    {visibleCategories
                      ? visibleCategories.map((cat) => {
                          const catLabel =
                            locale === "hi" ? cat.name_hi : cat.name_en;
                          const matchedPillar = pillars.find((p) =>
                            p.href.endsWith(`/${cat.slug}`)
                          );
                          const isCurrent =
                            matchedPillar?.key === activePillar.key;
                          return (
                            <li key={cat.id}>
                              <Link
                                href={`/c/${cat.slug}`}
                                onMouseEnter={() => {
                                  if (matchedPillar) {
                                    setActivePillarKey(matchedPillar.key);
                                  }
                                }}
                                onClick={() => setShopMenuOpen(false)}
                                className={`inline-flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
                                  isCurrent
                                    ? "bg-surface-card text-brand-anchor"
                                    : "text-ink-body hover:bg-surface-card hover:text-brand-anchor"
                                }`}
                              >
                                <span>{catLabel}</span>
                                <span
                                  aria-hidden="true"
                                  className="text-brand-teal-link"
                                >
                                  →
                                </span>
                              </Link>
                            </li>
                          );
                        })
                      : pillars.map((pillar) => {
                          const isCurrent = pillar.key === activePillar.key;
                          return (
                            <li key={pillar.key}>
                              <Link
                                href={pillar.href}
                                onMouseEnter={() =>
                                  setActivePillarKey(pillar.key)
                                }
                                onClick={() => setShopMenuOpen(false)}
                                className={`inline-flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
                                  isCurrent
                                    ? "bg-surface-card text-brand-anchor"
                                    : "text-ink-body hover:bg-surface-card hover:text-brand-anchor"
                                }`}
                              >
                                <span>{pillar.label}</span>
                                <span
                                  aria-hidden="true"
                                  className="text-brand-teal-link"
                                >
                                  →
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                  </ul>
                </div>
                <Link
                  href="/c/all"
                  onClick={() => setShopMenuOpen(false)}
                  className="inline-flex min-h-11 w-fit items-center rounded-full bg-cta-primary px-5 py-2 text-xs font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
                >
                  {locale === "hi" ? "सभी संग्रह देखें" : "Explore All Categories"}
                </Link>
              </div>

              {/* Column 2: Craft, Fabric & Occasion Pairings */}
              <div className="col-span-4 flex flex-col gap-3 border-r border-border-hairline pr-6">
                <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
                  {activePillar.label} — By Fabric &amp; Occasion
                </p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {activePillar.description}
                </p>
                <div className="flex flex-col gap-1.5">
                  {activePillar.craftLinks.map((craft) => (
                    <Link
                      key={craft.href}
                      href={craft.href}
                      onClick={() => setShopMenuOpen(false)}
                      className="inline-flex min-h-11 items-center justify-between rounded-xl border border-border-hairline bg-canvas px-4 py-2 text-sm font-medium text-ink-heading transition-colors duration-150 hover:bg-surface-card"
                    >
                      <span>{craft.label}</span>
                      <span aria-hidden="true" className="text-brand-teal-link">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Column 3: Featured Editorial Lookbook Card */}
              <div className="col-span-3">
                <Link
                  href={activePillar.href}
                  onClick={() => setShopMenuOpen(false)}
                  className="group flex items-center gap-4 overflow-hidden rounded-2xl border border-border-hairline bg-surface-card p-3 transition-shadow duration-200 hover:shadow-card-hover"
                >
                  <div className="aspect-[4/5] w-28 shrink-0 overflow-hidden rounded-xl bg-surface-elevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activePillar.lookbook.imageUrl}
                      alt={activePillar.lookbook.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="inline-block w-fit rounded-full bg-brand-teal-tint px-2.5 py-0.5 text-xs font-semibold text-brand-teal-link">
                      {activePillar.lookbook.tag}
                    </span>
                    <p className="font-display text-lg leading-snug font-semibold text-ink-heading">
                      {activePillar.lookbook.title}
                    </p>
                    <span className="text-xs font-semibold text-brand-teal-link group-hover:underline">
                      {activePillar.lookbook.ctaLabel} →
                    </span>
                  </div>
                </Link>
              </div>
            </div>
        </div>
      </header>

      {/* Predictive Hinglish Search Dialog */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-brand-anchor/45 px-4 pt-16 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tA11y("openSearch")}
            className="z-60 w-full max-w-3xl overflow-hidden rounded-2xl border border-border-hairline bg-surface-elevated shadow-modal"
          >
            <div className="flex items-center gap-3 border-b border-border-hairline px-4 py-3">
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder={tHeader("searchPlaceholder")}
                aria-label={tHeader("searchPlaceholder")}
                className="min-h-11 flex-1 rounded-full border border-border-input bg-surface-elevated px-4 text-sm text-ink-body placeholder:text-ink-placeholder"
              />
              <button
                type="button"
                onClick={closeSearch}
                aria-label={tA11y("closeSearch")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-hairline px-4 text-sm font-semibold text-brand-anchor hover:bg-surface-card"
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
                        className="inline-flex min-h-11 items-center rounded-full border border-border-hairline bg-surface-card px-4 text-sm font-medium text-brand-anchor transition-colors duration-150 hover:bg-brand-teal-tint"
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
                      className="petals-shimmer h-24 rounded-xl"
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
                      href={`/c/3-pcs-kurti-set?q=${encodeURIComponent(searchQuery.trim())}`}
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
                          className="flex min-h-11 items-center gap-3 rounded-xl border border-border-hairline bg-canvas p-2.5 transition-colors duration-150 hover:bg-surface-card"
                        >
                          <div className="aspect-4/5 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-card">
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
            className="z-60 flex h-full w-80 max-w-full flex-col overflow-y-auto rounded-r-2xl bg-canvas p-5 shadow-drawer"
          >
            <div className="flex items-center justify-between border-b border-border-hairline pb-4">
              <PetalsLogo brandName={tBrand("name")} />
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label={tA11y("closeMenu")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-hairline text-brand-anchor"
              >
                ✕
              </button>
            </div>

            <div className="my-4 flex items-center justify-between gap-3">
              <Suspense
                fallback={
                  <div className="h-11 w-24 rounded-full bg-surface-shimmer" />
                }
              >
                <LocaleSwitcher />
              </Suspense>
              <Link
                href={customer ? "/account" : "/login"}
                onClick={closeMobileMenu}
                className="inline-flex min-h-11 items-center rounded-full border border-border-hairline bg-surface-card px-4 text-xs font-semibold text-brand-anchor"
              >
                {tA11y("accountLabel")}
              </Link>
            </div>

            <nav className="flex flex-1 flex-col gap-2">
              {pillars.map((pillar) => (
                <details
                  key={pillar.key}
                  className="rounded-xl border border-border-hairline bg-surface-card"
                >
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between px-4 text-sm font-semibold text-ink-heading">
                    <span>{pillar.label}</span>
                    <span aria-hidden="true" className="text-xs text-ink-muted">
                      +
                    </span>
                  </summary>
                  <div className="flex flex-col border-t border-border-hairline px-4 py-2">
                    <Link
                      href={pillar.href}
                      onClick={closeMobileMenu}
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-teal-link"
                    >
                      {pillar.lookbook.ctaLabel} →
                    </Link>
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

      {/* Smooth Slide-Over Cart Drawer (lazy-loaded on first open) */}
      {hasOpenedCart && <LazySlideOverCartDrawer isOpen={isCartDrawerOpen} />}
    </>
  );
}

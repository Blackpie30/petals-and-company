"use client";

import { useEffect, useState } from "react";
import type {
  BannerDTO,
  CategoryDTO,
  HomepageSectionDTO,
  Locale,
  ProductCardDTO,
  SiteConfigDTO,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { getApiClient } from "@/services/api";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import { ScrollRevealSection } from "@/components/motion/ScrollRevealSection";
import { CategoryCarousel } from "./CategoryCarousel";
import { HeroBannerView } from "./HeroBannerView";
import { HomeShowcaseExplorer } from "./HomeShowcaseExplorer";
import {
  HomepageSectionView,
  type HomepageSectionViewProps,
} from "./HomepageSectionView";

function mapSiteConfigToHeroBanner(
  config: SiteConfigDTO,
  locale: Locale,
  fallback: BannerDTO
): BannerDTO {
  const isHi = locale === "hi";
  const line1 = isHi ? config.hero_headline_line1_hi : config.hero_headline_line1_en;
  const line2 = isHi ? config.hero_headline_line2_hi : config.hero_headline_line2_en;
  const joinedTitle = [line1, line2].filter((s) => s.trim().length > 0).join("\n");

  return {
    ...fallback,
    overline: isHi ? config.hero_eyebrow_hi : config.hero_eyebrow_en,
    title: joinedTitle,
    body: isHi ? config.hero_subtitle_hi : config.hero_subtitle_en,
    cta_label: isHi ? config.hero_cta_label_hi : config.hero_cta_label_en,
    cta_href: config.hero_cta_href || "/c/all",
    media_url: config.hero_desktop_url || "/images/hero-lineup.jpg",
    mobile_media_url: config.hero_mobile_url ?? null,
    focal_point: config.hero_focal_point,
    headroom_crop_pct: config.hero_headroom_crop_pct,
    edge_blend: config.hero_edge_blend,
  };
}

export function LiveHeroBannerSlot({
  initialBanner,
  locale,
  swipeHintLabel,
}: {
  initialBanner: BannerDTO;
  locale: Locale;
  swipeHintLabel?: string;
}) {
  const { siteConfig } = useStorefrontChrome();
  const [banner, setBanner] = useState<BannerDTO>(initialBanner);

  useEffect(() => {
    let active = true;
    getApiClient()
      .catalog.getBanners(locale)
      .then((list) => {
        if (!active) return;
        const match = list.find(
          (b) => b.placement === "HOME_HERO" && b.is_active
        );
        if (match) setBanner(match);
      })
      .catch(() => {
        // Keep SSR initialBanner
      });
    return () => {
      active = false;
    };
  }, [locale]);

  const effectiveBanner = siteConfig
    ? mapSiteConfigToHeroBanner(siteConfig, locale, banner)
    : banner;

  return (
    <HeroBannerView banner={effectiveBanner} swipeHintLabel={swipeHintLabel} />
  );
}

export function LiveHomepageSectionsSlot({
  initialSections,
  locale,
  labels,
  filterFn,
}: {
  initialSections: HomepageSectionDTO[];
  locale: Locale;
  labels: HomepageSectionViewProps["labels"];
  filterFn: "primary" | "secondary";
}) {
  const [sections, setSections] =
    useState<HomepageSectionDTO[]>(initialSections);

  useEffect(() => {
    let active = true;
    getApiClient()
      .catalog.getHomepageSections(locale)
      .then((list) => {
        if (!active) return;
        const filtered = list.filter((s) =>
          filterFn === "primary"
            ? s.section_key === "NEW_ARRIVALS" && s.is_active
            : s.section_key !== "NEW_ARRIVALS" && s.is_active
        );
        setSections(filtered);
      })
      .catch(() => {
        // Keep SSR initialSections
      });
    return () => {
      active = false;
    };
  }, [filterFn, locale]);

  return (
    <>
      {sections.map((section) => (
        <HomepageSectionView
          key={section.id}
          section={section}
          labels={labels}
        />
      ))}
    </>
  );
}

export interface LiveHomepageFlowProps {
  locale: Locale;
  initialSiteConfig: SiteConfigDTO;
  initialCategories: CategoryDTO[];
  initialItems: ProductCardDTO[];
  initialSections: HomepageSectionDTO[];
  sectionLabels: HomepageSectionViewProps["labels"];
  carouselStrings: {
    overline: string;
    prevLabel: string;
    nextLabel: string;
    exploreLabel: string;
  };
}

export function LiveHomepageFlow({
  locale,
  initialSiteConfig,
  initialCategories,
  initialItems,
  initialSections,
  sectionLabels,
  carouselStrings,
}: LiveHomepageFlowProps) {
  const { siteConfig } = useStorefrontChrome();
  const [liveSections, setLiveSections] =
    useState<HomepageSectionDTO[]>(initialSections);
  const [liveCategories, setLiveCategories] =
    useState<CategoryDTO[]>(initialCategories);
  const [liveItems, setLiveItems] = useState<ProductCardDTO[]>(initialItems);

  useEffect(() => {
    let active = true;
    const api = getApiClient();
    Promise.all([
      api.catalog.getHomepageSections(locale),
      api.catalog.getCategories(locale),
      api.catalog.searchCatalog({ locale, sort: "newest", per_page: 60 }),
    ])
      .then(([sections, cats, catalogRes]) => {
        if (!active) return;
        setLiveSections(sections);
        setLiveCategories(cats);
        setLiveItems(catalogRes.items);
      })
      .catch(() => {
        // Keep SSR snapshots
      });
    return () => {
      active = false;
    };
  }, [locale]);

  const activeConfig = siteConfig ?? initialSiteConfig;
  const isHi = locale === "hi";
  const orderedSections = [...activeConfig.homepage_sections]
    .filter((sec) => sec.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  const newArrivalsData = liveSections.find(
    (s) => s.section_key === "NEW_ARRIVALS"
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-10 md:gap-16 md:px-8 lg:px-12">
      {orderedSections.map((sec) => {
        const title = (isHi ? sec.title_hi : sec.title_en).trim();
        const subtitle = (isHi ? sec.subtitle_hi : sec.subtitle_en)?.trim() ?? "";
        const ctaLabel = (isHi ? sec.cta_label_hi : sec.cta_label_en)?.trim() ?? "";

        if (sec.kind === "CATEGORY_CAROUSEL") {
          return (
            <ScrollRevealSection key={sec.id}>
              <CategoryCarousel
                categories={liveCategories}
                overline={carouselStrings.overline}
                title={title}
                subtitle={subtitle}
                prevLabel={carouselStrings.prevLabel}
                nextLabel={carouselStrings.nextLabel}
                exploreLabel={carouselStrings.exploreLabel}
              />
            </ScrollRevealSection>
          );
        }

        if (sec.kind === "INVENTORY_SHOWCASE") {
          return (
            <ScrollRevealSection key={sec.id}>
              <HomeShowcaseExplorer
                categories={liveCategories}
                initialItems={liveItems}
              />
            </ScrollRevealSection>
          );
        }

        if (sec.kind === "PRODUCT_CAROUSEL") {
          const matchedSection =
            liveSections.find((s) => s.section_key === sec.section_key) ??
            newArrivalsData;
          if (!matchedSection) return null;
          const overridden: HomepageSectionDTO = {
            ...matchedSection,
            title: title || matchedSection.title,
            subtitle: subtitle || undefined,
            view_all_href: sec.cta_href || matchedSection.view_all_href,
          };
          return (
            <ScrollRevealSection key={sec.id}>
              <HomepageSectionView
                section={overridden}
                labels={sectionLabels}
              />
            </ScrollRevealSection>
          );
        }

        if (sec.kind === "EDITORIAL_STRIP") {
          return (
            <ScrollRevealSection key={sec.id}>
              <section className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border-hairline bg-brand-anchor p-7 text-ink-inverse md:flex-row md:items-center md:p-10">
                <div className="max-w-xl">
                  {title && (
                    <h2 className="font-display text-2xl font-semibold text-ink-inverse md:text-3xl">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="mt-2 text-sm leading-relaxed text-ink-inverse/85">
                      {subtitle}
                    </p>
                  )}
                </div>
                {ctaLabel && (
                  <Link
                    href={sec.cta_href || "/about-us"}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-brand-blush px-7 text-xs font-semibold tracking-wider uppercase text-brand-anchor transition-colors duration-150 hover:bg-surface-elevated"
                  >
                    {ctaLabel}
                  </Link>
                )}
              </section>
            </ScrollRevealSection>
          );
        }

        return null;
      })}
    </div>
  );
}

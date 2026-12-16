"use client";

import { useEffect, useState } from "react";
import type { BannerDTO, HomepageSectionDTO, Locale } from "@/contracts";
import { getApiClient } from "@/services/api";
import { HeroBannerView } from "./HeroBannerView";
import {
  HomepageSectionView,
  type HomepageSectionViewProps,
} from "./HomepageSectionView";

export function LiveHeroBannerSlot({
  initialBanner,
  locale,
}: {
  initialBanner: BannerDTO;
  locale: Locale;
}) {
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

  return <HeroBannerView banner={banner} />;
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

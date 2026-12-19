"use client";

import { useLocale } from "next-intl";
import { useStorefrontChrome } from "./StorefrontProvider";

export function AnnouncementRibbon({ locale }: { locale?: string }) {
  const activeLocale = useLocale();
  const resolvedLocale = locale ?? activeLocale;
  const { siteConfig } = useStorefrontChrome();

  if (!siteConfig?.announcement_enabled) {
    return null;
  }

  const text =
    resolvedLocale === "hi"
      ? siteConfig.announcement_hi
      : siteConfig.announcement_en;

  if (!text.trim()) {
    return null;
  }

  return (
    <div className="w-full rounded-b-xl bg-brand-blush px-4 py-2 text-center text-xs font-semibold tracking-wide text-brand-anchor md:text-sm">
      {text}
    </div>
  );
}

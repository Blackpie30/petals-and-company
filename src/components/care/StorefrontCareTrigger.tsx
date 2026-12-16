"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Locale } from "@/contracts";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import { MessageCircleIcon } from "@/components/storefront/pdp/PdpIcons";

const LazyCustomerCareDrawer = dynamic(
  () =>
    import("./CustomerCareDrawer").then((mod) => mod.CustomerCareDrawer),
  { ssr: false }
);

export function StorefrontCareTrigger({ locale }: { locale: Locale }) {
  const t = useTranslations("customerCare");
  const { isCareDrawerOpen, openCareDrawer } = useStorefrontChrome();

  return (
    <>
      {!isCareDrawerOpen && (
        <button
          type="button"
          onClick={openCareDrawer}
          data-testid="care-floating-trigger"
          className="fixed right-4 bottom-20 z-40 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-brand-anchor px-4 py-2.5 text-xs font-semibold text-ink-inverse shadow-modal transition-colors hover:bg-brand-anchor-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-cobalt md:bottom-4"
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-brand-cobalt"
          />
          <MessageCircleIcon className="h-4 w-4 text-brand-cobalt" />
          <span>{t("triggerLabel")}</span>
        </button>
      )}

      {isCareDrawerOpen && <LazyCustomerCareDrawer locale={locale} />}
    </>
  );
}

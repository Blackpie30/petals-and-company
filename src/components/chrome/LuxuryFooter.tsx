import { getTranslations } from "next-intl/server";
import { getApiClient } from "@/services/api";
import { LuxuryFooterClient } from "./LuxuryFooterClient";

export async function LuxuryFooter({ locale }: { locale: string }) {
  const [tBrand, tFooter, initialSiteConfig] = await Promise.all([
    getTranslations({ locale, namespace: "brand" }),
    getTranslations({ locale, namespace: "footer" }),
    getApiClient().catalog.getSiteConfig(),
  ]);

  return (
    <LuxuryFooterClient
      initialSiteConfig={initialSiteConfig}
      paymentsLabel={tFooter("paymentsLabel")}
      socialConciergeHeading={tFooter("socialConciergeHeading")}
      craftOrigin={tBrand("craftOrigin")}
    />
  );
}

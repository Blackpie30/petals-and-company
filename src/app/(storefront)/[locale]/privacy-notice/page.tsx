import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { LegalDocumentView } from "@/components/compliance/LegalDocumentView";

export default async function PrivacyNoticePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "account.tabs" });
  return (
    <LegalDocumentView
      locale={locale}
      namespaceKey="privacyNotice"
      ctaHref="/account/privacy"
      ctaLabel={t("privacy")}
    />
  );
}

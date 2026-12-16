import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import {
  inter,
  jakarta,
  notoDevanagari,
  playfair,
  tiroDevanagari,
} from "@/lib/fonts";
import { StorefrontProvider } from "@/components/chrome/StorefrontProvider";
import { AnnouncementRibbon } from "@/components/chrome/AnnouncementRibbon";
import { HeaderChrome } from "@/components/chrome/HeaderChrome";
import { LuxuryFooter } from "@/components/chrome/LuxuryFooter";
import { DPDPConsentBanner } from "@/components/compliance/DPDPConsentBanner";
import { StorefrontCareTrigger } from "@/components/care/StorefrontCareTrigger";
import "../../tokens.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      languages: {
        en: "/en",
        hi: "/hi",
      },
    },
  };
}

export default async function StorefrontLocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const [messages, tA11y] = await Promise.all([
    getMessages(),
    getTranslations({ locale, namespace: "accessibility" }),
  ]);

  const fontVariables = [
    playfair.variable,
    jakarta.variable,
    inter.variable,
    ...(locale === "hi" ? [tiroDevanagari.variable, notoDevanagari.variable] : []),
  ].join(" ");

  return (
    <html lang={locale} className={fontVariables}>
      <body className="flex min-h-screen flex-col bg-canvas font-sans text-ink-body antialiased selection:bg-brand-cobalt selection:text-brand-anchor">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-80 focus:rounded-sm focus:bg-brand-anchor focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-ink-inverse"
        >
          {tA11y("skipToContent")}
        </a>

        <NextIntlClientProvider locale={locale} messages={messages}>
          <StorefrontProvider>
            <AnnouncementRibbon locale={locale} />
            <HeaderChrome />
            <div className="flex flex-1 flex-col">{children}</div>
            <LuxuryFooter locale={locale} />
            <DPDPConsentBanner locale={locale} />
            <StorefrontCareTrigger locale={locale} />
          </StorefrontProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

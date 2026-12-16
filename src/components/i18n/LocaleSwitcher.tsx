"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

const LOCALES: ReadonlyArray<{ code: AppLocale; key: "englishLabel" | "hindiLabel" }> = [
  { code: "en", key: "englishLabel" },
  { code: "hi", key: "hindiLabel" },
];

export function LocaleSwitcher() {
  const currentLocale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("accessibility");

  return (
    <nav
      aria-label={t("languageSwitcherLabel")}
      className="inline-flex items-center rounded-pill border border-border-hairline bg-surface-card p-1"
    >
      {LOCALES.map(({ code, key }) => {
        const isActive = currentLocale === code;
        return (
          <Link
            key={code}
            href={pathname}
            locale={code}
            hrefLang={code}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill px-3 text-sm font-semibold transition-colors duration-150 ${
              isActive
                ? "bg-brand-anchor text-ink-inverse"
                : "text-brand-anchor hover:bg-surface-elevated"
            }`}
          >
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}

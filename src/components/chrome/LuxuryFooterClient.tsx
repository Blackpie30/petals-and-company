"use client";

import { useLocale } from "next-intl";
import type { SiteConfigDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";
import { PetalsLogo } from "@/components/brand/PetalsLogo";
import { useStorefrontChrome } from "./StorefrontProvider";
import { FooterNewsletterForm } from "./FooterNewsletterForm";

export interface LuxuryFooterClientProps {
  initialSiteConfig: SiteConfigDTO;
  paymentsLabel: string;
  socialConciergeHeading: string;
  craftOrigin: string;
}

export function LuxuryFooterClient({
  initialSiteConfig,
  paymentsLabel,
  socialConciergeHeading,
  craftOrigin,
}: LuxuryFooterClientProps) {
  const locale = useLocale();
  const isHi = locale === "hi";
  const { siteConfig } = useStorefrontChrome();

  const cfg = siteConfig ?? initialSiteConfig;
  const columns = [...cfg.footer_columns]
    .filter((c) => c.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  const visibleSocials = cfg.social_links.filter((s) => s.is_visible);
  const contactHours = isHi ? cfg.contact_hours_hi : cfg.contact_hours_en;
  const studioAddress = isHi ? cfg.studio_address_hi : cfg.studio_address_en;
  const copyrightText = isHi ? cfg.copyright_hi : cfg.copyright_en;

  const conciergeBlock = (
    <div className="flex flex-col gap-3">
      {visibleSocials.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {visibleSocials.map((social) => (
            <a
              key={social.id}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border border-border-hairline bg-surface-elevated px-3.5 text-xs font-semibold text-ink-heading transition-colors duration-150 hover:border-brand-mauve hover:bg-cta-tint"
            >
              {isHi ? social.label_hi : social.label_en}
            </a>
          ))}
        </div>
      )}

      <div className="space-y-1.5 text-xs leading-relaxed text-ink-body">
        {contactHours && <p>{contactHours}</p>}
        {(cfg.contact_phone || cfg.contact_email) && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {cfg.contact_phone && (
              <a
                href={`tel:${cfg.contact_phone.replace(/\s+/g, "")}`}
                className="font-semibold text-ink-heading underline-offset-4 hover:text-brand-teal-link hover:underline"
              >
                {cfg.contact_phone}
              </a>
            )}
            {cfg.contact_phone && cfg.contact_email && (
              <span aria-hidden="true">•</span>
            )}
            {cfg.contact_email && (
              <a
                href={`mailto:${cfg.contact_email}`}
                className="font-semibold text-ink-heading underline-offset-4 hover:text-brand-teal-link hover:underline"
              >
                {cfg.contact_email}
              </a>
            )}
          </p>
        )}
        {studioAddress && (
          <p className="text-ink-muted">{studioAddress}</p>
        )}
      </div>

      {cfg.payment_badges.length > 0 && (
        <div className="pt-1">
          <p className="text-xs font-semibold tracking-wider uppercase text-ink-muted">
            {paymentsLabel}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {cfg.payment_badges.map((method) => (
              <span
                key={method}
                className="inline-flex items-center rounded-full border border-border-hairline bg-surface-elevated px-3 py-1 text-xs font-semibold text-ink-heading"
              >
                {method}
              </span>
            ))}
          </div>
        </div>
      )}

      <FooterNewsletterForm />
    </div>
  );

  return (
    <footer className="border-t border-border-footer bg-surface-footer text-ink-body">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-8 lg:px-12">
        <div className="mb-8 flex flex-col justify-between gap-3 border-b border-border-footer pb-6 sm:flex-row sm:items-center">
          <PetalsLogo
            variant="dark"
            brandName={cfg.brand_wordmark || "PETALS & COMPANY"}
          />
          <p className="text-xs font-medium text-ink-muted">
            {craftOrigin}
          </p>
        </div>

        {/* Desktop Columns + Concierge */}
        <div className="hidden min-w-0 gap-10 md:grid md:grid-cols-3">
          {columns.map((col) => {
            const visibleLinks = col.links.filter((l) => l.is_visible);
            return (
              <section
                key={col.id}
                aria-labelledby={`footer-col-${col.id}`}
                className="min-w-0"
              >
                <h2
                  id={`footer-col-${col.id}`}
                  className="mb-3 font-display text-lg font-semibold text-ink-heading"
                >
                  {isHi ? col.title_hi : col.title_en}
                </h2>
                <ul className="flex flex-col gap-0.5">
                  {visibleLinks.map((item) => (
                    <li key={item.id}>
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center text-sm text-ink-body underline-offset-4 hover:text-brand-teal-link hover:underline"
                        >
                          {isHi ? item.label_hi : item.label_en}
                        </a>
                      ) : (
                        <Link
                          href={item.href}
                          className="inline-flex min-h-11 items-center text-sm text-ink-body underline-offset-4 hover:text-brand-teal-link hover:underline"
                        >
                          {isHi ? item.label_hi : item.label_en}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          <section
            aria-labelledby="footer-col-social"
            className="min-w-0 rounded-2xl border border-border-footer bg-surface-elevated p-5"
          >
            <h2
              id="footer-col-social"
              className="mb-3 font-display text-lg font-semibold text-ink-heading"
            >
              {socialConciergeHeading}
            </h2>
            {conciergeBlock}
          </section>
        </div>

        {/* Mobile Collapsible Accordions */}
        <div className="flex flex-col gap-3 md:hidden">
          {columns.map((col, idx) => {
            const visibleLinks = col.links.filter((l) => l.is_visible);
            return (
              <details
                key={col.id}
                open={idx === 0}
                className="rounded-xl border border-border-footer bg-surface-elevated px-4 py-1"
              >
                <summary className="flex min-h-11 cursor-pointer items-center justify-between font-display text-base font-semibold text-ink-heading">
                  <span>{isHi ? col.title_hi : col.title_en}</span>
                  <span aria-hidden="true" className="text-xs text-ink-muted">
                    +
                  </span>
                </summary>
                <ul className="flex flex-col gap-0.5 pb-3 pt-1">
                  {visibleLinks.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className="inline-flex min-h-11 items-center text-sm text-ink-body underline-offset-4 hover:text-brand-teal-link hover:underline"
                      >
                        {isHi ? item.label_hi : item.label_en}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}

          <details className="rounded-xl border border-border-footer bg-surface-elevated px-4 py-1">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-display text-base font-semibold text-ink-heading">
              <span>{socialConciergeHeading}</span>
              <span aria-hidden="true" className="text-xs text-ink-muted">
                +
              </span>
            </summary>
            <div className="pb-3 pt-2">{conciergeBlock}</div>
          </details>
        </div>

        {copyrightText && (
          <div className="mt-10 border-t border-border-footer pt-6 pb-2 text-xs text-ink-muted">
            {copyrightText}
          </div>
        )}
      </div>
    </footer>
  );
}

import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PetalsLogo } from "@/components/brand/PetalsLogo";
import { FooterNewsletterForm } from "./FooterNewsletterForm";

interface FooterLinkItem {
  label: string;
  href: string;
  external?: boolean;
}

const CATEGORY_KEYS = [
  "suitSets",
  "kurtas",
  "unstitched",
  "festive",
  "craftWeaves",
  "separates",
] as const;

export async function LuxuryFooter({ locale }: { locale: string }) {
  const [tBrand, tHeader, tFooter] = await Promise.all([
    getTranslations({ locale, namespace: "brand" }),
    getTranslations({ locale, namespace: "header" }),
    getTranslations({ locale, namespace: "footer" }),
  ]);

  const categoryLinks = CATEGORY_KEYS.map((key) => ({
    label: tHeader(`pillars.${key}.label`),
    href: tHeader(`pillars.${key}.href`),
  }));

  const paymentMethods = tFooter.raw("paymentMethods") as string[];
  const complianceLinks = tFooter.raw("complianceLinks") as FooterLinkItem[];
  const socialLinks = tFooter.raw("socialLinks") as FooterLinkItem[];

  const col1Content = (
    <ul className="flex flex-col gap-1">
      {categoryLinks.map((cat) => (
        <li key={cat.href}>
          <Link
            href={cat.href}
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand-cobalt underline-offset-4 hover:underline"
          >
            {cat.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  const col2Content = (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold tracking-wider uppercase text-ink-inverse/80">
          {tFooter("paymentsLabel")}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {paymentMethods.map((method) => (
            <span
              key={method}
              className="inline-flex items-center rounded-sm border border-brand-teal/50 bg-brand-anchor-hover px-2.5 py-1 text-xs font-semibold text-ink-inverse"
            >
              {method}
            </span>
          ))}
        </div>
      </div>

      <ul className="flex flex-col gap-0.5">
        {complianceLinks.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="inline-flex min-h-11 items-center text-sm text-ink-inverse/90 underline-offset-4 hover:text-brand-cobalt hover:underline"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );

  const col3Content = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {socialLinks.map((social) => (
          <a
            key={social.label}
            href={social.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-pill border border-brand-teal/60 px-3.5 text-xs font-semibold text-brand-cobalt transition-colors duration-150 hover:bg-brand-anchor-hover"
          >
            {social.label}
          </a>
        ))}
      </div>

      <div className="space-y-1.5 text-xs leading-relaxed text-ink-inverse/85">
        <p>{tFooter("careHours")}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <a
            href={`tel:${tFooter("carePhoneHref")}`}
            className="font-semibold text-brand-cobalt underline-offset-4 hover:underline"
          >
            {tFooter("carePhone")}
          </a>
          <span aria-hidden="true">•</span>
          <a
            href={`mailto:${tFooter("careEmail")}`}
            className="font-semibold text-brand-cobalt underline-offset-4 hover:underline"
          >
            {tFooter("careEmail")}
          </a>
        </p>
        <p className="text-ink-inverse/80">{tFooter("atelierAddress")}</p>
      </div>

      <FooterNewsletterForm />
    </div>
  );

  return (
    <footer className="border-t border-border-hairline bg-brand-anchor text-ink-inverse">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-8 lg:px-12">
        <div className="mb-8 flex flex-col justify-between gap-3 border-b border-brand-teal/40 pb-6 sm:flex-row sm:items-center">
          <PetalsLogo variant="inverse" brandName={tBrand("name")} />
          <p className="text-xs font-medium text-ink-inverse/80">
            {tBrand("craftOrigin")}
          </p>
        </div>

        {/* Desktop 3-Pillar Grid */}
        <div className="hidden gap-10 md:grid md:grid-cols-3">
          <section aria-labelledby="footer-col-categories">
            <h2
              id="footer-col-categories"
              className="mb-3 font-display text-lg font-semibold text-ink-inverse"
            >
              {tFooter("categoriesHeading")}
            </h2>
            {col1Content}
          </section>

          <section aria-labelledby="footer-col-payments">
            <h2
              id="footer-col-payments"
              className="mb-3 font-display text-lg font-semibold text-ink-inverse"
            >
              {tFooter("paymentsComplianceHeading")}
            </h2>
            {col2Content}
          </section>

          <section aria-labelledby="footer-col-social">
            <h2
              id="footer-col-social"
              className="mb-3 font-display text-lg font-semibold text-ink-inverse"
            >
              {tFooter("socialConciergeHeading")}
            </h2>
            {col3Content}
          </section>
        </div>

        {/* Mobile Collapsible Accordions */}
        <div className="flex flex-col gap-3 md:hidden">
          <details
            open
            className="rounded-sm border border-brand-teal/40 bg-brand-anchor-hover/60 px-4 py-1"
          >
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-display text-base font-semibold text-ink-inverse">
              <span>{tFooter("categoriesHeading")}</span>
            </summary>
            <div className="pb-3 pt-1">{col1Content}</div>
          </details>

          <details className="rounded-sm border border-brand-teal/40 bg-brand-anchor-hover/60 px-4 py-1">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-display text-base font-semibold text-ink-inverse">
              <span>{tFooter("paymentsComplianceHeading")}</span>
            </summary>
            <div className="pb-3 pt-2">{col2Content}</div>
          </details>

          <details className="rounded-sm border border-brand-teal/40 bg-brand-anchor-hover/60 px-4 py-1">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-display text-base font-semibold text-ink-inverse">
              <span>{tFooter("socialConciergeHeading")}</span>
            </summary>
            <div className="pb-3 pt-2">{col3Content}</div>
          </details>
        </div>

        <div className="mt-10 border-t border-brand-teal/40 pt-6 text-xs text-ink-inverse/80">
          {tFooter("copyright")}
        </div>
      </div>
    </footer>
  );
}

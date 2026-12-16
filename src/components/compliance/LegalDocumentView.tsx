import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

interface LegalSection {
  heading: string;
  body: string;
}

export async function LegalDocumentView({
  locale,
  namespaceKey,
  ctaHref,
  ctaLabel,
}: {
  locale: string;
  namespaceKey:
    | "terms"
    | "returns"
    | "shipping"
    | "privacyNotice"
    | "ccpa";
  ctaHref?: string;
  ctaLabel?: string;
}) {
  const tLegal = await getTranslations({ locale, namespace: "legal" });
  const title = tLegal(`${namespaceKey}.title`);
  const subtitle = tLegal(`${namespaceKey}.subtitle`);
  const sections = tLegal.raw(`${namespaceKey}.sections`) as LegalSection[];

  return (
    <main id="main-content" className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-ink-muted">
        <Link href="/" className="hover:text-brand-teal-link">
          {tLegal("breadcrumbHome")}
        </Link>{" "}
        <span aria-hidden="true">/</span>{" "}
        <span className="font-medium text-ink-heading">{title}</span>
      </nav>

      <article className="space-y-6 rounded-md border border-border-hairline bg-surface-elevated p-6 sm:p-8">
        <header className="space-y-2 border-b border-border-hairline pb-5">
          <p className="text-xs font-semibold text-brand-teal-link">
            {tLegal("effectiveLabel")}
          </p>
          <h1 className="font-display text-2xl font-semibold text-ink-heading sm:text-3xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">{subtitle}</p>
        </header>

        <div className="space-y-5">
          {sections.map((section) => (
            <section
              key={section.heading}
              className="rounded-sm border border-border-hairline bg-surface-card p-4 sm:p-5"
            >
              <h2 className="font-display text-lg font-semibold text-ink-heading">
                {section.heading}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-body">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        {ctaHref && ctaLabel && (
          <div className="border-t border-border-hairline pt-4">
            <Link
              href={ctaHref}
              className="inline-flex min-h-11 items-center rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
            >
              {ctaLabel}
            </Link>
          </div>
        )}
      </article>
    </main>
  );
}

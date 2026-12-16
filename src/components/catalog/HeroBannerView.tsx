import type { BannerDTO } from "@/contracts";
import { Link } from "@/i18n/navigation";

export interface HeroBannerViewProps {
  banner: BannerDTO;
  previewMode?: boolean;
}

export function HeroBannerView({
  banner,
  previewMode = false,
}: HeroBannerViewProps) {
  const primaryHref = banner.cta_href ?? "/c/festive-wedding";
  const secondaryHref = banner.secondary_cta_href ?? "/c/unstitched-couture";

  const primaryCtaClasses =
    banner.cta_style === "OUTLINE_IVORY"
      ? "border border-ink-inverse bg-transparent text-ink-inverse hover:bg-ink-inverse/10"
      : banner.cta_style === "ANCHOR_SLATE"
        ? "border border-brand-cobalt bg-brand-anchor-hover text-brand-cobalt hover:bg-brand-teal/20"
        : "bg-cta-primary text-ink-inverse hover:bg-cta-hover active:bg-cta-active";

  return (
    <section
      aria-label={banner.title}
      className="w-full rounded-none bg-brand-anchor text-ink-inverse"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-10 md:grid-cols-12 md:px-8 md:py-14 lg:px-12">
        <div className="flex flex-col gap-5 md:col-span-6">
          {banner.overline && (
            <p className="text-xs font-semibold tracking-widest uppercase text-brand-cobalt">
              {banner.overline}
            </p>
          )}
          <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight text-ink-inverse md:text-5xl">
            {banner.title}
          </h1>
          {banner.body && (
            <p className="max-w-xl text-sm leading-relaxed text-ink-inverse/90 md:text-base">
              {banner.body}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {banner.cta_label &&
              (previewMode ? (
                <span
                  aria-disabled="true"
                  className={`inline-flex min-h-12 cursor-default items-center justify-center rounded-sm px-6 text-sm font-semibold ${primaryCtaClasses}`}
                >
                  {banner.cta_label}
                </span>
              ) : (
                <Link
                  href={primaryHref}
                  className={`inline-flex min-h-12 items-center justify-center rounded-sm px-6 text-sm font-semibold transition-colors duration-150 ${primaryCtaClasses}`}
                >
                  {banner.cta_label}
                </Link>
              ))}

            {banner.secondary_cta_label &&
              (previewMode ? (
                <span
                  aria-disabled="true"
                  className="inline-flex min-h-12 cursor-default items-center justify-center rounded-sm border border-brand-cobalt px-5 text-sm font-semibold text-brand-cobalt"
                >
                  {banner.secondary_cta_label}
                </span>
              ) : (
                <Link
                  href={secondaryHref}
                  className="inline-flex min-h-12 items-center justify-center rounded-sm border border-brand-cobalt px-5 text-sm font-semibold text-brand-cobalt transition-colors duration-150 hover:bg-brand-anchor-hover"
                >
                  {banner.secondary_cta_label}
                </Link>
              ))}
          </div>

          {banner.craft_caption && (
            <p className="text-xs font-medium text-brand-cobalt">
              {banner.craft_caption}
            </p>
          )}
        </div>

        <div className="md:col-span-6">
          <div className="aspect-3/4 w-full overflow-hidden rounded-sm border border-brand-teal/40 md:aspect-video">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={banner.media_url ?? "/images/hero/aw26-editorial.svg"}
              alt={banner.title}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

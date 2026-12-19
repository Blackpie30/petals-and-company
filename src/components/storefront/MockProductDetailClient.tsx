"use client";

import { useEffect, useState } from "react";
import type {
  Locale,
  ProductCardDTO,
  ProductDetailDTO,
  ServiceabilityDTO,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { getApiClient } from "@/services/api";
import { ProductDetailShell } from "./ProductDetailShell";
import type { ProductDetailLabels } from "./ProductDetailView";

export interface MockProductDetailClientProps {
  slug: string;
  locale: Locale;
  preferredSize?: string;
  initialServiceability: ServiceabilityDTO | null;
  labels: ProductDetailLabels;
  notFoundCopy: {
    title: string;
    body: string;
    backHome: string;
  };
}

type LookupState =
  | { status: "loading" }
  | {
      status: "found";
      product: ProductDetailDTO;
      completeTheLookItems: ProductCardDTO[];
      similarItems: ProductCardDTO[];
    }
  | { status: "not_found" };

export function MockProductDetailClient({
  slug,
  locale,
  preferredSize,
  initialServiceability,
  labels,
  notFoundCopy,
}: MockProductDetailClientProps) {
  const [state, setState] = useState<LookupState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    const api = getApiClient();

    Promise.all([
      api.catalog.getProductBySlug(slug, locale),
      api.catalog.searchCatalog({ locale, sort: "popular", per_page: 12 }),
    ])
      .then(([found, relatedRes]) => {
        if (!active) return;
        if (!found) {
          setState({ status: "not_found" });
          return;
        }
        const others = relatedRes.items.filter((item) => item.id !== found.id);
        setState({
          status: "found",
          product: found,
          completeTheLookItems: others.slice(0, 4),
          similarItems: others.slice(2, 6),
        });
      })
      .catch(() => {
        if (active) setState({ status: "not_found" });
      });

    return () => {
      active = false;
    };
  }, [locale, slug]);

  if (state.status === "loading") {
    return (
      <div
        data-testid="mock-pdp-loading-skeleton"
        className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6"
      >
        <div className="mb-5 h-4 w-48 rounded-full petals-shimmer" />
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="aspect-4/5 rounded-2xl petals-shimmer lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <div className="h-9 w-3/4 rounded-xl petals-shimmer" />
            <div className="h-5 w-1/2 rounded-xl petals-shimmer" />
            <div className="h-8 w-1/3 rounded-xl petals-shimmer" />
            <div className="flex gap-2 pt-2">
              <div className="h-11 w-16 rounded-full petals-shimmer" />
              <div className="h-11 w-16 rounded-full petals-shimmer" />
              <div className="h-11 w-16 rounded-full petals-shimmer" />
              <div className="h-11 w-16 rounded-full petals-shimmer" />
            </div>
            <div className="h-12 w-full rounded-full petals-shimmer" />
            <div className="h-28 w-full rounded-2xl petals-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (state.status === "not_found") {
    return (
      <div
        data-testid="pdp-not-found"
        className="mx-auto flex min-h-96 max-w-2xl flex-col items-center justify-center gap-6 px-4 py-16 text-center"
      >
        <h1 className="font-display text-3xl font-semibold text-ink-heading">
          {notFoundCopy.title}
        </h1>
        <p className="text-base text-ink-body">{notFoundCopy.body}</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-cta-primary px-6 py-3 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
        >
          {notFoundCopy.backHome}
        </Link>
      </div>
    );
  }

  const variants = state.product.variants ?? [];
  const preferredVariant =
    variants.find((v) => v.size_code === preferredSize) ??
    variants.find((v) => v.available_qty > 0) ??
    variants[0];

  return (
    <ProductDetailShell
      key={`${state.product.id}-${preferredVariant?.id ?? ""}`}
      product={state.product}
      locale={locale}
      initialSelectedVariantId={preferredVariant?.id ?? ""}
      initialServiceability={initialServiceability}
      completeTheLookItems={state.completeTheLookItems}
      similarItems={state.similarItems}
      labels={labels}
    />
  );
}
